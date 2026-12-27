<?php

namespace Tests\Feature;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HomeApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_home_overview_returns_only_resource_fields_and_validates_query_params(): void
    {
        $category = Category::create([
            'name' => 'Vợt cầu lông',
            'slug' => 'vot-cau-long',
            'description' => 'Mô tả danh mục',
            'is_active' => true,
        ]);
        $brand = Brand::create([
            'name' => 'Yonex',
            'slug' => 'yonex',
            'country' => 'Nhật Bản',
            'description' => 'Mô tả thương hiệu',
            'is_active' => true,
        ]);
        Product::create([
            'category_id' => $category->id,
            'brand_id' => $brand->id,
            'name' => 'Vợt Yonex Astrox 100ZZ',
            'slug' => 'vot-yonex-astrox-100zz',
            'sku' => 'YNX-100ZZ',
            'base_price' => 4690000,
            'sale_price' => 4450000,
            'stock_quantity' => 10,
            'is_featured' => true,
            'status' => 'active',
        ]);

        $res = $this->getJson('/api/home?featured_limit=4&per_page=4')->assertOk();
        $res->assertJsonPath('success', true)
            ->assertJsonPath('data.summary.categories_count', 1)
            ->assertJsonPath('data.summary.brands_count', 1)
            ->assertJsonPath('data.summary.products_count', 1)
            ->assertJsonPath('data.featured_products.0.brand_name', 'Yonex')
            ->assertJsonPath('data.featured_products.0.price', 4450000)
            ->assertJsonMissingPath('data.featured_products.0.sku')
            ->assertJsonMissingPath('data.featured_products.0.base_price')
            ->assertJsonMissingPath('data.categories.0.parent_id');

        // Tham số không hợp lệ -> 422 chuẩn { success: false, message, errors }
        $this->getJson('/api/home?per_page=0')
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonValidationErrors('per_page');

        $this->getJson('/api/home/products?page=abc')
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonValidationErrors('page');
    }
}
