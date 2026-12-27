<?php

namespace App\Services\Auth;

use App\Models\User;
use Illuminate\Http\Request;

class AuthRedirect
{
    public static function path(?string $path, ?User $user = null): ?string
    {
        if (! $path || strlen($path) > 2048) {
            return null;
        }

        $route = explode('?', explode('#', $path, 2)[0], 2)[0];

        if (preg_match('/^\/(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]*$/D', $route) !== 1
            || preg_match('/[\x00-\x20\x7f]/', $path) === 1
            || str_contains($path, '\\')
            || array_intersect(explode('/', $route), ['.', '..'])) {
            return null;
        }

        $firstSegment = explode('/', $route)[1];

        if (in_array($firstSegment, ['api', 'login', 'register', 'forgot-password', 'reset-password',
            'verify-email', 'reset-code', 'verify-social'], true)) {
            return null;
        }

        if ($firstSegment === 'admin' && ($user && ! $user->isAdmin()
            || rtrim($route, '/') === '/admin/login')) {
            return null;
        }

        if ($firstSegment === 'seller' && $user && ! $user->isSeller() && ! $user->isAdmin()) {
            return null;
        }

        return $path;
    }

    public static function afterLogin(Request $request, User $user): string
    {
        $saved = $request->session()->pull('url.intended');
        $path = $request->input('intended', $saved);

        if (is_string($path)) {
            // Laravel may store the full frontend URL when it captures an intended destination.
            $base = self::frontend('');
            if (str_starts_with($path, $base.'/')) {
                $path = substr($path, strlen($base));
            }

            $safe = self::path($path, $user);
            if ($safe !== null) {
                return $safe;
            }
        }

        return match (true) {
            $user->isAdmin() => '/admin/dashboard',
            $user->isSeller() => '/seller/dashboard',
            default => '/',
        };
    }

    public static function frontend(string $path): string
    {
        return rtrim(config('app.frontend_url'), '/').$path;
    }
}
