<?php

namespace App\Services\Shipping;

use Illuminate\Support\Facades\Log;

class DeliveryPlanner
{
    public function __construct(
        private readonly CarrierRegistry $carriers,
        private readonly CollectionCalendar $calendar,
    ) {}

    /**
     * @return list<string>
     */
    public static function codes(): array
    {
        return array_keys(config('delivery.options'));
    }

    /**
     * All options, priced as far as the parcel and the address allow.
     *
     * @return list<DeliveryOption>
     */
    public function options(?Parcel $parcel = null, ?Address $address = null): array
    {
        return array_map(fn (string $code): DeliveryOption => $this->option($code, $parcel, $address), self::codes());
    }

    public function option(string $code, ?Parcel $parcel = null, ?Address $address = null): DeliveryOption
    {
        $config = config("delivery.options.{$code}");

        if ($config['carrier'] === null) {
            return new DeliveryOption($code, null, null, null, 0);
        }

        $collectionAt = $this->calendar->next($config['collection'], $config['cutoff']);
        $price = $reason = null;

        try {
            if ($parcel?->needsCooling && $config['carrier'] === 'dhl') {
                throw new CarrierException('needs_cooling');
            }

            if ($parcel && $address) {
                $price = $this->carriers->get($config['carrier'])->quote($address, $parcel, $collectionAt);
            }
        } catch (CarrierException $exception) {
            $reason = $exception->reason;

            if ($reason === 'unavailable') {
                Log::warning('Carrier quote failed', ['option' => $code, 'error' => $exception->getMessage()]);
            }
        }

        return new DeliveryOption($code, $config['carrier'], $config['slot'], $collectionAt, $price, $reason);
    }
}
