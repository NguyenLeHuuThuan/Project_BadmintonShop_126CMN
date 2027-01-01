<?php

namespace App\Http\Controllers\Api\Seller;

use App\Http\Controllers\Controller;
use App\Http\Requests\Seller\AdjustInventoryStockRequest;
use App\Http\Requests\Seller\SellerInventoryFilterRequest;
use App\Http\Resources\Seller\SellerProductResource;
use App\Services\Seller\SellerInventoryService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class SellerInventoryController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly SellerInventoryService $inventoryService,
    ) {}

    public function index(SellerInventoryFilterRequest $request): JsonResponse
    {
        $result = $this->inventoryService->listInventory($request->validated());
        $paginator = $result['paginator'];

        return $this->success([
            'items' => SellerProductResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'summary' => $result['summary'],
        ], 'Lấy dữ liệu tồn kho thành công.')->header('Cache-Control', 'no-store');
    }

    public function adjustProductStock(AdjustInventoryStockRequest $request, int $product): JsonResponse
    {
        $updated = $this->inventoryService->adjustProductStock($product, $request->validated());

        return $this->success(
            (new SellerProductResource($updated))->resolve(),
            'Cập nhật tồn kho sản phẩm thành công.'
        );
    }

    public function adjustVariantStock(AdjustInventoryStockRequest $request, int $variant): JsonResponse
    {
        $updated = $this->inventoryService->adjustVariantStock($variant, $request->validated());

        return $this->success(
            (new SellerProductResource($updated))->resolve(),
            'Cập nhật tồn kho biến thể thành công.'
        );
    }
}
