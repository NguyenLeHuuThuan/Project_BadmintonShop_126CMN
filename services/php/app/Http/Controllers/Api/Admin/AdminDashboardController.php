<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminDashboardService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminDashboardController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly AdminDashboardService $dashboardService,
    ) {}

    // Lấy thống kê tổng quan Dashboard
    public function summary(): JsonResponse
    {
        return $this->success(
            $this->dashboardService->getSummary(),
            'Lấy thống kê tổng quan thành công'
        )->header('Cache-Control', 'no-store');
    }
    /**
 * Lấy thống kê doanh thu theo tháng
 */
public function monthlyRevenue(Request $request): JsonResponse
{
    $validated = $request->validate([
        'year' => ['sometimes', 'integer', 'min:2000', 'max:2100'],
    ]);

    $year = (int) ($validated['year'] ?? now()->year);

    return $this->success(
        [
            'year' => $year,
            'monthly_revenue' => $this->dashboardService
                ->getMonthlyRevenue($year),
        ],
        'Lấy thống kê doanh thu theo tháng thành công'
    )->header('Cache-Control', 'no-store');
}
/**
 * Lấy thống kê số lượng đơn hàng theo tháng
 */
public function monthlyOrders(Request $request): JsonResponse
{
    $validated = $request->validate([
        'year' => ['sometimes', 'integer', 'min:2000', 'max:2100'],
    ]);

    $year = (int) ($validated['year'] ?? now()->year);

    return $this->success(
        [
            'year' => $year,
            'monthly_orders' => $this->dashboardService
                ->getMonthlyOrders($year),
        ],
        'Lấy thống kê số lượng đơn hàng theo tháng thành công'
    )->header('Cache-Control', 'no-store');
}
/**
 * Lấy thống kê trạng thái đơn hàng
 */
public function orderStatus(): JsonResponse
{
    return $this->success(
        $this->dashboardService->getOrderStatus(),
        'Lấy thống kê trạng thái đơn hàng thành công'
    )->header('Cache-Control', 'no-store');
}
}