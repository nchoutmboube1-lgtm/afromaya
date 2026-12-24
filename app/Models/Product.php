<?php

namespace App\Models;

use App\Enums\Storage;
use App\Models\Concerns\HasTranslations;
use Database\Factories\ProductFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

#[Fillable([
    'source_id', 'category_id', 'slug', 'sku', 'name', 'description', 'format', 'price_cents', 'regular_price_cents',
    'deposit_cents', 'content_amount', 'content_unit', 'ingredients', 'allergens',
    'storage_instructions', 'producer', 'origin', 'alcohol_percent', 'weight_g', 'length_mm', 'width_mm', 'height_mm', 'storage',
    'contains_alcohol', 'min_age', 'stock', 'low_stock_threshold', 'available', 'published',
])]
class Product extends Model
{
    /** @use HasFactory<ProductFactory> */
    use HasFactory, HasTranslations, SoftDeletes;

    public const int MAX_PER_ORDER = 99;

    /** Asked for alcoholic drinks unless staff set 16. */
    public const int DEFAULT_ALCOHOL_AGE = 18;

    /** @var array<string, mixed> */
    protected $attributes = ['storage' => 'ambient', 'available' => true, 'published' => true];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'name' => 'json:unicode',
            'description' => 'json:unicode',
            'ingredients' => 'json:unicode',
            'allergens' => 'json:unicode',
            'storage_instructions' => 'json:unicode',
            'alcohol_percent' => 'float',
            'storage' => Storage::class,
            'contains_alcohol' => 'boolean',
            'available' => 'boolean',
            'published' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (self $product): void {
            if ($product->contains_alcohol) {
                $product->min_age ??= self::DEFAULT_ALCOHOL_AGE;
            }

            $product->search_text = self::normalise(implode(' ', [...array_values($product->name), $product->sku, $product->format]));
        });
    }

    private static function normalise(string $text): string
    {
        return Str::lower(Str::ascii($text));
    }

    /**
     * @return BelongsTo<Category, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /**
     * @return HasMany<ProductImage, $this>
     */
    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('position')->orderBy('id');
    }

    /**
     * @param  Builder<self>  $query
     */
    public function scopeSearch(Builder $query, string $terms): void
    {
        foreach (preg_split('/\s+/', self::normalise($terms), -1, PREG_SPLIT_NO_EMPTY) as $term) {
            $query->where('search_text', 'like', '%'.addcslashes($term, '%_\\').'%');
        }
    }

    /**
     * Products a customer can see: published, with a price, and with a minimum age if they contain alcohol.
     *
     * @param  Builder<self>  $query
     */
    public function scopeForSale(Builder $query): void
    {
        $query->where('published', true)->whereNotNull('price_cents')
            ->where(fn (Builder $q) => $q->where('contains_alcohol', false)->orWhereNotNull('min_age'));
    }

    /**
     * @param  Builder<self>  $query
     */
    public function scopeOutOfStock(Builder $query): void
    {
        $query->where(fn (Builder $q) => $q->where('stock', 0)->orWhere('available', false));
    }

    /**
     * Alcoholic drinks held back from sale until someone sets their minimum age.
     *
     * @param  Builder<self>  $query
     */
    public function scopeMissingMinAge(Builder $query): void
    {
        $query->where('contains_alcohol', true)->whereNull('min_age');
    }

    /**
     * @param  Builder<self>  $query
     */
    public function scopeMissingTranslation(Builder $query): void
    {
        $query->where(function (Builder $q): void {
            foreach (config('shop.locales') as $locale) {
                $q->orWhereNull("name->{$locale}");
            }
        });
    }

    public function maxQuantity(): int
    {
        if (! $this->available || $this->price_cents === null) {
            return 0;
        }

        return min($this->stock ?? self::MAX_PER_ORDER, self::MAX_PER_ORDER);
    }

    public function shippingWeight(): int
    {
        return $this->weight_g ?? config('delivery.default_item_weight_g');
    }

    /**
     * Price per kilogram or litre, which German law asks for next to the price.
     */
    public function unitPriceLabel(): ?string
    {
        if (! $this->price_cents || ! $this->content_amount || ! $this->content_unit) {
            return null;
        }

        $cents = (int) round($this->price_cents * 1000 / $this->content_amount);
        $amount = app()->getLocale() === 'en'
            ? '€'.number_format($cents / 100, 2)
            : number_format($cents / 100, 2, ',', app()->getLocale() === 'fr' ? ' ' : '.').' €';

        return $amount.'/'.($this->content_unit === 'g' ? 'kg' : 'l');
    }
}
