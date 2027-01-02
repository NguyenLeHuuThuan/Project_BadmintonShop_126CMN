<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Http\Requests\Home\HomeCategoriesRequest;
use App\Http\Requests\Home\HomeFeaturedProductsRequest;
use App\Http\Requests\Home\HomeIndexRequest;
use App\Http\Requests\Home\HomeProductsRequest;
use App\Http\Resources\Home\HomeBrandResource;
use App\Http\Resources\Home\HomeCategoryResource;
use App\Http\Resources\Home\HomeProductResource;
use App\Services\Customer\HomeService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Throwable;

class HomeController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly HomeService $homeService,
    ) {}

    /**
     * GET /api/home
     * Trả về toàn bộ dữ liệu động của trang chủ khách hàng qua Resource.
     */
    public function index(HomeIndexRequest $request): JsonResponse
    {
        try {
            $overview = $this->homeService->getHomeOverview(
                $request->featuredLimit(),
                $request->perPage(),
            );
            $paginator = $overview['products'];

            return $this->success([
                'summary' => $overview['summary'],
                'categories' => HomeCategoryResource::collection($overview['categories'])->resolve($request),
                'brands' => HomeBrandResource::collection($overview['brands'])->resolve($request),
                'featured_products' => HomeProductResource::collection($overview['featured_products'])->resolve($request),
                'products' => [
                    'items' => HomeProductResource::collection($paginator->items())->resolve($request),
                    'pagination' => [
                        'current_page' => $paginator->currentPage(),
                        'last_page' => $paginator->lastPage(),
                        'per_page' => $paginator->perPage(),
                        'total' => $paginator->total(),
                    ],
                ],
            ], 'Lấy dữ liệu trang chủ thành công.');
        } catch (Throwable $e) {
            report($e);

            return $this->error('Không thể tải dữ liệu trang chủ. Vui lòng thử lại sau.', 500);
        }
    }

    /**
     * GET /api/home/featured-products
     * Trả về danh sách sản phẩm nổi bật (is_featured = 1, status = active).
     */
    public function featuredProducts(HomeFeaturedProductsRequest $request): JsonResponse
    {
        try {
            $products = $this->homeService->getFeaturedProducts($request->limit());

            return $this->success(
                HomeProductResource::collection($products)->resolve($request),
                'Lấy danh sách sản phẩm nổi bật thành công.',
            );
        } catch (Throwable $e) {
            report($e);

            return $this->error('Không thể tải danh sách sản phẩm nổi bật. Vui lòng thử lại sau.', 500);
        }
    }

    /**
     * GET /api/home/products
     * Trả về danh sách sản phẩm đang bán có phân trang (status = active).
     */
    public function products(HomeProductsRequest $request): JsonResponse
    {
        try {
            $paginator = $this->homeService->getActiveProducts(
                $request->page(),
                $request->perPage(),
            );

            return $this->success([
                'items' => HomeProductResource::collection($paginator->items())->resolve($request),
                'pagination' => [
                    'current_page' => $paginator->currentPage(),
                    'last_page' => $paginator->lastPage(),
                    'per_page' => $paginator->perPage(),
                    'total' => $paginator->total(),
                ],
            ], 'Lấy danh sách sản phẩm đang bán thành công.');
        } catch (Throwable $e) {
            report($e);

            return $this->error('Không thể tải danh sách sản phẩm đang bán. Vui lòng thử lại sau.', 500);
        }
    }

    /**
     * GET /api/home/categories
     * Trả về danh sách danh mục đang hoạt động (is_active = 1).
     */
    public function categories(HomeCategoriesRequest $request): JsonResponse
    {
        try {
            $categories = $this->homeService->getActiveCategories($request->limit());

            return $this->success(
                HomeCategoryResource::collection($categories)->resolve($request),
                'Lấy danh sách danh mục thành công.',
            );
        } catch (Throwable $e) {
            report($e);

            return $this->error('Không thể tải danh sách danh mục. Vui lòng thử lại sau.', 500);
        }
    }
}
