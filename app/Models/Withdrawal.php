<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Unguarded;
use Illuminate\Database\Eloquent\Model;

/**
 * Electronic withdrawal from the contract (§ 356a BGB), possible without an account.
 */
#[Unguarded]
class Withdrawal extends Model {}
