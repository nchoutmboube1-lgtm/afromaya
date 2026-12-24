<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('source_id')->nullable()->unique()->comment('WooCommerce id');
            $table->foreignId('parent_id')->nullable()->constrained('categories')->nullOnDelete();
            $table->string('slug')->unique();
            $table->json('name');
            $table->json('description')->nullable();
            $table->string('image_path')->nullable();
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('source_id')->nullable()->unique()->comment('WooCommerce id');
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('slug')->unique();
            $table->string('sku')->nullable()->unique();
            $table->json('name');
            $table->json('description')->nullable();
            $table->string('format')->nullable()->comment('Shown next to the name, e.g. 500 g');
            $table->unsignedInteger('price_cents')->nullable();
            $table->unsignedInteger('regular_price_cents')->nullable()->comment('Set when on sale');
            $table->unsignedInteger('deposit_cents')->nullable()->comment('Pfand');
            $table->unsignedInteger('content_amount')->nullable()->comment('For the price per kg or litre');
            $table->string('content_unit', 5)->nullable()->comment('g or ml');
            $table->json('ingredients')->nullable();
            $table->json('allergens')->nullable();
            $table->json('storage_instructions')->nullable();
            $table->string('producer')->nullable()->comment('Name and address of the food business');
            $table->string('origin')->nullable();
            $table->decimal('alcohol_percent', 4, 1)->nullable();
            $table->unsignedInteger('weight_g')->nullable();
            $table->unsignedInteger('length_mm')->nullable();
            $table->unsignedInteger('width_mm')->nullable();
            $table->unsignedInteger('height_mm')->nullable();
            $table->string('storage', 10)->default('ambient');
            $table->unsignedTinyInteger('min_age')->nullable();
            $table->unsignedInteger('stock')->nullable()->comment('Null when stock is not counted');
            $table->unsignedInteger('low_stock_threshold')->nullable();
            $table->boolean('available')->default(true)->comment('Manual switch, used when stock is not counted');
            $table->boolean('published')->default(true)->index();
            $table->text('search_text')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('product_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->string('path');
            $table->string('alt')->nullable();
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('product_images');
        Schema::dropIfExists('products');
        Schema::dropIfExists('categories');
    }
};
