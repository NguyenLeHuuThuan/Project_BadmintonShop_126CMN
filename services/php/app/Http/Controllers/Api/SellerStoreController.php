<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storages;

class SellerStoreController extends Controller
{
    /**
     * Lấy thông tin của hàng ( tài khoản seller) & thống kê tổng quan
     * Get api/seller/store
     */
    public function show(Request $request){
        // láy user seller đang đăng nhập
        $seller = $request -> user();

        if(!$seller){
            $seller = DB::table('users')
            ->where('role', 'seller')
            ->whereNull('deleted_at')
            ->first();
        }

        if (!$seller) {
            return response()->json([
                'message' => 'Không tìm thấy thông tin cửa hàng.',
            ], 404);
        }

        // Thống kê từ các bảng products, orders, reviews
        $productCount = DB::table('products')
            ->whereNull('deleted_at')
            ->where('status', 'active')
            ->count();

        $orderCount = DB::table('orders')->count();

        $revenue = DB::table('orders')
            ->where('order_status', '!=', 'cancelled')
            ->where('payment_status', 'paid')
            ->sum('total_amount');

        $avgRating = DB::table('reviews')
            ->where('is_approved', 1)
            ->avg('rating');

        return response()->json([
            'data' => [
                'id'            => $seller->id,
                'name'          => $seller->name,
                'username'      => $seller->username,
                'email'         => $seller->email,
                'phone'         => $seller->phone,
                'address'       => $seller->address,
                'avatar'        => $seller->avatar,
                'status'        => $seller->status,
                'created_at'    => $seller->created_at,
                'product_count' => (int) $productCount,
                'order_count'   => (int) $orderCount,
                'revenue'       => (float) $revenue,
                'rating'        => $avgRating ? round((float) $avgRating, 1) : 0,
            ],
        ]);
    }

    /**
     * Cập nhật thông tin cửa hàng
     * PUT /api/seller/store
     */
    public function update(Request $request)
    {
        $seller = $request->user();

        if (!$seller) {
            $seller = DB::table('users')
                ->where('role', 'seller')
                ->whereNull('deleted_at')
                ->first();
        }

        if (!$seller) {
            return response()->json([
                'message' => 'Không tìm thấy thông tin cửa hàng.',
            ], 404);
        }

        $validated = $request->validate([
            'name'    => 'required|string|max:255',
            'email'   => 'required|email|max:255|unique:users,email,' . $seller->id,
            'phone'   => 'nullable|string|max:20',
            'address' => 'nullable|string',
            'status'  => 'required|in:active,inactive',
        ]);

        DB::table('users')
            ->where('id', $seller->id)
            ->update([
                'name'       => $validated['name'],
                'email'      => $validated['email'],
                'phone'      => $validated['phone'] ?? null,
                'address'    => $validated['address'] ?? null,
                'status'     => $validated['status'],
                'updated_at' => now(),
            ]);

        return $this->show($request);
    }

    /**
     * Tải lên ảnh bìa / avatar cửa hàng
     * POST /api/seller/store/avatar
     */
    public function updateAvatar(Request $request)
    {
        $seller = $request->user();

        if (!$seller) {
            $seller = DB::table('users')
                ->where('role', 'seller')
                ->whereNull('deleted_at')
                ->first();
        }

        if (!$seller) {
            return response()->json([
                'message' => 'Không tìm thấy thông tin cửa hàng.',
            ], 404);
        }

        $request->validate([
            'avatar' => 'required|image|mimes:jpg,jpeg,png,webp|max:2048',
        ]);

        $path = $request->file('avatar')->store('store-avatars', 'public');
        $url = asset(Storage::url($path));

        DB::table('users')
            ->where('id', $seller->id)
            ->update([
                'avatar'     => $url,
                'updated_at' => now(),
            ]);

        return response()->json([
            'message' => 'Cập nhật ảnh bìa thành công.',
            'avatar'  => $url,
        ]);
    }
}
