<?php

namespace App\Services\Seller;

use App\Models\Order;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SellerOrderService
{
    public const ORDER_STATUSES = [
        'pending',
        'confirmed',
        'shipping',
        'delivered',
        'cancelled',
    ];

    public const TRANSITIONS = [
        'pending' => ['confirmed', 'cancelled'],
        'confirmed' => ['shipping', 'cancelled'],
        'shipping' => ['delivered', 'cancelled'],
        'delivered' => [],
        'cancelled' => [],
    ];

    /**
     * @return array<int, string>
     */
    public static function allowedNextStatuses(string $currentStatus): array
    {
        return self::TRANSITIONS[$currentStatus] ?? [];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function listOrders(array $filters): array
    {
        $summary = $this->buildSummary();

        $query = $this->baseOrderQuery();
        $this->applyFilters($query, $filters);

        $sortBy = $filters['sort_by'] ?? 'id';
        $sortDir = $filters['sort_dir'] ?? 'desc';
        $perPage = (int) ($filters['per_page'] ?? 15);

        $paginator = $query
            ->orderBy($sortBy, $sortDir)
            ->paginate($perPage);

        return [
            'paginator' => $paginator,
            'summary' => $summary,
        ];
    }

    public function getOrderDetail(int $orderId): Order
    {
        return $this->baseOrderQuery()->findOrFail($orderId);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function updateOrderStatus(Order $order, array $payload, User $seller): Order
    {
        DB::transaction(function () use ($order, $payload, $seller) {
            $locked = Order::query()->lockForUpdate()->findOrFail($order->id);

            $nextStatus = (string) $payload['order_status'];
            $allowed = self::allowedNextStatuses($locked->order_status);

            if (! in_array($nextStatus, $allowed, true)) {
                throw ValidationException::withMessages([
                    'order_status' => [
                        "Không thể chuyển trạng thái đơn từ '{$locked->order_status}' sang '{$nextStatus}'.",
                    ],
                ]);
            }

            $locked->order_status = $nextStatus;

            if (array_key_exists('tracking_code', $payload)) {
                $tracking = $payload['tracking_code'];
                $locked->tracking_code = $tracking !== null && trim((string) $tracking) !== ''
                    ? trim((string) $tracking)
                    : null;
            }

            if (array_key_exists('note', $payload)) {
                $locked->note = $payload['note'];
            }

            if ($nextStatus === 'delivered') {
                $locked->delivered_at = now();
            }

            if ($nextStatus === 'cancelled') {
                $locked->cancelled_at = now();
                $locked->cancellation_reason = trim((string) ($payload['cancellation_reason'] ?? ''));
            }

            if ($locked->handled_by === null) {
                $locked->handled_by = $seller->id;
            }

            $locked->save();
        });

        return $this->getOrderDetail($order->id);
    }

    /**
     * @return Builder<Order>
     */
    private function baseOrderQuery(): Builder
    {
        return Order::query()
            ->with([
                'user:id,name,email,phone',
                'handler:id,name,email,role',
                'payment',
                'items.product:id,sku,thumbnail',
                'items.variant:id,sku,variant_name',
            ])
            ->withCount('items')
            ->withSum('items', 'quantity');
    }

    /**
     * @return array<string, mixed>
     */
    private function buildSummary(): array
    {
        $rawCounts = Order::query()
            ->selectRaw('order_status, count(*) as total')
            ->groupBy('order_status')
            ->pluck('total', 'order_status');

        $byStatus = [];
        foreach (self::ORDER_STATUSES as $status) {
            $byStatus[$status] = (int) ($rawCounts[$status] ?? 0);
        }

        $pendingCount = $byStatus['pending'] + $byStatus['confirmed'] + $byStatus['shipping'];

        return [
            'total_orders' => (int) Order::query()->count(),
            'pending_count' => $pendingCount,
            'by_status' => $byStatus,
        ];
    }

    /**
     * @param  Builder<Order>  $query
     * @param  array<string, mixed>  $filters
     */
    private function applyFilters(Builder $query, array $filters): void
    {
        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $escaped = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower($search));
            $pattern = '%'.$escaped.'%';

            $query->where(function (Builder $sub) use ($pattern) {
                $sub->whereRaw("LOWER(order_code) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("LOWER(shipping_name) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("LOWER(shipping_phone) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("LOWER(COALESCE(tracking_code, '')) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereHas('user', function (Builder $userQuery) use ($pattern) {
                        $userQuery->whereRaw("LOWER(name) LIKE ? ESCAPE '!'", [$pattern])
                            ->orWhereRaw("LOWER(email) LIKE ? ESCAPE '!'", [$pattern]);
                    })
                    ->orWhereHas('items', function (Builder $itemQuery) use ($pattern) {
                        $itemQuery->whereRaw("LOWER(product_name) LIKE ? ESCAPE '!'", [$pattern]);
                    });
            });
        }

        if (! empty($filters['order_status']) && $filters['order_status'] !== 'all') {
            $query->where('order_status', $filters['order_status']);
        }

        if (! empty($filters['payment_status']) && $filters['payment_status'] !== 'all') {
            $query->where('payment_status', $filters['payment_status']);
        }

        if (! empty($filters['payment_method']) && $filters['payment_method'] !== 'all') {
            $query->where('payment_method', $filters['payment_method']);
        }

        if (! empty($filters['from_date'])) {
            $query->whereDate('created_at', '>=', $filters['from_date']);
        }

        if (! empty($filters['to_date'])) {
            $query->whereDate('created_at', '<=', $filters['to_date']);
        }
    }
}
