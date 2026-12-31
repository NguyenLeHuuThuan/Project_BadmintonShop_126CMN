<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminDashboardService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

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
}