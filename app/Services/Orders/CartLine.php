<?php

namespace App\Services\Orders;

use App\Models\Product;

final readonly class CartLine
{
    public function __construct(
        public Product $product,
        public int $quantity,
    ) {}

    public function totalCents(): int
    {
        return ($this->product->price_cents ?? 0) * $this->quantity;
    }

    public function depositCents(): int
    {
        return ($this->product->deposit_cents ?? 0) * $this->quantity;
    }
}
