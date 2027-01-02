<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreSellerRequest;
use App\Http\Requests\Admin\UpdateSellerRequest;
use App\Http\Resources\Admin\AdminSellerResource;
use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

class SellerController extends Controller
{
    use ApiResponse;

    public function index(): JsonResponse
    {
        $sellers = User::query()
            ->where('role', UserRole::SELLER)
            ->latest('id')
            ->get();

        return $this->success(
            AdminSellerResource::collection($sellers),
            'Lấy danh sách người bán thành công.'
        );
    }

    public function store(StoreSellerRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $seller = User::create([
            'name' => trim($validated['name']),
            'email' => strtolower(trim($validated['email'])),
            'phone' => trim($validated['phone']),
            'role' => UserRole::SELLER,
            'status' => $validated['status'] ?? 'active',
            'password' => $validated['password'] ?? Str::random(24),
        ]);

        return $this->success(
            new AdminSellerResource($seller),
            'Thêm người bán thành công.',
            201
        );
    }

    public function show(User $seller): JsonResponse
    {
        if (!$seller->isSeller()) {
            return $this->error('Không tìm thấy người bán.', 404);
        }

        return $this->success(
            new AdminSellerResource($seller),
            'Lấy thông tin người bán thành công.'
        );
    }

    public function update(UpdateSellerRequest $request, User $seller): JsonResponse
    {
        if (!$seller->isSeller()) {
            return $this->error('Không tìm thấy người bán.', 404);
        }

        $validated = $request->validated();
        $data = [];

        if (array_key_exists('name', $validated)) {
            $data['name'] = trim($validated['name']);
        }
        if (array_key_exists('email', $validated)) {
            $data['email'] = strtolower(trim($validated['email']));
        }
        if (array_key_exists('phone', $validated)) {
            $data['phone'] = trim($validated['phone']);
        }
        if (array_key_exists('status', $validated)) {
            $data['status'] = $validated['status'];
        }

        $seller->update($data);

        return $this->success(
            new AdminSellerResource($seller),
            'Cập nhật người bán thành công.'
        );
    }

    public function destroy(User $seller): JsonResponse
    {
        if (!$seller->isSeller()) {
            return $this->error('Không tìm thấy người bán.', 404);
        }

        if (
            Store::where('owner_id', $seller->id)->exists() ||
            Product::where('created_by', $seller->id)->exists()
        ) {
            return $this->error(
                'Không thể xóa người bán đang có cửa hàng hoặc sản phẩm.',
                409
            );
        }

        $seller->delete();

        return $this->success(null, 'Xóa người bán thành công.');
    }
}