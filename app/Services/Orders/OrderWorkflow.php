<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Jobs\StoreDeliveryProof;
use App\Mail\OrderStatusMail;
use App\Models\Delivery;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\Payments\PaymentGateway;
use App\Services\Shipping\Booking;
use App\Services\Shipping\CarrierRegistry;
use App\Services\Shipping\CarrierUpdate;
use App\Services\Shipping\Parcel;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * The only place that changes the status of an order.
 */
class OrderWorkflow
{
    public function __construct(
        private readonly PaymentGateway $payments,
        private readonly CarrierRegistry $carriers,
    ) {}

    public function markPaid(Order $order, ?string $paymentIntent = null): void
    {
        $this->locked($order, function (Order $order) use ($paymentIntent): void {
            if ($order->payment_status === PaymentStatus::Paid || $order->payment_status === PaymentStatus::Refunded) {
                return;
            }

            $order->update([
                'payment_status' => PaymentStatus::Paid,
                'payment_intent' => $paymentIntent,
                'paid_at' => now(),
                'payment_url' => null,
            ]);

            if ($order->status !== OrderStatus::PendingPayment) {
                Log::critical('Payment received for an order that is already closed', ['order' => $order->number]);

                return;
            }

            $this->moveTo($order, OrderStatus::Received);
        });
    }

    /**
     * Releases the stock of an order whose payment failed or never came.
     */
    public function cancelUnpaid(Order $order): void
    {
        $this->locked($order, function (Order $order): void {
            if ($order->status !== OrderStatus::PendingPayment) {
                return;
            }

            $order->update(['payment_status' => PaymentStatus::Failed, 'payment_url' => null]);
            $this->releaseStock($order);
            $this->moveTo($order, OrderStatus::Cancelled);
        });
    }

    public function transition(Order $order, OrderStatus $to, User $user, ?string $note = null): void
    {
        $this->locked($order, function (Order $order) use ($to, $user, $note): void {
            if (! in_array($to, $order->status->nextForStaff($order->isPickup()), true)) {
                throw new ConflictHttpException(__('shop.transition_refused'));
            }

            if ($to === OrderStatus::Cancelled) {
                $this->cancel($order);
            }

            if ($order->status === OrderStatus::DeliveryFailed && $to === OrderStatus::Prepared) {
                $order->delivery()->update(['external_id' => null, 'booked_at' => null]);
            }

            $this->moveTo($order, $to, $user, $note);
        });
    }

    public function book(Order $order): Delivery
    {
        return $this->locked($order, function (Order $order): Delivery {
            $bookable = [OrderStatus::Received, OrderStatus::Preparing, OrderStatus::Prepared];

            if ($order->isPickup() || ! in_array($order->status, $bookable, true) || $order->delivery?->external_id) {
                throw new ConflictHttpException(__('shop.booking_refused'));
            }

            $weight = $order->items->sum(fn ($item): int => $item->weight_g * $item->quantity);
            $booking = $this->carriers->get($order->carrier)
                ->book($order, new Parcel($weight, 0, $order->min_age, $order->needs_cooling));

            return $order->delivery()->updateOrCreate([], [
                'carrier' => $order->carrier,
                'external_id' => $booking->externalId,
                'tracking_url' => $booking->trackingUrl,
                'cost_cents' => $booking->costCents,
                'label_path' => $this->storeLabel($order, $booking),
                'booked_at' => now(),
            ]);
        });
    }

    public function applyCarrierUpdate(string $carrier, CarrierUpdate $update): void
    {
        $delivery = Delivery::where('carrier', $carrier)->firstWhere('external_id', $update->externalId);

        if (! $delivery) {
            return;
        }

        $this->locked($delivery->order, function (Order $order) use ($delivery, $update): void {
            $delivery->update(array_filter([
                'signer_name' => $update->signerName,
                'age_verified' => $update->ageVerified,
            ], fn (mixed $value): bool => $value !== null));

            if ($update->proofUrl && ! $delivery->proof_path) {
                StoreDeliveryProof::dispatch($delivery, $update->proofType, $update->proofUrl)->afterCommit();
            }

            if ($update->status && $order->status->acceptsFromCarrier($update->status)) {
                $this->moveTo($order, $update->status, note: $update->note);
            }
        });
    }

    private function cancel(Order $order): void
    {
        if ($order->delivery?->external_id) {
            $this->carriers->get($order->carrier)->cancel($order->delivery);
        }

        $this->releaseStock($order);

        if ($order->payment_status === PaymentStatus::Paid) {
            $this->payments->refund($order);
            $order->update(['payment_status' => PaymentStatus::Refunded]);
        } else {
            $order->update(['payment_status' => PaymentStatus::Failed, 'payment_url' => null]);
        }
    }

    private function releaseStock(Order $order): void
    {
        foreach ($order->items()->where('stock_taken', true)->get() as $item) {
            Product::withTrashed()->whereKey($item->product_id)->whereNotNull('stock')->increment('stock', $item->quantity);
            $item->update(['stock_taken' => false]);
        }
    }

    private function moveTo(Order $order, OrderStatus $to, ?User $user = null, ?string $note = null): void
    {
        $order->update(['status' => $to]);
        $order->events()->create(['status' => $to, 'user_id' => $user?->id, 'note' => $note]);

        if ($to === OrderStatus::Delivered) {
            $order->delivery()->update(['delivered_at' => now()]);
        }

        if (OrderStatusMail::isSentFor($order)) {
            Mail::to($order->email)
                ->locale($order->locale)
                ->queue((new OrderStatusMail($order, $to))->afterCommit());
        }
    }

    private function storeLabel(Order $order, Booking $booking): ?string
    {
        if (! $booking->labelPdf) {
            return null;
        }

        $path = "labels/{$order->number}-{$booking->externalId}.pdf";
        Storage::disk('local')->put($path, $booking->labelPdf);

        return $path;
    }

    /**
     * Writes before it reads: SQLite then waits for other writers, where it would refuse a transaction that read first.
     *
     * @template TResult
     *
     * @param  callable(Order): TResult  $change
     * @return TResult
     */
    private function locked(Order $order, callable $change): mixed
    {
        $result = DB::transaction(function () use ($order, $change): mixed {
            Order::whereKey($order->id)->toBase()->update(['updated_at' => DB::raw('updated_at')]);

            return $change(Order::lockForUpdate()->findOrFail($order->id));
        });
        $order->refresh();

        return $result;
    }
}
