<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminOrderTest extends TestCase
{
    use RefreshDatabase;

    private const PASSWORD = 'Badminton123';

    private function createOrderFixture(array $overrides = []): array
    {
        $seller = $overrides['seller'] ?? User::factory()->seller()->create();
        $customer = $overrides['customer'] ?? User::factory()->create();
        $category = $overrides['category'] ?? Category::create([
            'name' => 'Vợt cầu lông '.uniqid(),
            'slug' => 'vot-cau-long-'.uniqid(),
        ]);

        $product = $overrides['product'] ?? Product::create([
            'category_id' => $category->id,
            'created_by' => $seller->id,
            'name' => $overrides['product_name'] ?? 'Vợt Yonex Astrox 100ZZ',
            'slug' => 'vot-'.uniqid(),
            'sku' => 'SKU-'.uniqid(),
            'status' => 'active',
            'base_price' => $overrides['unit_price'] ?? 1000000,
            'stock_quantity' => 20,
            'thumbnail' => 'https://placehold.co/300x300',
        ]);

        $variant = $overrides['variant'] ?? ProductVariant::create([
            'product_id' => $product->id,
            'sku' => 'VAR-'.uniqid(),
            'variant_name' => $overrides['variant_name'] ?? '4U / G5',
            'price' => $overrides['unit_price'] ?? 1000000,
            'stock_quantity' => 10,
            'is_active' => true,
        ]);

        $quantity = $overrides['quantity'] ?? 1;
        $unitPrice = $overrides['unit_price'] ?? 1000000;
        $lineTotal = $quantity * $unitPrice;
        $shippingFee = $overrides['shipping_fee'] ?? 30000;
        $discountAmount = $overrides['discount_amount'] ?? 0;
        $totalAmount = $overrides['total_amount'] ?? ($lineTotal + $shippingFee - $discountAmount);

        $order = Order::create([
            'order_code' => $overrides['order_code'] ?? ('BS-'.strtoupper(uniqid())),
            'user_id' => $customer->id,
            'handled_by' => $overrides['handled_by'] ?? $seller->id,
            'shipping_name' => $overrides['shipping_name'] ?? $customer->name,
            'shipping_phone' => $overrides['shipping_phone'] ?? '0901234567',
            'shipping_address' => $overrides['shipping_address'] ?? '268 Lý Thường Kiệt, Q.10, TP.HCM',
            'note' => $overrides['note'] ?? null,
            'subtotal' => $lineTotal,
            'shipping_fee' => $shippingFee,
            'discount_amount' => $discountAmount,
            'total_amount' => $totalAmount,
            'payment_method' => $overrides['payment_method'] ?? 'cod',
            'payment_status' => $overrides['payment_status'] ?? 'unpaid',
            'order_status' => $overrides['order_status'] ?? 'pending',
        ]);

        if (isset($overrides['created_at'])) {
            $order->created_at = Carbon::parse($overrides['created_at']);
            $order->updated_at = Carbon::parse($overrides['created_at']);
            $order->save();
        }

        if (isset($overrides['tracking_code'])) {
            $order->tracking_code = $overrides['tracking_code'];
            $order->save();
        }

        $item = OrderItem::create([
            'order_id' => $order->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'product_name' => $product->name,
            'variant_name' => $variant->variant_name,
            'unit_price' => $unitPrice,
            'quantity' => $quantity,
            'line_total' => $lineTotal,
        ]);

        $payment = Payment::create([
            'order_id' => $order->id,
            'provider' => $order->payment_method,
            'transaction_id' => $overrides['transaction_id'] ?? ('TXN-'.strtoupper(uniqid())),
            'amount' => $totalAmount,
            'currency' => 'VND',
            'status' => $overrides['payment_record_status'] ?? ($order->payment_status === 'paid' ? 'succeeded' : 'pending'),
            'paid_at' => $order->payment_status === 'paid' ? now() : null,
        ]);

        return compact('seller', 'customer', 'category', 'product', 'variant', 'order', 'item', 'payment');
    }

    public function test_admin_order_endpoints_require_active_verified_admin(): void
    {
        $this->getJson('/api/admin/orders')->assertUnauthorized();
        $this->getJson('/api/admin/orders/1')->assertUnauthorized();
        $this->patchJson('/api/admin/orders/1/status', ['order_status' => 'confirmed'])->assertUnauthorized();

        $customer = User::factory()->create();
        Sanctum::actingAs($customer);
        $this->getJson('/api/admin/orders')->assertForbidden();
        $this->getJson('/api/admin/orders/1')->assertForbidden();
        $this->patchJson('/api/admin/orders/1/status', ['order_status' => 'confirmed'])->assertForbidden();

        $seller = User::factory()->seller()->create();
        Sanctum::actingAs($seller);
        $this->getJson('/api/admin/orders')->assertForbidden();

        $inactiveAdmin = User::factory()->admin()->create(['status' => 'inactive']);
        Sanctum::actingAs($inactiveAdmin);
        $this->getJson('/api/admin/orders')->assertForbidden();

        $unverifiedAdmin = User::factory()->admin()->create(['email_verified_at' => null]);
        Sanctum::actingAs($unverifiedAdmin);
        $this->getJson('/api/admin/orders')->assertForbidden();
    }

    public function test_admin_can_list_all_orders_across_shops_with_summary_and_session_auth(): void
    {
        $admin = User::factory()->admin()->create([
            'email' => 'admin-orders@example.com',
            'password' => self::PASSWORD,
        ]);

        $sellerOne = User::factory()->seller()->create(['name' => 'SportPro Shop']);
        $sellerTwo = User::factory()->seller()->create(['name' => 'AceBadminton Shop']);
        $customerOne = User::factory()->create(['name' => 'Nguyễn Văn Minh']);
        $customerTwo = User::factory()->create(['name' => 'Trần Thị Lan']);

        $this->createOrderFixture([
            'seller' => $sellerOne,
            'customer' => $customerOne,
            'order_code' => 'BS-1001',
            'order_status' => 'delivered',
            'payment_method' => 'stripe',
            'payment_status' => 'paid',
            'total_amount' => 4000000,
        ]);
        $this->createOrderFixture([
            'seller' => $sellerTwo,
            'customer' => $customerTwo,
            'order_code' => 'BS-1002',
            'order_status' => 'pending',
            'payment_method' => 'cod',
            'payment_status' => 'unpaid',
            'total_amount' => 1500000,
        ]);
        $this->createOrderFixture([
            'seller' => $sellerTwo,
            'customer' => $customerOne,
            'order_code' => 'BS-1003',
            'order_status' => 'cancelled',
            'payment_method' => 'stripe',
            'payment_status' => 'paid',
            'total_amount' => 2200000,
        ]);

        $this->withHeaders(['Referer' => 'http://localhost:5173'])
            ->postJson('/api/auth/login', [
                'identifier' => $admin->email,
                'password' => self::PASSWORD,
            ])->assertOk();

        $response = $this->withHeaders(['Referer' => 'http://localhost:5173'])
            ->getJson('/api/admin/orders');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.meta.total', 3)
            ->assertJsonPath('data.summary.total_orders', 3)
            ->assertJsonPath('data.summary.paid_revenue', 4000000)
            ->assertJsonPath('data.summary.by_status.pending', 1)
            ->assertJsonPath('data.summary.by_status.confirmed', 0)
            ->assertJsonPath('data.summary.by_status.shipping', 0)
            ->assertJsonPath('data.summary.by_status.delivered', 1)
            ->assertJsonPath('data.summary.by_status.cancelled', 1);

        $handlerIds = collect($response->json('data.handlers'))->pluck('id')->all();
        $this->assertContains($admin->id, $handlerIds);
        $this->assertContains($sellerOne->id, $handlerIds);
        $this->assertContains($sellerTwo->id, $handlerIds);
    }

    public function test_admin_can_search_and_filter_orders(): void
    {
        $admin = User::factory()->admin()->create();
        $sellerA = User::factory()->seller()->create();
        $sellerB = User::factory()->seller()->create();
        $customerA = User::factory()->create(['email' => 'alpha@example.com']);
        $customerB = User::factory()->create(['email' => 'beta@example.com']);

        $this->createOrderFixture([
            'seller' => $sellerA,
            'customer' => $customerA,
            'order_code' => 'BS-ALPHA-01',
            'shipping_name' => 'Phạm Quốc Bảo',
            'shipping_phone' => '0988777666',
            'product_name' => 'Giày Victor A970_Pro',
            'order_status' => 'confirmed',
            'payment_method' => 'stripe',
            'payment_status' => 'paid',
            'total_amount' => 2500000,
            'created_at' => '2026-12-10 10:00:00',
        ]);

        $this->createOrderFixture([
            'seller' => $sellerB,
            'customer' => $customerB,
            'order_code' => 'BS-BETA-02',
            'shipping_name' => 'Lê Hoàng Phúc',
            'shipping_phone' => '0911222333',
            'product_name' => 'Ống cầu Yonex AS50',
            'order_status' => 'pending',
            'payment_method' => 'cod',
            'payment_status' => 'unpaid',
            'total_amount' => 600000,
            'created_at' => '2026-12-20 10:00:00',
        ]);

        Sanctum::actingAs($admin);

        // Search by order_code, shipping_name, shipping_phone, customer email, product_name
        $this->getJson('/api/admin/orders?search=ALPHA-01')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/admin/orders?search=Quốc Bảo')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/admin/orders?search=0988777666')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/admin/orders?search=beta@example.com')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/admin/orders?search=A970_Pro')->assertOk()->assertJsonPath('data.meta.total', 1);
        // Wildcard safety: literal "%" must not match everything
        $this->getJson('/api/admin/orders?search=%25')->assertOk()->assertJsonPath('data.meta.total', 0);

        // Filter by statuses, method, handler, date range
        $this->getJson('/api/admin/orders?order_status=confirmed')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/admin/orders?payment_status=unpaid')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/admin/orders?payment_method=stripe')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson("/api/admin/orders?handled_by={$sellerB->id}")->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/admin/orders?from_date=2026-12-15&to_date=2026-12-25')
            ->assertOk()
            ->assertJsonPath('data.meta.total', 1)
            ->assertJsonPath('data.orders.0.order_code', 'BS-BETA-02');

        // Sorting and pagination
        $this->getJson('/api/admin/orders?sort_by=total_amount&sort_dir=asc&per_page=1')
            ->assertOk()
            ->assertJsonPath('data.meta.per_page', 1)
            ->assertJsonPath('data.meta.total', 2)
            ->assertJsonPath('data.orders.0.order_code', 'BS-BETA-02');

        // Invalid filters
        $this->getJson('/api/admin/orders?order_status=invalid')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('order_status');
        $this->getJson('/api/admin/orders?from_date=2026-12-25&to_date=2026-12-10')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('to_date');
    }

    public function test_admin_can_view_full_order_detail_and_gets_404_when_missing(): void
    {
        $admin = User::factory()->admin()->create();
        $fixture = $this->createOrderFixture([
            'order_code' => 'BS-DETAIL-01',
            'quantity' => 2,
            'unit_price' => 1500000,
            'shipping_fee' => 30000,
            'discount_amount' => 100000,
            'payment_method' => 'stripe',
            'payment_status' => 'paid',
            'order_status' => 'confirmed',
            'transaction_id' => 'pi_test_123456',
            'variant_name' => '3U / G5',
        ]);

        Sanctum::actingAs($admin);

        $orderId = $fixture['order']->id;
        $this->getJson("/api/admin/orders/{$orderId}")
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.order_code', 'BS-DETAIL-01')
            ->assertJsonPath('data.customer.id', $fixture['customer']->id)
            ->assertJsonPath('data.handler.id', $fixture['seller']->id)
            ->assertJsonPath('data.shipping.phone', '0901234567')
            ->assertJsonPath('data.items_count', 1)
            ->assertJsonPath('data.total_quantity', 2)
            ->assertJsonPath('data.items.0.sku', $fixture['variant']->sku)
            ->assertJsonPath('data.items.0.variant_name', '3U / G5')
            ->assertJsonPath('data.items.0.line_total', 3000000)
            ->assertJsonPath('data.items.0.shop_owner.id', $fixture['seller']->id)
            ->assertJsonPath('data.payment.provider', 'stripe')
            ->assertJsonPath('data.payment.transaction_id', 'pi_test_123456')
            ->assertJsonPath('data.payment.status', 'succeeded')
            ->assertJsonPath('data.allowed_next_statuses', ['shipping', 'cancelled']);

        $this->getJson('/api/admin/orders/999999')->assertNotFound();
    }

    public function test_admin_can_intervene_and_update_order_status_with_transition_rules(): void
    {
        $admin = User::factory()->admin()->create();
        $first = $this->createOrderFixture([
            'order_status' => 'pending',
            'handled_by' => null,
        ]);
        $second = $this->createOrderFixture([
            'order_status' => 'pending',
        ]);

        // Ensure first order has null handled_by before admin confirms it
        $first['order']->handled_by = null;
        $first['order']->save();

        Sanctum::actingAs($admin);

        // pending -> confirmed assigns admin as handler when null
        $this->patchJson("/api/admin/orders/{$first['order']->id}/status", [
            'order_status' => 'confirmed',
        ])->assertOk()
            ->assertJsonPath('data.order_status', 'confirmed')
            ->assertJsonPath('data.handler.id', $admin->id);

        // confirmed -> shipping saves tracking code
        $this->patchJson("/api/admin/orders/{$first['order']->id}/status", [
            'order_status' => 'shipping',
            'tracking_code' => 'GHN-2026-999',
        ])->assertOk()
            ->assertJsonPath('data.order_status', 'shipping')
            ->assertJsonPath('data.tracking_code', 'GHN-2026-999');

        // shipping -> delivered sets delivered_at
        $this->patchJson("/api/admin/orders/{$first['order']->id}/status", [
            'order_status' => 'delivered',
        ])->assertOk()
            ->assertJsonPath('data.order_status', 'delivered')
            ->assertJsonPath('data.allowed_next_statuses', []);

        $this->assertNotNull($first['order']->fresh()->delivered_at);

        // Invalid transition delivered -> pending
        $this->patchJson("/api/admin/orders/{$first['order']->id}/status", [
            'order_status' => 'pending',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('order_status');

        // Cancel requires cancellation_reason
        $this->patchJson("/api/admin/orders/{$second['order']->id}/status", [
            'order_status' => 'cancelled',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('cancellation_reason');

        // Cancel succeeds with reason and blocks subsequent transitions
        $this->patchJson("/api/admin/orders/{$second['order']->id}/status", [
            'order_status' => 'cancelled',
            'cancellation_reason' => 'Khách yêu cầu hủy qua tổng đài',
        ])->assertOk()
            ->assertJsonPath('data.order_status', 'cancelled')
            ->assertJsonPath('data.cancellation_reason', 'Khách yêu cầu hủy qua tổng đài');

        $this->assertNotNull($second['order']->fresh()->cancelled_at);

        $this->patchJson("/api/admin/orders/{$second['order']->id}/status", [
            'order_status' => 'confirmed',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('order_status');
    }
}
