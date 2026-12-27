<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Customer\HomeService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class HomeController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly HomeService $homeService,
    ) {}

    /**
     * GET /api/home
     * Trả về toàn bộ dữ liệu động của trang chủ khách hàng.
     */
    public function index(Request $request): JsonResponse
    {
        $featuredLimit = $this->clampInt($request->integer('featured_limit', 4), 1, 12);
        $perPage = $this->clampInt($request->integer('per_page', 4), 1, 24);

        try {
            $data = $this->homeService->getHomeOverview($featuredLimit, $perPage);

            return $this->success($data, 'Lấy dữ liệu trang chủ thành công');
        } catch (Throwable $e) {
            report($e);

            return $this->error('Không thể tải dữ liệu trang chủ', 500);
        }
    }

    /**
     * GET /api/home/featured-products
     * Trả về danh sách sản phẩm nổi bật (is_featured = 1, status = active).
     */
    public function featuredProducts(Request $request): JsonResponse
    {
        $limit = $this->clampInt($request->integer('limit', 4), 1, 12);

        try {
            $data = $this->homeService->getFeaturedProducts($limit);

            return $this->success($data, 'Lấy danh sách sản phẩm nổi bật thành công');
        } catch (Throwable $e) {
            report($e);

            return $this->error('Không thể tải danh sách sản phẩm nổi bật', 500);
        }
    }

    /**
     * GET /api/home/products
     * Trả về danh sách sản phẩm đang bán có phân trang (status = active).
     */
    public function products(Request $request): JsonResponse
    {
        $page = max(1, $request->integer('page', 1));
        $perPage = $this->clampInt($request->integer('per_page', 4), 1, 24);

        try {
            $data = $this->homeService->getActiveProducts($page, $perPage);

            return $this->success($data, 'Lấy danh sách sản phẩm đang bán thành công');
        } catch (Throwable $e) {
            report($e);

            return $this->error('Không thể tải danh sách sản phẩm đang bán', 500);
        }
    }

    /**
     * GET /api/home/categories
     * Trả về danh sách danh mục đang hoạt động (is_active = 1).
     */
    public function categories(Request $request): JsonResponse
    {
        $limit = $request->has('limit')
            ? $this->clampInt($request->integer('limit', 10), 1, 50)
            : null;

        try {
            $data = $this->homeService->getActiveCategories($limit);

            return $this->success($data, 'Lấy danh sách danh mục thành công');
        } catch (Throwable $e) {
            report($e);

            return $this->error('Không thể tải danh sách danh mục', 500);
        }
    }

    private function clampInt(int $value, int $min, int $max): int
    {
        return max($min, min($max, $value));
    }
}
