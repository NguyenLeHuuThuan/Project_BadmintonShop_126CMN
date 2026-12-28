<?php

namespace App\Http\Resources;

use App\Services\Admin\AdminOrderService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminOrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $customer = $this->relationLoaded('user') ? $this->user : null;
        $handler = $this->relationLoaded('handler') ? $this->handler : null;
        $payment = $this->relationLoaded('payment') ? $this->payment : null;

        $itemsCount = isset($this->items_count)
            ? (int) $this->items_count
            : ($this->relationLoaded('items') ? $this->items->count() : 0);

        $totalQuantity = $this->items_sum_quantity !== null
            ? (int) $this->items_sum_quantity
            : ($this->relationLoaded('items') ? (int) $this->items->sum('quantity') : 0);

        return [
            'id' => $this->id,
            'order_code' => $this->order_code,
            'order_status' => $this->order_status,
            'payment_method' => $this->payment_method,
            'payment_status' => $this->payment_status,
            'subtotal' => (float) $this->subtotal,
            'shipping_fee' => (float) $this->shipping_fee,
            'discount_amount' => (float) $this->discount_amount,
            'total_amount' => (float) $this->total_amount,
            'shipping' => [
                'name' => $this->shipping_name,
                'phone' => $this->shipping_phone,
                'address' => $this->shipping_address,
            ],
            'tracking_code' => $this->tracking_code,
            'note' => $this->note,
            'cancellation_reason' => $this->cancellation_reason,
            'delivered_at' => $this->delivered_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'items_count' => $itemsCount,
            'total_quantity' => $totalQuantity,
            'allowed_next_statuses' => AdminOrderService::allowedNextStatuses($this->order_status),
            'customer' => $customer ? [
                'id' => $customer->id,
                'name' => $customer->name,
                'username' => $customer->username,
                'email' => $customer->email,
                'phone' => $customer->phone,
            ] : null,
            'handler' => $handler ? [
                'id' => $handler->id,
                'name' => $handler->name,
                'email' => $handler->email,
                'role' => $handler->role instanceof \BackedEnum ? $handler->role->value : (string) $handler->role,
            ] : null,
            'payment' => $payment ? [
                'id' => $payment->id,
                'provider' => $payment->provider,
                'transaction_id' => $payment->transaction_id,
                'stripe_session_id' => $payment->stripe_session_id,
                'stripe_payment_intent_id' => $payment->stripe_payment_intent_id,
                'amount' => (float) $payment->amount,
                'currency' => $payment->currency,
                'status' => $payment->status,
                'paid_at' => $payment->paid_at?->toIso8601String(),
            ] : null,
            'items' => AdminOrderItemResource::collection($this->whenLoaded('items')),
        ];
    }
}
