<?php

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\Admin\BrandController as AdminBrandController;
use App\Http\Controllers\Api\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Api\Admin\ProductController as AdminProductController;

// Health check API
Route::get('/health', function () {
    try {
        DB::select('SELECT 1');
        $dbStatus = 'connected';
    } catch (Throwable) {
        $dbStatus = 'disconnected';
    }

    return response()->json([
        'success' => true,
        'message' => 'Badminton Shop API is running',
        'data' => [
            'database' => $dbStatus,
        ],
    ]);
});

// Seller routes
require __DIR__ . '/SellerApi.php';

Route::middleware(['auth:sanctum', 'role:admin'])
    ->prefix('admin')
    ->group(function () {
        // Sản phẩm: xem/tìm kiếm/lọc & ẩn/hiện
        Route::get('/products', [AdminProductController::class, 'index']);
        Route::patch('/products/{product}/visibility', [AdminProductController::class, 'updateVisibility']);

        // Danh mục: CRUD
        Route::apiResource('categories', AdminCategoryController::class)->except(['show']);

        // Thương hiệu: CRUD
        Route::apiResource('brands', AdminBrandController::class)->except(['show']);
    });

// TODO: Các thành viên tự tạo nhánh và bổ sung routes theo module:
// - Admin (CRUD users, categories, brands, thống kê hệ thống)
// - Seller (quản lý sản phẩm, biến thể, đơn hàng của cửa hàng)
// - Customer (sản phẩm, giỏ hàng, đặt hàng, thanh toán Stripe/COD, đánh giá)
// - Chatbot (kết nối sang service FastAPI)
