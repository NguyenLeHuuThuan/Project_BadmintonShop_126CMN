<?php

use App\Http\Controllers\Api\Seller\SellerDashboardController;
use App\Http\Controllers\Api\Seller\SellerOrderController;
use App\Http\Controllers\Api\Seller\SellerRevenueController;
use App\Http\Controllers\Api\Seller\SellerStoreController;
use Illuminate\Support\Facades\Route;

Route::prefix('seller/store')->group(function () {
    Route::get('/', [SellerStoreController::class, 'show']);
    Route::put('/', [SellerStoreController::class, 'update']);
    Route::post('/avatar', [SellerStoreController::class, 'updateAvatar']);
});

Route::prefix('seller')
    ->middleware(['auth:sanctum', 'role:seller,admin'])
    ->group(function () {
        Route::prefix('dashboard')->group(function () {
            Route::get('/', [SellerDashboardController::class, 'index']);
            Route::get('/summary', [SellerDashboardController::class, 'summary']);
            Route::get('/low-stock', [SellerDashboardController::class, 'lowStock']);
            Route::get('/revenue-chart', [SellerDashboardController::class, 'revenueChart']);
            Route::get('/recent-orders', [SellerDashboardController::class, 'recentOrders']);
            Route::get('/top-products', [SellerDashboardController::class, 'topProducts']);
        });

        Route::prefix('revenue')->group(function () {
            Route::get('/', [SellerRevenueController::class, 'index']);
            Route::get('/statistics', [SellerRevenueController::class, 'statistics']);
            Route::get('/history', [SellerRevenueController::class, 'history']);
            Route::get('/transactions/{payment}', [SellerRevenueController::class, 'showTransaction'])
                ->whereNumber('payment');
        });

        Route::prefix('orders')->group(function () {
            Route::get('/', [SellerOrderController::class, 'index']);
            Route::get('/{order}', [SellerOrderController::class, 'show'])->whereNumber('order');
            Route::patch('/{order}/status', [SellerOrderController::class, 'updateStatus'])->whereNumber('order');
        });
    });
