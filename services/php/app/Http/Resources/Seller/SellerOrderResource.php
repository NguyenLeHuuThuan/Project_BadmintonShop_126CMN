<?php

namespace App\Http\Resources\Seller;

use App\Services\Seller\SellerOrderService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SellerOrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $customerAccount = $this->relationLoaded('user') ? $this->user : null;
        $handler = $this->relationLoaded('handler') ? $this->handler : null;
        $payment = $this->relationLoaded('payment') ? $this->payment : null;
        $items = $this->relationLoaded('items') ? $this->items : collect();

        $statusLabel = match ($this->order_status) {
            'pending' => 'Chờ xác nhận',
            'confirmed' => 'Đang chuẩn bị',
            'shipping' => 'Đang giao hàng',
            'delivered' => 'Hoàn thành',
            'cancelled' => 'Đã hủy',
            default => (string) $this->order_status,
        };

        $methodLabel = $this->payment_method === 'stripe' ? 'Stripe' : 'COD';
        $payStatusLabel = match ($this->payment_status) {
            'paid' => "Đã thanh toán ({$methodLabel})",
            'unpaid' => "Chưa thanh toán ({$methodLabel})",
            'failed' => "Thanh toán lỗi ({$methodLabel})",
            'refunded' => "Đã hoàn tiền ({$methodLabel})",
            default => "{$this->payment_status} ({$methodLabel})",
        };

        $displayCode = str_starts_with((string) $this->order_code, '#')
            ? $this->order_code
            : '#'.$this->order_code;

        $itemsSummary = $items
            ->map(fn ($item) => "{$item->product_name} (x{$item->quantity})")
            ->implode(', ');

        $itemsCount = isset($this->items_count) ? (int) $this->items_count : $items->count();
        $totalQuantity = $this->items_sum_quantity !== null
            ? (int) $this->items_sum_quantity
            : (int) $items->sum('quantity');

        return [
            'id' => $this->id,
            'display_code' => $displayCode,
            'order_code' => $this->order_code,
            'order_status' => $this->order_status,
            'status' => $statusLabel,
            'allowed_next_statuses' => SellerOrderService::allowedNextStatuses($this->order_status),
            'payment_method' => $this->payment_method,
            'payment_status' => $this->payment_status,
            'payStatus' => $payStatusLabel,
            'customer' => $this->shipping_name,
            'phone' => $this->shipping_phone,
            'addr' => $this->shipping_address,
            'customer_account' => $customerAccount ? [
                'id' => $customerAccount->id,
                'name' => $customerAccount->name,
                'email' => $customerAccount->email,
                'phone' => $customerAccount->phone,
            ] : null,
            'handler' => $handler ? [
                'id' => $handler->id,
                'name' => $handler->name,
                'email' => $handler->email,
                'role' => $handler->role instanceof \BackedEnum ? $handler->role->value : (string) $handler->role,
            ] : null,
            'date' => $this->created_at?->format('d/m/Y') ?? '',
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'delivered_at' => $this->delivered_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'subtotal' => (float) $this->subtotal,
            'shipping_fee' => (float) $this->shipping_fee,
            'discount_amount' => (float) $this->discount_amount,
            'total_amount' => (float) $this->total_amount,
            'total' => (float) $this->total_amount,
            'tracking_code' => $this->tracking_code,
            'note' => $this->note,
            'cancellation_reason' => $this->cancellation_reason,
            'items_count' => $itemsCount,
            'total_quantity' => $totalQuantity,
            'item' => $itemsSummary !== '' ? $itemsSummary : 'Đơn hàng cầu lông',
            'items' => $items->map(function ($item) {
                $product = $item->relationLoaded('product') ? $item->product : null;
                $variant = $item->relationLoaded('variant') ? $item->variant : null;

                return [
                    'id' => $item->id,
                    'product_id' => $item->product_id,
                    'product_variant_id' => $item->product_variant_id,
                    'product_name' => $item->product_name,
                    'variant_name' => $item->variant_name,
                    'sku' => $variant?->sku ?? $product?->sku,
                    'thumbnail' => $product?->thumbnail,
                    'unit_price' => (float) $item->unit_price,
                    'quantity' => (int) $item->quantity,
                    'line_total' => (float) $item->line_total,
                ];
            })->values()->all(),
            'payment' => $payment ? [
                'id' => $payment->id,
                'provider' => $payment->provider,
                'transaction_id' => $payment->transaction_id,
                'amount' => (float) $payment->amount,
                'currency' => $payment->currency,
                'status' => $payment->status,
                'paid_at' => $payment->paid_at?->toIso8601String(),
            ] : null,
        ];
    }
}
