<?php

namespace App\Console\Commands;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Services\Orders\OrderWorkflow;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('orders:cancel-unpaid')]
#[Description('Annule les commandes jamais payées et remet leur stock en vente')]
class CancelUnpaidOrders extends Command
{
    /**
     * Waits a little longer than the payment page stays open, so a last-minute payment still counts.
     */
    public function handle(OrderWorkflow $workflow): int
    {
        Order::where('status', OrderStatus::PendingPayment)
            ->where('created_at', '<', now()->subMinutes(config('shop.unpaid_order_minutes') + 15))
            ->eachById(fn (Order $order) => $workflow->cancelUnpaid($order));

        return self::SUCCESS;
    }
}
