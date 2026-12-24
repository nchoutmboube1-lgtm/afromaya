<?php

namespace App\Services\Shipping;

use App\Models\Delivery;
use App\Models\Order;
use Carbon\CarbonImmutable;

/**
 * Everything the shop needs from a delivery company. To add one, implement this
 * interface and register it in CarrierRegistry.
 */
interface Carrier
{
    /**
     * Price in cents, or an exception when this parcel cannot go to this address.
     *
     * @throws CarrierException
     */
    public function quote(Address $to, Parcel $parcel, CarbonImmutable $collectionAt): int;

    /**
     * @throws CarrierException
     */
    public function book(Order $order, Parcel $parcel): Booking;

    /**
     * @throws CarrierException
     */
    public function cancel(Delivery $delivery): void;
}
