<?php

namespace App\Services\Shipping;

use InvalidArgumentException;

class CarrierRegistry
{
    public function get(string $code): Carrier
    {
        if (config('delivery.mode') !== 'live') {
            return new SimulatedCarrier($code);
        }

        return match ($code) {
            'uber_direct' => new UberDirectCarrier,
            'dhl' => new DhlCarrier,
            default => throw new InvalidArgumentException("Unknown carrier [{$code}]."),
        };
    }
}
