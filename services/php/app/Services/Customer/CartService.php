<?php

namespace App\Services\Customer;

use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class CartService
{
    private const PRODUCT_COLUMNS = [
        'id',
        'brand_id',
        'name',
        'base_price',
        'sale_price',
        'stock_quantity',
        'thumbnail',
        'status',
    ];

    private const VARIANT_COLUMNS = [
        'id',
        'product_id',
        'variant_name',
        'price',
        'stock_quantity',
        'is_active',
    ];

    /**
     * Lấy danh sách CartItem (đã gắn giá trị tính toán từ MySQL) và tổng kết giỏ hàng.
     *
     * @return array{items: Collection<int, CartItem>, summary: array{total_items: int, total_quantity: int, subtotal: float}}
     */
    public function getCartPayload(User $user): array
    {
        $cart = $user->cart;

        if (! $cart) {
            return $this->emptyPayload();
        }

        $items = $cart->items()
            ->with([
                'product' => fn ($query) => $query
                    ->select(self::PRODUCT_COLUMNS)
                    ->with('brand:id,name'),
                'variant' => fn ($query) => $query->select(self::VARIANT_COLUMNS),
            ])
            ->whereHas('product')
            ->orderBy('id')
            ->get();

        $totalQuantity = 0;
        $subtotal = 0.0;

        $items->each(function (CartItem $item) use (&$totalQuantity, &$subtotal): void {
            $unitPrice = $this->resolveUnitPrice($item);
            $lineTotal = round($unitPrice * $item->quantity, 2);
            $maxStock = $this->resolveItemStock($item);

            $item->setAttribute('computed_unit_price', $unitPrice);
            $item->setAttribute('computed_line_total', $lineTotal);
            $item->setAttribute('computed_max_stock', $maxStock);

            $totalQuantity += (int) $item->quantity;
            $subtotal = round($subtotal + $lineTotal, 2);
        });

        return [
            'items' => $items,
            'summary' => [
                'total_items' => $items->count(),
                'total_quantity' => $totalQuantity,
                'subtotal' => $subtotal,
            ],
        ];
    }

    /**
     * Thêm sản phẩm (và biến thể nếu có) vào giỏ hàng; cộng dồn số lượng nếu đã tồn tại cùng biến thể.
     */
    public function addItem(User $user, int $productId, int $quantity, ?int $variantId = null): array
    {
        DB::transaction(function () use ($user, $productId, $quantity, $variantId): void {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();

            $product = Product::query()
                ->select(self::PRODUCT_COLUMNS)
                ->whereKey($productId)
                ->first();

            abort_if(! $product, 404, 'Sản phẩm không tồn tại.');
            abort_if($product->status !== 'active', 409, 'Sản phẩm hiện không khả dụng để mua.');

            $variant = $this->resolveVariantForAdd($product, $variantId);
            $availableStock = $variant ? (int) $variant->stock_quantity : (int) $product->stock_quantity;

            abort_if($availableStock < 1, 409, 'Sản phẩm hiện đã hết hàng.');

            $cart = $user->cart()->firstOrCreate([]);
            $line = $cart->items()->firstOrNew([
                'product_id' => $product->id,
                'product_variant_id' => $variant?->id,
            ]);

            $nextQuantity = (int) ($line->quantity ?? 0) + $quantity;
            abort_if($nextQuantity > $availableStock, 409, 'Số lượng vượt quá tồn kho hiện tại.');

            $line->quantity = $nextQuantity;
            $line->save();
        }, 3);

        return $this->getCartPayload($user->fresh());
    }

    /**
     * Cập nhật số lượng sản phẩm thuộc giỏ hàng của người dùng hiện tại.
     */
    public function updateItemQuantity(User $user, int $itemId, int $quantity): array
    {
        DB::transaction(function () use ($user, $itemId, $quantity): void {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $line = $this->ownedItem($user, $itemId)->load(['product', 'variant']);
            abort_if($quantity > $this->resolveItemStock($line), 409, 'Số lượng vượt quá tồn kho hiện tại.');
            $line->update(['quantity' => $quantity]);
        }, 3);

        return $this->getCartPayload($user->fresh());
    }

    /**
     * Xóa sản phẩm thuộc giỏ hàng của người dùng hiện tại.
     */
    public function removeItem(User $user, int $itemId): array
    {
        DB::transaction(function () use ($user, $itemId): void {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $this->ownedItem($user, $itemId)->delete();
        }, 3);

        return $this->getCartPayload($user->fresh());
    }

    /**
     * Mua lại các sản phẩm từ đơn hàng cũ (giữ nguyên nghiệp vụ hiện có).
     *
     * @return array{0: int, 1: int}
     */
    public function reorderFromOrder(User $user, int $orderId): array
    {
        $items = $user->orders()->findOrFail($orderId)->items()->with(['product', 'variant'])->get();

        return DB::transaction(function () use ($user, $items): array {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $cart = $user->cart()->firstOrCreate([]);
            $added = 0;

            foreach ($items as $item) {
                if ($item->variant_name && ! $item->product_variant_id) {
                    continue;
                }
                $stock = $this->resolveItemStock($item);
                if ($stock < 1) {
                    continue;
                }
                $line = $cart->items()->firstOrNew($item->only(['product_id', 'product_variant_id']));
                $quantity = min($item->quantity, max(0, $stock - (int) ($line->quantity ?? 0)));
                if ($quantity > 0) {
                    $line->quantity = (int) ($line->quantity ?? 0) + $quantity;
                    $line->save();
                    $added += $quantity;
                }
            }

            return [$added, (int) $items->sum('quantity')];
        }, 3);
    }

    private function ownedItem(User $user, int $itemId): CartItem
    {
        return CartItem::whereHas('cart', fn ($cart) => $cart->where('user_id', $user->id))
            ->findOrFail($itemId);
    }

    private function resolveVariantForAdd(Product $product, ?int $variantId): ?ProductVariant
    {
        if ($variantId !== null) {
            $variant = ProductVariant::query()
                ->select(self::VARIANT_COLUMNS)
                ->whereKey($variantId)
                ->where('product_id', $product->id)
                ->where('is_active', true)
                ->first();

            abort_if(! $variant, 422, 'Biến thể sản phẩm không hợp lệ hoặc không còn hoạt động.');

            return $variant;
        }

        $activeVariants = ProductVariant::query()
            ->select(self::VARIANT_COLUMNS)
            ->where('product_id', $product->id)
            ->where('is_active', true)
            ->orderBy('id')
            ->get();

        if ($activeVariants->isEmpty()) {
            return null;
        }

        return $activeVariants->first(fn (ProductVariant $v) => (int) $v->stock_quantity > 0)
            ?? $activeVariants->first();
    }

    private function resolveUnitPrice(CartItem $item): float
    {
        if ($item->variant && (float) $item->variant->price > 0) {
            return (float) $item->variant->price;
        }

        if ($item->product->sale_price !== null && (float) $item->product->sale_price > 0) {
            return (float) $item->product->sale_price;
        }

        return (float) $item->product->base_price;
    }

    private function resolveItemStock($item): int
    {
        if ($item->product?->status !== 'active') {
            return 0;
        }

        return $item->product_variant_id
            ? ($item->variant?->is_active && $item->variant->product_id === $item->product_id
                ? (int) $item->variant->stock_quantity
                : 0)
            : (int) $item->product->stock_quantity;
    }

    private function emptyPayload(): array
    {
        return [
            'items' => collect(),
            'summary' => [
                'total_items' => 0,
                'total_quantity' => 0,
                'subtotal' => 0.0,
            ],
        ];
    }
}
