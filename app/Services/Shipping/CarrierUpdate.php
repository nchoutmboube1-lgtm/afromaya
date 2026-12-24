<?php

namespace App\Services\Shipping;

use App\Enums\OrderStatus;

final readonly class CarrierUpdate
{
    public function __construct(
        public string $externalId,
        public ?OrderStatus $status,
        public ?string $note = null,
        public ?string $proofType = null,
        public ?string $proofUrl = null,
        public ?string $signerName = null,
        public ?bool $ageVerified = null,
    ) {}
}
