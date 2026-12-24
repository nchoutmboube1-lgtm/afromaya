<?php

namespace App\Services\Shipping;

use App\Models\Delivery;
use App\Models\Order;
use Carbon\CarbonImmutable;
use Illuminate\Support\Str;

/**
 * Same limits as the real carrier, without any account or network call.
 */
class SimulatedCarrier implements Carrier
{
    public function __construct(private readonly string $code) {}

    public function quote(Address $to, Parcel $parcel, CarbonImmutable $collectionAt): int
    {
        if ($this->code === 'dhl') {
            return DhlCarrier::rate($parcel);
        }

        UberDirectCarrier::checkLimits($parcel);

        if ($to->postalCode < '10115' || $to->postalCode > '14199') {
            throw new CarrierException('out_of_area');
        }

        return config('delivery.uber_direct.simulated_fee_cents');
    }

    public function book(Order $order, Parcel $parcel): Booking
    {
        return new Booking('SIM-'.Str::upper(Str::random(10)), costCents: $order->delivery_cents);
    }

    public function cancel(Delivery $delivery): void {}
}
