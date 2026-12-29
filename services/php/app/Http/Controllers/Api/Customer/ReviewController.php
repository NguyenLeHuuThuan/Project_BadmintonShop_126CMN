<?php

namespace App\Http\Controllers\Api\Customer;

use App\Http\Controllers\Controller;
use App\Models\OrderItem;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReviewController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = $request->validate(['tab' => ['nullable', 'in:pending,written'], 'order' => ['nullable', 'integer', 'min:1']]);
        $user = $request->user();

        if (($query['tab'] ?? 'pending') === 'written') {
            return $this->success($user->reviews()->with(['product:id,name,thumbnail', 'order:id,order_code'])
                ->latest('id')->paginate(8))->header('Cache-Control', 'no-store');
        }

        $items = OrderItem::query()
            ->whereHas('order', fn ($orders) => $orders->where('user_id', $user->id)->where('order_status', 'delivered'))
            ->whereHas('product')
            ->where('id', DB::table('order_items as candidates')->selectRaw('MIN(candidates.id)')
                ->whereColumn('candidates.order_id', 'order_items.order_id')
                ->whereColumn('candidates.product_id', 'order_items.product_id'))
            ->whereNotExists(function ($reviews) use ($user) {
                $reviews->selectRaw('1')->from('reviews')->where('user_id', $user->id)
                    ->whereColumn('reviews.order_id', 'order_items.order_id')
                    ->whereColumn('reviews.product_id', 'order_items.product_id');
            });
        if (isset($query['order'])) {
            $items->where('order_id', $query['order']);
        }

        return $this->success($items->with(['product:id,name,thumbnail', 'order:id,order_code,delivered_at'])
            ->latest('id')->paginate(8))->header('Cache-Control', 'no-store');
    }

    public function store(Request $request, int $order, int $product): JsonResponse
    {
        $fields = $this->fields($request);
        $user = $request->user();
        DB::transaction(function () use ($user, $order, $product, $fields) {
            $order = $user->orders()->lockForUpdate()->findOrFail($order);
            abort_unless($order->order_status === 'delivered' && $order->items()->where('product_id', $product)->whereHas('product')->exists(),
                422, 'Chỉ có thể đánh giá sản phẩm đã nhận trong đơn hàng của bạn.');
            abort_if($user->reviews()->where('order_id', $order->id)->where('product_id', $product)->exists(),
                409, 'Sản phẩm này đã được đánh giá trong đơn hàng.');
            $user->reviews()->create($fields + ['order_id' => $order->id, 'product_id' => $product]);
        }, 3);

        return $this->success(null, 'Đã gửi đánh giá.', 201);
    }

    public function update(Request $request, int $review): JsonResponse
    {
        $review = $request->user()->reviews()->findOrFail($review);
        $review->update($this->fields($request));

        return $this->success(null, 'Đã cập nhật đánh giá.');
    }

    public function destroy(Request $request, int $review): JsonResponse
    {
        $request->user()->reviews()->findOrFail($review)->delete();

        return $this->success(null, 'Đã xóa đánh giá.');
    }

    private function fields(Request $request): array
    {
        return $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['required', 'string', 'max:2000'],
        ], [
            'rating.required' => 'Vui lòng chọn số sao.',
            'rating.between' => 'Chọn từ 1 đến 5 sao.',
            'comment.required' => 'Vui lòng nhập nhận xét.',
            'comment.max' => 'Nhận xét chỉ được tối đa 2000 ký tự.',
        ]);
    }
}
