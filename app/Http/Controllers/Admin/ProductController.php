<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\ProductRequest;
use App\Http\Resources\Admin\AdminProductResource;
use App\Models\Product;
use App\Models\ProductImage;
use App\Services\ImageStore;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    private const array ISSUES = ['no_price', 'out_of_stock', 'no_category', 'no_weight', 'no_translation', 'no_min_age'];

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer'],
            'issue' => ['nullable', Rule::in(self::ISSUES)],
            'min_age' => ['nullable', 'in:none,16,18'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        return AdminProductResource::collection(
            Product::query()->with(['category', 'images'])
                ->when($filters['q'] ?? null, fn (Builder $query, string $terms) => $query->search($terms))
                ->when($filters['category_id'] ?? null, fn (Builder $query, string $id) => $query->where('category_id', $id))
                ->when($filters['issue'] ?? null, fn (Builder $query, string $issue) => $this->withIssue($query, $issue))
                ->when($filters['min_age'] ?? null, fn (Builder $query, string $age) => $query->where('min_age', $age === 'none' ? null : (int) $age))
                ->orderBy('search_text')->orderBy('id')
                ->paginate($filters['per_page'] ?? 25)->withQueryString(),
        );
    }

    public function issues(): JsonResponse
    {
        return response()->json([
            'data' => collect(self::ISSUES)->mapWithKeys(fn (string $issue): array => [
                $issue => $this->withIssue(Product::query(), $issue)->count(),
            ]),
        ]);
    }

    public function show(Product $product): AdminProductResource
    {
        return $this->present($product);
    }

    public function store(ProductRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['slug'] ??= $this->newSlug($data['name']);

        return $this->present(Product::create($data))->response()->setStatusCode(201);
    }

    public function update(ProductRequest $request, Product $product): AdminProductResource
    {
        $product->update($request->validated());

        return $this->present($product);
    }

    public function destroy(Product $product): Response
    {
        $product->delete();

        return response()->noContent();
    }

    public function addImage(Request $request, Product $product, ImageStore $store): AdminProductResource
    {
        $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240', 'dimensions:max_width=8000,max_height=8000'],
            'alt' => ['nullable', 'string', 'max:255'],
        ]);

        $product->images()->create([
            'path' => $store->store($request->file('image')->getRealPath(), 'products'),
            'alt' => $request->input('alt'),
            'position' => ($product->images()->max('position') ?? -1) + 1,
        ]);

        return $this->present($product);
    }

    public function orderImages(Request $request, Product $product): AdminProductResource
    {
        $ids = $request->validate(['ids' => ['required', 'array'], 'ids.*' => ['integer']])['ids'];

        foreach ($ids as $position => $id) {
            $product->images()->whereKey($id)->update(['position' => $position]);
        }

        return $this->present($product);
    }

    public function removeImage(Product $product, ProductImage $image, ImageStore $store): AdminProductResource
    {
        $image->delete();
        $store->delete($image->path);

        return $this->present($product);
    }

    private function present(Product $product): AdminProductResource
    {
        return new AdminProductResource($product->refresh()->load(['category', 'images']));
    }

    /**
     * @param  Builder<Product>  $query
     * @return Builder<Product>
     */
    private function withIssue(Builder $query, string $issue): Builder
    {
        return match ($issue) {
            'no_price' => $query->whereNull('price_cents'),
            'out_of_stock' => $query->outOfStock(),
            'no_category' => $query->whereNull('category_id'),
            'no_weight' => $query->whereNull('weight_g'),
            'no_translation' => $query->missingTranslation(),
            'no_min_age' => $query->missingMinAge(),
        };
    }

    /**
     * @param  array<string, ?string>  $name
     */
    private function newSlug(array $name): string
    {
        $base = Str::slug(collect($name)->first(fn (?string $text): bool => filled($text))) ?: 'produkt';
        $slug = $base;

        for ($i = 2; Product::withTrashed()->where('slug', $slug)->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }
}
