<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ForgotPasswordController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\SocialAuthController;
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
