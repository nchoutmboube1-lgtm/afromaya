<?php

namespace App\Http\Requests;

use App\Models\Product;
use App\Services\Shipping\DeliveryPlanner;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class QuoteRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1', 'max:95'],
            'items.*.product_slug' => ['required', 'string', 'max:255'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:'.Product::MAX_PER_ORDER],
            'delivery_option' => ['nullable', Rule::in(DeliveryPlanner::codes())],
            ...self::addressRules('nullable'),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected static function addressRules(string $presence): array
    {
        return [
            'address' => [$presence, 'array'],
            'address.street' => ['required_with:address', 'string', 'max:50'],
            'address.postal_code' => ['required_with:address', 'string', 'regex:/^\d{5}$/'],
            'address.city' => ['required_with:address', 'string', 'max:40'],
        ];
    }
}
