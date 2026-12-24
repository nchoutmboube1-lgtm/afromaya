<?php

namespace App\Models;

use App\Enums\OrderStatus;
use Illuminate\Database\Eloquent\Attributes\Unguarded;
use Illuminate\Database\Eloquent\Model;

#[Unguarded]
class OrderEvent extends Model
{
    public const UPDATED_AT = null;

    protected $table = 'order_events';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['status' => OrderStatus::class];
    }
}
