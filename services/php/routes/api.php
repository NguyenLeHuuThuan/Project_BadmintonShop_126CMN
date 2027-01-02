<?php

use App\Http\Controllers\Api\Admin\BrandController as AdminBrandController;
use App\Http\Controllers\Api\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Api\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Api\Customer\CustomerProductController;
use App\Http\Controllers\Api\Customer\HomeController;
use App\Http\Controllers\Api\Admin\SellerController;
use App\Http\Controllers\Api\Admin\SellerRegistrationController;
use App\Http\Controllers\Api\Admin\StoreController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\Admin\AdminDashboardController;
use App\Http\Controllers\Api\Admin\AdminCustomerController;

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

// Customer Home Page APIs (public storefront)
Route::prefix('home')->group(function () {
    Route::get('/', [HomeController::class, 'index']);
    Route::get('/featured-products', [HomeController::class, 'featuredProducts']);
    Route::get('/products', [HomeController::class, 'products']);
    Route::get('/categories', [HomeController::class, 'categories']);
});

// Customer public product routes
Route::get('/products', [CustomerProductController::class, 'index']);
Route::get('/products/{id}', [CustomerProductController::class, 'show']);

// Seller routes
require __DIR__ . '/SellerApi.php';

Route::middleware(['auth:sanctum', 'role:admin'])
    ->prefix('admin')
    ->group(function () {
        // Thống kê tổng quan Dashboard
        Route::get('/dashboard/summary', [AdminDashboardController::class, 'summary']);
        // Thống kê doanh thu theo tháng
        Route::get('/dashboard/monthly-revenue', [AdminDashboardController::class, 'monthlyRevenue']);
        // Thống kê số lượng đơn hàng theo tháng
        Route::get('/dashboard/monthly-orders', [AdminDashboardController::class, 'monthlyOrders']);
        // Thống kê trạng thái đơn hàng
        Route::get('/dashboard/order-status', [AdminDashboardController::class, 'orderStatus']);
        // Quản lý khách hàng
        Route::get('/customers', [AdminCustomerController::class, 'index']);
        // Thêm khách hàng
        Route::post('/customers', [AdminCustomerController::class, 'store']);
        // Xem chi tiết khách hàng
        Route::get('/customers/{id}', [AdminCustomerController::class, 'show'])
            ->whereNumber('id');
        // Cập nhật thông tin khách hàng
        Route::put('/customers/{id}', [AdminCustomerController::class, 'update'])
            ->whereNumber('id');
            // Khóa và mở khóa tài khoản khách hàng
        Route::patch('/customers/{id}/status', [AdminCustomerController::class, 'updateStatus'])
            ->whereNumber('id');
        // Xóa mềm tài khoản khách hàng
        Route::delete('/customers/{id}', [AdminCustomerController::class, 'destroy'])
            ->whereNumber('id');
        // Sản phẩm: xem/tìm kiếm/lọc & ẩn/hiện
        Route::get('/products', [AdminProductController::class, 'index']);
        Route::patch('/products/{product}/visibility', [AdminProductController::class, 'updateVisibility']);

        // Danh mục: CRUD
        Route::apiResource('categories', AdminCategoryController::class)->except(['show']);

        // Thương hiệu: CRUD
        Route::apiResource('brands', AdminBrandController::class)->except(['show']);

        // Quản lý người bán (CRUD)
        Route::apiResource('sellers', SellerController::class);

        // Duyệt đăng ký người bán (xem hồ sơ, duyệt, từ chối kèm lưu lý do)
        Route::get('seller-registrations', [SellerRegistrationController::class, 'index']);
        Route::get('seller-registrations/{registration}', [SellerRegistrationController::class, 'show']);
        Route::patch('seller-registrations/{registration}/approve', [SellerRegistrationController::class, 'approve']);
        Route::patch('seller-registrations/{registration}/reject', [SellerRegistrationController::class, 'reject']);

        // Quản lý cửa hàng (xem, cập nhật trạng thái)
        Route::get('stores', [StoreController::class, 'index']);
        Route::get('stores/{store}', [StoreController::class, 'show']);
        Route::patch('stores/{store}/status', [StoreController::class, 'updateStatus']);
    });
// Admin routes
require __DIR__ . '/admin_orders.php';

// Chatbot AI RAG routes (authenticated users only)
require __DIR__ . '/chat.php';


// TODO: Các thành viên tự tạo nhánh và bổ sung routes theo module:
// - Admin (CRUD users, categories, brands, thống kê hệ thống)
// - Seller (quản lý sản phẩm, biến thể, đơn hàng của cửa hàng)
// - Customer (sản phẩm, giỏ hàng, đặt hàng, thanh toán Stripe/COD, đánh giá)
// - Chatbot (kết nối sang service FastAPI)
