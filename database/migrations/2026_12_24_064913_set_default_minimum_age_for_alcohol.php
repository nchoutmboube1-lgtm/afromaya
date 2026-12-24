<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('products')->where('contains_alcohol', true)->whereNull('min_age')->update(['min_age' => 18]);
    }
};
