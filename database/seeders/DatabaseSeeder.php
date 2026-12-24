<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * A few made-up products, to try the shop before the real catalogue is imported.
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        Category::factory(3)->has(Product::factory(6))->create();
    }
}
