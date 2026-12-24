<?php

namespace App\Http\Resources;

use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\OrderItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * What the customer sees of an order.
 *
 * @mixin Order
 */
class OrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'number' => $this->number,
            'status' => $this->status,
            'is_pickup' => $this->isPickup(),
            'placed_at' => $this->created_at,
            'collection_at' => $this->collection_at,
            'delivery_option' => $this->delivery_option,
            'delivery_name' => __("delivery.options.{$this->delivery_option}.name"),
            'subtotal_cents' => $this->subtotal_cents,
            'deposit_cents' => $this->deposit_cents,
            'delivery_cents' => $this->delivery_cents,
            'total_cents' => $this->total_cents,
            'payment_url' => $this->payment_url,
            'carrier_tracking_url' => $this->delivery?->tracking_url,
            'feedback_given' => $this->feedback !== null,
            'items' => $this->items->map(fn (OrderItem $item): array => [
                'name' => $item->name,
                'format' => $item->format,
                'quantity' => $item->quantity,
                'unit_price_cents' => $item->unit_price_cents,
                'unit_deposit_cents' => $item->unit_deposit_cents,
            ]),
            'timeline' => $this->events->map(fn (OrderEvent $event): array => [
                'status' => $event->status,
                'at' => $event->created_at,
            ]),
        ];
    }
}
