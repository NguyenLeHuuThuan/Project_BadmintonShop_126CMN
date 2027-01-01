<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SellerProductTest extends TestCase
{
    use RefreshDatabase;

    private function seedCatalog(): array
    {
        $racketCat = Category::create([
            'name' => 'Vợt cầu lông',
            'slug' => 'vot-cau-long',
            'is_active' => true,
        ]);
        $shoeCat = Category::create([
            'name' => 'Giày cầu lông',
            'slug' => 'giay-cau-long',
            'is_active' => true,
        ]);
        $inactiveCat = Category::create([
            'name' => 'Danh mục ẩn',
            'slug' => 'danh-muc-an',
            'is_active' => false,
        ]);

        $yonex = Brand::create(['name' => 'Yonex', 'slug' => 'yonex', 'is_active' => true]);
        $victor = Brand::create(['name' => 'Victor', 'slug' => 'victor', 'is_active' => true]);
        $inactiveBrand = Brand::create(['name' => 'Hãng ẩn', 'slug' => 'hang-an', 'is_active' => false]);

        return compact('racketCat', 'shoeCat', 'inactiveCat', 'yonex', 'victor', 'inactiveBrand');
    }

    public function test_seller_product_endpoints_require_active_verified_seller_or_admin(): void
    {
        $this->getJson('/api/seller/catalog-options')->assertUnauthorized();
        $this->getJson('/api/seller/products')->assertUnauthorized();
        $this->postJson('/api/seller/products', [])->assertUnauthorized();

        $customer = User::factory()->create(['role' => UserRole::CUSTOMER]);
        Sanctum::actingAs($customer);
        $this->getJson('/api/seller/catalog-options')->assertForbidden();
        $this->getJson('/api/seller/products')->assertForbidden();
        $this->postJson('/api/seller/products', [])->assertForbidden();

        $inactiveSeller = User::factory()->seller()->create(['status' => 'inactive']);
        Sanctum::actingAs($inactiveSeller);
        $this->getJson('/api/seller/products')->assertForbidden();

        $unverifiedSeller = User::factory()->seller()->create(['email_verified_at' => null]);
        Sanctum::actingAs($unverifiedSeller);
        $this->getJson('/api/seller/products')->assertForbidden();

        $seller = User::factory()->seller()->create();
        Sanctum::actingAs($seller);
        $this->getJson('/api/seller/catalog-options')->assertOk();
        $this->getJson('/api/seller/products')->assertOk();

        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);
        $this->getJson('/api/seller/products')->assertOk();
    }

    public function test_catalog_options_returns_only_active_categories_and_brands(): void
    {
        $this->seedCatalog();
        $seller = User::factory()->seller()->create();
        Sanctum::actingAs($seller);

        $res = $this->getJson('/api/seller/catalog-options')
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertCount(2, $res->json('data.categories'));
        $this->assertCount(2, $res->json('data.brands'));
    }

    public function test_list_products_supports_search_filters_summary_and_sold_quantity(): void
    {
        $catalog = $this->seedCatalog();
        $seller = User::factory()->seller()->create();
        $customer = User::factory()->create(['role' => UserRole::CUSTOMER]);

        $racket = Product::create([
            'category_id' => $catalog['racketCat']->id,
            'brand_id' => $catalog['yonex']->id,
            'created_by' => $seller->id,
            'name' => 'Vợt Yonex Astrox 100ZZ_Pro',
            'slug' => 'vot-yonex-astrox-100zz-pro',
            'sku' => 'SP-YNX-100ZZ',
            'base_price' => 4500000,
            'sale_price' => 4200000,
            'stock_quantity' => 12,
            'status' => 'active',
        ]);

        ProductVariant::create([
            'product_id' => $racket->id,
            'sku' => 'SP-YNX-100ZZ-4U',
            'variant_name' => '4U-G5',
            'price' => 4200000,
            'stock_quantity' => 12,
            'is_active' => true,
        ]);

        $shoe = Product::create([
            'category_id' => $catalog['shoeCat']->id,
            'brand_id' => $catalog['victor']->id,
            'created_by' => $seller->id,
            'name' => 'Giày Victor A970',
            'slug' => 'giay-victor-a970',
            'sku' => 'SP-VIC-A970',
            'base_price' => 2400000,
            'stock_quantity' => 3,
            'status' => 'active',
        ]);

        Product::create([
            'category_id' => $catalog['shoeCat']->id,
            'brand_id' => $catalog['victor']->id,
            'created_by' => $seller->id,
            'name' => 'Giày lưu trữ',
            'slug' => 'giay-luu-tru',
            'sku' => 'SP-ARC-01',
            'base_price' => 1200000,
            'stock_quantity' => 0,
            'status' => 'archived',
        ]);

        $delivered = Order::create([
            'order_code' => 'BS-SOLD-1',
            'user_id' => $customer->id,
            'shipping_name' => 'Khách A',
            'shipping_phone' => '0900000001',
            'shipping_address' => 'HCM',
            'subtotal' => 8400000,
            'shipping_fee' => 0,
            'discount_amount' => 0,
            'total_amount' => 8400000,
            'payment_method' => 'cod',
            'payment_status' => 'paid',
            'order_status' => 'delivered',
        ]);
        OrderItem::create([
            'order_id' => $delivered->id,
            'product_id' => $racket->id,
            'product_name' => $racket->name,
            'unit_price' => 4200000,
            'quantity' => 2,
            'line_total' => 8400000,
        ]);

        $cancelled = Order::create([
            'order_code' => 'BS-SOLD-2',
            'user_id' => $customer->id,
            'shipping_name' => 'Khách A',
            'shipping_phone' => '0900000001',
            'shipping_address' => 'HCM',
            'subtotal' => 21000000,
            'shipping_fee' => 0,
            'discount_amount' => 0,
            'total_amount' => 21000000,
            'payment_method' => 'cod',
            'payment_status' => 'unpaid',
            'order_status' => 'cancelled',
        ]);
        OrderItem::create([
            'order_id' => $cancelled->id,
            'product_id' => $racket->id,
            'product_name' => $racket->name,
            'unit_price' => 4200000,
            'quantity' => 5,
            'line_total' => 21000000,
        ]);

        Sanctum::actingAs($seller);

        $all = $this->getJson('/api/seller/products?per_page=10')
            ->assertOk()
            ->assertJsonPath('data.summary.total_products', 3)
            ->assertJsonPath('data.summary.active_products', 2)
            ->assertJsonPath('data.summary.hidden_products', 1)
            ->assertJsonPath('data.summary.low_stock_count', 1)
            ->assertJsonPath('data.summary.out_of_stock_count', 1);

        $racketRow = collect($all->json('data.products'))->firstWhere('id', $racket->id);
        $this->assertSame(2, $racketRow['sold']);

        // Search by literal underscore, variant SKU, and wildcard safety
        $this->getJson('/api/seller/products?search=100ZZ_Pro')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/products?search=100ZZ-4U')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/products?search=%25')->assertOk()->assertJsonPath('data.meta.total', 0);

        // Filters
        $this->getJson('/api/seller/products?category_id='.$catalog['shoeCat']->id)->assertOk()->assertJsonPath('data.meta.total', 2);
        $this->getJson('/api/seller/products?brand_id='.$catalog['yonex']->id)->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/products?status=visible')->assertOk()->assertJsonPath('data.meta.total', 2);
        $this->getJson('/api/seller/products?status=hidden')->assertOk()->assertJsonPath('data.meta.total', 1);
        $this->getJson('/api/seller/products?low_stock=true')->assertOk()->assertJsonPath('data.meta.total', 2);
        $this->getJson('/api/seller/products?sort_by=base_price&sort_dir=asc&per_page=1')
            ->assertOk()
            ->assertJsonPath('data.meta.per_page', 1)
            ->assertJsonPath('data.products.0.sku', 'SP-ARC-01');
        $this->assertNotNull($shoe);
    }

    public function test_create_product_with_variants_and_validation_rules(): void
    {
        $catalog = $this->seedCatalog();
        $seller = User::factory()->seller()->create();
        Sanctum::actingAs($seller);

        // Create with variants -> auto-sums active variant stock (8 + 4 = 12)
        $res = $this->postJson('/api/seller/products', [
            'name' => 'Vợt Yonex Astrox 88D Pro',
            'sku' => 'SP-YNX-88D',
            'category_id' => $catalog['racketCat']->id,
            'brand_id' => $catalog['yonex']->id,
            'base_price' => 4200000,
            'sale_price' => 3990000,
            'stock_quantity' => 99,
            'specifications' => ['weight_size' => '4U / G5', 'material' => 'HM Graphite'],
            'description' => 'Vợt đánh đôi tấn công.',
            'thumbnail' => '/images/racket_yonex_astrox100zz.jpg',
            'variants' => [
                [
                    'sku' => 'SP-YNX-88D-4U',
                    'variant_name' => '4U-G5',
                    'weight_grip' => '4U-G5',
                    'price' => 3990000,
                    'stock_quantity' => 8,
                    'is_active' => true,
                ],
                [
                    'sku' => 'SP-YNX-88D-3U',
                    'variant_name' => '3U-G5',
                    'weight_grip' => '3U-G5',
                    'price' => 3990000,
                    'stock_quantity' => 4,
                    'is_active' => true,
                ],
                [
                    'sku' => 'SP-YNX-88D-OLD',
                    'variant_name' => 'Ngừng bán',
                    'price' => 3990000,
                    'stock_quantity' => 50,
                    'is_active' => false,
                ],
            ],
        ])->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.stock_quantity', 12)
            ->assertJsonPath('data.variants_count', 3)
            ->assertJsonPath('data.weight_size', '4U / G5');

        $slug1 = $res->json('data.slug');

        // Duplicate name gets unique slug
        $res2 = $this->postJson('/api/seller/products', [
            'name' => 'Vợt Yonex Astrox 88D Pro',
            'sku' => 'SP-YNX-88D-B',
            'category_id' => $catalog['racketCat']->id,
            'base_price' => 4200000,
            'stock_quantity' => 0,
        ])->assertCreated()
            ->assertJsonPath('data.status', 'out_of_stock');

        $this->assertNotSame($slug1, $res2->json('data.slug'));

        // Validation errors
        $this->postJson('/api/seller/products', [
            'name' => 'Lỗi SKU & giá',
            'sku' => 'SP-YNX-88D',
            'category_id' => $catalog['racketCat']->id,
            'base_price' => 1000000,
            'sale_price' => 1200000,
            'stock_quantity' => -5,
            'thumbnail' => 'javascript:alert(1)',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['sku', 'sale_price', 'stock_quantity', 'thumbnail']);
    }

    public function test_update_visibility_thumbnail_and_soft_delete_product(): void
    {
        Storage::fake('public');
        $catalog = $this->seedCatalog();
        $seller = User::factory()->seller()->create();
        Sanctum::actingAs($seller);

        $product = Product::create([
            'category_id' => $catalog['racketCat']->id,
            'brand_id' => $catalog['yonex']->id,
            'created_by' => $seller->id,
            'name' => 'Vợt cũ',
            'slug' => 'vot-cu',
            'sku' => 'SP-OLD-1',
            'base_price' => 2000000,
            'stock_quantity' => 5,
            'status' => 'active',
        ]);

        $keepVariant = ProductVariant::create([
            'product_id' => $product->id,
            'sku' => 'SP-OLD-1-A',
            'variant_name' => 'A',
            'price' => 2000000,
            'stock_quantity' => 3,
            'is_active' => true,
        ]);

        $dropVariant = ProductVariant::create([
            'product_id' => $product->id,
            'sku' => 'SP-OLD-1-B',
            'variant_name' => 'B',
            'price' => 2000000,
            'stock_quantity' => 2,
            'is_active' => true,
        ]);

        // Update keeping own SKU, updating keepVariant, removing dropVariant, adding new variant
        $this->putJson("/api/seller/products/{$product->id}", [
            'name' => 'Vợt đã sửa',
            'sku' => 'SP-OLD-1',
            'category_id' => $catalog['racketCat']->id,
            'brand_id' => $catalog['victor']->id,
            'base_price' => 2500000,
            'sale_price' => 2300000,
            'stock_quantity' => 1,
            'variants' => [
                [
                    'id' => $keepVariant->id,
                    'sku' => 'SP-OLD-1-A',
                    'variant_name' => 'A cập nhật',
                    'price' => 2300000,
                    'stock_quantity' => 7,
                    'is_active' => true,
                ],
                [
                    'sku' => 'SP-OLD-1-C',
                    'variant_name' => 'C mới',
                    'price' => 2350000,
                    'stock_quantity' => 3,
                    'is_active' => true,
                ],
            ],
        ])->assertOk()
            ->assertJsonPath('data.name', 'Vợt đã sửa')
            ->assertJsonPath('data.stock_quantity', 10)
            ->assertJsonPath('data.variants_count', 2);

        $this->assertDatabaseMissing('product_variants', ['id' => $dropVariant->id]);

        // Upload thumbnail twice and verify previous local file is replaced
        $firstRes = $this->postJson("/api/seller/products/{$product->id}/thumbnail", [
            'thumbnail' => UploadedFile::fake()->image('first.jpg', 300, 300),
        ])->assertOk();
        $firstUrl = $firstRes->json('data.thumbnail');
        $firstFile = 'products/'.basename($firstUrl);
        Storage::disk('public')->assertExists($firstFile);

        $secondRes = $this->postJson("/api/seller/products/{$product->id}/thumbnail", [
            'thumbnail' => UploadedFile::fake()->image('second.png', 300, 300),
        ])->assertOk();
        $secondUrl = $secondRes->json('data.thumbnail');
        $secondFile = 'products/'.basename($secondUrl);
        Storage::disk('public')->assertExists($secondFile);
        Storage::disk('public')->assertMissing($firstFile);

        // Visibility toggle
        $this->patchJson("/api/seller/products/{$product->id}/visibility", ['visible' => false])
            ->assertOk()
            ->assertJsonPath('data.status', 'archived')
            ->assertJsonPath('data.visible', false);

        $this->patchJson("/api/seller/products/{$product->id}/visibility", ['visible' => true])
            ->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.visible', true);

        // 0-stock product becoming visible turns into out_of_stock
        $emptyProduct = Product::create([
            'category_id' => $catalog['racketCat']->id,
            'created_by' => $seller->id,
            'name' => 'Vợt hết hàng',
            'slug' => 'vot-het-hang',
            'sku' => 'SP-EMPTY-0',
            'base_price' => 1500000,
            'stock_quantity' => 0,
            'status' => 'archived',
        ]);
        $this->patchJson("/api/seller/products/{$emptyProduct->id}/visibility", ['visible' => true])
            ->assertOk()
            ->assertJsonPath('data.status', 'out_of_stock')
            ->assertJsonPath('data.visible', true);

        // Soft delete
        $this->deleteJson("/api/seller/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $product->id);
        $this->assertSoftDeleted('products', ['id' => $product->id]);
        $this->getJson("/api/seller/products/{$product->id}")->assertNotFound();
    }
}
