<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateProductVisibilityRequest;
use App\Http\Resources\Admin\AdminProductResource;
use App\Models\Product;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    use ApiResponse;

    /**
     * Xem, tìm kiếm, lọc sản phẩm toàn hệ thống.
     */
    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));
        $brandId = $request->query('brand_id');
        $categoryId = $request->query('category_id');
        $status = $request->query('status');

        $query = Product::query()
            ->with(['category:id,name', 'brand:id,name', 'creator'])
            ->withSum('variants', 'stock_quantity')
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($sub) use ($search) {
                $sub->where('name', 'like', "%{$search}%")
                    ->orWhere('sku', 'like', "%{$search}%");
            });
        }

        if ($brandId !== null && $brandId !== '' && $brandId !== 'all') {
            $query->where('brand_id', $brandId);
        }

        if ($categoryId !== null && $categoryId !== '' && $categoryId !== 'all') {
            $query->where('category_id', $categoryId);
        }

        if ($status === 'visible') {
            $query->where('status', 'active');
        } elseif ($status === 'hidden') {
            $query->where('status', '!=', 'active');
        }

        $products = $query->get();

        return $this->success(
            AdminProductResource::collection($products),
            'Lấy danh sách sản phẩm thành công.'
        );
    }

    /**
     * Ẩn hoặc hiển thị sản phẩm.
     */
    public function updateVisibility(
        UpdateProductVisibilityRequest $request,
        Product $product
    ): JsonResponse {
        $isActive = $request->boolean('is_active');

        $product->update([
            'status' => $isActive ? 'active' : 'archived',
        ]);

        $product->load(['category:id,name', 'brand:id,name', 'creator'])
            ->loadSum('variants', 'stock_quantity');

        return $this->success(
            new AdminProductResource($product),
            $isActive ? 'Đã hiển thị sản phẩm.' : 'Đã ẩn sản phẩm.'
        );
    }
}