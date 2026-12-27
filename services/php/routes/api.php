<?php

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

// Health check API
Route::get('/health', function () {
    try {
        DB::select('SELECT 1');
        $dbStatus = 'connected';
    } catch (\Throwable) {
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


// TODO: Các thành viên tự tạo nhánh và bổ sung routes theo module:
// - Auth (login username/password, register + Mailtrap OTP, Google/Facebook Social Login)
// - Admin (CRUD users, categories, brands, thống kê hệ thống)
// - Seller (quản lý sản phẩm, biến thể, đơn hàng của cửa hàng)
// - Customer (sản phẩm, giỏ hàng, đặt hàng, thanh toán Stripe/COD, đánh giá)
// - Chatbot (kết nối sang service FastAPI)
