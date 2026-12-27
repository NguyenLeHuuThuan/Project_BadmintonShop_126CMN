<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RoleMiddleware
{
    /**
     * Kiểm tra quyền truy cập theo vai trò (Mô hình 1: admin, seller, customer).
     * Cách dùng: ->middleware(['auth:sanctum', 'role:admin,seller'])
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Chưa xác thực người dùng.',
            ], 401);
        }

        $userRole = $user->role instanceof \BackedEnum ? $user->role->value : (string) $user->role;

        if (! in_array($userRole, $roles, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Bạn không có quyền thực hiện thao tác này.',
            ], 403);
        }

        if ($user->status !== 'active' || $user->email_verified_at === null) {
            return response()->json([
                'success' => false,
                'message' => 'Tài khoản hiện không còn quyền thực hiện thao tác này.',
            ], 403);
        }

        return $next($request);
    }
}
