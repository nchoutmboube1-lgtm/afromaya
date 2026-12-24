<?php

namespace App\Console\Commands;

use App\Enums\OrderStatus;
use App\Models\Delivery;
use App\Services\Orders\OrderWorkflow;
use App\Services\Shipping\DhlCarrier;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Throwable;

#[Signature('deliveries:refresh')]
#[Description('Demande à DHL où en sont les colis (Uber Direct prévient tout seul)')]
class RefreshDeliveries extends Command
{
    public function handle(DhlCarrier $dhl, OrderWorkflow $workflow): int
    {
        if (config('delivery.mode') !== 'live') {
            return self::SUCCESS;
        }

        Delivery::where('carrier', 'dhl')->whereNotNull('external_id')
            ->whereHas('order', fn ($query) => $query->whereIn('status', [OrderStatus::Prepared, OrderStatus::HandedOver, OrderStatus::OnTheWay]))
            ->eachById(function (Delivery $delivery) use ($dhl, $workflow): void {
                try {
                    if ($update = $dhl->track($delivery)) {
                        $workflow->applyCarrierUpdate('dhl', $update);
                    }
                } catch (Throwable $exception) {
                    report($exception);
                }
            });

        return self::SUCCESS;
    }
}
