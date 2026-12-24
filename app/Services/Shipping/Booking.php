<?php

namespace App\Services\Shipping;

final readonly class Booking
{
    public function __construct(
        public string $externalId,
        public ?string $trackingUrl = null,
        public ?int $costCents = null,
        public ?string $labelPdf = null,
    ) {}
}
