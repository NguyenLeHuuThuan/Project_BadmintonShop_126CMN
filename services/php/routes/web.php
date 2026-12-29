<?php

use App\Http\Controllers\Api\Auth\AuthController;
use App\Http\Controllers\Api\Auth\ForgotPasswordController;
use App\Http\Controllers\Api\Auth\ProfileController;
use App\Http\Controllers\Api\Auth\SocialAuthController;
use App\Http\Controllers\Api\Customer\AddressController;
use App\Http\Controllers\Api\Customer\CartController;
use App\Http\Controllers\Api\Customer\EmailController;
use App\Http\Controllers\Api\Customer\OrderController;
use App\Http\Controllers\Api\Customer\ReviewController;
use App\Http\Controllers\Api\Seller\EmailController as SellerEmailController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'name' => config('app.name'),
        'status' => 'ok',
    ]);
});

Route::get('/auth/{provider}/redirect', [SocialAuthController::class, 'redirect'])
    ->whereIn('provider', ['google', 'facebook'])->block();
Route::get('/auth/{provider}/callback', [SocialAuthController::class, 'callback'])
    ->whereIn('provider', ['google', 'facebook'])->block();

Route::prefix('api/auth')->group(function () {
    Route::get('/session', [AuthController::class, 'session'])->middleware('auth.session')->block();
    Route::middleware(['auth:web', 'auth.session'])->group(function () {
        Route::post('/profile', [ProfileController::class, 'update'])->block();
        Route::post('/profile/password', [ProfileController::class, 'changePassword'])->block();
        Route::post('/profile/avatar', [ProfileController::class, 'uploadAvatar'])->block();
        Route::delete('/profile/avatar', [ProfileController::class, 'destroyAvatar'])->block();
    });
    Route::prefix('seller/profile/email')->middleware(['auth:web', 'auth.session', 'role:seller'])->group(function () {
        Route::post('/', [SellerEmailController::class, 'send'])->block();
        Route::post('/resend', [SellerEmailController::class, 'resend'])->block();
        Route::post('/verify', [SellerEmailController::class, 'verify'])->block();
    });
    Route::middleware(['auth:web', 'auth.session', 'role:customer'])->group(function () {
        Route::post('/profile/email', [EmailController::class, 'send'])->block();
        Route::post('/profile/email/verify', [EmailController::class, 'verify'])->block();
        Route::get('/addresses', [AddressController::class, 'index']);
        Route::post('/addresses', [AddressController::class, 'save'])->block();
        Route::patch('/addresses/{address}', [AddressController::class, 'save'])->whereNumber('address')->block();
        Route::patch('/addresses/{address}/default', [AddressController::class, 'makeDefault'])->whereNumber('address')->block();
        Route::delete('/addresses/{address}', [AddressController::class, 'destroy'])->whereNumber('address')->block();
        Route::get('/orders', [OrderController::class, 'index']);
        Route::post('/orders/{order}/cancel', [OrderController::class, 'cancel'])->whereNumber('order')->block();
        Route::post('/orders/{order}/reorder', [CartController::class, 'reorder'])->whereNumber('order')->block();
        Route::get('/cart', [CartController::class, 'index']);
        Route::post('/cart', [CartController::class, 'store'])->block();
        Route::patch('/cart/{item}', [CartController::class, 'update'])->whereNumber('item')->block();
        Route::delete('/cart/{item}', [CartController::class, 'destroy'])->whereNumber('item')->block();
        Route::get('/reviews', [ReviewController::class, 'index']);
        Route::post('/orders/{order}/reviews/{product}', [ReviewController::class, 'store'])->whereNumber(['order', 'product'])->block();
        Route::patch('/reviews/{review}', [ReviewController::class, 'update'])->whereNumber('review')->block();
        Route::delete('/reviews/{review}', [ReviewController::class, 'destroy'])->whereNumber('review')->block();
    });
    Route::post('/login', [AuthController::class, 'login'])->block();
    Route::post('/logout', [AuthController::class, 'logout'])->block();
    Route::post('/register', [AuthController::class, 'register'])->block();
    Route::post('/registration/verify', [AuthController::class, 'verifyEmail'])->block();
    Route::post('/registration/resend', [AuthController::class, 'resendVerification'])->block();
    Route::post('/password/email', [ForgotPasswordController::class, 'send'])->block();
    Route::post('/password/verify', [ForgotPasswordController::class, 'verify'])->block();
    Route::post('/password/reset', [ForgotPasswordController::class, 'reset'])->block();
    Route::post('/social/verify', [SocialAuthController::class, 'verify'])->block();
    Route::post('/social/resend', [SocialAuthController::class, 'resend'])->block();
    Route::get('/social/{provider}/redirect', [SocialAuthController::class, 'redirect'])
        ->whereIn('provider', ['google', 'facebook'])->block();
    Route::get('/social/{provider}/callback', [SocialAuthController::class, 'callback'])
        ->whereIn('provider', ['google', 'facebook'])->block();
});
