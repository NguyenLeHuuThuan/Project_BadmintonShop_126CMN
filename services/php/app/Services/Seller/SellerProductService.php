<?php

namespace App\Services\Seller;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class SellerProductService
{
    public const DEFAULT_LOW_STOCK_THRESHOLD = 5;

    /**
     * @return array{categories: array<int, array<string, mixed>>, brands: array<int, array<string, mixed>>}
     */
    public function getCatalogOptions(): array
    {
        $categories = Category::query()
            ->where('is_active', true)
            ->orderBy('id')
            ->get(['id', 'name', 'slug'])
            ->map(fn (Category $c) => [
                'id' => $c->id,
                'name' => $c->name,
                'slug' => $c->slug,
            ])
            ->values()
            ->all();

        $brands = Brand::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'slug'])
            ->map(fn (Brand $b) => [
                'id' => $b->id,
                'name' => $b->name,
                'slug' => $b->slug,
            ])
            ->values()
            ->all();

        return [
            'categories' => $categories,
            'brands' => $brands,
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function listProducts(array $filters): array
    {
        $threshold = (int) ($filters['low_stock_threshold'] ?? self::DEFAULT_LOW_STOCK_THRESHOLD);
        $summary = $this->buildSummary($threshold);

        $query = Product::query()
            ->with([
                'category:id,name,slug',
                'brand:id,name,slug',
                'variants' => fn ($q) => $q->orderBy('id'),
            ]);

        $this->applyFilters($query, $filters, $threshold);

        $sortBy = $filters['sort_by'] ?? 'id';
        $sortDir = $filters['sort_dir'] ?? 'desc';
        $perPage = (int) ($filters['per_page'] ?? 15);

        $paginator = $query
            ->orderBy($sortBy, $sortDir)
            ->paginate($perPage);

        $items = collect($paginator->items());
        $this->attachSoldQuantities($items);

        return [
            'paginator' => $paginator,
            'summary' => $summary,
        ];
    }

    public function getProductDetail(int $productId): Product
    {
        $product = Product::query()
            ->with([
                'category:id,name,slug',
                'brand:id,name,slug',
                'variants' => fn ($q) => $q->orderBy('id'),
            ])
            ->findOrFail($productId);

        $this->attachSoldQuantities(collect([$product]));

        return $product;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createProduct(array $data, User $actor, ?UploadedFile $thumbnailFile = null): Product
    {
        $storedPath = null;
        if ($thumbnailFile !== null) {
            $storedPath = Storage::disk('public')->putFile('products', $thumbnailFile);
            if ($storedPath === false) {
                throw new \RuntimeException('Không thể lưu ảnh đại diện sản phẩm.');
            }
        }

        try {
            $product = DB::transaction(function () use ($data, $actor, $storedPath) {
                $variantsData = array_key_exists('variants', $data) && is_array($data['variants'])
                    ? $data['variants']
                    : null;

                $stockQuantity = (int) $data['stock_quantity'];
                if ($variantsData !== null && count($variantsData) > 0) {
                    $stockQuantity = $this->sumActiveVariantStock($variantsData);
                }

                $status = $data['status'] ?? 'active';
                if ($status === 'active' && $stockQuantity === 0) {
                    $status = 'out_of_stock';
                }

                $thumbnail = $storedPath !== null
                    ? Storage::disk('public')->url($storedPath)
                    : ($data['thumbnail'] ?? null);

                $product = Product::create([
                    'category_id' => (int) $data['category_id'],
                    'brand_id' => isset($data['brand_id']) ? (int) $data['brand_id'] : null,
                    'created_by' => $actor->id,
                    'name' => $data['name'],
                    'slug' => $this->generateUniqueSlug($data['name']),
                    'sku' => $data['sku'],
                    'description' => $data['description'] ?? null,
                    'specifications' => $this->normalizeSpecifications($data['specifications'] ?? null),
                    'base_price' => $data['base_price'],
                    'sale_price' => $data['sale_price'] ?? null,
                    'stock_quantity' => $stockQuantity,
                    'thumbnail' => $thumbnail,
                    'images' => isset($data['images']) && is_array($data['images']) ? array_values($data['images']) : null,
                    'is_featured' => (bool) ($data['is_featured'] ?? false),
                    'status' => $status,
                ]);

                if ($variantsData !== null && count($variantsData) > 0) {
                    foreach ($variantsData as $variant) {
                        $product->variants()->create([
                            'sku' => $variant['sku'],
                            'variant_name' => $variant['variant_name'],
                            'weight_grip' => $variant['weight_grip'] ?? null,
                            'size' => $variant['size'] ?? null,
                            'color' => $variant['color'] ?? null,
                            'price' => $variant['price'],
                            'stock_quantity' => (int) $variant['stock_quantity'],
                            'is_active' => array_key_exists('is_active', $variant) ? (bool) $variant['is_active'] : true,
                        ]);
                    }
                }

                return $product;
            });
        } catch (Throwable $e) {
            if ($storedPath !== null) {
                Storage::disk('public')->delete($storedPath);
            }
            throw $e;
        }

        return $this->getProductDetail($product->id);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateProduct(Product $product, array $data, ?UploadedFile $thumbnailFile = null): Product
    {
        $storedPath = null;
        if ($thumbnailFile !== null) {
            $storedPath = Storage::disk('public')->putFile('products', $thumbnailFile);
            if ($storedPath === false) {
                throw new \RuntimeException('Không thể lưu ảnh đại diện sản phẩm.');
            }
        }

        $previousThumbnail = $product->thumbnail;

        try {
            DB::transaction(function () use ($product, $data, $storedPath) {
                $locked = Product::query()->lockForUpdate()->findOrFail($product->id);

                $variantsProvided = array_key_exists('variants', $data) && is_array($data['variants']);
                $variantsData = $variantsProvided ? $data['variants'] : null;

                $stockQuantity = (int) $data['stock_quantity'];
                if ($variantsProvided) {
                    $this->syncVariants($locked, $variantsData);
                    if (count($variantsData) > 0) {
                        $stockQuantity = $this->sumActiveVariantStock($variantsData);
                    }
                }

                $requestedStatus = $data['status'] ?? $locked->status;
                if ($requestedStatus === 'active' && $stockQuantity === 0) {
                    $finalStatus = 'out_of_stock';
                } elseif ($requestedStatus === 'out_of_stock' && $stockQuantity > 0 && ! array_key_exists('status', $data)) {
                    $finalStatus = 'active';
                } else {
                    $finalStatus = $requestedStatus;
                }

                $updatePayload = [
                    'category_id' => (int) $data['category_id'],
                    'brand_id' => isset($data['brand_id']) ? (int) $data['brand_id'] : null,
                    'name' => $data['name'],
                    'sku' => $data['sku'],
                    'description' => array_key_exists('description', $data) ? $data['description'] : $locked->description,
                    'base_price' => $data['base_price'],
                    'sale_price' => array_key_exists('sale_price', $data) ? $data['sale_price'] : $locked->sale_price,
                    'stock_quantity' => $stockQuantity,
                    'is_featured' => array_key_exists('is_featured', $data) ? (bool) $data['is_featured'] : $locked->is_featured,
                    'status' => $finalStatus,
                ];

                if ($locked->name !== $data['name']) {
                    $updatePayload['slug'] = $this->generateUniqueSlug($data['name'], $locked->id);
                }
                if (array_key_exists('specifications', $data)) {
                    $updatePayload['specifications'] = $this->normalizeSpecifications($data['specifications']);
                }
                if (array_key_exists('images', $data)) {
                    $updatePayload['images'] = is_array($data['images']) ? array_values($data['images']) : null;
                }
                if ($storedPath !== null) {
                    $updatePayload['thumbnail'] = Storage::disk('public')->url($storedPath);
                } elseif (array_key_exists('thumbnail', $data)) {
                    $updatePayload['thumbnail'] = $data['thumbnail'];
                }

                $locked->update($updatePayload);
            });
        } catch (Throwable $e) {
            if ($storedPath !== null) {
                Storage::disk('public')->delete($storedPath);
            }
            throw $e;
        }

        if ($storedPath !== null || array_key_exists('thumbnail', $data)) {
            $newThumbnail = $product->fresh()->thumbnail;
            if ($previousThumbnail !== $newThumbnail) {
                $this->deleteLocalProductImage($previousThumbnail);
            }
        }

        return $this->getProductDetail($product->id);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function updateVisibility(Product $product, array $payload): Product
    {
        if (isset($payload['status'])) {
            $nextStatus = $payload['status'];
            if ($nextStatus === 'active' && (int) $product->stock_quantity === 0) {
                $nextStatus = 'out_of_stock';
            }
        } else {
            $visible = array_key_exists('visible', $payload)
                ? (bool) $payload['visible']
                : (bool) $payload['is_active'];
            $nextStatus = $visible
                ? ((int) $product->stock_quantity > 0 ? 'active' : 'out_of_stock')
                : 'archived';
        }

        $product->update(['status' => $nextStatus]);

        return $this->getProductDetail($product->id);
    }

    public function uploadThumbnail(Product $product, UploadedFile $file): Product
    {
        $path = Storage::disk('public')->putFile('products', $file);
        if ($path === false) {
            throw new \RuntimeException('Không thể lưu ảnh đại diện sản phẩm.');
        }

        $previous = $product->thumbnail;
        try {
            $product->update([
                'thumbnail' => Storage::disk('public')->url($path),
            ]);
        } catch (Throwable $e) {
            Storage::disk('public')->delete($path);
            throw $e;
        }

        $this->deleteLocalProductImage($previous);

        return $this->getProductDetail($product->id);
    }

    public function deleteProduct(Product $product): void
    {
        DB::transaction(function () use ($product) {
            $product->update(['status' => 'archived']);
            $product->delete();
        });
    }

    /**
     * @return array<string, int>
     */
    private function buildSummary(int $threshold): array
    {
        return [
            'total_products' => (int) Product::query()->count(),
            'active_products' => (int) Product::query()->whereIn('status', ['active', 'out_of_stock'])->count(),
            'hidden_products' => (int) Product::query()->whereIn('status', ['draft', 'archived'])->count(),
            'low_stock_count' => (int) Product::query()->where('stock_quantity', '>', 0)->where('stock_quantity', '<=', $threshold)->count(),
            'out_of_stock_count' => (int) Product::query()->where('stock_quantity', 0)->count(),
        ];
    }

    /**
     * @param  Builder<Product>  $query
     * @param  array<string, mixed>  $filters
     */
    private function applyFilters(Builder $query, array $filters, int $threshold): void
    {
        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $escaped = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower($search));
            $pattern = '%'.$escaped.'%';

            $query->where(function (Builder $sub) use ($pattern) {
                $sub->whereRaw("LOWER(name) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("LOWER(sku) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereHas('variants', function (Builder $vq) use ($pattern) {
                        $vq->whereRaw("LOWER(sku) LIKE ? ESCAPE '!'", [$pattern]);
                    });
            });
        }

        if (! empty($filters['category_id'])) {
            $query->where('category_id', (int) $filters['category_id']);
        }

        if (! empty($filters['brand_id'])) {
            $query->where('brand_id', (int) $filters['brand_id']);
        }

        $status = $filters['status'] ?? null;
        if ($status === 'visible') {
            $query->whereIn('status', ['active', 'out_of_stock']);
        } elseif ($status === 'hidden') {
            $query->whereIn('status', ['draft', 'archived']);
        } elseif (! empty($status) && $status !== 'all') {
            $query->where('status', $status);
        }

        if (! empty($filters['low_stock'])) {
            $query->where('stock_quantity', '<=', $threshold);
        }
    }

    /**
     * @param  Collection<int, Product>  $products
     */
    private function attachSoldQuantities(Collection $products): void
    {
        if ($products->isEmpty()) {
            return;
        }

        $ids = $products->pluck('id')->all();
        $soldByProduct = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.order_status', '!=', 'cancelled')
            ->whereIn('order_items.product_id', $ids)
            ->groupBy('order_items.product_id')
            ->selectRaw('order_items.product_id, COALESCE(SUM(order_items.quantity), 0) as sold_qty')
            ->pluck('sold_qty', 'order_items.product_id');

        foreach ($products as $product) {
            $product->setAttribute('sold_quantity', (int) ($soldByProduct[$product->id] ?? 0));
        }
    }

    /**
     * @param  array<int, array<string, mixed>>  $variantsData
     */
    private function syncVariants(Product $product, array $variantsData): void
    {
        $existing = ProductVariant::query()
            ->where('product_id', $product->id)
            ->get()
            ->keyBy('id');

        $keptIds = [];

        foreach ($variantsData as $variantData) {
            $payload = [
                'sku' => $variantData['sku'],
                'variant_name' => $variantData['variant_name'],
                'weight_grip' => $variantData['weight_grip'] ?? null,
                'size' => $variantData['size'] ?? null,
                'color' => $variantData['color'] ?? null,
                'price' => $variantData['price'],
                'stock_quantity' => (int) $variantData['stock_quantity'],
                'is_active' => array_key_exists('is_active', $variantData) ? (bool) $variantData['is_active'] : true,
            ];

            $incomingId = isset($variantData['id']) ? (int) $variantData['id'] : null;
            if ($incomingId !== null && $existing->has($incomingId)) {
                $variant = $existing->get($incomingId);
                $variant->update($payload);
                $keptIds[] = $incomingId;
            } else {
                $created = $product->variants()->create($payload);
                $keptIds[] = $created->id;
            }
        }

        if (empty($keptIds)) {
            $product->variants()->delete();
        } else {
            $product->variants()->whereNotIn('id', $keptIds)->delete();
        }
    }

    /**
     * @param  array<int, array<string, mixed>>  $variantsData
     */
    private function sumActiveVariantStock(array $variantsData): int
    {
        $total = 0;
        foreach ($variantsData as $variant) {
            $isActive = array_key_exists('is_active', $variant) ? (bool) $variant['is_active'] : true;
            if ($isActive) {
                $total += (int) ($variant['stock_quantity'] ?? 0);
            }
        }

        return max(0, $total);
    }

    private function generateUniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name);
        if ($base === '') {
            $base = 'san-pham';
        }
        $base = Str::limit($base, 250, '');
        $slug = $base;
        $counter = 2;

        while (
            Product::withTrashed()
                ->where('slug', $slug)
                ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }

    /**
     * @param  array<string, mixed>|null  $specifications
     * @return array<string, string>|null
     */
    private function normalizeSpecifications(?array $specifications): ?array
    {
        if (! is_array($specifications)) {
            return null;
        }

        $clean = [];
        foreach ($specifications as $key => $value) {
            if ($value === null) {
                continue;
            }
            $trimmed = trim((string) $value);
            if ($trimmed !== '') {
                $clean[(string) $key] = $trimmed;
            }
        }

        return empty($clean) ? null : $clean;
    }

    private function deleteLocalProductImage(?string $url): void
    {
        if (! is_string($url) || $url === '') {
            return;
        }
        $prefix = Storage::disk('public')->url('products/');
        if (str_starts_with($url, $prefix)) {
            Storage::disk('public')->delete('products/'.basename($url));
        }
    }
}
