<?php

namespace Database\Factories;

use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Product>
 */
class ProductFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->unique()->words(3, true);

        return [
            'slug' => str($name)->slug(),
            'name' => ['de' => $name, 'fr' => $name, 'en' => $name],
            'price_cents' => fake()->numberBetween(100, 3000),
            'weight_g' => 500,
        ];
    }

    public function frozen(): static
    {
        return $this->state(['storage' => 'frozen']);
    }

    public function alcohol(int $minAge = 16): static
    {
        return $this->state(['min_age' => $minAge]);
    }
}
