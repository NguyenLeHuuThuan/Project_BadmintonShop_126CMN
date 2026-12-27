<?php

namespace App\Services\Seller;

use App\Models\Order;
use App\Models\Payment;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

class SellerRevenueService
{
    public const VALID_PERIODS = ['today', '7d', '30d', 'this_month', 'this_year', 'all', 'custom'];

    public const VALID_GROUP_BY = ['day', 'month', 'year'];

    public const VALID_PAYMENT_STATUSES = ['pending', 'succeeded', 'failed', 'refunded'];

    public const VALID_PROVIDERS = ['stripe', 'cod'];

    /**
     * Tổng hợp dữ liệu Quản lý Doanh thu & Giao dịch trong 1 request cho FE.
     */
    public function getOverview(array $filters = []): array
    {
        $stats = $this->getStatistics($filters);
        $history = $this->getHistory($filters);

        return [
            'period' => $stats['period'],
            'groupBy' => $stats['groupBy'],
            'dateRange' => $stats['dateRange'],
            'summary' => $stats['summary'],
            'series' => $stats['series'],
            'tableRows' => $stats['tableRows'],
            'history' => $history,
        ];
    }

    /**
     * Nhiệm vụ 6 & 7:
     * - Thống kê doanh thu ngày, tháng, năm (`group_by`: day | month | year)
     * - Thống kê giao dịch và số tiền thực nhận (`netReceivedAmount`, đối soát Stripe/COD & trạng thái)
     */
    public function getStatistics(array $filters = []): array
    {
        $period = $this->normalizePeriod($filters['period'] ?? '30d');
        $rawGroupBy = $filters['group_by'] ?? 'day';
        $groupBy = in_array($rawGroupBy, self::VALID_GROUP_BY, true)
            ? $rawGroupBy
            : 'day';

        [$start, $end] = $this->resolveDateRange(
            $period,
            $filters['start_date'] ?? null,
            $filters['end_date'] ?? null,
        );

        $ordersQuery = Order::query()
            ->select(['id', 'total_amount', 'payment_method', 'payment_status', 'order_status', 'created_at']);

        $paymentsQuery = Payment::query()
            ->select(['id', 'order_id', 'provider', 'amount', 'status', 'paid_at', 'created_at'])
            ->with(['order:id,order_status,total_amount,payment_status']);

        if ($start !== null && $end !== null) {
            $ordersQuery->whereBetween('created_at', [$start, $end]);
            $paymentsQuery->whereBetween('created_at', [$start, $end]);
        }

        $orders = $ordersQuery->get();
        $payments = $paymentsQuery->get();

        // 1. Thống kê đơn hàng & giao dịch tổng hợp + Số tiền thực nhận
        $nonCancelledOrders = $orders->where('order_status', '!=', 'cancelled');
        $cancelledOrdersCount = $orders->where('order_status', 'cancelled')->count();
        $paidOrdersCount = $nonCancelledOrders->where('payment_status', 'paid')->count();
        $grossOrderRevenue = (float) $nonCancelledOrders->sum(fn (Order $o) => (float) $o->total_amount);

        $succeededPayments = $payments->where('status', 'succeeded');
        $pendingPayments = $payments->where('status', 'pending');
        $failedPayments = $payments->where('status', 'failed');
        $refundedPayments = $payments->where('status', 'refunded');

        // Số tiền thực nhận: giao dịch thanh toán thành công thuộc đơn hàng không bị hủy
        $netReceivedPayments = $succeededPayments->filter(
            fn (Payment $p) => $p->order === null || $p->order->order_status !== 'cancelled'
        );

        $paidRevenue = (float) $succeededPayments->sum(fn (Payment $p) => (float) $p->amount);
        $netReceivedAmount = (float) $netReceivedPayments->sum(fn (Payment $p) => (float) $p->amount);
        $refundedAmount = (float) $refundedPayments->sum(fn (Payment $p) => (float) $p->amount);
        $pendingAmount = (float) $pendingPayments
            ->filter(fn (Payment $p) => $p->order === null || $p->order->order_status !== 'cancelled')
            ->sum(fn (Payment $p) => (float) $p->amount);
        $failedAmount = (float) $failedPayments->sum(fn (Payment $p) => (float) $p->amount);
        $grossCollectedAmount = $paidRevenue + $refundedAmount;

        $byProvider = [];
        foreach (self::VALID_PROVIDERS as $provider) {
            $provItems = $payments->where('provider', $provider);
            $provSucceeded = $provItems->where('status', 'succeeded');
            $provNet = $provSucceeded->filter(
                fn (Payment $p) => $p->order === null || $p->order->order_status !== 'cancelled'
            );
            $provPending = $provItems->where('status', 'pending')->filter(
                fn (Payment $p) => $p->order === null || $p->order->order_status !== 'cancelled'
            );
            $provRefunded = $provItems->where('status', 'refunded');
            $provFailed = $provItems->where('status', 'failed');

            $provPaidSum = (float) $provSucceeded->sum(fn (Payment $p) => (float) $p->amount);
            $provRefundSum = (float) $provRefunded->sum(fn (Payment $p) => (float) $p->amount);

            $byProvider[$provider] = [
                'provider' => $provider,
                'count' => $provItems->count(),
                'succeededCount' => $provSucceeded->count(),
                'pendingCount' => $provPending->count(),
                'refundedCount' => $provRefunded->count(),
                'failedCount' => $provFailed->count(),
                'grossCollectedAmount' => round($provPaidSum + $provRefundSum, 2),
                'pendingAmount' => round((float) $provPending->sum(fn (Payment $p) => (float) $p->amount), 2),
                'refundedAmount' => round($provRefundSum, 2),
                'netReceivedAmount' => round((float) $provNet->sum(fn (Payment $p) => (float) $p->amount), 2),
            ];
        }

        // 2. Gom nhóm thống kê doanh thu theo Ngày / Tháng / Năm
        $buckets = [];

        $ensureBucket = function (Carbon $dt) use (&$buckets, $groupBy): string {
            [$key, $label, $displayDate] = $this->formatGroupBucket($dt, $groupBy);
            if (! isset($buckets[$key])) {
                $buckets[$key] = [
                    'date' => $key,
                    'key' => $key,
                    'label' => $label,
                    'displayDate' => $displayDate,
                    'ordersCount' => 0,
                    'transactionsCount' => 0,
                    'succeededTransactionsCount' => 0,
                    'grossRevenue' => 0.0,
                    'revenue' => 0.0,
                    'netReceivedAmount' => 0.0,
                    'pendingAmount' => 0.0,
                    'refundedAmount' => 0.0,
                ];
            }

            return $key;
        };

        foreach ($orders as $order) {
            if (! $order->created_at || $order->order_status === 'cancelled') {
                continue;
            }
            $dt = $order->created_at instanceof Carbon ? $order->created_at : Carbon::parse($order->created_at);
            $key = $ensureBucket($dt);
            $buckets[$key]['ordersCount'] += 1;
            $buckets[$key]['grossRevenue'] += (float) $order->total_amount;
        }

        foreach ($payments as $payment) {
            if (! $payment->created_at) {
                continue;
            }
            $dt = $payment->created_at instanceof Carbon ? $payment->created_at : Carbon::parse($payment->created_at);
            $key = $ensureBucket($dt);
            $buckets[$key]['transactionsCount'] += 1;

            $amount = (float) $payment->amount;
            $orderValid = $payment->order === null || $payment->order->order_status !== 'cancelled';

            if ($payment->status === 'succeeded') {
                $buckets[$key]['succeededTransactionsCount'] += 1;
                if ($orderValid) {
                    $buckets[$key]['revenue'] += $amount;
                    $buckets[$key]['netReceivedAmount'] += $amount;
                }
            } elseif ($payment->status === 'pending' && $orderValid) {
                $buckets[$key]['pendingAmount'] += $amount;
            } elseif ($payment->status === 'refunded') {
                $buckets[$key]['refundedAmount'] += $amount;
            }
        }

        ksort($buckets);

        $series = collect($buckets)->map(fn (array $row): array => [
            'date' => $row['date'],
            'key' => $row['key'],
            'label' => $row['label'],
            'displayDate' => $row['displayDate'],
            'ordersCount' => (int) $row['ordersCount'],
            'transactionsCount' => (int) $row['transactionsCount'],
            'succeededTransactionsCount' => (int) $row['succeededTransactionsCount'],
            'grossRevenue' => round((float) $row['grossRevenue'], 2),
            'revenue' => round((float) $row['revenue'], 2),
            'netReceivedAmount' => round((float) $row['netReceivedAmount'], 2),
            'pendingAmount' => round((float) $row['pendingAmount'], 2),
            'refundedAmount' => round((float) $row['refundedAmount'], 2),
        ])->values()->all();

        return [
            'period' => $period,
            'groupBy' => $groupBy,
            'dateRange' => [
                'start' => $start?->format('Y-m-d'),
                'end' => $end?->format('Y-m-d'),
            ],
            'summary' => [
                'totalRevenue' => round($grossOrderRevenue, 2),
                'paidRevenue' => round($paidRevenue, 2),
                'netReceivedAmount' => round($netReceivedAmount, 2),
                'grossCollectedAmount' => round($grossCollectedAmount, 2),
                'pendingAmount' => round($pendingAmount, 2),
                'refundedAmount' => round($refundedAmount, 2),
                'failedAmount' => round($failedAmount, 2),
                'totalOrdersCount' => $nonCancelledOrders->count(),
                'paidOrdersCount' => $paidOrdersCount,
                'cancelledOrdersCount' => $cancelledOrdersCount,
                'totalTransactions' => $payments->count(),
                'succeededTransactions' => $succeededPayments->count(),
                'pendingTransactions' => $pendingPayments->count(),
                'failedTransactions' => $failedPayments->count(),
                'refundedTransactions' => $refundedPayments->count(),
                'byProvider' => $byProvider,
            ],
            'series' => $series,
            'tableRows' => array_reverse($series),
        ];
    }

    /**
     * Nhiệm vụ 5: Lịch sử doanh thu / giao dịch thanh toán (có lọc, tìm kiếm, phân trang).
     */
    public function getHistory(array $filters = []): array
    {
        $period = $this->normalizePeriod($filters['period'] ?? '30d');
        [$start, $end] = $this->resolveDateRange(
            $period,
            $filters['start_date'] ?? null,
            $filters['end_date'] ?? null,
        );

        $query = Payment::query()
            ->with(['order.items'])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if ($start !== null && $end !== null) {
            $query->whereBetween('created_at', [$start, $end]);
        }

        if (! empty($filters['status']) && in_array($filters['status'], self::VALID_PAYMENT_STATUSES, true)) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['provider']) && in_array($filters['provider'], self::VALID_PROVIDERS, true)) {
            $query->where('provider', $filters['provider']);
        }

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $pattern = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower($search)).'%';
            $query->where(function (Builder $sub) use ($pattern): void {
                $sub->whereRaw("LOWER(COALESCE(transaction_id, '')) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereHas('order', function (Builder $orderQuery) use ($pattern): void {
                        $orderQuery->whereRaw("LOWER(order_code) LIKE ? ESCAPE '!'", [$pattern])
                            ->orWhereRaw("LOWER(shipping_name) LIKE ? ESCAPE '!'", [$pattern])
                            ->orWhereRaw("LOWER(shipping_phone) LIKE ? ESCAPE '!'", [$pattern]);
                    });
            });
        }

        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = max(1, min(100, (int) ($filters['per_page'] ?? 20)));

        $paginator = $query->paginate($perPage, ['*'], 'page', $page);

        return [
            'items' => collect($paginator->items())
                ->map(fn (Payment $payment): array => $this->formatTransaction($payment))
                ->values()
                ->all(),
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ];
    }

    /**
     * Chi tiết một giao dịch thanh toán kèm đơn hàng & danh sách sản phẩm.
     */
    public function findTransaction(int $paymentId): ?array
    {
        $payment = Payment::query()
            ->with(['order.items'])
            ->find($paymentId);

        return $payment ? $this->formatTransaction($payment) : null;
    }

    public function formatTransaction(Payment $payment): array
    {
        $order = $payment->order;
        $orderNotCancelled = $order === null || $order->order_status !== 'cancelled';
        $amount = round((float) $payment->amount, 2);
        $netReceived = ($payment->status === 'succeeded' && $orderNotCancelled) ? $amount : 0.0;

        $paidAt = $payment->paid_at instanceof Carbon
            ? $payment->paid_at
            : ($payment->paid_at ? Carbon::parse($payment->paid_at) : null);

        $createdAt = $payment->created_at instanceof Carbon
            ? $payment->created_at
            : ($payment->created_at ? Carbon::parse($payment->created_at) : null);

        return [
            'id' => $payment->id,
            'order_id' => $payment->order_id,
            'order_code' => $order?->order_code ?? '',
            'shipping_name' => $order?->shipping_name ?? '',
            'shipping_phone' => $order?->shipping_phone ?? '',
            'provider' => $payment->provider,
            'transaction_id' => $payment->transaction_id ?: ('TXN-'.str_pad((string) $payment->id, 6, '0', STR_PAD_LEFT)),
            'stripe_session_id' => $payment->stripe_session_id,
            'stripe_payment_intent_id' => $payment->stripe_payment_intent_id,
            'amount' => $amount,
            'net_received' => $netReceived,
            'currency' => $payment->currency ?: 'VND',
            'status' => $payment->status,
            'paid_at' => $paidAt?->format('Y-m-d H:i:s'),
            'created_at' => $createdAt?->format('Y-m-d H:i:s') ?? '',
            'order' => [
                'id' => $order?->id,
                'order_code' => $order?->order_code,
                'subtotal' => round((float) ($order?->subtotal ?? 0), 2),
                'shipping_fee' => round((float) ($order?->shipping_fee ?? 0), 2),
                'discount_amount' => round((float) ($order?->discount_amount ?? 0), 2),
                'total_amount' => round((float) ($order?->total_amount ?? 0), 2),
                'payment_method' => $order?->payment_method,
                'payment_status' => $order?->payment_status,
                'order_status' => $order?->order_status,
                'items' => $order?->items?->map(fn ($item) => [
                    'id' => $item->id,
                    'product_id' => $item->product_id,
                    'product_name' => $item->product_name,
                    'variant_name' => $item->variant_name,
                    'unit_price' => round((float) $item->unit_price, 2),
                    'quantity' => (int) $item->quantity,
                    'line_total' => round((float) $item->line_total, 2),
                ])->values()->all() ?? [],
            ],
        ];
    }

    private function normalizePeriod(?string $period): string
    {
        return in_array($period, self::VALID_PERIODS, true) ? $period : '30d';
    }

    /**
     * @return array{0: ?CarbonImmutable, 1: ?CarbonImmutable}
     */
    private function resolveDateRange(
        string $period,
        ?string $startDate = null,
        ?string $endDate = null,
    ): array {
        $now = CarbonImmutable::now();

        if ($period === 'all') {
            return [null, null];
        }

        if ($period === 'custom') {
            $start = $startDate
                ? CarbonImmutable::parse($startDate)->startOfDay()
                : $now->startOfMonth();
            $end = $endDate
                ? CarbonImmutable::parse($endDate)->endOfDay()
                : $now->endOfDay();

            if ($start->gt($end)) {
                return [$end->startOfDay(), $start->endOfDay()];
            }

            return [$start, $end];
        }

        return match ($period) {
            'today' => [$now->startOfDay(), $now->endOfDay()],
            '7d' => [$now->subDays(6)->startOfDay(), $now->endOfDay()],
            'this_month' => [$now->startOfMonth(), $now->endOfDay()],
            'this_year' => [$now->startOfYear(), $now->endOfYear()],
            default => [$now->subDays(29)->startOfDay(), $now->endOfDay()],
        };
    }

    /**
     * @return array{0: string, 1: string, 2: string}
     */
    private function formatGroupBucket(Carbon $dt, string $groupBy): array
    {
        return match ($groupBy) {
            'year' => [
                $dt->format('Y'),
                $dt->format('Y'),
                'Năm '.$dt->format('Y'),
            ],
            'month' => [
                $dt->format('Y-m'),
                'T'.$dt->month.'/'.$dt->format('Y'),
                'Tháng '.$dt->format('m/Y'),
            ],
            default => [
                $dt->format('Y-m-d'),
                $dt->format('d/m'),
                $dt->format('d/m/Y'),
            ],
        };
    }
}
