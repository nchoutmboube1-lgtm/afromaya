<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\Payments\PaymentGateway;
use App\Services\Shipping\Address;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;

class OrderPlacer
{
    public function __construct(
        private readonly CartPricer $pricer,
        private readonly PaymentGateway $payments,
        private readonly OrderWorkflow $workflow,
    ) {}

    /**
     * @param  array<string, mixed>  $data  Validated by PlaceOrderRequest
     */
    public function place(array $data, ?User $user): Order
    {
        if ($existing = $this->alreadyPlaced($data)) {
            return $existing;
        }

        $address = Address::fromArray($data['address'] ?? null);
        $quote = $this->pricer->quote($data['items'], $data['delivery_option'], $address, onlySelected: true);

        if ($quote->problems) {
            throw ValidationException::withMessages(['items' => array_column($quote->problems, 'message')]);
        }

        if ($quote->parcel->minAge && ! ($data['age_confirmed'] ?? false)) {
            throw ValidationException::withMessages([
                'age_confirmed' => __('shop.age_required', ['age' => $quote->parcel->minAge]),
            ]);
        }

        if (isset($data['expected_total_cents']) && $data['expected_total_cents'] !== $quote->totalCents()) {
            throw new HttpException(409, __('shop.total_changed'));
        }

        $number = $this->newNumber();

        try {
            $order = DB::transaction(fn (): Order => $this->store($number, $data, $quote, $user));
        } catch (UniqueConstraintViolationException $exception) {
            return $this->alreadyPlaced($data) ?? throw $exception;
        }

        try {
            $page = $this->payments->start($order);
        } catch (Throwable $exception) {
            Log::error('Payment page could not be opened', ['order' => $order->number, 'error' => $exception->getMessage()]);
            $this->workflow->cancelUnpaid($order);

            throw new HttpException(502, __('shop.payment_unavailable'), $exception);
        }

        $order->update(['payment_url' => $page->url, 'payment_reference' => $page->reference]);

        return $order;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function alreadyPlaced(array $data): ?Order
    {
        return isset($data['client_reference'])
            ? Order::firstWhere('client_reference', $data['client_reference'])
            : null;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function store(string $number, array $data, CartQuote $quote, ?User $user): Order
    {
        $option = $quote->selected;
        $address = $option->isPickup() ? [] : $data['address'];

        $order = Order::create([
            'number' => $number,
            'tracking_token' => Str::random(48),
            'client_reference' => $data['client_reference'] ?? null,
            'user_id' => $user?->id,
            'status' => OrderStatus::PendingPayment,
            'payment_status' => PaymentStatus::Pending,
            'locale' => app()->getLocale(),
            'customer_name' => $data['customer']['name'],
            'email' => $data['customer']['email'],
            'phone' => $data['customer']['phone'],
            'street' => $address['street'] ?? null,
            'postal_code' => $address['postal_code'] ?? null,
            'city' => $address['city'] ?? null,
            'note' => $data['note'] ?? null,
            'delivery_option' => $option->code,
            'carrier' => $option->carrier,
            'slot' => $option->slot,
            'collection_at' => $option->collectionAt,
            'subtotal_cents' => $quote->subtotalCents(),
            'deposit_cents' => $quote->depositCents(),
            'delivery_cents' => $option->priceCents,
            'total_cents' => $quote->totalCents(),
            'min_age' => $quote->parcel->minAge,
            'needs_cooling' => $quote->parcel->needsCooling,
        ]);

        foreach ($quote->lines->sortBy('product.id') as $line) {
            $product = $line->product;

            $order->items()->create([
                'product_id' => $product->id,
                'name' => $product->translate('name'),
                'format' => $product->format,
                'quantity' => $line->quantity,
                'unit_price_cents' => $product->price_cents,
                'unit_deposit_cents' => $product->deposit_cents ?? 0,
                'weight_g' => $product->shippingWeight(),
                'stock_taken' => $this->takeStock($product, $line->quantity),
            ]);
        }

        $order->events()->create(['status' => OrderStatus::PendingPayment]);

        return $order;
    }

    /**
     * The condition is part of the update, so two customers cannot buy the last item.
     */
    private function takeStock(Product $product, int $quantity): bool
    {
        if ($product->stock === null) {
            return false;
        }

        if (! Product::whereKey($product->id)->where('stock', '>=', $quantity)->decrement('stock', $quantity)) {
            throw ValidationException::withMessages([
                'items' => __('shop.out_of_stock', ['name' => $product->translate('name')]),
            ]);
        }

        return true;
    }

    private function newNumber(): string
    {
        do {
            $number = 'AM-'.substr(str_shuffle('23456789ABCDEFGHJKLMNPQRSTUVWXYZ'), 0, 7);
        } while (Order::where('number', $number)->exists());

        return $number;
    }
}
