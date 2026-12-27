<?php

namespace App\Http\Controllers\Api\Seller;

use App\Http\Controllers\Controller;
use App\Services\Seller\SellerDashboardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SellerDashboardController extends Controller
{
    public function __construct(
        private readonly SellerDashboardService $dashboardService,
    ) {}

    /**
     * GET /api/seller/dashboard
     * Trả về tổng hợp toàn bộ dữ liệu Dashboard Seller.
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period' => ['nullable', 'string', 'in:'.implode(',', SellerDashboardService::VALID_PERIODS)],
            'low_stock_threshold' => ['nullable', 'integer', 'min:0', 'max:100'],
            'recent_limit' => ['nullable', 'integer', 'min:1', 'max:20'],
            'top_limit' => ['nullable', 'integer', 'min:1', 'max:20'],
        ]);

        $data = $this->dashboardService->getOverview(
            period: $validated['period'] ?? '6m',
            lowStockThreshold: (int) ($validated['low_stock_threshold'] ?? 5),
            recentLimit: (int) ($validated['recent_limit'] ?? 5),
            topLimit: (int) ($validated['top_limit'] ?? 4),
        );

        return $this->success($data, 'Lấy dữ liệu tổng quan Dashboard Seller thành công.');
    }

    /**
     * GET /api/seller/dashboard/summary
     * Tổng doanh thu, số đơn hàng, số sản phẩm & đánh giá cửa hàng.
     */
    public function summary(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period' => ['nullable', 'string', 'in:'.implode(',', SellerDashboardService::VALID_PERIODS)],
            'low_stock_threshold' => ['nullable', 'integer', 'min:0', 'max:100'],
        ]);

        $data = $this->dashboardService->getSummary(
            period: $validated['period'] ?? '6m',
            lowStockThreshold: (int) ($validated['low_stock_threshold'] ?? 5),
        );

        return $this->success($data, 'Lấy thống kê tổng quan cửa hàng thành công.');
    }

    /**
     * GET /api/seller/dashboard/low-stock
     * Danh sách sản phẩm sắp hết hàng / hết hàng.
     */
    public function lowStock(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'threshold' => ['nullable', 'integer', 'min:0', 'max:100'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $data = $this->dashboardService->getLowStockProducts(
            threshold: (int) ($validated['threshold'] ?? 5),
            limit: (int) ($validated['limit'] ?? 10),
        );

        return $this->success($data, 'Lấy danh sách sản phẩm sắp hết hàng thành công.');
    }

    /**
     * GET /api/seller/dashboard/revenue-chart
     * Biểu đồ doanh thu & đơn hàng theo thời gian.
     */
    public function revenueChart(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period' => ['nullable', 'string', 'in:'.implode(',', SellerDashboardService::VALID_PERIODS)],
        ]);

        $period = $validated['period'] ?? '6m';
        $series = $this->dashboardService->getRevenueChart($period);

        return $this->success([
            'period' => $period,
            'series' => $series,
        ], 'Lấy dữ liệu biểu đồ doanh thu thành công.');
    }

    /**
     * GET /api/seller/dashboard/recent-orders
     * Danh sách đơn hàng gần đây.
     */
    public function recentOrders(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'limit' => ['nullable', 'integer', 'min:1', 'max:30'],
        ]);

        $data = $this->dashboardService->getRecentOrders(
            limit: (int) ($validated['limit'] ?? 5),
        );

        return $this->success($data, 'Lấy danh sách đơn hàng gần đây thành công.');
    }

    /**
     * GET /api/seller/dashboard/top-products
     * Danh sách sản phẩm bán chạy.
     */
    public function topProducts(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'limit' => ['nullable', 'integer', 'min:1', 'max:30'],
        ]);

        $data = $this->dashboardService->getTopSellingProducts(
            limit: (int) ($validated['limit'] ?? 4),
        );

        return $this->success($data, 'Lấy danh sách sản phẩm bán chạy thành công.');
    }
}
