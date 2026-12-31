<?php

namespace App\Services\Admin;

use App\Models\User;
use App\Models\Product;
use App\Models\Order;
use App\Enums\UserRole;

class AdminDashboardService
{
    /**
     * Thống kê tổng quan hệ thống
     */
    public function getSummary(): array
    {
        // Tổng số khách hàng
        $totalCustomers = User::where(
            'role',
            UserRole::CUSTOMER->value
        )->count();

        // Tổng số người bán
        $totalSellers = User::where(
            'role',
            UserRole::SELLER->value
        )->count();

        // Tổng số sản phẩm
        $totalProducts = Product::count();

        // Tổng số đơn hàng
        $totalOrders = Order::count();
        // Tổng doanh thu từ các đơn hàng đã thanh toán và chưa bị hủy
        $totalRevenue = Order::query()
            ->where('payment_status', 'paid')
            ->where('order_status', '!=', 'cancelled')
            ->sum('total_amount');

        return [
            'total_customers' => $totalCustomers,
            'total_sellers'   => $totalSellers,
            'total_products'  => $totalProducts,
            'total_orders'    => $totalOrders,
            'total_revenue'   => (float) $totalRevenue,
        ];
    }
    /**
 * Thống kê doanh thu theo từng tháng trong năm
 */
public function getMonthlyRevenue(int $year): array
{
    $revenues = Order::query()
        ->selectRaw('MONTH(created_at) as month, SUM(total_amount) as revenue')
        ->whereYear('created_at', $year)
        ->where('payment_status', 'paid')
        ->where('order_status', '!=', 'cancelled')
        ->groupByRaw('MONTH(created_at)')
        ->orderBy('month')
        ->pluck('revenue', 'month');

    $monthlyRevenue = [];

    // Đảm bảo luôn có đủ 12 tháng
    for ($month = 1; $month <= 12; $month++) {
        $monthlyRevenue[] = [
            'month' => $month,
            'revenue' => (float) ($revenues[$month] ?? 0),
        ];
    }

    return $monthlyRevenue;
}
/**
 * Thống kê số lượng đơn hàng theo từng tháng trong năm
 */
public function getMonthlyOrders(int $year): array
{
    $orders = Order::query()
        ->selectRaw('MONTH(created_at) as month, COUNT(*) as total_orders')
        ->whereYear('created_at', $year)
        ->groupByRaw('MONTH(created_at)')
        ->orderBy('month')
        ->pluck('total_orders', 'month');

    $monthlyOrders = [];

    // Đảm bảo luôn có đủ 12 tháng
    for ($month = 1; $month <= 12; $month++) {
        $monthlyOrders[] = [
            'month' => $month,
            'total_orders' => (int) ($orders[$month] ?? 0),
        ];
    }

    return $monthlyOrders;
}
/**
 * Thống kê trạng thái đơn hàng
 */
public function getOrderStatus(): array
{
    $statuses = Order::query()
        ->selectRaw('order_status, COUNT(*) as total')
        ->groupBy('order_status')
        ->pluck('total', 'order_status');

    // Đơn hàng đã hoàn thành
    $completed = (int) ($statuses['delivered'] ?? 0);

    // Đơn hàng đang chờ, đã xác nhận hoặc đang giao
    $processing = (int) ($statuses['pending'] ?? 0)
        + (int) ($statuses['confirmed'] ?? 0)
        + (int) ($statuses['shipping'] ?? 0);

    // Đơn hàng đã hủy
    $cancelled = (int) ($statuses['cancelled'] ?? 0);

    // Tổng số đơn hàng
    $total = $completed + $processing + $cancelled;

    return [
        'total_orders' => $total,

        'completed' => [
            'count' => $completed,
            'percentage' => $total > 0
                ? round($completed / $total * 100, 2)
                : 0,
        ],

        'processing' => [
            'count' => $processing,
            'percentage' => $total > 0
                ? round($processing / $total * 100, 2)
                : 0,
        ],

        'cancelled' => [
            'count' => $cancelled,
            'percentage' => $total > 0
                ? round($cancelled / $total * 100, 2)
                : 0,
        ],
    ];
}
}