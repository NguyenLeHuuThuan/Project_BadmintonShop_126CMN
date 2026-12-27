<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\CartItem;
use App\Models\User;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CartController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $cart = $request->user()->cart;
        $items = $cart?->items()->with(['product.brand:id,name', 'variant'])->whereHas('product')->get() ?? collect();

        return $this->success($items)->header('Cache-Control', 'no-store');
    }

    public function reorder(Request $request, int $order): JsonResponse
    {
        $user = $request->user();
        $items = $user->orders()->findOrFail($order)->items()->with(['product', 'variant'])->get();
        [$added, $requested] = DB::transaction(function () use ($user, $items) {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $cart = $user->cart()->firstOrCreate([]);
            $added = 0;

            foreach ($items as $item) {
                if ($item->variant_name && ! $item->product_variant_id) {
                    continue;
                }
                $stock = $this->stock($item);
                if ($stock < 1) {
                    continue;
                }
                $line = $cart->items()->firstOrNew($item->only(['product_id', 'product_variant_id']));
                $quantity = min($item->quantity, max(0, $stock - $line->quantity));
                if ($quantity > 0) {
                    $line->quantity += $quantity;
                    $line->save();
                    $added += $quantity;
                }
            }

            return [$added, $items->sum('quantity')];
        }, 3);

        if (! $added) {
            return $this->error('Sản phẩm trong đơn đã hết hàng hoặc giỏ hàng đã đạt số lượng còn lại.', 409);
        }

        return $this->success(null, $added < $requested
            ? "Đã thêm {$added}/{$requested} sản phẩm còn hàng vào giỏ."
            : "Đã thêm {$added} sản phẩm vào giỏ hàng.");
    }

    public function update(Request $request, int $item): JsonResponse
    {
        $quantity = $request->validate(['quantity' => ['required', 'integer', 'min:1']])['quantity'];
        $user = $request->user();
        DB::transaction(function () use ($user, $item, $quantity) {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $line = $this->item($user, $item)->load(['product', 'variant']);
            abort_if($quantity > $this->stock($line), 409, 'Số lượng vượt quá tồn kho hiện tại.');
            $line->update(['quantity' => $quantity]);
        }, 3);

        return $this->success(null, 'Đã cập nhật giỏ hàng.');
    }

    public function destroy(Request $request, int $item): JsonResponse
    {
        $user = $request->user();
        DB::transaction(function () use ($user, $item) {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $this->item($user, $item)->delete();
        }, 3);

        return $this->success(null, 'Đã xóa sản phẩm khỏi giỏ.');
    }

    private function item(User $user, int $id): CartItem
    {
        return CartItem::whereHas('cart', fn ($cart) => $cart->where('user_id', $user->id))->findOrFail($id);
    }

    private function stock($item): int
    {
        if ($item->product?->status !== 'active') {
            return 0;
        }

        return $item->product_variant_id
            ? ($item->variant?->is_active && $item->variant->product_id === $item->product_id ? $item->variant->stock_quantity : 0)
            : $item->product->stock_quantity;
    }
}
