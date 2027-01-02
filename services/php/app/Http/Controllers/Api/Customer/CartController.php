<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\AddToCartRequest;
use App\Http\Requests\Customer\UpdateCartItemRequest;
use App\Http\Resources\Customer\CartItemResource;
use App\Services\Customer\CartService;
use App\Traits\ApiResponse;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class CartController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly CartService $cartService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        try {
            $payload = $this->cartService->getCartPayload($request->user());

            return $this->cartResponse($request, $payload, 'Lấy giỏ hàng thành công.');
        } catch (Throwable $e) {
            return $this->handleException($e, 'Không thể tải giỏ hàng lúc này.');
        }
    }

    public function store(AddToCartRequest $request): JsonResponse
    {
        try {
            $payload = $this->cartService->addItem(
                $request->user(),
                $request->productId(),
                $request->quantity(),
                $request->variantId(),
            );

            return $this->cartResponse($request, $payload, 'Đã thêm sản phẩm vào giỏ hàng.', 201);
        } catch (Throwable $e) {
            return $this->handleException($e, 'Không thể thêm sản phẩm vào giỏ hàng.');
        }
    }

    public function reorder(Request $request, int $order): JsonResponse
    {
        try {
            [$added, $requested] = $this->cartService->reorderFromOrder($request->user(), $order);

            if (! $added) {
                return $this->error('Sản phẩm trong đơn đã hết hàng hoặc giỏ hàng đã đạt số lượng còn lại.', 409);
            }

            return $this->success(null, $added < $requested
                ? "Đã thêm {$added}/{$requested} sản phẩm còn hàng vào giỏ."
                : "Đã thêm {$added} sản phẩm vào giỏ hàng.");
        } catch (ModelNotFoundException) {
            return $this->error('Không tìm thấy đơn hàng.', 404);
        } catch (Throwable $e) {
            return $this->handleException($e, 'Không thể mua lại đơn hàng lúc này.');
        }
    }

    public function update(UpdateCartItemRequest $request, int $item): JsonResponse
    {
        try {
            $payload = $this->cartService->updateItemQuantity(
                $request->user(),
                $item,
                $request->quantity(),
            );

            return $this->cartResponse($request, $payload, 'Đã cập nhật giỏ hàng.');
        } catch (Throwable $e) {
            return $this->handleException($e, 'Không thể cập nhật số lượng sản phẩm trong giỏ.');
        }
    }

    public function destroy(Request $request, int $item): JsonResponse
    {
        try {
            $payload = $this->cartService->removeItem($request->user(), $item);

            return $this->cartResponse($request, $payload, 'Đã xóa sản phẩm khỏi giỏ.');
        } catch (Throwable $e) {
            return $this->handleException($e, 'Không thể xóa sản phẩm khỏi giỏ hàng.');
        }
    }

    private function cartResponse(Request $request, array $payload, string $message, int $status = 200): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => CartItemResource::collection($payload['items'])->resolve($request),
            'summary' => $payload['summary'],
        ], $status)->header('Cache-Control', 'no-store');
    }

    private function handleException(Throwable $e, string $fallbackMessage): JsonResponse
    {
        if ($e instanceof ModelNotFoundException) {
            return $this->error('Không tìm thấy sản phẩm trong giỏ hàng.', 404);
        }

        if ($e instanceof HttpExceptionInterface) {
            $status = $e->getStatusCode();
            $message = $e->getMessage() !== '' ? $e->getMessage() : $fallbackMessage;

            return $this->error($message, $status);
        }

        report($e);

        return $this->error($fallbackMessage, 500);
    }
}
