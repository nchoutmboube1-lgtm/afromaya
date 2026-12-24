<?php

namespace App\Services\Shipping;

use Carbon\CarbonImmutable;

final readonly class DeliveryOption
{
    public function __construct(
        public string $code,
        public ?string $carrier,
        public ?string $slot,
        public ?CarbonImmutable $collectionAt,
        public ?int $priceCents = null,
        public ?string $reason = null,
    ) {}

    public function isPickup(): bool
    {
        return $this->carrier === null;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'code' => $this->code,
            'name' => __("delivery.options.{$this->code}.name"),
            'description' => __("delivery.options.{$this->code}.description"),
            'needs_address' => ! $this->isPickup(),
            'price_cents' => $this->priceCents,
            'available' => $this->reason === null,
            'reason' => $this->reason ? __("delivery.reasons.{$this->reason}") : null,
            'collection_at' => $this->collectionAt?->toIso8601ZuluString(),
        ];
    }
}
