<?php

namespace App\Http\Resources;

use App\Models\Product;
use App\Models\ProductImage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Product
 */
class ProductResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $image = $this->images->first();

        return [
            'slug' => $this->slug,
            'name' => $this->translate('name'),
            'format' => $this->format,
            'price_cents' => $this->price_cents,
            'regular_price_cents' => $this->regular_price_cents,
            'deposit_cents' => $this->deposit_cents,
            'unit_price_label' => $this->unitPriceLabel(),
            'in_stock' => $this->maxQuantity() > 0,
            'max_quantity' => $this->maxQuantity(),
            'storage' => $this->storage,
            'min_age' => $this->min_age,
            'image_url' => $image?->url(),
            'thumbnail_url' => $image?->thumbnailUrl(),
            'category' => $this->category ? [
                'slug' => $this->category->slug,
                'name' => $this->category->translate('name'),
            ] : null,
            $this->mergeWhen($request->routeIs('products.show') && $this->relationLoaded('related'), fn (): array => [
                'description' => $this->translate('description'),
                'ingredients' => $this->translate('ingredients'),
                'allergens' => $this->translate('allergens'),
                'storage_instructions' => $this->translate('storage_instructions'),
                'producer' => $this->producer,
                'origin' => $this->origin,
                'alcohol_percent' => $this->alcohol_percent,
                'images' => $this->images->map(fn (ProductImage $image): array => [
                    'url' => $image->url(),
                    'thumbnail_url' => $image->thumbnailUrl(),
                    'alt' => $image->alt ?? $this->translate('name'),
                ]),
                'related' => self::collection($this->getRelation('related')),
            ]),
        ];
    }
}
