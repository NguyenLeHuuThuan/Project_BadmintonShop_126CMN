<?php

namespace App\Services\Auth;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthSession
{
    public static function signedIn(Request $request, User $user): string
    {
        $request->session()->forget([
            'auth.verification', 'auth.recovery', 'auth.reset', 'auth.social', 'auth.profile_email', 'auth.seller_profile_email',
        ]);
        $request->session()->regenerate();

        if ($user->password !== null) {
            $request->session()->put('password_hash_web', Auth::guard('web')->hashPasswordForCookie($user->password));
        } else {
            $request->session()->forget('password_hash_web');
        }

        return AuthRedirect::afterLogin($request, $user);
    }

    public static function statusMessage(?User $user): ?string
    {
        return match ($user?->status) {
            'active' => null,
            'inactive' => 'Tài khoản của bạn chưa được kích hoạt.',
            'banned' => 'Tài khoản của bạn đã bị khóa.',
            default => 'Tài khoản không còn khả dụng.',
        };
    }
}
