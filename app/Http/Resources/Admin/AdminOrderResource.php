<?php

namespace App\Http\Resources\Admin;

use App\Enums\OrderStatus;
use App\Enums\Permission;
use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\OrderItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Gate;

/**
 * @mixin Order
 */
class AdminOrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $seesAmounts = Gate::allows(Permission::ViewSales->value);

        return [
            'number' => $this->number,
            'customer_name' => $this->customer_name,
            'district' => $this->isPickup() ? null : "{$this->postal_code} {$this->city}",
            'status' => $this->status,
            'is_pickup' => $this->isPickup(),
            'items_count' => (int) ($this->items_sum_quantity ?? $this->items->sum('quantity')),
            'flags' => array_values(array_filter([
                $this->needs_cooling ? 'frozen' : null,
                $this->min_age ? 'alcohol' : null,
            ])),
            'min_age' => $this->min_age,
            'pickup_slot' => $this->slot,
            'collection_at' => $this->collection_at,
            'carrier' => $this->carrier,
            'booked' => $this->isPickup() ? null : $this->delivery?->external_id !== null,
            'placed_at' => $this->created_at,
            $this->mergeWhen($seesAmounts, fn (): array => [
                'subtotal_cents' => $this->subtotal_cents,
                'deposit_cents' => $this->deposit_cents,
                'delivery_cents' => $this->delivery_cents,
                'total_cents' => $this->total_cents,
                'payment_status' => $this->payment_status,
            ]),
            $this->mergeWhen($this->relationLoaded('events'), fn (): array => $this->details($seesAmounts)),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function details(bool $seesAmounts): array
    {
        $delivery = $this->delivery;

        return [
            'email' => $this->email,
            'phone' => $this->phone,
            'address' => $this->isPickup() ? null : [
                'street' => $this->street,
                'postal_code' => $this->postal_code,
                'city' => $this->city,
            ],
            'note' => $this->note,
            'items' => $this->items->map(fn (OrderItem $item): array => [
                'name' => $item->name,
                'format' => $item->format,
                'sku' => $item->product?->sku,
                'storage' => $item->product?->storage,
                'quantity' => $item->quantity,
                'image_url' => $item->product?->images->first()?->thumbnailUrl(),
                ...($seesAmounts ? ['unit_price_cents' => $item->unit_price_cents] : []),
            ]),
            'timeline' => $this->events->map(fn (OrderEvent $event): array => [
                'status' => $event->status,
                'at' => $event->created_at,
                'note' => $event->note,
            ]),
            'next_statuses' => array_values(array_filter(
                $this->status->nextForStaff($this->isPickup()),
                fn (OrderStatus $status): bool => $status !== OrderStatus::Cancelled || Gate::allows(Permission::ManageOrders->value),
            )),
            'delivery' => $delivery ? [
                'booked_at' => $delivery->booked_at,
                'tracking_number' => $delivery->external_id,
                'tracking_url' => $delivery->tracking_url,
                'label_url' => $delivery->label_path ? route('admin.orders.label', $this->number) : null,
            ] : null,
            'delivery_proof' => $delivery?->proof_path ? [
                'type' => $delivery->proof_type,
                'url' => route('admin.orders.proof', $this->number),
                'signer_name' => $delivery->signer_name,
                'age_verified' => $delivery->age_verified,
                'at' => $delivery->delivered_at,
            ] : null,
            'feedback' => $this->feedback?->only(['rating', 'issue', 'comment', 'created_at']),
        ];
    }
}
