<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreBrandRequest;
use App\Http\Requests\Admin\UpdateBrandRequest;
use App\Models\Brand;
use App\Models\Product;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BrandController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));

        $brands = Brand::query()
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('slug', 'like', "%{$search}%");
                });
            })
            ->withCount('products')
            ->latest('id')
            ->get()
            ->map(fn (Brand $brand) => $this->formatBrand($brand));

        return $this->success($brands, 'Lấy danh sách thương hiệu thành công.');
    }

    public function store(StoreBrandRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['is_active'] = $data['is_active'] ?? true;

        $brand = Brand::create($data);
        $brand->products_count = 0;

        return $this->success(
            $this->formatBrand($brand),
            'Tạo thương hiệu thành công.',
            201
        );
    }

    public function update(UpdateBrandRequest $request, Brand $brand): JsonResponse
    {
        $brand->update($request->validated());
        $brand->loadCount('products');

        return $this->success(
            $this->formatBrand($brand),
            'Cập nhật thương hiệu thành công.'
        );
    }

    public function destroy(Brand $brand): JsonResponse
    {
        if (Product::where('brand_id', $brand->id)->exists()) {
            return $this->error(
                'Không thể xóa thương hiệu đang có sản phẩm. Hãy chuyển hoặc xóa sản phẩm trước.',
                409
            );
        }

        $brand->delete();

        return $this->success(null, 'Xóa thương hiệu thành công.');
    }

    private function formatBrand(Brand $brand): array
    {
        return [
            'id' => $brand->id,
            'code' => sprintf('TH%03d', $brand->id),
            'type' => 'brand',
            'name' => $brand->name,
            'slug' => $brand->slug,
            'description' => $brand->description ?? '',
            'product_count' => (int) ($brand->products_count ?? 0),
            'is_active' => (bool) $brand->is_active,
            'status' => $brand->is_active ? 'visible' : 'hidden',
        ];
    }
}