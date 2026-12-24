<?php

namespace App\Services\Shipping;

use Carbon\CarbonImmutable;

class CollectionCalendar
{
    /**
     * Next time the carrier comes to the shop, in UTC.
     */
    public function next(string $collection, string $cutoff): CarbonImmutable
    {
        $now = CarbonImmutable::now(config('shop.timezone'));
        $day = $now->lessThan($now->setTimeFromTimeString($cutoff)) ? $now : $now->addDay();

        while ($day->isSunday() || in_array($day->toDateString(), config('shop.closed_dates'), true)) {
            $day = $day->addDay();
        }

        return $day->setTimeFromTimeString($collection)->utc();
    }
}
