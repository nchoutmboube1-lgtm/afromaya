<?php

namespace App\Services\Orders;

use App\Services\Shipping\DeliveryOption;
use App\Services\Shipping\Parcel;
use Illuminate\Support\Collection;

final readonly class CartQuote
{
    /**
     * @param  Collection<int, CartLine>  $lines
     * @param  list<DeliveryOption>  $options
     * @param  list<array{product_slug: ?string, message: string}>  $problems
     */
    public function __construct(
        public Collection $lines,
        public Parcel $parcel,
        public array $options,
        public ?DeliveryOption $selected,
        public array $problems,
    ) {}

    public function subtotalCents(): int
    {
        return $this->lines->sum(fn (CartLine $line): int => $line->totalCents());
    }

    public function depositCents(): int
    {
        return $this->lines->sum(fn (CartLine $line): int => $line->depositCents());
    }

    public function totalCents(): int
    {
        return $this->subtotalCents() + $this->depositCents() + ($this->selected->priceCents ?? 0);
    }
}
