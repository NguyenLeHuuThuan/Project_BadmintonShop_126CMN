<?php

use App\Http\Controllers\Api\Chat\ChatController;
use Illuminate\Support\Facades\Route;

Route::prefix('chat')
    ->middleware(['auth:sanctum'])
    ->group(function () {
        Route::get('/health', [ChatController::class, 'health']);
        Route::get('/sessions', [ChatController::class, 'sessions']);
        Route::get('/sessions/{sessionToken}/messages', [ChatController::class, 'messages'])
            ->where('sessionToken', '[A-Za-z0-9\-_]{1,100}');
        Route::post('/messages', [ChatController::class, 'sendMessage']);
        Route::delete('/sessions/{sessionToken}', [ChatController::class, 'destroySession'])
            ->where('sessionToken', '[A-Za-z0-9\-_]{1,100}');
    });
