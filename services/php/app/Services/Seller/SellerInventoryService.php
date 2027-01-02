<?php

namespace App\Services\Seller;

use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SellerInventoryService
{
    public const DEFAULT_LOW_STOCK_THRESHOLD = 5;

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function listInventory(array $filters): array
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

        $sortBy = $filters['sort_by'] ?? 'stock_quantity';
        $sortDir = $filters['sort_dir'] ?? 'asc';
        $perPage = (int) ($filters['per_page'] ?? 20);

        $paginator = $query
            ->orderBy($sortBy, $sortDir)
            ->orderBy('id')
            ->paginate($perPage);

        $items = collect($paginator->items());
        $this->attachSoldQuantities($items);

        return [
            'paginator' => $paginator,
            'summary' => $summary,
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function adjustProductStock(int $productId, array $payload): Product
    {
        return DB::transaction(function () use ($productId, $payload) {
            $product = Product::query()->lockForUpdate()->findOrFail($productId);

            $activeVariants = $product->variants()
                ->where('is_active', true)
                ->lockForUpdate()
                ->get();

            if ($activeVariants->count() > 1) {
                throw ValidationException::withMessages([
                    'stock_quantity' => [
                        'Sản phẩm có nhiều biến thể. Vui lòng cập nhật tồn kho trực tiếp trên từng biến thể.',
                    ],
                ]);
            }

            $nextStock = array_key_exists('stock_quantity', $payload) && $payload['stock_quantity'] !== null
                ? (int) $payload['stock_quantity']
                : ((int) $product->stock_quantity + (int) $payload['delta']);

            if ($nextStock < 0) {
                throw ValidationException::withMessages([
                    'delta' => ['Số lượng tồn kho không thể nhỏ hơn 0.'],
                ]);
            }

            if ($activeVariants->count() === 1) {
                $activeVariants->first()->update(['stock_quantity' => $nextStock]);
            }

            $product->stock_quantity = $nextStock;
            $this->syncProductAvailabilityStatus($product, $nextStock);
            $product->save();

            $product->load([
                'category:id,name,slug',
                'brand:id,name,slug',
                'variants' => fn ($q) => $q->orderBy('id'),
            ]);
            $this->attachSoldQuantities(collect([$product]));

            return $product;
        });
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function adjustVariantStock(int $variantId, array $payload): Product
    {
        return DB::transaction(function () use ($variantId, $payload) {
            $variant = ProductVariant::query()->lockForUpdate()->findOrFail($variantId);
            $product = Product::query()->lockForUpdate()->findOrFail($variant->product_id);

            $nextStock = array_key_exists('stock_quantity', $payload) && $payload['stock_quantity'] !== null
                ? (int) $payload['stock_quantity']
                : ((int) $variant->stock_quantity + (int) $payload['delta']);

            if ($nextStock < 0) {
                throw ValidationException::withMessages([
                    'delta' => ['Số lượng tồn kho biến thể không thể nhỏ hơn 0.'],
                ]);
            }

            $variant->stock_quantity = $nextStock;
            $variant->save();

            $totalStock = (int) $product->variants()
                ->where('is_active', true)
                ->sum('stock_quantity');

            $product->stock_quantity = $totalStock;
            $this->syncProductAvailabilityStatus($product, $totalStock);
            $product->save();

            $product->load([
                'category:id,name,slug',
                'brand:id,name,slug',
                'variants' => fn ($q) => $q->orderBy('id'),
            ]);
            $this->attachSoldQuantities(collect([$product]));

            return $product;
        });
    }

    private function syncProductAvailabilityStatus(Product $product, int $stock): void
    {
        if ($stock === 0 && $product->status === 'active') {
            $product->status = 'out_of_stock';
        } elseif ($stock > 0 && $product->status === 'out_of_stock') {
            $product->status = 'active';
        }
    }

    /**
     * @return array<string, int>
     */
    private function buildSummary(int $threshold): array
    {
        return [
            'total_products' => (int) Product::query()->count(),
            'total_units' => (int) Product::query()->sum('stock_quantity'),
            'in_stock_count' => (int) Product::query()->where('stock_quantity', '>', $threshold)->count(),
            'low_stock_count' => (int) Product::query()
                ->where('stock_quantity', '>', 0)
                ->where('stock_quantity', '<=', $threshold)
                ->count(),
            'out_of_stock_count' => (int) Product::query()->where('stock_quantity', 0)->count(),
            'low_stock_threshold' => $threshold,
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

        $stockStatus = $filters['stock_status'] ?? 'all';
        if ($stockStatus === 'in_stock') {
            $query->where('stock_quantity', '>', $threshold);
        } elseif ($stockStatus === 'low_stock') {
            $query->where('stock_quantity', '>', 0)->where('stock_quantity', '<=', $threshold);
        } elseif ($stockStatus === 'out_of_stock') {
            $query->where('stock_quantity', 0);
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
}
