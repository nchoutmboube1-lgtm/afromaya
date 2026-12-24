<?php

namespace App\Http\Requests;

use App\Enums\Storage;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProductRequest extends FormRequest
{
    /**
     * An update may send only the fields that change.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $product = $this->route('product');
        $required = $product ? 'sometimes' : 'required';
        $cents = ['nullable', 'integer', 'min:0', 'max:10000000'];
        $size = ['nullable', 'integer', 'min:1', 'max:100000'];

        return [
            'name' => [$required, 'array:'.implode(',', config('shop.locales')), function (string $attribute, mixed $value, callable $fail): void {
                if (! is_array($value) || array_filter($value, filled(...)) === []) {
                    $fail(__('validation.required', ['attribute' => $attribute]));
                }
            }],
            'name.*' => ['nullable', 'string', 'max:255'],
            ...$this->texts('description', 10000),
            ...$this->texts('ingredients', 5000),
            ...$this->texts('allergens', 2000),
            ...$this->texts('storage_instructions', 2000),
            'slug' => ['sometimes', 'string', 'alpha_dash:ascii', 'max:255', Rule::unique('products')->ignore($product)],
            'sku' => ['nullable', 'string', 'max:100', Rule::unique('products')->ignore($product)],
            'format' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'price_cents' => ['nullable', 'integer', 'min:1', 'max:10000000'],
            'regular_price_cents' => $cents,
            'deposit_cents' => $cents,
            'content_amount' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'content_unit' => ['nullable', 'in:g,ml'],
            'producer' => ['nullable', 'string', 'max:255'],
            'origin' => ['nullable', 'string', 'max:255'],
            'alcohol_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'weight_g' => $size,
            'length_mm' => $size,
            'width_mm' => $size,
            'height_mm' => $size,
            'storage' => ['sometimes', Rule::enum(Storage::class)],
            'contains_alcohol' => ['sometimes', 'boolean'],
            'min_age' => ['nullable', 'in:16,18'],
            'stock' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'low_stock_threshold' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'available' => ['sometimes', 'boolean'],
            'published' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function texts(string $field, int $max): array
    {
        return [
            $field => ['nullable', 'array:'.implode(',', config('shop.locales'))],
            "{$field}.*" => ['nullable', 'string', "max:{$max}"],
        ];
    }
}
