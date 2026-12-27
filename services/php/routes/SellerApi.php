<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\SellerStoreController;

Route::prefix('seller/store')->group(function () {
    Route::get('/', [SellerStoreController::class, 'show']);
    Route::put('/', [SellerStoreController::class, 'update']);
    Route::post('/avatar', [SellerStoreController::class, 'updateAvatar']);
});