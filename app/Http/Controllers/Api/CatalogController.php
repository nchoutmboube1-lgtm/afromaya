<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CatalogController extends Controller
{
    public function categories(): JsonResponse
    {
        $categories = Category::query()
            ->withCount(['products' => fn ($query) => $query->forSale()])
            ->orderBy('position')->orderBy('id')->get()
            ->filter(fn (Category $category): bool => $category->products_count > 0)
            ->map(fn (Category $category): array => [
                'slug' => $category->slug,
                'name' => $category->translate('name'),
                'products_count' => $category->products_count,
                'image_url' => $category->imageUrl(),
            ]);

        return response()->json(['data' => $categories->values()]);
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'category' => ['nullable', 'string', 'max:255'],
            'q' => ['nullable', 'string', 'max:100'],
            'on_sale' => ['nullable', 'boolean'],
            'sort' => ['nullable', 'in:newest,price_asc,price_desc'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $products = Product::query()->forSale()->with(['category', 'images'])
            ->when($filters['category'] ?? null, fn ($query, string $slug) => $query->whereRelation('category', 'slug', $slug))
            ->when($filters['q'] ?? null, fn ($query, string $terms) => $query->search($terms))
            ->when($request->boolean('on_sale'), fn ($query) => $query->whereNotNull('regular_price_cents'));

        match ($filters['sort'] ?? null) {
            'price_asc' => $products->orderBy('price_cents'),
            'price_desc' => $products->orderByDesc('price_cents'),
            'newest' => $products->latest(),
            default => $products->orderBy('search_text'),
        };

        return ProductResource::collection(
            $products->orderBy('id')->paginate($filters['per_page'] ?? 24)->withQueryString(),
        );
    }

    public function show(string $slug): ProductResource
    {
        $product = Product::query()->forSale()->with(['category', 'images'])->where('slug', $slug)->firstOrFail();

        $product->setRelation('related', Product::query()->forSale()->with(['category', 'images'])
            ->whereKeyNot($product->id)->whereNotNull('category_id')->where('category_id', $product->category_id)
            ->inRandomOrder()->limit(4)->get());

        return new ProductResource($product);
    }
}
