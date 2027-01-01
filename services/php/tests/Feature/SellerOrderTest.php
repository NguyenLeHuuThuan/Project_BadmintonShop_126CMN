<?php

namespace Tests\Feature;

use App\Enums\UserRole;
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

class SellerOrderTest extends TestCase
{
    use RefreshDatabase;

    private function createOrderFixture(array $overrides = []): array
    {
        $customer = $overrides['customer'] ?? User::factory()->create(['role' => UserRole::CUSTOMER]);
        $category = $overrides['category'] ?? Category::create([
            'name' => 'Vợt '.uniqid(),
            'slug' => 'vot-'.uniqid(),
            'is_active' => true,
        ]);
        $product = $overrides['product'] ?? Product::create([
            'category_id' => $category->id,
            'name' => $overrides['product_name'] ?? 'Vợt Yonex Astrox 100ZZ',
            'slug' => 'vot-'.uniqid(),
            'sku' => 'SKU-'.uniqid(),
            'base_price' => 3000000,
            'stock_quantity' => 10,
            'status' => 'active',
        ]);
        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'sku' => 'VAR-'.uniqid(),
            'variant_name' => '4U-G5',
            'price' => 3000000,
            'stock_quantity' => 10,
            'is_active' => true,
        ]);

        $order = Order::create([
            'order_code' => $overrides['order_code'] ?? ('SP-'.strtoupper(uniqid())),
            'user_id' => $customer->id,
            'handled_by' => $overrides['handled_by'] ?? null,
            'shipping_name' => $overrides['shipping_name'] ?? $customer->name,
            'shipping_phone' => $overrides['shipping_phone'] ?? '0901234567',
            'shipping_address' => '268 Lý Thường Kiệt, Q.10, TP.HCM',
            'subtotal' => 3000000,
            'shipping_fee' => 30000,
            'discount_amount' => 0,
            'total_amount' => 3030000,
            'payment_method' => $overrides['payment_method'] ?? 'cod',
            'payment_status' => $overrides['payment_status'] ?? 'unpaid',
            'order_status' => $overrides['order_status'] ?? 'pending',
        ]);

        if (isset($overrides['created_at'])) {
            $order->created_at = Carbon::parse($overrides['created_at']);
            $order->updated_at = Carbon::parse($overrides['created_at']);
            $order->save();
        }

        OrderItem::create([
            'order_id' => $order->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'product_name' => $product->name,
            'variant_name' => $variant->variant_name,
            'unit_price' => 3000000,
            'quantity' => 1,
            'line_total' => 3000000,
        ]);

        Payment::create([
            'order_id' => $order->id,
            'provider' => $order->payment_method,
            'transaction_id' => 'TXN-'.strtoupper(uniqid()),
            'amount' => 3030000,
            'currency' => 'VND',
            'status' => $order->payment_status === 'paid' ? 'succeeded' : 'pending',
        ]);

        return compact('customer', 'product', 'variant', 'order');
    }

    public function test_seller_order_endpoints_require_active_verified_seller_or_admin(): void
    {
        $this->getJson('/api/seller/orders')->assertUnauthorized();
        $this->getJson('/api/seller/orders/1')->assertUnauthorized();
        $this->patchJson('/api/seller/orders/1/status', ['order_status' => 'confirmed'])->assertUnauthorized();

        $customer = User::factory()->create(['role' => UserRole::CUSTOMER]);
        Sanctum::actingAs($customer);
        $this->getJson('/api/seller/orders')->assertForbidden();
        $this->patchJson('/api/seller/orders/1/status', ['order_status' => 'confirmed'])->assertForbidden();

        $inactiveSeller = User::factory()->seller()->create(['status' => 'inactive']);
        Sanctum::actingAs($inactiveSeller);
        $this->getJson('/api/seller/orders')->assertForbidden();

        $unverifiedSeller = User::factory()->seller()->create(['email_verified_at' => null]);
        Sanctum::actingAs($unverifiedSeller);
        $this->getJson('/api/seller/orders')->assertForbidden();

        $seller = User::factory()->seller()->create();
        Sanctum::actingAs($seller);
        $this->getJson('/api/seller/orders')->assertOk();

        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);
        $this->getJson('/api/seller/orders')->assertOk();
    }

    public function test_list_search_filter_and_detail_orders(): void
    {
        $seller = User::factory()->seller()->create();
        $customerA = User::factory()->create(['email' => 'seller-alpha@example.com']);
        $customerB = User::factory()->create(['email' => 'seller-beta@example.com']);

        $first = $this->createOrderFixture([
            'customer' => $customerA,
            'order_code' => 'SP-ORD-101',
            'shipping_name' => 'Nguyễn Văn Minh',
            'shipping_phone' => '0909111222',
            'product_name' => 'Vợt Astrox_Special',
            'payment_method' => 'stripe',
            'payment_status' => 'paid',
            'order_status' => 'confirmed',
            'created_at' => '2026-12-10 09:00:00',
        ]);
        $this->createOrderFixture([
            'customer' => $customerB,
            'order_code' => 'SP-ORD-102',
            'shipping_name' => 'Trần Thị Lan',
            'shipping_phone' => '0912333444',
            'product_name' => 'Giày Victor',
            'payment_method' => 'cod',
            'payment_status' => 'unpaid',
            'order_status' => 'pending',
            'created_at' => '2026-12-20 09:00:00',
        ]);
        $this->createOrderFixture([
            'customer' => $customerB,
            'order_code' => 'SP-ORD-103',
            'order_status' => 'delivered',
            'payment_method' => 'cod',
            'payment_status' => 'paid',
        ]);

        Sanctum::actingAs($seller);

        $this->getJson('/api/seller/orders')
            ->assertOk()
            ->assertJsonPath('data.summary.total_orders', 3)
            ->assertJsonPath('data.summary.pending_count', 2)
            ->assertJsonPath('data.summary.by_status.pending', 1)
            ->assertJsonPath('data.summary.by_status.confirmed', 1)
            ->assertJsonPath('data.summary.by_status.delivered', 1);

        $this->getJson('/api/seller/orders?search=SP-ORD-101')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/orders?search=Astrox_Special')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/orders?search=seller-alpha@example.com')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/orders?search=%25')->assertOk()->assertJsonPath('data.meta.total', 0);
        $this->getJson('/api/seller/orders?order_status=confirmed')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/orders?payment_status=unpaid')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/orders?payment_method=stripe')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/orders?from_date=2026-12-15&to_date=2026-12-25')
            ->assertOk()
            ->assertJsonPath('data.meta.total', 1)
            ->assertJsonPath('data.orders.0.order_code', 'SP-ORD-102');

        $this->getJson("/api/seller/orders/{$first['order']->id}")
            ->assertOk()
            ->assertJsonPath('data.order_code', 'SP-ORD-101')
            ->assertJsonPath('data.display_code', '#SP-ORD-101')
            ->assertJsonPath('data.items.0.sku', $first['variant']->sku)
            ->assertJsonPath('data.allowed_next_statuses', ['shipping', 'cancelled']);

        $this->getJson('/api/seller/orders/999999')->assertNotFound();
    }

    public function test_update_status_transitions_cancellation_and_blocks_payment_status_change(): void
    {
        $seller = User::factory()->seller()->create();
        $first = $this->createOrderFixture(['order_status' => 'pending', 'payment_status' => 'unpaid']);
        $second = $this->createOrderFixture(['order_status' => 'pending', 'payment_status' => 'unpaid']);

        Sanctum::actingAs($seller);

        // RBAC guard: Seller cannot modify payment_status
        $this->patchJson("/api/seller/orders/{$first['order']->id}/status", [
            'order_status' => 'confirmed',
            'payment_status' => 'paid',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('payment_status');
        $this->assertSame('unpaid', $first['order']->fresh()->payment_status);

        // pending -> confirmed assigns handler
        $this->patchJson("/api/seller/orders/{$first['order']->id}/status", [
            'order_status' => 'confirmed',
        ])->assertOk()
            ->assertJsonPath('data.order_status', 'confirmed')
            ->assertJsonPath('data.handler.id', $seller->id);

        // confirmed -> shipping saves tracking code
        $this->patchJson("/api/seller/orders/{$first['order']->id}/status", [
            'order_status' => 'shipping',
            'tracking_code' => 'GHN-SP-777',
            'note' => 'Đã giao cho đơn vị vận chuyển',
        ])->assertOk()
            ->assertJsonPath('data.order_status', 'shipping')
            ->assertJsonPath('data.tracking_code', 'GHN-SP-777');

        // shipping -> delivered sets delivered_at
        $this->patchJson("/api/seller/orders/{$first['order']->id}/status", [
            'order_status' => 'delivered',
        ])->assertOk()
            ->assertJsonPath('data.order_status', 'delivered')
            ->assertJsonPath('data.allowed_next_statuses', []);
        $this->assertNotNull($first['order']->fresh()->delivered_at);
        $this->assertSame('unpaid', $first['order']->fresh()->payment_status);

        // Invalid backward transition
        $this->patchJson("/api/seller/orders/{$first['order']->id}/status", [
            'order_status' => 'pending',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('order_status');

        // Cancel requires reason
        $this->patchJson("/api/seller/orders/{$second['order']->id}/status", [
            'order_status' => 'cancelled',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('cancellation_reason');

        // Cancel succeeds with reason
        $this->patchJson("/api/seller/orders/{$second['order']->id}/status", [
            'order_status' => 'cancelled',
            'cancellation_reason' => 'Hết hàng tại kho',
        ])->assertOk()
            ->assertJsonPath('data.order_status', 'cancelled')
            ->assertJsonPath('data.cancellation_reason', 'Hết hàng tại kho');
        $this->assertNotNull($second['order']->fresh()->cancelled_at);
    }
}
