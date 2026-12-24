<?php

namespace App\Console\Commands;

use App\Models\Category;
use App\Models\Product;
use App\Services\ImageStore;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

#[Signature('catalogue:import {folder : Dossier contenant products.json, categories.json et images/} {--force : Remplace aussi les fiches déjà importées}')]
#[Description('Importe les catégories, les produits et les photos de l’ancien site')]
class ImportCatalogue extends Command
{
    /** The old site is written in French. */
    private const string SOURCE_LOCALE = 'fr';

    /** Categories of the old site whose products must not travel at room temperature. */
    private const array COOLED_CATEGORIES = ['produits-surgeles' => 'frozen', 'produits-frais' => 'fresh'];

    /** Shrimps without a category and Banku filed under dry goods, by source id: their labels ask for cooling. */
    private const array COOLED_PRODUCTS = [2059 => 'frozen', 2047 => 'fresh'];

    /**
     * Drinks of the old site with alcohol, by source id, and the percentage where its text gives one. The palm drink
     * (2224) does not say whether it contains any, so it counts as alcohol too.
     */
    private const array ALCOHOL_PERCENT = [
        2416 => null, 2411 => null, 2242 => null, 2239 => null, 2236 => null, 2233 => null, 2230 => 5.2, 2227 => 7.5,
        2224 => null, 2221 => null, 1774 => 30.0, 1750 => 40.0, 1741 => null, 1737 => null,
    ];

    /** @var array{categories: array<int, array<string, array<string, string>>>, products: array<int, array<string, array<string, string>>>} */
    private array $translations;

    private string $folder;

    public function __construct(private readonly ImageStore $images)
    {
        parent::__construct();
    }

    /**
     * Can be run again: products already imported are left alone, so work done in the dashboard is kept.
     */
    public function handle(): int
    {
        $this->folder = rtrim($this->argument('folder'), '/\\');

        if (! File::exists("{$this->folder}/products.json")) {
            $this->error("products.json est introuvable dans {$this->folder}");

            return self::FAILURE;
        }

        $this->translations = File::json(database_path('data/catalogue-translations.json'));

        foreach (File::json("{$this->folder}/categories.json") as $position => $row) {
            $this->importCategory($row, $position);
        }

        $categories = Category::whereNotNull('source_id')->orderBy('position')->get();

        $this->withProgressBar(File::json("{$this->folder}/products.json"), function (array $row) use ($categories): void {
            foreach ($this->withoutVariants($row) as $product) {
                $this->importProduct($product, $categories->first(
                    fn (Category $category): bool => in_array($category->source_id, $product['category_source_ids']),
                ));
            }
        });

        $this->newLine(2);
        $this->info(Product::count().' produits et '.Category::count().' catégories en base.');
        $this->line('Sans prix : '.Product::whereNull('price_cents')->count().', sans catégorie : '.Product::whereNull('category_id')->count());

        return self::SUCCESS;
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function importCategory(array $row, int $position): void
    {
        $category = Category::firstOrNew(['source_id' => $row['source_id']]);

        if ($row['slug'] === 'uncategorized' || ($category->exists && ! $this->option('force'))) {
            return;
        }

        $translations = $this->translations['categories'][$row['source_id']] ?? [];
        $previous = $category->image_path;
        $category->fill([
            'slug' => $category->slug ?? $row['slug'],
            'name' => $this->text($row['name'], $translations['name'] ?? []),
            'description' => $this->text($row['description'], $translations['description'] ?? []),
            'position' => $position,
            'image_path' => $row['image'] ? $this->storeImage($row['image'], 'categories') : $previous,
        ])->save();

        if ($previous !== $category->image_path) {
            $this->images->delete($previous);
        }
    }

    /**
     * Each flavour becomes a product of its own.
     *
     * @param  array<string, mixed>  $row
     * @return list<array<string, mixed>>
     */
    private function withoutVariants(array $row): array
    {
        if (empty($row['variants'])) {
            return [$row];
        }

        return array_map(function (array $variant) use ($row): array {
            $label = implode(', ', array_column($variant['attributes'], 'value'));

            return [
                ...$row,
                ...$variant,
                'name' => "{$row['name']} – {$label}",
                'slug' => $row['slug'].'-'.Str::slug($label),
                'images' => array_map(fn (string $file): array => ['file' => $file, 'alt' => ''], $variant['images']),
            ];
        }, $row['variants']);
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function importProduct(array $row, ?Category $category): void
    {
        $product = Product::withTrashed()->firstOrNew(['source_id' => $row['source_id']]);

        if ($product->exists && ! $this->option('force')) {
            return;
        }

        $descriptions = array_unique(array_filter([$this->plain($row['short_description']), $this->plain($row['description'])]));

        $translations = $this->translations['products'][$row['source_id']] ?? [];

        $product->fill([
            'slug' => $product->slug ?? $this->slug($row),
            'category_id' => $category?->id,
            'storage' => self::COOLED_PRODUCTS[$row['source_id']] ?? self::COOLED_CATEGORIES[$category?->slug] ?? 'ambient',
            'name' => $this->text($row['name'], $translations['name'] ?? []),
            'description' => $this->text(implode("\n\n", $descriptions), $translations['description'] ?? []),
            'price_cents' => $row['price_cents'] ?: null,
            'contains_alcohol' => array_key_exists($row['source_id'], self::ALCOHOL_PERCENT),
            'alcohol_percent' => self::ALCOHOL_PERCENT[$row['source_id']] ?? null,
            'regular_price_cents' => $row['sale_price_cents'] ? $row['regular_price_cents'] : null,
            'available' => $row['in_stock'],
            'published' => $row['published'],
        ])->save();

        $previous = $product->images()->get();

        foreach (array_values($row['images']) as $position => $image) {
            if ($path = $this->storeImage($image['file'], 'products')) {
                $product->images()->create(['path' => $path, 'alt' => $image['alt'] ?: null, 'position' => $position]);
            }
        }

        foreach ($previous as $image) {
            $image->delete();
            $this->images->delete($image->path);
        }
    }

    private function storeImage(string $file, string $folder): ?string
    {
        if (str_contains($file, '..') || ! File::exists("{$this->folder}/{$file}")) {
            $this->warn("Photo absente : {$file}");

            return null;
        }

        return $this->images->store("{$this->folder}/{$file}", $folder);
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function slug(array $row): string
    {
        $slug = Str::slug(rawurldecode($row['slug'])) ?: "produkt-{$row['source_id']}";

        return Product::withTrashed()->where('slug', $slug)->exists() ? "{$slug}-{$row['source_id']}" : $slug;
    }

    /**
     * The original text with its translations.
     *
     * @param  array<string, string>  $translations
     * @return array<string, string>|null
     */
    private function text(?string $html, array $translations): ?array
    {
        $text = $this->plain($html);

        return $text === '' ? null : [self::SOURCE_LOCALE => $text, ...$translations];
    }

    /**
     * WordPress HTML as plain text, with one line per paragraph or list item.
     */
    private function plain(?string $html): string
    {
        $text = preg_replace('#<(script|style)\b.*?</\1>#is', '', (string) $html);
        $text = preg_replace('#<li\b[^>]*>#i', "\n– ", $text);
        $text = preg_replace('#<br\s*/?>|</(p|div|h[1-6]|ul|ol|tr)>#i', "\n", $text);
        $text = html_entity_decode(strip_tags($text), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = preg_replace('/[^\S\n]+/u', ' ', $text);

        // Leftovers of the tool the old texts were written with: "[cite : photo.jpg]" and "$250$ g".
        $text = preg_replace('/\s*\[cite\s?:[^\]]*\]/u', '', $text);
        $text = preg_replace('/\s*\([^()\n]*\.(?:jpe?g|png)\)/i', '', $text);
        $text = str_replace(['\%', '^\circ'], ['%', ' °'], $text);
        $text = preg_replace('/\\\\text\{([^}]*)\}/', '$1', $text);
        $text = preg_replace('/\$([^$\n]{1,30})\$/', '$1', $text);
        $text = preg_replace('/ *\n */', "\n", $text);
        $text = preg_replace('/^–\n+/mu', '– ', $text);
        $text = preg_replace('/\n+(?=– )/u', "\n", $text);

        return trim(preg_replace('/\n{3,}/', "\n\n", $text));
    }
}
