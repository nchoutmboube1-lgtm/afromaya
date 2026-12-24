<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('number', 20)->unique();
            $table->string('tracking_token', 64);
            $table->uuid('client_reference')->nullable()->unique();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('status', 20)->index();
            $table->string('locale', 5);
            $table->string('customer_name');
            $table->string('email');
            $table->string('phone', 40);
            $table->string('street')->nullable();
            $table->string('postal_code', 10)->nullable();
            $table->string('city')->nullable();
            $table->text('note')->nullable();
            $table->string('delivery_option', 30);
            $table->string('carrier', 30)->nullable();
            $table->string('slot', 10)->nullable();
            $table->timestamp('collection_at')->nullable()->index();
            $table->unsignedInteger('subtotal_cents');
            $table->unsignedInteger('deposit_cents')->default(0);
            $table->unsignedInteger('delivery_cents');
            $table->unsignedInteger('total_cents');
            $table->unsignedTinyInteger('min_age')->nullable();
            $table->boolean('needs_cooling')->default(false);
            $table->string('payment_status', 20);
            $table->string('payment_reference')->nullable()->index();
            $table->string('payment_intent')->nullable();
            $table->text('payment_url')->nullable();
            $table->timestamp('paid_at')->nullable()->index();
            $table->timestamps();
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('format')->nullable();
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('unit_price_cents');
            $table->unsignedInteger('unit_deposit_cents')->default(0);
            $table->unsignedInteger('weight_g');
            $table->boolean('stock_taken')->default(false);
            $table->timestamps();
        });

        Schema::create('order_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('status', 20);
            $table->string('note')->nullable();
            $table->timestamp('created_at');
        });

        Schema::create('deliveries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('carrier', 30);
            $table->string('external_id')->nullable()->index();
            $table->text('tracking_url')->nullable();
            $table->string('label_path')->nullable();
            $table->unsignedInteger('cost_cents')->nullable();
            $table->string('proof_type', 20)->nullable();
            $table->string('proof_path')->nullable();
            $table->string('signer_name')->nullable();
            $table->boolean('age_verified')->nullable();
            $table->timestamp('booked_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamps();
        });

        Schema::create('order_feedback', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('rating');
            $table->string('issue')->nullable();
            $table->text('comment')->nullable();
            $table->timestamps();
        });

        Schema::create('withdrawals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->string('order_number', 40);
            $table->string('name');
            $table->string('email');
            $table->text('comment')->nullable();
            $table->string('locale', 5);
            $table->timestamps();
        });

        Schema::create('sales_goals', function (Blueprint $table) {
            $table->id();
            $table->string('period', 10)->unique();
            $table->unsignedInteger('goal_cents');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sales_goals');
        Schema::dropIfExists('withdrawals');
        Schema::dropIfExists('order_feedback');
        Schema::dropIfExists('deliveries');
        Schema::dropIfExists('order_events');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
    }
};
