<?php

namespace App\Services\Seller;

use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class SellerDashboardService
{
    public const VALID_PERIODS = ['today', '30d', 'this_month', 'q4', '6m', '12m'];

    /**
     * Tổng hợp toàn bộ dữ liệu trang Dashboard Seller trong 1 request.
     */
    public function getOverview(
        string $period = '6m',
        int $lowStockThreshold = 5,
        int $recentLimit = 5,
        int $topLimit = 4,
    ): array {
        $period = in_array($period, self::VALID_PERIODS, true) ? $period : '6m';

        return [
            'period' => $period,
            'kpis' => $this->getSummary($period, $lowStockThreshold),
            'monthlySeries' => $this->getRevenueChart($period),
            'recentOrders' => $this->getRecentOrders($recentLimit),
            'lowStockProducts' => $this->getLowStockProducts($lowStockThreshold, 6),
            'topSellingProducts' => $this->getTopSellingProducts($topLimit),
        ];
    }

    /**
     * Nhiệm vụ 1: Tổng doanh thu, số đơn hàng, số sản phẩm (& đánh giá cửa hàng).
     */
    public function getSummary(string $period = '6m', int $lowStockThreshold = 5): array
    {
        $period = in_array($period, self::VALID_PERIODS, true) ? $period : '6m';
        [$start, $end] = $this->resolvePeriodBounds($period);

        $periodPaidRevenue = (float) Order::query()
            ->where('order_status', '!=', 'cancelled')
            ->where('payment_status', 'paid')
            ->whereBetween('created_at', [$start, $end])
            ->sum('total_amount');

        $periodGrossRevenue = (float) Order::query()
            ->where('order_status', '!=', 'cancelled')
            ->whereBetween('created_at', [$start, $end])
            ->sum('total_amount');

        $allTimePaidRevenue = (float) Order::query()
            ->where('order_status', '!=', 'cancelled')
            ->where('payment_status', 'paid')
            ->sum('total_amount');

        $periodOrdersCount = Order::query()
            ->whereBetween('created_at', [$start, $end])
            ->count();

        $allTimeOrdersCount = Order::query()->count();

        $pendingConfirmCount = Order::query()
            ->where('order_status', 'pending')
            ->count();

        $activeProcessingCount = Order::query()
            ->whereIn('order_status', ['pending', 'confirmed', 'shipping'])
            ->count();

        $totalProductsCount = Product::query()->count();
        $activeProductsCount = Product::query()
            ->where('status', 'active')
            ->count();
        $lowStockCount = Product::query()
            ->where('stock_quantity', '<=', $lowStockThreshold)
            ->count();
        $outOfStockCount = Product::query()
            ->where('stock_quantity', 0)
            ->count();

        $reviewsQuery = Review::query()->where('is_approved', true);
        $totalReviewsCount = (clone $reviewsQuery)->count();
        $avgRating = (clone $reviewsQuery)->avg('rating');

        [$growthLabel, $growthPercent] = $this->calculateMonthlyRevenueGrowth();

        return [
            'totalRevenue' => round($periodPaidRevenue, 2),
            'grossOrderRevenue' => round($periodGrossRevenue, 2),
            'allTimeRevenue' => round($allTimePaidRevenue, 2),
            'revenueGrowth' => $growthLabel,
            'revenueGrowthPercent' => $growthPercent,
            'totalOrders' => (int) $periodOrdersCount,
            'allTimeOrders' => (int) $allTimeOrdersCount,
            'pendingConfirmCount' => (int) $pendingConfirmCount,
            'activeProcessingCount' => (int) $activeProcessingCount,
            'activeProductsCount' => (int) $activeProductsCount,
            'totalProductsCount' => (int) $totalProductsCount,
            'lowStockCount' => (int) $lowStockCount,
            'outOfStockCount' => (int) $outOfStockCount,
            'storeRating' => $avgRating !== null ? round((float) $avgRating, 1) : 0.0,
            'totalReviewsCount' => (int) $totalReviewsCount,
        ];
    }

    /**
     * Nhiệm vụ 2: Danh sách sản phẩm sắp hết hàng / hết hàng.
     */
    public function getLowStockProducts(int $threshold = 5, int $limit = 10): array
    {
        return Product::query()
            ->select([
                'id',
                'category_id',
                'brand_id',
                'name',
                'slug',
                'sku',
                'base_price',
                'sale_price',
                'stock_quantity',
                'thumbnail',
                'status',
            ])
            ->with([
                'category:id,name',
                'brand:id,name',
            ])
            ->where('stock_quantity', '<=', $threshold)
            ->orderBy('stock_quantity')
            ->orderBy('id')
            ->limit($limit)
            ->get()
            ->map(function (Product $product): array {
                $basePrice = (float) $product->base_price;
                $salePrice = $product->sale_price !== null ? (float) $product->sale_price : null;

                return [
                    'id' => $product->id,
                    'sku' => $product->sku,
                    'name' => $product->name,
                    'slug' => $product->slug,
                    'category' => $product->category?->name,
                    'brand' => $product->brand?->name,
                    'price' => $basePrice,
                    'promo_price' => $salePrice,
                    'stock' => (int) $product->stock_quantity,
                    'stock_quantity' => (int) $product->stock_quantity,
                    'is_out_of_stock' => (int) $product->stock_quantity === 0,
                    'status' => $product->status,
                    'image' => $product->thumbnail,
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Nhiệm vụ 3: Biểu đồ doanh thu & số lượng đơn hàng theo thời gian.
     */
    public function getRevenueChart(string $period = '6m'): array
    {
        $period = in_array($period, self::VALID_PERIODS, true) ? $period : '6m';
        [$start, $end, $granularity] = $this->resolvePeriodBounds($period);

        $buckets = $this->buildEmptyChartBuckets($start, $end, $granularity);

        $orders = Order::query()
            ->select(['id', 'total_amount', 'payment_status', 'order_status', 'created_at'])
            ->whereBetween('created_at', [$start, $end])
            ->get();

        foreach ($orders as $order) {
            if (! $order->created_at || $order->order_status === 'cancelled') {
                continue;
            }

            $key = $granularity === 'day'
                ? $order->created_at->format('Y-m-d')
                : $order->created_at->format('Y-m');

            if (! isset($buckets[$key])) {
                continue;
            }

            $buckets[$key]['orders'] += 1;

            if ($order->payment_status === 'paid') {
                $buckets[$key]['revenue'] += (float) $order->total_amount;
            }
        }

        return collect($buckets)
            ->map(function (array $bucket): array {
                $revenue = round((float) $bucket['revenue'], 2);

                return [
                    'month' => $bucket['label'],
                    'label' => $bucket['label'],
                    'periodKey' => $bucket['periodKey'],
                    'revenue' => $revenue,
                    'revenueMillion' => round($revenue / 1_000_000, 2),
                    'orders' => (int) $bucket['orders'],
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Nhiệm vụ 4a: Đơn hàng gần đây của cửa hàng.
     */
    public function getRecentOrders(int $limit = 5): array
    {
        return Order::query()
            ->with(['items'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit($limit)
            ->get()
            ->map(fn (Order $order): array => $this->formatDashboardOrder($order))
            ->values()
            ->all();
    }

    /**
     * Nhiệm vụ 4b: Sản phẩm bán chạy của cửa hàng (dựa trên tổng số lượng bán của đơn không hủy).
     */
    public function getTopSellingProducts(int $limit = 4): array
    {
        $salesByProduct = DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.order_status', '!=', 'cancelled')
            ->whereNotNull('order_items.product_id')
            ->groupBy('order_items.product_id')
            ->selectRaw('order_items.product_id, COALESCE(SUM(order_items.quantity), 0) as sold_qty, COALESCE(SUM(order_items.line_total), 0) as sold_revenue')
            ->get()
            ->keyBy('product_id');

        $products = Product::query()
            ->select([
                'id',
                'category_id',
                'brand_id',
                'name',
                'slug',
                'sku',
                'base_price',
                'sale_price',
                'stock_quantity',
                'thumbnail',
                'is_featured',
                'status',
            ])
            ->with([
                'category:id,name',
                'brand:id,name',
            ])
            ->get()
            ->map(function (Product $product) use ($salesByProduct): array {
                $saleRow = $salesByProduct->get($product->id);
                $sold = (int) ($saleRow->sold_qty ?? 0);
                $revenue = round((float) ($saleRow->sold_revenue ?? 0), 2);
                $basePrice = (float) $product->base_price;
                $salePrice = $product->sale_price !== null ? (float) $product->sale_price : null;

                return [
                    'id' => $product->id,
                    'sku' => $product->sku,
                    'name' => $product->name,
                    'slug' => $product->slug,
                    'category' => $product->category?->name,
                    'brand' => $product->brand?->name,
                    'price' => $basePrice,
                    'promo_price' => $salePrice,
                    'stock' => (int) $product->stock_quantity,
                    'stock_quantity' => (int) $product->stock_quantity,
                    'sold' => $sold,
                    'revenue' => $revenue,
                    'is_featured' => (bool) $product->is_featured,
                    'status' => $product->status,
                    'image' => $product->thumbnail,
                ];
            })
            ->sort(function (array $a, array $b): int {
                if ($a['sold'] !== $b['sold']) {
                    return $b['sold'] <=> $a['sold'];
                }
                if ($a['revenue'] !== $b['revenue']) {
                    return $b['revenue'] <=> $a['revenue'];
                }

                return $a['id'] <=> $b['id'];
            })
            ->take($limit)
            ->values()
            ->all();

        return $products;
    }

    /**
     * @return array{0: CarbonImmutable, 1: CarbonImmutable, 2: 'day'|'month'}
     */
    private function resolvePeriodBounds(string $period): array
    {
        $now = CarbonImmutable::now();

        return match ($period) {
            'today' => [$now->startOfDay(), $now->endOfDay(), 'day'],
            '30d' => [$now->subDays(29)->startOfDay(), $now->endOfDay(), 'day'],
            'this_month' => [$now->startOfMonth(), $now->endOfDay(), 'day'],
            'q4' => [$now->firstOfQuarter()->startOfDay(), $now->lastOfQuarter()->endOfDay(), 'month'],
            '12m' => [$now->startOfYear(), $now->endOfYear(), 'month'],
            default => [$now->startOfMonth()->subMonths(5), $now->endOfMonth(), 'month'],
        };
    }

    /**
     * @return array<string, array{periodKey: string, label: string, revenue: float, orders: int}>
     */
    private function buildEmptyChartBuckets(
        CarbonImmutable $start,
        CarbonImmutable $end,
        string $granularity,
    ): array {
        $buckets = [];

        if ($granularity === 'day') {
            $cursor = $start->startOfDay();
            $limitDay = $end->startOfDay();
            while ($cursor->lte($limitDay)) {
                $key = $cursor->format('Y-m-d');
                $buckets[$key] = [
                    'periodKey' => $key,
                    'label' => $cursor->format('d/m'),
                    'revenue' => 0.0,
                    'orders' => 0,
                ];
                $cursor = $cursor->addDay();
            }

            return $buckets;
        }

        $sameYear = $start->year === $end->year;
        $cursor = $start->startOfMonth();
        $limitMonth = $end->startOfMonth();

        while ($cursor->lte($limitMonth)) {
            $key = $cursor->format('Y-m');
            $label = $sameYear
                ? 'T'.$cursor->month
                : 'T'.$cursor->month.'/'.$cursor->format('y');

            $buckets[$key] = [
                'periodKey' => $key,
                'label' => $label,
                'revenue' => 0.0,
                'orders' => 0,
            ];
            $cursor = $cursor->addMonth();
        }

        return $buckets;
    }

    /**
     * @return array{0: string, 1: float}
     */
    private function calculateMonthlyRevenueGrowth(): array
    {
        $now = CarbonImmutable::now();
        $currStart = $now->startOfMonth();
        $currEnd = $now->endOfMonth();
        $prevStart = $currStart->subMonth();
        $prevEnd = $currStart->subSecond();

        $currRevenue = (float) Order::query()
            ->where('order_status', '!=', 'cancelled')
            ->where('payment_status', 'paid')
            ->whereBetween('created_at', [$currStart, $currEnd])
            ->sum('total_amount');

        $prevRevenue = (float) Order::query()
            ->where('order_status', '!=', 'cancelled')
            ->where('payment_status', 'paid')
            ->whereBetween('created_at', [$prevStart, $prevEnd])
            ->sum('total_amount');

        if ($prevRevenue <= 0.0) {
            if ($currRevenue > 0.0) {
                return ['+100% tháng này', 100.0];
            }

            return ['0% tháng này', 0.0];
        }

        $percent = round((($currRevenue - $prevRevenue) / $prevRevenue) * 100, 1);
        $prefix = $percent > 0 ? '+' : '';

        return ["{$prefix}{$percent}% tháng này", $percent];
    }

    private function formatDashboardOrder(Order $order): array
    {
        $statusLabel = match ($order->order_status) {
            'pending' => 'Chờ xác nhận',
            'confirmed' => 'Đang chuẩn bị',
            'shipping' => 'Đang giao hàng',
            'delivered' => 'Hoàn thành',
            'cancelled' => 'Đã hủy',
            default => (string) $order->order_status,
        };

        $methodLabel = $order->payment_method === 'stripe' ? 'Stripe' : 'COD';
        $payStatusLabel = match ($order->payment_status) {
            'paid' => "Đã thanh toán ({$methodLabel})",
            'unpaid' => "Chưa thanh toán ({$methodLabel})",
            'failed' => "Thanh toán lỗi ({$methodLabel})",
            'refunded' => "Đã hoàn tiền ({$methodLabel})",
            default => "{$order->payment_status} ({$methodLabel})",
        };

        $itemsSummary = $order->items
            ->map(fn ($item) => "{$item->product_name} (x{$item->quantity})")
            ->implode(', ');

        $createdAt = $order->created_at instanceof Carbon
            ? $order->created_at
            : ($order->created_at ? Carbon::parse($order->created_at) : null);

        $displayCode = str_starts_with((string) $order->order_code, '#')
            ? $order->order_code
            : '#'.$order->order_code;

        return [
            'id' => $displayCode,
            'order_id' => $order->id,
            'order_code' => $order->order_code,
            'customer' => $order->shipping_name,
            'phone' => $order->shipping_phone,
            'addr' => $order->shipping_address,
            'date' => $createdAt?->format('d/m/Y') ?? '',
            'created_at' => $createdAt?->format('Y-m-d H:i:s'),
            'total' => (float) $order->total_amount,
            'order_status' => $order->order_status,
            'status' => $statusLabel,
            'payment_method' => $order->payment_method,
            'payment_status' => $order->payment_status,
            'payStatus' => $payStatusLabel,
            'item' => $itemsSummary !== '' ? $itemsSummary : 'Đơn hàng cầu lông',
            'items' => $order->items->map(fn ($item) => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'product_name' => $item->product_name,
                'variant_name' => $item->variant_name,
                'unit_price' => (float) $item->unit_price,
                'quantity' => (int) $item->quantity,
                'line_total' => (float) $item->line_total,
            ])->values()->all(),
        ];
    }
}
