<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreCategoryRequest;
use App\Http\Requests\Admin\UpdateCategoryRequest;
use App\Models\Category;
use App\Models\Product;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CategoryController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));

        $categories = Category::query()
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('slug', 'like', "%{$search}%");
                });
            })
            ->withCount('products')
            ->latest('id')
            ->get()
            ->map(fn (Category $cat) => $this->formatCategory($cat));

        return $this->success($categories, 'Lấy danh sách danh mục thành công.');
    }

    public function store(StoreCategoryRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['is_active'] = $data['is_active'] ?? true;

        $category = Category::create($data);
        $category->products_count = 0;

        return $this->success(
            $this->formatCategory($category),
            'Tạo danh mục thành công.',
            201
        );
    }

    public function update(UpdateCategoryRequest $request, Category $category): JsonResponse
    {
        $category->update($request->validated());
        $category->loadCount('products');

        return $this->success(
            $this->formatCategory($category),
            'Cập nhật danh mục thành công.'
        );
    }

    public function destroy(Category $category): JsonResponse
    {
        if (Product::where('category_id', $category->id)->exists()) {
            return $this->error(
                'Không thể xóa danh mục đang có sản phẩm. Hãy chuyển hoặc xóa sản phẩm trước.',
                409
            );
        }

        $category->delete();

        return $this->success(null, 'Xóa danh mục thành công.');
    }

    private function formatCategory(Category $category): array
    {
        return [
            'id' => $category->id,
            'code' => sprintf('DM%03d', $category->id),
            'type' => 'category',
            'name' => $category->name,
            'slug' => $category->slug,
            'description' => $category->description ?? '',
            'product_count' => (int) ($category->products_count ?? 0),
            'is_active' => (bool) $category->is_active,
            'status' => $category->is_active ? 'visible' : 'hidden',
        ];
    }
}