<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SellerInventoryTest extends TestCase
{
    use RefreshDatabase;

    private function createCategory(string $name, string $slug): Category
    {
        return Category::create([
            'name' => $name,
            'slug' => $slug,
            'is_active' => true,
        ]);
    }

    public function test_inventory_endpoints_enforce_active_verified_seller_or_admin(): void
    {
        $this->getJson('/api/seller/inventory')->assertUnauthorized();
        $this->patchJson('/api/seller/inventory/products/1/stock', ['delta' => 1])->assertUnauthorized();
        $this->patchJson('/api/seller/products/1/stock', ['delta' => 1])->assertUnauthorized();
        $this->patchJson('/api/seller/inventory/variants/1/stock', ['delta' => 1])->assertUnauthorized();

        $customer = User::factory()->create(['role' => UserRole::CUSTOMER]);
        Sanctum::actingAs($customer);
        $this->getJson('/api/seller/inventory')->assertForbidden();
        $this->patchJson('/api/seller/inventory/products/1/stock', ['delta' => 1])->assertForbidden();

        $inactiveSeller = User::factory()->seller()->create(['status' => 'inactive']);
        Sanctum::actingAs($inactiveSeller);
        $this->getJson('/api/seller/inventory')->assertForbidden();

        $unverifiedSeller = User::factory()->seller()->create(['email_verified_at' => null]);
        Sanctum::actingAs($unverifiedSeller);
        $this->getJson('/api/seller/inventory')->assertForbidden();

        $seller = User::factory()->seller()->create();
        Sanctum::actingAs($seller);
        $this->getJson('/api/seller/inventory')->assertOk();

        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);
        $this->getJson('/api/seller/inventory')->assertOk();
    }

    public function test_inventory_listing_summary_filters_sorting_and_sold_counts(): void
    {
        $racketCat = $this->createCategory('Vợt', 'vot');
        $shoeCat = $this->createCategory('Giày', 'giay');
        $seller = User::factory()->seller()->create();
        $customer = User::factory()->create(['role' => UserRole::CUSTOMER]);

        $inStock = Product::create([
            'category_id' => $racketCat->id,
            'created_by' => $seller->id,
            'name' => 'Vợt còn hàng',
            'slug' => 'vot-con-hang',
            'sku' => 'INV-HIGH',
            'base_price' => 3000000,
            'stock_quantity' => 12,
            'status' => 'active',
        ]);
        $lowStock = Product::create([
            'category_id' => $racketCat->id,
            'created_by' => $seller->id,
            'name' => 'Vợt sắp hết',
            'slug' => 'vot-sap-het',
            'sku' => 'INV-LOW',
            'base_price' => 2500000,
            'stock_quantity' => 3,
            'status' => 'active',
        ]);
        ProductVariant::create([
            'product_id' => $lowStock->id,
            'sku' => 'INV-LOW-VAR-4U',
            'variant_name' => '4U',
            'price' => 2500000,
            'stock_quantity' => 3,
            'is_active' => true,
        ]);
        Product::create([
            'category_id' => $shoeCat->id,
            'created_by' => $seller->id,
            'name' => 'Giày hết hàng',
            'slug' => 'giay-het-hang',
            'sku' => 'INV-ZERO',
            'base_price' => 1800000,
            'stock_quantity' => 0,
            'status' => 'out_of_stock',
        ]);

        $delivered = Order::create([
            'order_code' => 'BS-INV-1',
            'user_id' => $customer->id,
            'shipping_name' => 'A',
            'shipping_phone' => '0900000001',
            'shipping_address' => 'HCM',
            'subtotal' => 9000000,
            'shipping_fee' => 0,
            'discount_amount' => 0,
            'total_amount' => 9000000,
            'payment_method' => 'cod',
            'payment_status' => 'paid',
            'order_status' => 'delivered',
        ]);
        OrderItem::create([
            'order_id' => $delivered->id,
            'product_id' => $inStock->id,
            'product_name' => $inStock->name,
            'unit_price' => 3000000,
            'quantity' => 3,
            'line_total' => 9000000,
        ]);
        $cancelled = Order::create([
            'order_code' => 'BS-INV-2',
            'user_id' => $customer->id,
            'shipping_name' => 'A',
            'shipping_phone' => '0900000001',
            'shipping_address' => 'HCM',
            'subtotal' => 12000000,
            'shipping_fee' => 0,
            'discount_amount' => 0,
            'total_amount' => 12000000,
            'payment_method' => 'cod',
            'payment_status' => 'unpaid',
            'order_status' => 'cancelled',
        ]);
        OrderItem::create([
            'order_id' => $cancelled->id,
            'product_id' => $inStock->id,
            'product_name' => $inStock->name,
            'unit_price' => 3000000,
            'quantity' => 4,
            'line_total' => 12000000,
        ]);

        Sanctum::actingAs($seller);

        $res = $this->getJson('/api/seller/inventory')
            ->assertOk()
            ->assertJsonPath('data.summary.total_products', 3)
            ->assertJsonPath('data.summary.total_units', 15)
            ->assertJsonPath('data.summary.in_stock_count', 1)
            ->assertJsonPath('data.summary.low_stock_count', 1)
            ->assertJsonPath('data.summary.out_of_stock_count', 1)
            ->assertJsonPath('data.items.0.sku', 'INV-ZERO')
            ->assertJsonPath('data.items.1.sku', 'INV-LOW')
            ->assertJsonPath('data.items.2.sku', 'INV-HIGH');

        $highItem = collect($res->json('data.items'))->firstWhere('id', $inStock->id);
        $this->assertSame(3, $highItem['sold']);

        $this->getJson('/api/seller/inventory?stock_status=low_stock')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/inventory?stock_status=out_of_stock')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/inventory?stock_status=in_stock')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/inventory?category_id='.$shoeCat->id)->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/inventory?search=LOW-VAR-4U')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/inventory?search=%25')->assertOk()->assertJsonPath('data.meta.total', 0);
    }

    public function test_adjust_product_stock_delta_exact_single_variant_and_guards(): void
    {
        $cat = $this->createCategory('Vợt', 'vot');
        $seller = User::factory()->seller()->create();
        Sanctum::actingAs($seller);

        // Product with 1 active variant syncs atomically
        $single = Product::create([
            'category_id' => $cat->id,
            'created_by' => $seller->id,
            'name' => 'Vợt 1 biến thể',
            'slug' => 'vot-1-bien-the',
            'sku' => 'INV-S1',
            'base_price' => 2000000,
            'stock_quantity' => 5,
            'status' => 'active',
        ]);
        $singleVar = ProductVariant::create([
            'product_id' => $single->id,
            'sku' => 'INV-S1-V1',
            'variant_name' => '4U',
            'price' => 2000000,
            'stock_quantity' => 5,
            'is_active' => true,
        ]);

        // Delta +5 via alias route
        $this->patchJson("/api/seller/products/{$single->id}/stock", ['delta' => 5])
            ->assertOk()
            ->assertJsonPath('data.stock_quantity', 10);
        $this->assertSame(10, $singleVar->fresh()->stock_quantity);

        // Exact 0 -> active becomes out_of_stock
        $this->patchJson("/api/seller/inventory/products/{$single->id}/stock", ['stock_quantity' => 0])
            ->assertOk()
            ->assertJsonPath('data.stock_quantity', 0)
            ->assertJsonPath('data.status', 'out_of_stock');
        $this->assertSame(0, $singleVar->fresh()->stock_quantity);

        // Restock -> out_of_stock becomes active
        $this->patchJson("/api/seller/inventory/products/{$single->id}/stock", ['delta' => 2])
            ->assertOk()
            ->assertJsonPath('data.stock_quantity', 2)
            ->assertJsonPath('data.status', 'active');

        // Negative delta rejected
        $this->patchJson("/api/seller/inventory/products/{$single->id}/stock", ['delta' => -5])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('delta');

        // Both fields or empty rejected
        $this->patchJson("/api/seller/inventory/products/{$single->id}/stock", [
            'stock_quantity' => 10,
            'delta' => 1,
        ])->assertUnprocessable();
        $this->patchJson("/api/seller/inventory/products/{$single->id}/stock", [])
            ->assertUnprocessable();

        // Archived product keeps archived status even after restock
        $archived = Product::create([
            'category_id' => $cat->id,
            'created_by' => $seller->id,
            'name' => 'Vợt đang ẩn',
            'slug' => 'vot-dang-an',
            'sku' => 'INV-ARC',
            'base_price' => 1000000,
            'stock_quantity' => 0,
            'status' => 'archived',
        ]);
        $this->patchJson("/api/seller/inventory/products/{$archived->id}/stock", ['delta' => 3])
            ->assertOk()
            ->assertJsonPath('data.stock_quantity', 3)
            ->assertJsonPath('data.status', 'archived');

        // Product with >1 active variants rejects parent adjustment
        $multi = Product::create([
            'category_id' => $cat->id,
            'created_by' => $seller->id,
            'name' => 'Giày nhiều size',
            'slug' => 'giay-nhieu-size',
            'sku' => 'INV-M1',
            'base_price' => 1800000,
            'stock_quantity' => 6,
            'status' => 'active',
        ]);
        $var40 = ProductVariant::create([
            'product_id' => $multi->id,
            'sku' => 'INV-M1-40',
            'variant_name' => 'Size 40',
            'price' => 1800000,
            'stock_quantity' => 2,
            'is_active' => true,
        ]);
        $var41 = ProductVariant::create([
            'product_id' => $multi->id,
            'sku' => 'INV-M1-41',
            'variant_name' => 'Size 41',
            'price' => 1800000,
            'stock_quantity' => 4,
            'is_active' => true,
        ]);

        $this->patchJson("/api/seller/inventory/products/{$multi->id}/stock", ['delta' => 1])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('stock_quantity');

        // Adjust variants directly -> parent stock recalculates atomically
        $this->patchJson("/api/seller/inventory/variants/{$var40->id}/stock", ['stock_quantity' => 0])
            ->assertOk()
            ->assertJsonPath('data.stock_quantity', 4)
            ->assertJsonPath('data.status', 'active');

        $this->patchJson("/api/seller/inventory/variants/{$var41->id}/stock", ['delta' => -4])
            ->assertOk()
            ->assertJsonPath('data.stock_quantity', 0)
            ->assertJsonPath('data.status', 'out_of_stock');

        $this->patchJson("/api/seller/inventory/variants/{$var41->id}/stock", ['delta' => -1])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('delta');

        $this->patchJson("/api/seller/inventory/variants/{$var40->id}/stock", ['delta' => 5])
            ->assertOk()
            ->assertJsonPath('data.stock_quantity', 5)
            ->assertJsonPath('data.status', 'active');
    }
}
