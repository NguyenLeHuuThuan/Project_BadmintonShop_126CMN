<?php

namespace App\Http\Controllers\Api\Seller;

use App\Http\Controllers\Controller;
use App\Http\Requests\Seller\SellerProductFilterRequest;
use App\Http\Requests\Seller\StoreSellerProductRequest;
use App\Http\Requests\Seller\UpdateSellerProductRequest;
use App\Http\Requests\Seller\UpdateSellerProductVisibilityRequest;
use App\Http\Resources\Seller\SellerProductResource;
use App\Models\Product;
use App\Services\Seller\SellerProductService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SellerProductController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly SellerProductService $productService,
    ) {}

    public function catalogOptions(): JsonResponse
    {
        return $this->success(
            $this->productService->getCatalogOptions(),
            'Lấy danh mục và thương hiệu thành công.'
        )->header('Cache-Control', 'no-store');
    }

    public function index(SellerProductFilterRequest $request): JsonResponse
    {
        $result = $this->productService->listProducts($request->validated());
        $paginator = $result['paginator'];

        return $this->success([
            'products' => SellerProductResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'summary' => $result['summary'],
        ], 'Lấy danh sách sản phẩm thành công.')->header('Cache-Control', 'no-store');
    }

    public function show(int $product): JsonResponse
    {
        $detail = $this->productService->getProductDetail($product);

        return $this->success(
            (new SellerProductResource($detail))->resolve(),
            'Lấy chi tiết sản phẩm thành công.'
        )->header('Cache-Control', 'no-store');
    }

    public function store(StoreSellerProductRequest $request): JsonResponse
    {
        $product = $this->productService->createProduct(
            $request->validated(),
            $request->user(),
            $request->file('thumbnail_file')
        );

        return $this->success(
            (new SellerProductResource($product))->resolve(),
            'Tạo sản phẩm mới thành công.',
            201
        );
    }

    public function update(UpdateSellerProductRequest $request, Product $product): JsonResponse
    {
        $updated = $this->productService->updateProduct(
            $product,
            $request->validated(),
            $request->file('thumbnail_file')
        );

        return $this->success(
            (new SellerProductResource($updated))->resolve(),
            'Cập nhật thông tin sản phẩm thành công.'
        );
    }

    public function updateVisibility(
        UpdateSellerProductVisibilityRequest $request,
        Product $product
    ): JsonResponse {
        $updated = $this->productService->updateVisibility($product, $request->validated());

        return $this->success(
            (new SellerProductResource($updated))->resolve(),
            'Cập nhật trạng thái hiển thị sản phẩm thành công.'
        );
    }

    public function uploadThumbnail(Request $request, Product $product): JsonResponse
    {
        $request->validate([
            'thumbnail' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
        ], [
            'thumbnail.required' => 'Vui lòng chọn tệp hình ảnh.',
            'thumbnail.image' => 'Tệp tải lên phải là hình ảnh hợp lệ.',
            'thumbnail.mimes' => 'Chỉ hỗ trợ ảnh JPG, JPEG, PNG hoặc WebP.',
            'thumbnail.max' => 'Dung lượng ảnh tối đa 3MB.',
        ]);

        $updated = $this->productService->uploadThumbnail($product, $request->file('thumbnail'));

        return $this->success(
            (new SellerProductResource($updated))->resolve(),
            'Cập nhật ảnh sản phẩm thành công.'
        );
    }

    public function destroy(Product $product): JsonResponse
    {
        $this->productService->deleteProduct($product);

        return $this->success(['id' => $product->id], 'Đã xóa sản phẩm thành công.');
    }
}
