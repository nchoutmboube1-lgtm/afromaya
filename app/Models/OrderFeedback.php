<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Unguarded;
use Illuminate\Database\Eloquent\Model;

#[Unguarded]
class OrderFeedback extends Model
{
    protected $table = 'order_feedback';
}
