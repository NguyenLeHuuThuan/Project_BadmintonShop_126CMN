<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CartApiTest extends TestCase
{
    use RefreshDatabase;

    private function seedCatalog(): array
    {
        $category = Category::create(['name' => 'Vợt cầu lông', 'slug' => 'vot-cau-long']);
        $brand = Brand::create(['name' => 'Yonex', 'slug' => 'yonex']);

        $productA = Product::create([
            'category_id' => $category->id,
            'brand_id' => $brand->id,
            'name' => 'Vợt Yonex Astrox 100ZZ',
            'slug' => 'vot-yonex-astrox-100zz',
            'sku' => 'YNX-100ZZ',
            'base_price' => 4690000,
            'sale_price' => 4450000,
            'stock_quantity' => 5,
            'status' => 'active',
        ]);

        $variantA = ProductVariant::create([
            'product_id' => $productA->id,
            'sku' => 'YNX-100ZZ-4UG5',
            'variant_name' => '4U-G5 / Kurenai',
            'price' => 4450000,
            'stock_quantity' => 4,
            'is_active' => true,
        ]);

        $productB = Product::create([
            'category_id' => $category->id,
            'brand_id' => $brand->id,
            'name' => 'Ống cầu Yonex AS-50',
            'slug' => 'ong-cau-yonex-as-50',
            'sku' => 'YNX-AS50',
            'base_price' => 890000,
            'sale_price' => null,
            'stock_quantity' => 10,
            'status' => 'active',
        ]);

        $draftProduct = Product::create([
            'category_id' => $category->id,
            'brand_id' => $brand->id,
            'name' => 'Vợt nháp',
            'slug' => 'vot-nhap',
            'sku' => 'DRAFT-01',
            'base_price' => 1000000,
            'stock_quantity' => 10,
            'status' => 'draft',
        ]);

        return [$productA, $variantA, $productB, $draftProduct];
    }

    public function test_guest_and_non_customer_cannot_access_cart(): void
    {
        $this->getJson('/api/auth/cart')->assertUnauthorized();
        $this->postJson('/api/auth/cart', ['product_id' => 1, 'quantity' => 1])->assertUnauthorized();

        $seller = User::factory()->create(['role' => UserRole::SELLER]);
        $this->actingAs($seller)->getJson('/api/auth/cart')->assertForbidden();
    }

    public function test_empty_cart_returns_empty_list_and_zero_subtotal(): void
    {
        $customer = User::factory()->create();
        $this->actingAs($customer)
            ->getJson('/api/auth/cart')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data', [])
            ->assertJsonPath('summary.total_items', 0)
            ->assertJsonPath('summary.total_quantity', 0)
            ->assertJsonPath('summary.subtotal', 0);
    }

    public function test_add_update_remove_and_subtotal_flow(): void
    {
        [$productA, $variantA, $productB, $draftProduct] = $this->seedCatalog();
        $customer = User::factory()->create();
        $otherCustomer = User::factory()->create();

        $this->actingAs($customer);

        // 1. Thêm sản phẩm không tồn tại -> 404 chuẩn { success: false, message }
        $this->postJson('/api/auth/cart', ['product_id' => 999999, 'quantity' => 1])
            ->assertNotFound()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Sản phẩm không tồn tại.');

        // 2. Thêm sản phẩm không ở trạng thái active -> 409
        $this->postJson('/api/auth/cart', ['product_id' => $draftProduct->id, 'quantity' => 1])
            ->assertConflict()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Sản phẩm hiện không khả dụng để mua.');

        // 3. Thêm số lượng không hợp lệ -> 422
        $this->postJson('/api/auth/cart', ['product_id' => $productA->id, 'quantity' => 0])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('quantity');

        // 4. Thêm sản phẩm mới (có biến thể)
        $resAdd1 = $this->postJson('/api/auth/cart', [
            'product_id' => $productA->id,
            'product_variant_id' => $variantA->id,
            'quantity' => 1,
        ])->assertCreated();

        $resAdd1->assertJsonPath('summary.total_items', 1)
            ->assertJsonPath('summary.total_quantity', 1)
            ->assertJsonPath('summary.subtotal', 4450000)
            ->assertJsonPath('data.0.unit_price', 4450000)
            ->assertJsonPath('data.0.line_total', 4450000);

        $itemAId = $resAdd1->json('data.0.id');

        // 5. Thêm lại cùng sản phẩm + biến thể -> cộng dồn số lượng, không tạo dòng trùng
        $this->postJson('/api/auth/cart', [
            'product_id' => $productA->id,
            'product_variant_id' => $variantA->id,
            'quantity' => 2,
        ])->assertCreated()
            ->assertJsonPath('summary.total_items', 1)
            ->assertJsonPath('summary.total_quantity', 3)
            ->assertJsonPath('summary.subtotal', 13350000)
            ->assertJsonPath('data.0.quantity', 3);

        // 6. Thêm vượt tồn kho biến thể (tồn = 4, hiện có 3, thêm 2 -> 409)
        $this->postJson('/api/auth/cart', [
            'product_id' => $productA->id,
            'product_variant_id' => $variantA->id,
            'quantity' => 2,
        ])->assertConflict();

        // 7. Thêm sản phẩm thứ 2 (không có biến thể)
        $resAdd2 = $this->postJson('/api/auth/cart', [
            'product_id' => $productB->id,
            'quantity' => 2,
        ])->assertCreated();

        $resAdd2->assertJsonPath('summary.total_items', 2)
            ->assertJsonPath('summary.total_quantity', 5)
            ->assertJsonPath('summary.subtotal', 13350000 + 1780000);

        // 8. Xem giỏ hàng -> khớp số liệu
        $this->getJson('/api/auth/cart')
            ->assertOk()
            ->assertJsonPath('summary.total_items', 2)
            ->assertJsonPath('summary.subtotal', 15130000);

        // 9. Cập nhật số lượng hợp lệ -> tạm tính cập nhật chính xác
        $this->patchJson("/api/auth/cart/{$itemAId}", ['quantity' => 2])
            ->assertOk()
            ->assertJsonPath('summary.total_quantity', 4)
            ->assertJsonPath('summary.subtotal', 8900000 + 1780000);

        // 10. Cập nhật vượt tồn kho -> 409
        $this->patchJson("/api/auth/cart/{$itemAId}", ['quantity' => 5])
            ->assertConflict();

        // 11. Người dùng khác cố sửa/xóa item của customer -> 404 chuẩn tiếng Việt, không lộ Model
        $this->actingAs($otherCustomer);
        $this->patchJson("/api/auth/cart/{$itemAId}", ['quantity' => 1])
            ->assertNotFound()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Không tìm thấy sản phẩm trong giỏ hàng.');
        $this->deleteJson("/api/auth/cart/{$itemAId}")
            ->assertNotFound()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Không tìm thấy sản phẩm trong giỏ hàng.');

        // 12. Customer xóa sản phẩm -> tạm tính cập nhật chính xác
        $this->actingAs($customer);
        $this->deleteJson("/api/auth/cart/{$itemAId}")
            ->assertOk()
            ->assertJsonPath('summary.total_items', 1)
            ->assertJsonPath('summary.total_quantity', 2)
            ->assertJsonPath('summary.subtotal', 1780000);
    }
}
