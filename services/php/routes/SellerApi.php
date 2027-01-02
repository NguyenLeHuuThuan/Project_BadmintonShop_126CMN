<?php

use App\Http\Controllers\Api\Seller\SellerDashboardController;
use App\Http\Controllers\Api\Seller\SellerInventoryController;
use App\Http\Controllers\Api\Seller\SellerOrderController;
use App\Http\Controllers\Api\Seller\SellerProductController;
use App\Http\Controllers\Api\Seller\SellerRevenueController;
use App\Http\Controllers\Api\Seller\SellerStoreController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\Seller\SellerReviewController;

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

        Route::get('/catalog-options', [SellerProductController::class, 'catalogOptions']);

        Route::prefix('products')->group(function () {
            Route::get('/', [SellerProductController::class, 'index']);
            Route::post('/', [SellerProductController::class, 'store']);
            Route::get('/{product}', [SellerProductController::class, 'show'])->whereNumber('product');
            Route::put('/{product}', [SellerProductController::class, 'update'])->whereNumber('product');
            Route::patch('/{product}/visibility', [SellerProductController::class, 'updateVisibility'])->whereNumber('product');
            Route::patch('/{product}/stock', [SellerInventoryController::class, 'adjustProductStock'])->whereNumber('product');
            Route::post('/{product}/thumbnail', [SellerProductController::class, 'uploadThumbnail'])->whereNumber('product');
            Route::delete('/{product}', [SellerProductController::class, 'destroy'])->whereNumber('product');
        });

        Route::prefix('inventory')->group(function () {
            Route::get('/', [SellerInventoryController::class, 'index']);
            Route::patch('/products/{product}/stock', [SellerInventoryController::class, 'adjustProductStock'])->whereNumber('product');
            Route::patch('/variants/{variant}/stock', [SellerInventoryController::class, 'adjustVariantStock'])->whereNumber('variant');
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
        // KAN-94 - Quản lý đánh giá Seller
        Route::prefix('reviews')->group(function () {
            Route::get('/', [SellerReviewController::class, 'index']);

            Route::get('/stats', [SellerReviewController::class, 'statistics']);

            Route::post('/{id}/reply', [SellerReviewController::class, 'reply'])
                ->whereNumber('id');

            Route::patch('/{id}/reply', [SellerReviewController::class, 'updateReply'])
                ->whereNumber('id');
        });
    });
