<?php

namespace Database\Factories;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Order>
 */
class OrderFactory extends Factory
{
    /**
     * A paid order that leaves tomorrow morning with Uber Direct.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'number' => 'AM-'.Str::upper(Str::random(7)),
            'tracking_token' => Str::random(48),
            'status' => OrderStatus::Received,
            'payment_status' => PaymentStatus::Paid,
            'paid_at' => now(),
            'locale' => 'de',
            'customer_name' => fake()->name(),
            'email' => fake()->safeEmail(),
            'phone' => '030 1234567',
            'street' => 'Karl-Marx-Allee 1',
            'postal_code' => '10178',
            'city' => 'Berlin',
            'delivery_option' => 'uber_morning',
            'carrier' => 'uber_direct',
            'slot' => 'morning',
            'collection_at' => now()->addDay(),
            'subtotal_cents' => 1000,
            'delivery_cents' => 790,
            'total_cents' => 1790,
        ];
    }

    public function pickup(): static
    {
        return $this->state([
            'delivery_option' => 'pickup', 'carrier' => null, 'slot' => null, 'collection_at' => null,
            'street' => null, 'postal_code' => null, 'city' => null, 'delivery_cents' => 0, 'total_cents' => 1000,
        ]);
    }

    public function unpaid(): static
    {
        return $this->state([
            'status' => OrderStatus::PendingPayment, 'payment_status' => PaymentStatus::Pending, 'paid_at' => null,
        ]);
    }
}
