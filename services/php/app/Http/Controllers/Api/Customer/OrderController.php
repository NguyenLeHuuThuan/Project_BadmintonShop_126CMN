<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    use ApiResponse;

    public const STATUSES = ['pending', 'confirmed', 'shipping', 'delivered', 'cancelled'];

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'status' => ['nullable', 'in:'.implode(',', self::STATUSES)],
            'search' => ['nullable', 'string', 'max:100'],
        ]);
        $orders = $request->user()->orders();
        $counts = (clone $orders)->selectRaw('order_status, count(*) as total')->groupBy('order_status')->pluck('total', 'order_status');
        $search = trim($filters['search'] ?? '');
        if ($search !== '') {
            $pattern = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower($search)).'%';
            $orders->where(function ($query) use ($pattern) {
                $query->whereRaw("LOWER(order_code) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereHas('items', fn ($items) => $items->whereRaw("LOWER(product_name) LIKE ? ESCAPE '!'", [$pattern]));
            });
        }

        if (isset($filters['status'])) {
            $orders->where('order_status', $filters['status']);
        }
        $page = $orders->with(['items.product:id,thumbnail', 'reviews:id,order_id,product_id'])
            ->latest('id')->paginate(6);

        return $this->success(['orders' => $page, 'counts' => $counts])->header('Cache-Control', 'no-store');
    }

    public function cancel(Request $request, int $order): JsonResponse
    {
        $reason = $request->validate(['reason' => ['required', 'string', 'in:Đặt nhầm sản phẩm,Muốn đổi địa chỉ giao hàng,Không còn nhu cầu,Lý do khác']])['reason'];
        $order = $request->user()->orders()->findOrFail($order);
        $updated = Order::whereKey($order->id)->where('order_status', 'pending')
            ->whereIn('payment_status', ['unpaid', 'failed'])
            ->update(['order_status' => 'cancelled', 'cancellation_reason' => $reason, 'cancelled_at' => now()]);

        return $updated ? $this->success(null, 'Đã hủy đơn hàng.')
            : $this->error('Đơn hàng đã được xử lý hoặc thanh toán. Vui lòng liên hệ hỗ trợ để yêu cầu hủy.', 409);
    }
}
