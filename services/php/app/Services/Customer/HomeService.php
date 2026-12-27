<?php

namespace App\Services\Customer;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;

class HomeService
{
    private const PRODUCT_SELECT_COLUMNS = [
        'id',
        'category_id',
        'brand_id',
        'name',
        'slug',
        'sku',
        'base_price',
        'sale_price',
        'stock_quantity',
        'thumbnail',
        'is_featured',
        'status',
    ];

    /**
     * Dữ liệu tổng hợp cho trang chủ khách hàng (tối ưu 1 request khi tải trang).
     */
    public function getHomeOverview(int $featuredLimit = 4, int $perPage = 4): array
    {
        $categories = $this->getActiveCategories();
        $brands = $this->getActiveBrands();
        $featuredProducts = $this->getFeaturedProducts($featuredLimit);
        $activeProducts = $this->getActiveProducts(1, $perPage);

        return [
            'summary' => [
                'categories_count' => count($categories),
                'brands_count' => count($brands),
                'products_count' => $activeProducts['pagination']['total'],
            ],
            'categories' => $categories,
            'brands' => $brands,
            'featured_products' => $featuredProducts,
            'products' => $activeProducts,
        ];
    }

    /**
     * Lấy danh sách danh mục đang hoạt động (categories.is_active = 1).
     */
    public function getActiveCategories(?int $limit = null): array
    {
        $query = Category::query()
            ->select(['id', 'parent_id', 'name', 'slug', 'description', 'image'])
            ->where('is_active', true)
            ->orderBy('id');

        if ($limit !== null) {
            $query->limit($limit);
        }

        return $query->get()->map(fn (Category $category) => [
            'id' => $category->id,
            'parent_id' => $category->parent_id,
            'name' => $category->name,
            'slug' => $category->slug,
            'description' => $category->description,
            'image' => $category->image,
        ])->all();
    }

    /**
     * Lấy danh sách thương hiệu đang hoạt động (brands.is_active = 1).
     */
    public function getActiveBrands(?int $limit = null): array
    {
        $query = Brand::query()
            ->select(['id', 'name', 'slug', 'country', 'logo', 'description'])
            ->where('is_active', true)
            ->orderBy('id');

        if ($limit !== null) {
            $query->limit($limit);
        }

        return $query->get()->map(fn (Brand $brand) => [
            'id' => $brand->id,
            'name' => $brand->name,
            'slug' => $brand->slug,
            'country' => $brand->country,
            'logo' => $brand->logo,
            'description' => $brand->description,
        ])->all();
    }

    /**
     * Lấy danh sách sản phẩm nổi bật (status = 'active' và is_featured = 1).
     */
    public function getFeaturedProducts(int $limit = 4): array
    {
        $products = $this->baseActiveProductQuery()
            ->where('is_featured', true)
            ->orderBy('id')
            ->limit($limit)
            ->get();

        return $products->map(fn (Product $product) => $this->formatProduct($product))->all();
    }

    /**
     * Lấy danh sách sản phẩm đang bán (status = 'active') có phân trang.
     */
    public function getActiveProducts(int $page = 1, int $perPage = 4): array
    {
        $paginator = $this->baseActiveProductQuery()
            ->orderBy('id')
            ->paginate($perPage, ['*'], 'page', $page);

        return [
            'items' => collect($paginator->items())
                ->map(fn (Product $product) => $this->formatProduct($product))
                ->values()
                ->all(),
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ];
    }

    /**
     * Query chuẩn tránh N+1 cho sản phẩm đang bán (tự động loại bỏ soft-deleted).
     */
    private function baseActiveProductQuery(): Builder
    {
        return Product::query()
            ->select(self::PRODUCT_SELECT_COLUMNS)
            ->where('status', 'active')
            ->with([
                'brand:id,name,slug',
                'category:id,name,slug',
            ])
            ->withCount([
                'reviews as review_count' => fn (Builder $query) => $query->where('is_approved', true),
            ])
            ->withAvg([
                'reviews as rating_avg' => fn (Builder $query) => $query->where('is_approved', true),
            ], 'rating');
    }

    /**
     * Chuẩn hóa dữ liệu sản phẩm trả về cho Product Card trang chủ.
     */
    private function formatProduct(Product $product): array
    {
        $basePrice = (float) $product->base_price;
        $salePrice = $product->sale_price !== null ? (float) $product->sale_price : null;
        $hasDiscount = $salePrice !== null && $salePrice > 0 && $salePrice < $basePrice;

        $effectivePrice = $hasDiscount ? $salePrice : $basePrice;
        $originalPrice = $hasDiscount ? $basePrice : null;
        $discountPercent = $hasDiscount && $basePrice > 0
            ? (int) round((($basePrice - $salePrice) / $basePrice) * 100)
            : 0;

        return [
            'id' => $product->id,
            'category_id' => $product->category_id,
            'brand_id' => $product->brand_id,
            'name' => $product->name,
            'slug' => $product->slug,
            'sku' => $product->sku,
            'brand_name' => $product->brand?->name,
            'category_name' => $product->category?->name,
            'base_price' => $basePrice,
            'sale_price' => $salePrice,
            'price' => $effectivePrice,
            'original_price' => $originalPrice,
            'discount_percent' => $discountPercent,
            'stock_quantity' => (int) $product->stock_quantity,
            'in_stock' => (int) $product->stock_quantity > 0,
            'thumbnail' => $product->thumbnail,
            'is_featured' => (bool) $product->is_featured,
            'status' => $product->status,
            'rating' => $product->rating_avg !== null ? round((float) $product->rating_avg, 1) : 0,
            'review_count' => (int) ($product->review_count ?? 0),
        ];
    }
}
