<?php

namespace App\Services\Shipping;

final readonly class Address
{
    public function __construct(
        public string $street,
        public string $postalCode,
        public string $city,
    ) {}

    /**
     * @param  array{street: string, postal_code: string, city: string}|null  $data
     */
    public static function fromArray(?array $data): ?self
    {
        return $data ? new self($data['street'], $data['postal_code'], $data['city']) : null;
    }
}
