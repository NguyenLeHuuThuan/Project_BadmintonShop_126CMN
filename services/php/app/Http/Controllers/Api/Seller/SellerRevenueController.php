<?php

namespace App\Http\Controllers\Api\Seller;

use App\Http\Controllers\Controller;
use App\Services\Seller\SellerRevenueService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SellerRevenueController extends Controller
{
    public function __construct(
        private readonly SellerRevenueService $revenueService,
    ) {}

    /**
     * GET /api/seller/revenue
     * Tổng hợp thống kê doanh thu (ngày/tháng/năm), giao dịch & số tiền thực nhận + lịch sử giao dịch.
     */
    public function index(Request $request): JsonResponse
    {
        $filters = $this->validateFilters($request);

        return $this->success(
            $this->revenueService->getOverview($filters),
            'Lấy dữ liệu quản lý doanh thu thành công.',
        );
    }

    /**
     * GET /api/seller/revenue/statistics
     * Thống kê doanh thu theo ngày, tháng, năm + Thống kê giao dịch & số tiền thực nhận.
     */
    public function statistics(Request $request): JsonResponse
    {
        $filters = $this->validateFilters($request);

        return $this->success(
            $this->revenueService->getStatistics($filters),
            'Lấy thống kê doanh thu và số tiền thực nhận thành công.',
        );
    }

    /**
     * GET /api/seller/revenue/history
     * Lịch sử doanh thu / danh sách giao dịch thanh toán có lọc & phân trang.
     */
    public function history(Request $request): JsonResponse
    {
        $filters = $this->validateFilters($request);

        return $this->success(
            $this->revenueService->getHistory($filters),
            'Lấy lịch sử doanh thu và giao dịch thành công.',
        );
    }

    /**
     * GET /api/seller/revenue/transactions/{payment}
     * Xem chi tiết một giao dịch thanh toán kèm đơn hàng.
     */
    public function showTransaction(int $payment): JsonResponse
    {
        $transaction = $this->revenueService->findTransaction($payment);

        if (! $transaction) {
            return $this->error('Không tìm thấy giao dịch thanh toán.', 404);
        }

        return $this->success($transaction, 'Lấy chi tiết giao dịch thành công.');
    }

    private function validateFilters(Request $request): array
    {
        return $request->validate([
            'period' => ['nullable', 'string', 'in:'.implode(',', SellerRevenueService::VALID_PERIODS)],
            'group_by' => ['nullable', 'string', 'in:'.implode(',', SellerRevenueService::VALID_GROUP_BY)],
            'start_date' => ['nullable', 'date_format:Y-m-d'],
            'end_date' => ['nullable', 'date_format:Y-m-d'],
            'status' => ['nullable', 'string', 'in:all,'.implode(',', SellerRevenueService::VALID_PAYMENT_STATUSES)],
            'provider' => ['nullable', 'string', 'in:all,'.implode(',', SellerRevenueService::VALID_PROVIDERS)],
            'search' => ['nullable', 'string', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
    }
}
