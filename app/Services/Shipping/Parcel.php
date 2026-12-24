<?php

namespace App\Services\Shipping;

final readonly class Parcel
{
    public function __construct(
        public int $weightGrams,
        public int $longestSideMm,
        public ?int $minAge = null,
        public bool $needsCooling = false,
    ) {}
}
