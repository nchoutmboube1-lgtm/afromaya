<?php

namespace App\Http\Resources\Admin;

use App\Models\Product;
use App\Models\ProductImage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Product
 */
class AdminProductResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...$this->only([
                'id', 'slug', 'sku', 'format', 'category_id', 'price_cents', 'regular_price_cents', 'deposit_cents',
                'content_amount', 'content_unit', 'producer', 'origin', 'alcohol_percent', 'weight_g', 'length_mm',
                'width_mm', 'height_mm', 'storage', 'contains_alcohol', 'min_age', 'stock', 'low_stock_threshold', 'available',
                'published', 'updated_at',
            ]),
            'name' => self::texts($this->name),
            'description' => self::texts($this->description),
            'ingredients' => self::texts($this->ingredients),
            'allergens' => self::texts($this->allergens),
            'storage_instructions' => self::texts($this->storage_instructions),
            'category_name' => $this->category ? self::texts($this->category->name) : null,
            'images' => $this->images->map(fn (ProductImage $image): array => [
                'id' => $image->id,
                'url' => $image->url(),
                'thumbnail_url' => $image->thumbnailUrl(),
                'alt' => $image->alt,
                'position' => $image->position,
            ]),
        ];
    }

    /**
     * Always one entry per language, so that forms need no special case.
     *
     * @param  array<string, ?string>|null  $texts
     * @return array<string, ?string>
     */
    public static function texts(?array $texts): array
    {
        return collect(config('shop.locales'))->mapWithKeys(fn (string $locale): array => [$locale => $texts[$locale] ?? null])->all();
    }
}
