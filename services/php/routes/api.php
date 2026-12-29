<?php

use App\Http\Controllers\Api\HomeController;
use App\Http\Controllers\Api\CustomerProductController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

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

// Admin routes
require __DIR__ . '/admin_orders.php';

// Chatbot AI RAG routes (authenticated users only)
require __DIR__ . '/chat.php';


// TODO: Các thành viên tự tạo nhánh và bổ sung routes theo module:
// - Admin (CRUD users, categories, brands, thống kê hệ thống)
// - Seller (quản lý sản phẩm, biến thể, đơn hàng của cửa hàng)
// - Customer (sản phẩm, giỏ hàng, đặt hàng, thanh toán Stripe/COD, đánh giá)
// - Chatbot (kết nối sang service FastAPI)
