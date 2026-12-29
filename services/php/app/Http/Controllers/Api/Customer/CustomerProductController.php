<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Traits\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerProductController extends Controller
{
    use ApiResponse;

    /**
     * Ánh xạ alias danh mục ngắn từ frontend sang slug thực tế trong bảng categories.
     */
    private const CATEGORY_ALIASES = [
        'racket' => 'vot-cau-long',
        'shoes' => 'giay-cau-long',
        'shuttlecock' => 'qua-cau-long',
        'bag' => 'bao-vot-balo',
        'accessory' => 'phu-kien-cau-long',
    ];

    /**
     * Ánh xạ key thông số kỹ thuật JSON sang nhãn tiếng Việt hiển thị trên giao diện.
     */
    private const SPEC_LABELS = [
        'weight' => 'Trọng lượng',
        'grip' => 'Chu vi cán',
        'balance' => 'Điểm cân bằng',
        'flex' => 'Độ cứng thân vợt',
        'max_tension' => 'Mức căng tối đa',
        'play_style' => 'Lối chơi',
        'cushion' => 'Công nghệ đệm',
        'sole' => 'Đế giày',
        'upper' => 'Thân giày',
        'fit' => 'Form giày',
        'material' => 'Chất liệu',
        'speed' => 'Tốc độ',
        'pack' => 'Quy cách',
    ];

    /**
     * Lấy danh sách sản phẩm cho khách hàng kèm lọc, tìm kiếm, sắp xếp và phân trang.
     * GET /api/products
     */
    public function index(Request $request): JsonResponse
    {
        $query = Product::query()
            ->with(['category:id,name,slug', 'brand:id,name,slug'])
            ->withCount(['reviews as approved_reviews_count' => function (Builder $q) {
                $q->where('is_approved', true);
            }])
            ->withAvg(['reviews as approved_reviews_avg_rating' => function (Builder $q) {
                $q->where('is_approved', true);
            }], 'rating')
            ->whereIn('status', ['active', 'out_of_stock']);

        if ($search = trim((string) $request->query('search', ''))) {
            $this->applySearchFilter($query, $search);
        }

        if ($category = trim((string) $request->query('category', ''))) {
            if ($category !== 'all') {
                $this->applyCategoryFilter($query, $category);
            }
        }

        if ($brand = trim((string) $request->query('brand', ''))) {
            if ($brand !== 'all') {
                $this->applyBrandFilter($query, $brand);
            }
        }

        if ($priceRange = trim((string) $request->query('price_range', ''))) {
            $this->applyPriceFilter($query, $priceRange);
        }

        if ($request->boolean('in_stock')) {
            $query->where('status', 'active')->where('stock_quantity', '>', 0);
        }

        $minRating = (float) $request->query('min_rating', 0);
        if ($minRating > 0) {
            $query->whereRaw(
                '(SELECT COALESCE(AVG(rating), 0) FROM reviews WHERE reviews.product_id = products.id AND reviews.is_approved = 1) >= ?',
                [$minRating]
            );
        }

        $this->applySorting($query, (string) $request->query('sort', 'best-seller'));

        $perPage = max(1, min(24, (int) $request->query('per_page', 9)));
        $paginator = $query->paginate($perPage);

        $items = collect($paginator->items())
            ->map(fn (Product $product) => $this->formatProductCard($product))
            ->values();

        $categories = Category::query()
            ->where('is_active', true)
            ->orderBy('id')
            ->get(['id', 'name', 'slug']);

        $brands = Brand::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'slug']);

        return $this->success([
            'items' => $items,
            'pagination' => [
                'total' => $paginator->total(),
                'per_page' => $paginator->perPage(),
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
            ],
            'filters' => [
                'categories' => $categories,
                'brands' => $brands,
            ],
        ], 'Lấy danh sách sản phẩm thành công.');
    }

    /**
     * Lấy thông tin chi tiết một sản phẩm theo ID hoặc slug, kèm biến thể, đánh giá và sản phẩm liên quan.
     * GET /api/products/{id}
     */
    public function show(string $id): JsonResponse
    {
        $product = Product::query()
            ->with([
                'category:id,name,slug',
                'brand:id,name,slug',
                'variants' => function ($q) {
                    $q->where('is_active', true)->orderBy('id');
                },
                'reviews' => function ($q) {
                    $q->where('is_approved', true)
                        ->with('user:id,name')
                        ->latest('created_at');
                },
            ])
            ->whereIn('status', ['active', 'out_of_stock'])
            ->where(function (Builder $q) use ($id) {
                if (is_numeric($id)) {
                    $q->where('id', (int) $id);
                } else {
                    $q->where('slug', $id);
                }
            })
            ->first();

        if (! $product) {
            return $this->error('Không tìm thấy sản phẩm.', 404);
        }

        $effectivePrice = $this->resolveEffectivePrice($product);
        $basePrice = (float) $product->base_price;
        $discountPercent = $this->calculateDiscountPercent($basePrice, $effectivePrice);

        $images = $this->buildGalleryImages($product);
        $approvedReviews = $product->reviews;
        $rating = $approvedReviews->count() > 0
            ? round((float) $approvedReviews->avg('rating'), 1)
            : 0.0;

        $related = Product::query()
            ->with(['category:id,name,slug', 'brand:id,name,slug'])
            ->withCount(['reviews as approved_reviews_count' => fn (Builder $q) => $q->where('is_approved', true)])
            ->withAvg(['reviews as approved_reviews_avg_rating' => fn (Builder $q) => $q->where('is_approved', true)], 'rating')
            ->where('id', '!=', $product->id)
            ->where('category_id', $product->category_id)
            ->whereIn('status', ['active', 'out_of_stock'])
            ->limit(4)
            ->get()
            ->map(fn (Product $item) => $this->formatProductCard($item))
            ->values();

        return $this->success([
            'id' => $product->id,
            'name' => $product->name,
            'slug' => $product->slug,
            'sku' => $product->sku,
            'brand' => $product->brand?->name ?? 'BadmintonShop',
            'category' => $product->category ? [
                'id' => $product->category->id,
                'name' => $product->category->name,
                'slug' => $product->category->slug,
            ] : null,
            'price' => $effectivePrice,
            'original_price' => $discountPercent > 0 ? $basePrice : null,
            'discount_percent' => $discountPercent,
            'in_stock' => $product->status === 'active' && (int) $product->stock_quantity > 0,
            'stock_quantity' => (int) $product->stock_quantity,
            'rating' => $rating,
            'review_count' => $approvedReviews->count(),
            'images' => $images,
            'description' => $this->formatDescriptionParagraphs($product->description),
            'specs' => $this->formatSpecifications($product->specifications),
            'variants' => $product->variants->map(fn ($variant) => [
                'id' => $variant->id,
                'sku' => $variant->sku,
                'name' => $variant->variant_name,
                'weight_grip' => $variant->weight_grip,
                'size' => $variant->size,
                'color' => $variant->color,
                'price' => (float) $variant->price,
                'stock_quantity' => (int) $variant->stock_quantity,
            ])->values(),
            'reviews' => $approvedReviews->map(fn ($review) => [
                'id' => $review->id,
                'author' => $review->user?->name ?? 'Khách hàng',
                'date' => $review->created_at?->format('d/m/Y') ?? '',
                'rating' => (int) $review->rating,
                'content' => $review->comment ?? '',
            ])->values(),
            'related_products' => $related,
        ], 'Lấy chi tiết sản phẩm thành công.');
    }

    /**
     * Lọc danh sách sản phẩm theo từ khóa tìm kiếm (tên, mô tả, SKU hoặc tên thương hiệu).
     */
    private function applySearchFilter(Builder $query, string $search): void
    {
        $keyword = '%' . $search . '%';
        $query->where(function (Builder $q) use ($keyword) {
            $q->where('name', 'like', $keyword)
                ->orWhere('description', 'like', $keyword)
                ->orWhere('sku', 'like', $keyword)
                ->orWhereHas('brand', fn (Builder $b) => $b->where('name', 'like', $keyword));
        });
    }

    /**
     * Lọc danh sách sản phẩm theo slug hoặc ID danh mục (có hỗ trợ alias ngắn).
     */
    private function applyCategoryFilter(Builder $query, string $category): void
    {
        $normalizedSlug = self::CATEGORY_ALIASES[strtolower($category)] ?? $category;

        $query->whereHas('category', function (Builder $q) use ($category, $normalizedSlug) {
            if (is_numeric($category)) {
                $q->where('id', (int) $category);
            } else {
                $q->where('slug', $normalizedSlug);
            }
        });
    }

    /**
     * Lọc danh sách sản phẩm theo slug, tên hoặc ID thương hiệu.
     */
    private function applyBrandFilter(Builder $query, string $brand): void
    {
        $query->whereHas('brand', function (Builder $q) use ($brand) {
            if (is_numeric($brand)) {
                $q->where('id', (int) $brand);
            } else {
                $q->whereRaw('LOWER(slug) = ?', [strtolower($brand)])
                    ->orWhereRaw('LOWER(name) = ?', [strtolower($brand)]);
            }
        });
    }

    /**
     * Lọc sản phẩm theo khoảng giá bán thực tế (ưu tiên sale_price nếu có).
     */
    private function applyPriceFilter(Builder $query, string $priceRange): void
    {
        $effectivePriceSql = 'COALESCE(sale_price, base_price)';

        match ($priceRange) {
            'under-500' => $query->whereRaw("{$effectivePriceSql} < ?", [500000]),
            '500-2000' => $query->whereRaw("{$effectivePriceSql} BETWEEN ? AND ?", [500000, 2000000]),
            '2000-4000' => $query->whereRaw("{$effectivePriceSql} BETWEEN ? AND ?", [2000000, 4000000]),
            'over-4000' => $query->whereRaw("{$effectivePriceSql} > ?", [4000000]),
            default => null,
        };
    }

    /**
     * Sắp xếp danh sách sản phẩm theo tiêu chí người dùng chọn.
     */
    private function applySorting(Builder $query, string $sort): void
    {
        $effectivePriceSql = 'COALESCE(sale_price, base_price)';

        match ($sort) {
            'price-asc' => $query->orderByRaw("{$effectivePriceSql} ASC"),
            'price-desc' => $query->orderByRaw("{$effectivePriceSql} DESC"),
            'newest' => $query->latest('created_at'),
            'rating' => $query->orderByDesc('approved_reviews_avg_rating'),
            default => $query->orderByDesc('is_featured')->latest('id'),
        };
    }

    /**
     * Chuẩn hóa dữ liệu một sản phẩm để hiển thị trên thẻ danh sách (ProductCard).
     */
    private function formatProductCard(Product $product): array
    {
        $effectivePrice = $this->resolveEffectivePrice($product);
        $basePrice = (float) $product->base_price;
        $discountPercent = $this->calculateDiscountPercent($basePrice, $effectivePrice);

        return [
            'id' => $product->id,
            'name' => $product->name,
            'slug' => $product->slug,
            'brand' => strtoupper($product->brand?->name ?? 'BadmintonShop'),
            'category' => $product->category?->slug ?? '',
            'category_name' => $product->category?->name ?? '',
            'price' => $effectivePrice,
            'original_price' => $discountPercent > 0 ? $basePrice : null,
            'discount_percent' => $discountPercent,
            'rating' => $product->approved_reviews_avg_rating
                ? round((float) $product->approved_reviews_avg_rating, 1)
                : 0.0,
            'review_count' => (int) ($product->approved_reviews_count ?? 0),
            'in_stock' => $product->status === 'active' && (int) $product->stock_quantity > 0,
            'image' => $product->thumbnail ?: 'https://placehold.co/400x400/e5e7eb/1e293b?text=BadmintonShop',
        ];
    }

    /**
     * Xác định giá bán thực tế của sản phẩm (lấy sale_price nếu hợp lệ, ngược lại lấy base_price).
     */
    private function resolveEffectivePrice(Product $product): float
    {
        $basePrice = (float) $product->base_price;
        $salePrice = $product->sale_price !== null ? (float) $product->sale_price : null;

        if ($salePrice !== null && $salePrice > 0 && $salePrice < $basePrice) {
            return $salePrice;
        }

        return $basePrice;
    }

    /**
     * Tính phần trăm giảm giá làm tròn từ giá gốc và giá bán thực tế.
     */
    private function calculateDiscountPercent(float $basePrice, float $effectivePrice): int
    {
        if ($basePrice <= 0 || $effectivePrice >= $basePrice) {
            return 0;
        }

        return (int) round((($basePrice - $effectivePrice) / $basePrice) * 100);
    }

    /**
     * Tạo danh sách ảnh gallery cho trang chi tiết từ thumbnail và mảng images.
     */
    private function buildGalleryImages(Product $product): array
    {
        $images = [];

        if ($product->thumbnail) {
            $images[] = $product->thumbnail;
        }

        if (is_array($product->images)) {
            foreach ($product->images as $img) {
                if (is_string($img) && $img !== '' && ! in_array($img, $images, true)) {
                    $images[] = $img;
                }
            }
        }

        if (empty($images)) {
            $images[] = 'https://placehold.co/600x600/e5e7eb/1e293b?text=BadmintonShop';
        }

        return $images;
    }

    /**
     * Tách chuỗi mô tả sản phẩm thành mảng các đoạn văn bản sạch.
     */
    private function formatDescriptionParagraphs(?string $description): array
    {
        if (! $description) {
            return ['Sản phẩm chính hãng tại BadmintonShop.'];
        }

        $paragraphs = preg_split('/\r\n|\r|\n/', trim($description));
        $filtered = array_values(array_filter(array_map('trim', $paragraphs), fn ($p) => $p !== ''));

        return ! empty($filtered) ? $filtered : ['Sản phẩm chính hãng tại BadmintonShop.'];
    }

    /**
     * Chuyển đổi JSON thông số kỹ thuật sang mảng [{ label, value }] để render bảng thông số.
     */
    private function formatSpecifications(?array $specifications): array
    {
        if (! is_array($specifications) || empty($specifications)) {
            return [];
        }

        $result = [];
        foreach ($specifications as $key => $value) {
            if ($value === null || $value === '') {
                continue;
            }
            $result[] = [
                'label' => self::SPEC_LABELS[$key] ?? ucfirst(str_replace('_', ' ', (string) $key)),
                'value' => is_array($value) ? implode(', ', $value) : (string) $value,
            ];
        }

        return $result;
    }
}
