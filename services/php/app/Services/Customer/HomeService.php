<?php

namespace App\Services\Customer;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

class HomeService
{
    private const PRODUCT_SELECT_COLUMNS = [
        'id',
        'brand_id',
        'name',
        'slug',
        'base_price',
        'sale_price',
        'stock_quantity',
        'thumbnail',
    ];

    /**
     * Dữ liệu tổng hợp cho trang chủ khách hàng (tối ưu 1 request khi tải trang).
     */
    public function getHomeOverview(int $featuredLimit = 4, int $perPage = 4): array
    {
        $categories = $this->getActiveCategories();
        $brands = $this->getActiveBrands();
        $featuredProducts = $this->getFeaturedProducts($featuredLimit);
        $productsPaginator = $this->getActiveProducts(1, $perPage);

        return [
            'summary' => [
                'categories_count' => $categories->count(),
                'brands_count' => $brands->count(),
                'products_count' => $productsPaginator->total(),
            ],
            'categories' => $categories,
            'brands' => $brands,
            'featured_products' => $featuredProducts,
            'products' => $productsPaginator,
        ];
    }

    /**
     * Lấy danh sách danh mục đang hoạt động (categories.is_active = 1).
     */
    public function getActiveCategories(?int $limit = null): Collection
    {
        $query = Category::query()
            ->select(['id', 'name', 'slug', 'description', 'image'])
            ->where('is_active', true)
            ->orderBy('id');

        if ($limit !== null) {
            $query->limit($limit);
        }

        return $query->get();
    }

    /**
     * Lấy danh sách thương hiệu đang hoạt động (brands.is_active = 1).
     */
    public function getActiveBrands(?int $limit = null): Collection
    {
        $query = Brand::query()
            ->select(['id', 'name', 'slug', 'country', 'logo', 'description'])
            ->where('is_active', true)
            ->orderBy('id');

        if ($limit !== null) {
            $query->limit($limit);
        }

        return $query->get();
    }

    /**
     * Lấy danh sách sản phẩm nổi bật (status = 'active' và is_featured = 1).
     */
    public function getFeaturedProducts(int $limit = 4): Collection
    {
        return $this->baseActiveProductQuery()
            ->where('is_featured', true)
            ->orderBy('id')
            ->limit($limit)
            ->get();
    }

    /**
     * Lấy danh sách sản phẩm đang bán (status = 'active') có phân trang.
     */
    public function getActiveProducts(int $page = 1, int $perPage = 4): LengthAwarePaginator
    {
        return $this->baseActiveProductQuery()
            ->orderBy('id')
            ->paginate($perPage, ['*'], 'page', $page);
    }

    /**
     * Query chuẩn tránh N+1 cho sản phẩm đang bán (tự động loại bỏ soft-deleted).
     */
    private function baseActiveProductQuery(): Builder
    {
        return Product::query()
            ->select(self::PRODUCT_SELECT_COLUMNS)
            ->where('status', 'active')
            ->with(['brand:id,name'])
            ->withCount([
                'reviews as review_count' => fn (Builder $query) => $query->where('is_approved', true),
            ])
            ->withAvg([
                'reviews as rating_avg' => fn (Builder $query) => $query->where('is_approved', true),
            ], 'rating');
    }
}
