<?php

namespace App\Services\Orders;

use App\Models\Product;
use App\Services\Shipping\Address;
use App\Services\Shipping\DeliveryPlanner;
use App\Services\Shipping\Parcel;

class CartPricer
{
    public function __construct(private readonly DeliveryPlanner $planner) {}

    /**
     * @param  list<array{product_slug: string, quantity: int}>  $items
     */
    public function quote(array $items, ?string $optionCode, ?Address $address, bool $onlySelected = false): CartQuote
    {
        $quantities = [];

        foreach ($items as $item) {
            $quantities[$item['product_slug']] = ($quantities[$item['product_slug']] ?? 0) + $item['quantity'];
        }

        $products = Product::query()->forSale()->with(['category', 'images'])
            ->whereIn('slug', array_map(strval(...), array_keys($quantities)))->get()->keyBy('slug');

        $lines = collect();
        $problems = [];

        foreach ($quantities as $slug => $quantity) {
            $slug = (string) $slug;
            $product = $products->get($slug);

            if (! $product) {
                $problems[] = ['product_slug' => $slug, 'message' => __('shop.product_gone')];

                continue;
            }

            $lines->push(new CartLine($product, $quantity));

            if ($quantity > $product->maxQuantity()) {
                $problems[] = [
                    'product_slug' => $slug,
                    'message' => $product->maxQuantity() === 0
                        ? __('shop.out_of_stock', ['name' => $product->translate('name')])
                        : __('shop.stock_left', ['name' => $product->translate('name'), 'count' => $product->maxQuantity()]),
                ];
            }
        }

        $parcel = $this->parcel($lines->all());

        $options = $onlySelected && $optionCode
            ? [$this->planner->option($optionCode, $parcel, $address)]
            : $this->planner->options($parcel, $address);

        $selected = collect($options)->firstWhere('code', $optionCode);

        if ($selected?->reason) {
            $problems[] = ['product_slug' => null, 'message' => __("delivery.reasons.{$selected->reason}")];
        }

        return new CartQuote($lines, $parcel, $options, $selected, $problems);
    }

    /**
     * @param  list<CartLine>  $lines
     */
    private function parcel(array $lines): Parcel
    {
        $weight = $side = 0;
        $minAge = null;
        $cooling = false;

        foreach ($lines as $line) {
            $product = $line->product;
            $weight += $product->shippingWeight() * $line->quantity;
            $side = max($side, $product->length_mm ?? 0, $product->width_mm ?? 0, $product->height_mm ?? 0);
            $minAge = max($minAge, $product->min_age);
            $cooling = $cooling || $product->storage->needsCooling();
        }

        return new Parcel($weight, $side, $minAge, $cooling);
    }
}
