<?php

namespace App\Services\Payments;

final readonly class PaymentPage
{
    public function __construct(
        public string $url,
        public string $reference,
    ) {}
}
