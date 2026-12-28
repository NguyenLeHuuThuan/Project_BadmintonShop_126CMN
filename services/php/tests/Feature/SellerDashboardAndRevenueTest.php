<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SellerDashboardAndRevenueTest extends TestCase
{
    use RefreshDatabase;

    public function test_seller_endpoints_enforce_authentication_and_role_permissions(): void
    {
        $customer = User::factory()->create(['role' => UserRole::CUSTOMER]);
        $seller = User::factory()->seller()->create();
        $admin = User::factory()->admin()->create();

        $this->getJson('/api/seller/dashboard')->assertUnauthorized();
        $this->getJson('/api/seller/revenue')->assertUnauthorized();

        $this->actingAs($customer)->getJson('/api/seller/dashboard')->assertForbidden();
        $this->actingAs($customer)->getJson('/api/seller/revenue/statistics')->assertForbidden();
        $this->actingAs($customer)->getJson('/api/seller/revenue/history')->assertForbidden();

        $this->actingAs($seller)->getJson('/api/seller/dashboard')->assertOk();
        $this->actingAs($admin)->getJson('/api/seller/revenue')->assertOk();
    }

    public function test_seller_dashboard_calculates_kpis_low_stock_chart_recent_orders_and_top_products(): void
    {
        $seller = User::factory()->seller()->create();
        $customer = User::factory()->create(['role' => UserRole::CUSTOMER]);

        $category = Category::query()->create([
            'name' => 'Vợt cầu lông',
            'slug' => 'vot-cau-long',
            'is_active' => true,
        ]);
        $brand = Brand::query()->create([
            'name' => 'Yonex',
            'slug' => 'yonex',
            'is_active' => true,
        ]);

        $pHighStock = Product::query()->create([
            'category_id' => $category->id,
            'brand_id' => $brand->id,
            'created_by' => $seller->id,
            'name' => 'Yonex Astrox 100ZZ',
            'slug' => 'yonex-astrox-100zz',
            'sku' => 'YNX-100ZZ',
            'base_price' => 4500000,
            'sale_price' => 4200000,
            'stock_quantity' => 20,
            'status' => 'active',
        ]);

        $pLowStock = Product::query()->create([
            'category_id' => $category->id,
            'brand_id' => $brand->id,
            'created_by' => $seller->id,
            'name' => 'Victor Ryuga II',
            'slug' => 'victor-ryuga-2',
            'sku' => 'VIC-RYUGA2',
            'base_price' => 3500000,
            'stock_quantity' => 3,
            'status' => 'active',
        ]);

        $pOutStock = Product::query()->create([
            'category_id' => $category->id,
            'brand_id' => $brand->id,
            'created_by' => $seller->id,
            'name' => 'Ống cầu Yonex AS-50',
            'slug' => 'yonex-as50',
            'sku' => 'YNX-AS50',
            'base_price' => 900000,
            'stock_quantity' => 0,
            'status' => 'out_of_stock',
        ]);

        $now = CarbonImmutable::now();

        // Đơn 1: đã thanh toán tháng này (4.200.000 + 2 * 900.000 = 6.000.000)
        $orderPaid = $this->createOrderWithItems(
            customer: $customer,
            code: 'SP-TEST-001',
            paymentMethod: 'stripe',
            paymentStatus: 'paid',
            orderStatus: 'delivered',
            createdAt: $now->subHours(3),
            items: [
                [$pHighStock, 4200000, 1],
                [$pOutStock, 900000, 2],
            ],
        );

        // Đơn 2: COD chưa thanh toán đang chờ xác nhận (3.500.000)
        $this->createOrderWithItems(
            customer: $customer,
            code: 'SP-TEST-002',
            paymentMethod: 'cod',
            paymentStatus: 'unpaid',
            orderStatus: 'pending',
            createdAt: $now->subHour(),
            items: [
                [$pLowStock, 3500000, 1],
            ],
        );

        // Đơn 3: đã hủy (không được cộng vào doanh thu hay sản phẩm bán chạy)
        $this->createOrderWithItems(
            customer: $customer,
            code: 'SP-TEST-003',
            paymentMethod: 'stripe',
            paymentStatus: 'refunded',
            orderStatus: 'cancelled',
            createdAt: $now->subHours(2),
            items: [
                [$pLowStock, 3500000, 10],
            ],
        );

        // Đơn 4: tháng trước đã thanh toán (3.000.000 -> tháng này 6.000.000 = +100% tháng này)
        $this->createOrderWithItems(
            customer: $customer,
            code: 'SP-TEST-004',
            paymentMethod: 'stripe',
            paymentStatus: 'paid',
            orderStatus: 'delivered',
            createdAt: $now->startOfMonth()->subMonth()->addDays(5),
            items: [
                [$pHighStock, 3000000, 1],
            ],
        );

        Review::query()->create([
            'user_id' => $customer->id,
            'product_id' => $pHighStock->id,
            'order_id' => $orderPaid->id,
            'rating' => 5,
            'comment' => 'Rất tốt',
            'is_approved' => true,
        ]);
        Review::query()->create([
            'user_id' => $customer->id,
            'product_id' => $pLowStock->id,
            'order_id' => $orderPaid->id,
            'rating' => 4,
            'comment' => 'Ổn',
            'is_approved' => true,
        ]);

        $res = $this->actingAs($seller)
            ->getJson('/api/seller/dashboard?period=6m')
            ->assertOk()
            ->assertJsonPath('success', true);

        // 6.000.000 + 3.000.000 = 9.000.000 doanh thu đã thanh toán trong 6 tháng
        $this->assertEquals(9000000.0, (float) $res->json('data.kpis.totalRevenue'));
        $this->assertSame('+100% tháng này', $res->json('data.kpis.revenueGrowth'));
        $this->assertSame(4, $res->json('data.kpis.totalOrders'));
        $this->assertSame(1, $res->json('data.kpis.pendingConfirmCount'));
        $this->assertSame(1, $res->json('data.kpis.activeProcessingCount'));
        $this->assertSame(2, $res->json('data.kpis.activeProductsCount'));
        $this->assertSame(3, $res->json('data.kpis.totalProductsCount'));
        $this->assertSame(2, $res->json('data.kpis.lowStockCount'));
        $this->assertSame(1, $res->json('data.kpis.outOfStockCount'));
        $this->assertEquals(4.5, (float) $res->json('data.kpis.storeRating'));
        $this->assertSame(2, $res->json('data.kpis.totalReviewsCount'));

        // Biểu đồ 6 tháng có đúng 6 điểm
        $this->assertCount(6, $res->json('data.monthlySeries'));

        // Sản phẩm sắp hết hàng sắp xếp tăng dần theo tồn kho (0 rồi tới 3)
        $lowStock = $res->json('data.lowStockProducts');
        $this->assertCount(2, $lowStock);
        $this->assertSame('YNX-AS50', $lowStock[0]['sku']);
        $this->assertSame(0, $lowStock[0]['stock']);
        $this->assertSame('VIC-RYUGA2', $lowStock[1]['sku']);
        $this->assertSame(3, $lowStock[1]['stock']);

        // Sản phẩm bán chạy (không tính đơn đã hủy 10 cây VIC-RYUGA2):
        // pHighStock: 2 cây (4.2tr + 3tr = 7.2tr), pOutStock: 2 ống (1.8tr), pLowStock: 1 cây (3.5tr)
        $topProducts = $res->json('data.topSellingProducts');
        $this->assertSame('YNX-100ZZ', $topProducts[0]['sku']);
        $this->assertSame(2, $topProducts[0]['sold']);
        $this->assertSame('YNX-AS50', $topProducts[1]['sku']);
        $this->assertSame(2, $topProducts[1]['sold']);
        $this->assertSame('VIC-RYUGA2', $topProducts[2]['sku']);
        $this->assertSame(1, $topProducts[2]['sold']);

        // Kiểm tra các sub-endpoints độc lập
        $this->actingAs($seller)->getJson('/api/seller/dashboard/summary?period=12m')->assertOk();
        $this->actingAs($seller)->getJson('/api/seller/dashboard/low-stock?threshold=5')->assertOk()->assertJsonCount(2, 'data');
        $this->actingAs($seller)->getJson('/api/seller/dashboard/revenue-chart?period=30d')->assertOk()->assertJsonCount(30, 'data.series');
        $this->actingAs($seller)->getJson('/api/seller/dashboard/recent-orders?limit=2')->assertOk()->assertJsonCount(2, 'data');
        $this->actingAs($seller)->getJson('/api/seller/dashboard/top-products?limit=2')->assertOk()->assertJsonCount(2, 'data');
    }

    public function test_seller_revenue_statistics_day_month_year_net_received_and_history_filters(): void
    {
        $seller = User::factory()->seller()->create();
        $customer = User::factory()->create(['role' => UserRole::CUSTOMER]);

        $category = Category::query()->create(['name' => 'Vợt', 'slug' => 'vot', 'is_active' => true]);
        $product = Product::query()->create([
            'category_id' => $category->id,
            'name' => 'Vợt Test',
            'slug' => 'vot-test',
            'sku' => 'VOT-TEST-1',
            'base_price' => 2000000,
            'stock_quantity' => 10,
            'status' => 'active',
        ]);

        $now = CarbonImmutable::now();

        // 1. Giao dịch Stripe thành công hôm nay: 4.000.000 (thực nhận = 4.000.000)
        $o1 = $this->createOrderWithItems($customer, 'ORD-REV-01', 'stripe', 'paid', 'confirmed', $now->subHours(2), [
            [$product, 2000000, 2],
        ]);
        $p1 = $this->createPayment($o1, 'stripe', 'TXN-STR-01', 4000000, 'succeeded', $now->subHours(2));

        // 2. Giao dịch COD đã giao thành công 2 ngày trước: 2.000.000 (thực nhận = 2.000.000)
        $o2 = $this->createOrderWithItems($customer, 'ORD-REV-02', 'cod', 'paid', 'delivered', $now->subDays(2), [
            [$product, 2000000, 1],
        ], 'Lê Thị Hoa');
        $this->createPayment($o2, 'cod', 'TXN-COD-02', 2000000, 'succeeded', $now->subDays(2));

        // 3. Giao dịch COD đang chờ thu hôm nay: 1.500.000 (pendingAmount = 1.500.000, thực nhận = 0)
        $o3 = $this->createOrderWithItems($customer, 'ORD-REV-03', 'cod', 'unpaid', 'shipping', $now->subHour(), [
            [$product, 1500000, 1],
        ]);
        $this->createPayment($o3, 'cod', 'TXN-COD-03', 1500000, 'pending', $now->subHour());

        // 4. Giao dịch Stripe đã hoàn tiền 3 ngày trước: 3.000.000 (refundedAmount = 3.000.000, thực nhận = 0)
        $o4 = $this->createOrderWithItems($customer, 'ORD-REV-04', 'stripe', 'refunded', 'cancelled', $now->subDays(3), [
            [$product, 3000000, 1],
        ]);
        $this->createPayment($o4, 'stripe', 'TXN-STR-04', 3000000, 'refunded', $now->subDays(3));

        // 5. Giao dịch năm trước thành công: 5.000.000 (kiểm tra thống kê theo năm)
        $lastYear = $now->subYear()->setMonth(6)->setDay(15);
        $o5 = $this->createOrderWithItems($customer, 'ORD-REV-05', 'stripe', 'paid', 'delivered', $lastYear, [
            [$product, 5000000, 1],
        ]);
        $this->createPayment($o5, 'stripe', 'TXN-STR-05', 5000000, 'succeeded', $lastYear);

        // A. Kiểm tra thống kê 30 ngày qua theo NGÀY + Số tiền thực nhận
        $statsDay = $this->actingAs($seller)
            ->getJson('/api/seller/revenue/statistics?period=30d&group_by=day')
            ->assertOk()
            ->assertJsonPath('data.groupBy', 'day');

        // Trong 30 ngày:
        // - Tổng giá trị đơn chưa hủy: 4tr + 2tr + 1.5tr = 7.500.000
        // - Số tiền thực nhận (netReceivedAmount): 4tr (Stripe) + 2tr (COD) = 6.000.000
        // - Đang chờ thu (pendingAmount): 1.500.000
        // - Hoàn trả (refundedAmount): 3.000.000
        $this->assertEquals(7500000.0, (float) $statsDay->json('data.summary.totalRevenue'));
        $this->assertEquals(6000000.0, (float) $statsDay->json('data.summary.netReceivedAmount'));
        $this->assertEquals(1500000.0, (float) $statsDay->json('data.summary.pendingAmount'));
        $this->assertEquals(3000000.0, (float) $statsDay->json('data.summary.refundedAmount'));
        $this->assertEquals(4000000.0, (float) $statsDay->json('data.summary.byProvider.stripe.netReceivedAmount'));
        $this->assertEquals(2000000.0, (float) $statsDay->json('data.summary.byProvider.cod.netReceivedAmount'));
        $this->assertEquals(1500000.0, (float) $statsDay->json('data.summary.byProvider.cod.pendingAmount'));

        // B. Kiểm tra thống kê theo THÁNG
        $this->actingAs($seller)
            ->getJson('/api/seller/revenue/statistics?period=all&group_by=month')
            ->assertOk()
            ->assertJsonPath('data.groupBy', 'month');

        // C. Kiểm tra thống kê theo NĂM (có cả năm ngoái 5tr và năm nay 6tr => tổng thực nhận = 11tr)
        $statsYear = $this->actingAs($seller)
            ->getJson('/api/seller/revenue/statistics?period=all&group_by=year')
            ->assertOk()
            ->assertJsonPath('data.groupBy', 'year');

        $this->assertCount(2, $statsYear->json('data.series'));
        $this->assertEquals(11000000.0, (float) $statsYear->json('data.summary.netReceivedAmount'));

        // D. Kiểm tra Lịch sử doanh thu / giao dịch: lọc status, provider, search & chi tiết giao dịch
        $this->actingAs($seller)
            ->getJson('/api/seller/revenue/history?period=30d&status=succeeded')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 2);

        $this->actingAs($seller)
            ->getJson('/api/seller/revenue/history?period=30d&provider=cod')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 2);

        $this->actingAs($seller)
            ->getJson('/api/seller/revenue/history?period=30d&search=Lê Thị Hoa')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.transaction_id', 'TXN-COD-02');

        $this->actingAs($seller)
            ->getJson("/api/seller/revenue/transactions/{$p1->id}")
            ->assertOk()
            ->assertJsonPath('data.transaction_id', 'TXN-STR-01')
            ->assertJsonPath('data.net_received', 4000000);
    }

    public function test_database_seeder_populates_idempotent_seller_demo_data(): void
    {
        $this->seed(DatabaseSeeder::class);
        $ordersCountFirst = Order::query()->count();
        $paymentsCountFirst = Payment::query()->count();

        $this->assertGreaterThanOrEqual(12, $ordersCountFirst);
        $this->assertSame($ordersCountFirst, $paymentsCountFirst);

        // Chạy lại lần 2 không nhân đôi bản ghi
        $this->seed(DatabaseSeeder::class);
        $this->assertSame($ordersCountFirst, Order::query()->count());
        $this->assertSame($paymentsCountFirst, Payment::query()->count());
    }

    private function createOrderWithItems(
        User $customer,
        string $code,
        string $paymentMethod,
        string $paymentStatus,
        string $orderStatus,
        CarbonImmutable $createdAt,
        array $items,
        string $shippingName = 'Nguyễn Văn Test',
    ): Order {
        $total = 0.0;
        foreach ($items as [$prod, $price, $qty]) {
            $total += $price * $qty;
        }

        $order = new Order();
        $order->timestamps = false;
        $order->forceFill([
            'order_code' => $code,
            'user_id' => $customer->id,
            'shipping_name' => $shippingName,
            'shipping_phone' => '0909000111',
            'shipping_address' => 'TP. Hồ Chí Minh',
            'subtotal' => $total,
            'shipping_fee' => 0,
            'discount_amount' => 0,
            'total_amount' => $total,
            'payment_method' => $paymentMethod,
            'payment_status' => $paymentStatus,
            'order_status' => $orderStatus,
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ])->save();

        foreach ($items as [$prod, $price, $qty]) {
            $item = new OrderItem();
            $item->timestamps = false;
            $item->forceFill([
                'order_id' => $order->id,
                'product_id' => $prod->id,
                'product_name' => $prod->name,
                'unit_price' => $price,
                'quantity' => $qty,
                'line_total' => $price * $qty,
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ])->save();
        }

        return $order;
    }

    private function createPayment(
        Order $order,
        string $provider,
        string $txId,
        float $amount,
        string $status,
        CarbonImmutable $createdAt,
    ): Payment {
        $payment = new Payment();
        $payment->timestamps = false;
        $payment->forceFill([
            'order_id' => $order->id,
            'provider' => $provider,
            'transaction_id' => $txId,
            'amount' => $amount,
            'currency' => 'VND',
            'status' => $status,
            'paid_at' => in_array($status, ['succeeded', 'refunded'], true) ? $createdAt : null,
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ])->save();

        return $payment;
    }
}
