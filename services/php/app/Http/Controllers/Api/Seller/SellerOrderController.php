<?php

namespace App\Http\Controllers\Api\Seller;

use App\Http\Controllers\Controller;
use App\Http\Requests\Seller\SellerOrderFilterRequest;
use App\Http\Requests\Seller\UpdateSellerOrderStatusRequest;
use App\Http\Resources\Seller\SellerOrderResource;
use App\Models\Order;
use App\Services\Seller\SellerOrderService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class SellerOrderController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly SellerOrderService $orderService,
    ) {}

    public function index(SellerOrderFilterRequest $request): JsonResponse
    {
        $result = $this->orderService->listOrders($request->validated());
        $paginator = $result['paginator'];

        return $this->success([
            'orders' => SellerOrderResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'summary' => $result['summary'],
        ], 'Lấy danh sách đơn hàng thành công.')->header('Cache-Control', 'no-store');
    }

    public function show(int $order): JsonResponse
    {
        $detail = $this->orderService->getOrderDetail($order);

        return $this->success(
            (new SellerOrderResource($detail))->resolve(),
            'Lấy chi tiết đơn hàng thành công.'
        )->header('Cache-Control', 'no-store');
    }

    public function updateStatus(UpdateSellerOrderStatusRequest $request, int $order): JsonResponse
    {
        $existingOrder = Order::query()->findOrFail($order);
        $updated = $this->orderService->updateOrderStatus(
            $existingOrder,
            $request->validated(),
            $request->user()
        );

        return $this->success(
            (new SellerOrderResource($updated))->resolve(),
            'Cập nhật trạng thái đơn hàng thành công.'
        );
    }
}
