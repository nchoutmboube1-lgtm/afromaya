<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\Admin\AdminProductResource;
use App\Models\Category;
use App\Services\ImageStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CategoryController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => Category::withCount('products')->orderBy('position')->orderBy('id')->get()->map($this->present(...)),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $base = $data['slug'] ?? (Str::slug(collect($data['name'])->first(fn (?string $text): bool => filled($text)) ?? '') ?: 'kategorie');
        $data['slug'] = $base;

        for ($i = 2; Category::where('slug', $data['slug'])->exists(); $i++) {
            $data['slug'] = "{$base}-{$i}";
        }

        $data['position'] = (Category::max('position') ?? -1) + 1;

        return response()->json(['data' => $this->present(Category::create($data))], 201);
    }

    public function update(Request $request, Category $category): JsonResponse
    {
        $category->update($this->validated($request, $category));

        return response()->json(['data' => $this->present($category)]);
    }

    public function destroy(Category $category, ImageStore $store): Response
    {
        abort_if($category->products()->exists(), 409, __('shop.category_used'));

        $category->delete();
        $store->delete($category->image_path);

        return response()->noContent();
    }

    public function order(Request $request): Response
    {
        $ids = $request->validate(['ids' => ['required', 'array'], 'ids.*' => ['integer']])['ids'];

        foreach ($ids as $position => $id) {
            Category::whereKey($id)->update(['position' => $position]);
        }

        return response()->noContent();
    }

    public function image(Request $request, Category $category, ImageStore $store): JsonResponse
    {
        $request->validate(['image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240', 'dimensions:max_width=8000,max_height=8000']]);

        $previous = $category->image_path;
        $category->update(['image_path' => $store->store($request->file('image')->getRealPath(), 'categories')]);
        $store->delete($previous);

        return response()->json(['data' => $this->present($category)]);
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, ?Category $category = null): array
    {
        $locales = implode(',', config('shop.locales'));

        $data = $request->validate([
            'name' => [$category ? 'sometimes' : 'required', "array:{$locales}"],
            'name.*' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', "array:{$locales}"],
            'description.*' => ['nullable', 'string', 'max:5000'],
            'slug' => ['sometimes', 'alpha_dash:ascii', 'max:255', Rule::unique('categories')->ignore($category)],
        ]);

        if (isset($data['name']) && array_filter($data['name'], filled(...)) === []) {
            throw ValidationException::withMessages(['name' => __('validation.required', ['attribute' => 'name'])]);
        }

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    private function present(Category $category): array
    {
        return [
            'id' => $category->id,
            'slug' => $category->slug,
            'name' => AdminProductResource::texts($category->name),
            'description' => AdminProductResource::texts($category->description),
            'image_url' => $category->imageUrl(),
            'position' => $category->position,
            'products_count' => $category->products_count ?? $category->products()->count(),
        ];
    }
}
