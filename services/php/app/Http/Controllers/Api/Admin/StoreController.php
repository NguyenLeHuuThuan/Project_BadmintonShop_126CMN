<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateStoreStatusRequest;
use App\Http\Resources\Admin\AdminStoreResource;
use App\Models\Store;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class StoreController extends Controller
{
    use ApiResponse;

    public function index(): JsonResponse
    {
        $stores = Store::query()
            ->with('owner')
            ->latest('id')
            ->get();

        return $this->success(
            AdminStoreResource::collection($stores),
            'Lấy danh sách cửa hàng thành công.'
        );
    }

    public function show(Store $store): JsonResponse
    {
        $store->load('owner');

        return $this->success(
            new AdminStoreResource($store),
            'Lấy chi tiết cửa hàng thành công.'
        );
    }

    public function updateStatus(
        UpdateStoreStatusRequest $request,
        Store $store
    ): JsonResponse {
        $store->update([
            'status' => $request->validated('status'),
        ]);

        $store->load('owner');

        return $this->success(
            new AdminStoreResource($store),
            'Cập nhật trạng thái cửa hàng thành công.'
        );
    }
}