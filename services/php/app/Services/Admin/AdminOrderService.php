<?php

namespace App\Services\Admin;

use App\Models\Order;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminOrderService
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

        $handlers = User::query()
            ->whereIn('role', ['seller', 'admin'])
            ->orderBy('id')
            ->get(['id', 'name', 'email', 'role'])
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role instanceof \BackedEnum ? $user->role->value : (string) $user->role,
            ])
            ->values()
            ->all();

        return [
            'paginator' => $paginator,
            'summary' => $summary,
            'handlers' => $handlers,
        ];
    }

    public function getOrderDetail(int $orderId): Order
    {
        return $this->baseOrderQuery()
            ->with('reviews')
            ->findOrFail($orderId);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function updateOrderStatus(Order $order, array $payload, User $admin): Order
    {
        $nextStatus = (string) $payload['order_status'];
        $allowed = self::allowedNextStatuses($order->order_status);

        if (! in_array($nextStatus, $allowed, true)) {
            throw ValidationException::withMessages([
                'order_status' => [
                    "Không thể chuyển trạng thái đơn từ '{$order->order_status}' sang '{$nextStatus}'.",
                ],
            ]);
        }

        DB::transaction(function () use ($order, $payload, $nextStatus, $admin) {
            $order->order_status = $nextStatus;

            if (array_key_exists('tracking_code', $payload)) {
                $tracking = $payload['tracking_code'];
                $order->tracking_code = $tracking !== null ? trim((string) $tracking) : null;
            }

            if (array_key_exists('note', $payload)) {
                $order->note = $payload['note'];
            }

            if ($nextStatus === 'delivered') {
                $order->delivered_at = now();
            }

            if ($nextStatus === 'cancelled') {
                $order->cancelled_at = now();
                $order->cancellation_reason = trim((string) ($payload['cancellation_reason'] ?? ''));
            }

            if (! empty($payload['handled_by'])) {
                $order->handled_by = (int) $payload['handled_by'];
            } elseif ($order->handled_by === null) {
                $order->handled_by = $admin->id;
            }

            $order->save();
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
                'user:id,name,username,email,phone',
                'handler:id,name,email,role',
                'payment',
                'items.product:id,sku,thumbnail,created_by',
                'items.product.creator:id,name,email,role',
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

        $paidRevenue = Order::query()
            ->where('payment_status', 'paid')
            ->where('order_status', '!=', 'cancelled')
            ->sum('total_amount');

        return [
            'total_orders' => (int) Order::query()->count(),
            'paid_revenue' => (float) $paidRevenue,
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
                            ->orWhereRaw("LOWER(email) LIKE ? ESCAPE '!'", [$pattern])
                            ->orWhereRaw("LOWER(COALESCE(phone, '')) LIKE ? ESCAPE '!'", [$pattern]);
                    })
                    ->orWhereHas('items', function (Builder $itemQuery) use ($pattern) {
                        $itemQuery->whereRaw("LOWER(product_name) LIKE ? ESCAPE '!'", [$pattern]);
                    });
            });
        }

        if (! empty($filters['order_status'])) {
            $query->where('order_status', $filters['order_status']);
        }

        if (! empty($filters['payment_status'])) {
            $query->where('payment_status', $filters['payment_status']);
        }

        if (! empty($filters['payment_method'])) {
            $query->where('payment_method', $filters['payment_method']);
        }

        if (! empty($filters['handled_by'])) {
            $query->where('handled_by', (int) $filters['handled_by']);
        }

        if (! empty($filters['from_date'])) {
            $query->whereDate('created_at', '>=', $filters['from_date']);
        }

        if (! empty($filters['to_date'])) {
            $query->whereDate('created_at', '<=', $filters['to_date']);
        }
    }
}
