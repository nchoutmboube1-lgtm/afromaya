<?php

namespace App\Http\Requests;

use App\Services\Shipping\DeliveryPlanner;
use Illuminate\Validation\Rule;

class PlaceOrderRequest extends QuoteRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            ...self::addressRules($this->input('delivery_option') === 'pickup' ? 'nullable' : 'required'),
            'delivery_option' => ['required', Rule::in(DeliveryPlanner::codes())],
            'customer' => ['required', 'array'],
            'customer.name' => ['required', 'string', 'max:50'],
            'customer.email' => ['required', 'email', 'max:80'],
            'customer.phone' => ['required', 'string', 'regex:/^\+?[\d\s\/()-]{6,30}$/'],
            'note' => ['nullable', 'string', 'max:280'],
            'age_confirmed' => ['nullable', 'boolean'],
            'expected_total_cents' => ['nullable', 'integer'],
            'client_reference' => ['nullable', 'uuid'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function orderData(): array
    {
        $data = $this->validated();
        $data['age_confirmed'] = $this->boolean('age_confirmed');

        if (isset($data['expected_total_cents'])) {
            $data['expected_total_cents'] = (int) $data['expected_total_cents'];
        }

        return $data;
    }
}
