<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\Delivery;
use App\Models\Order;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Collection;

class DeliveryController extends Controller
{
    public function today(): JsonResponse
    {
        $start = CarbonImmutable::now(config('shop.timezone'))->startOfDay();
        $day = [$start->utc(), $start->endOfDay()->utc()];

        $orders = Order::query()->sold()->where('status', '!=', OrderStatus::Cancelled)
            ->whereBetween('collection_at', $day)->get(['id', 'slot', 'status']);

        $proofs = Delivery::query()->with('order')->whereNotNull('proof_path')->whereBetween('delivered_at', $day)->latest('delivered_at')->get();

        return response()->json(['data' => [
            'morning' => $this->count($orders->where('slot', 'morning')),
            'evening' => $this->count($orders->where('slot', 'evening')),
            'proofs' => $proofs->map(fn (Delivery $delivery): array => [
                'number' => $delivery->order->number,
                'customer_name' => $delivery->order->customer_name,
                'type' => $delivery->proof_type,
                'url' => route('admin.orders.proof', $delivery->order->number),
                'at' => $delivery->delivered_at,
            ]),
        ]]);
    }

    /**
     * @param  Collection<int, Order>  $orders
     * @return array<string, int>
     */
    private function count(Collection $orders): array
    {
        $in = fn (OrderStatus ...$statuses): int => $orders->filter(fn (Order $order): bool => in_array($order->status, $statuses, true))->count();

        return [
            'handed_over' => $in(OrderStatus::HandedOver, OrderStatus::OnTheWay),
            'delivered' => $in(OrderStatus::Delivered),
            'failed' => $in(OrderStatus::DeliveryFailed),
            'waiting' => $in(OrderStatus::Received, OrderStatus::Preparing, OrderStatus::Prepared),
        ];
    }
}
