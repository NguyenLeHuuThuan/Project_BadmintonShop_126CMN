<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminOrderFilterRequest;
use App\Http\Requests\Admin\AdminOrderStatusUpdateRequest;
use App\Http\Resources\AdminOrderResource;
use App\Models\Order;
use App\Services\Admin\AdminOrderService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class AdminOrderController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly AdminOrderService $adminOrderService,
    ) {}

    public function index(AdminOrderFilterRequest $request): JsonResponse
    {
        $result = $this->adminOrderService->listOrders($request->validated());
        $paginator = $result['paginator'];

        return $this->success([
            'orders' => AdminOrderResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'summary' => $result['summary'],
            'handlers' => $result['handlers'],
        ], 'Lấy danh sách đơn hàng thành công')->header('Cache-Control', 'no-store');
    }

    public function show(int $order): JsonResponse
    {
        $detail = $this->adminOrderService->getOrderDetail($order);

        return $this->success(
            (new AdminOrderResource($detail))->resolve(),
            'Lấy chi tiết đơn hàng thành công'
        )->header('Cache-Control', 'no-store');
    }

    public function updateStatus(AdminOrderStatusUpdateRequest $request, int $order): JsonResponse
    {
        $existingOrder = Order::query()->findOrFail($order);
        $updated = $this->adminOrderService->updateOrderStatus(
            $existingOrder,
            $request->validated(),
            $request->user()
        );

        return $this->success(
            (new AdminOrderResource($updated))->resolve(),
            'Cập nhật trạng thái đơn hàng thành công'
        );
    }
}
