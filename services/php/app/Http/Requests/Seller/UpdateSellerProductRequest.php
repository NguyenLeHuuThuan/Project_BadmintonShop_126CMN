<?php

namespace App\Http\Requests\Seller;

use App\Models\Product;
use App\Models\ProductVariant;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateSellerProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $normalized = [];

        if ($this->has('name') && is_string($this->input('name'))) {
            $normalized['name'] = trim($this->input('name'));
        }
        if ($this->has('sku') && is_string($this->input('sku'))) {
            $normalized['sku'] = trim($this->input('sku'));
        }
        if ($this->has('description') && is_string($this->input('description'))) {
            $normalized['description'] = trim($this->input('description'));
        }
        if ($this->has('thumbnail')) {
            $thumb = is_string($this->input('thumbnail')) ? trim($this->input('thumbnail')) : $this->input('thumbnail');
            $normalized['thumbnail'] = $thumb === '' ? null : $thumb;
        }
        if ($this->has('sale_price') && $this->input('sale_price') === '') {
            $normalized['sale_price'] = null;
        }
        if ($this->has('brand_id') && $this->input('brand_id') === '') {
            $normalized['brand_id'] = null;
        }

        if ($this->has('variants') && is_array($this->input('variants'))) {
            $variants = [];
            foreach ($this->input('variants') as $variant) {
                if (! is_array($variant)) {
                    $variants[] = $variant;

                    continue;
                }
                if (isset($variant['sku']) && is_string($variant['sku'])) {
                    $variant['sku'] = trim($variant['sku']);
                }
                if (isset($variant['variant_name']) && is_string($variant['variant_name'])) {
                    $variant['variant_name'] = trim($variant['variant_name']);
                }
                foreach (['weight_grip', 'size', 'color'] as $optField) {
                    if (array_key_exists($optField, $variant)) {
                        $val = is_string($variant[$optField]) ? trim($variant[$optField]) : $variant[$optField];
                        $variant[$optField] = $val === '' ? null : $val;
                    }
                }
                $variants[] = $variant;
            }
            $normalized['variants'] = $variants;
        }

        if (! empty($normalized)) {
            $this->merge($normalized);
        }
    }

    public function rules(): array
    {
        $productParam = $this->route('product');
        $productId = $productParam instanceof Product ? $productParam->id : (int) $productParam;

        $safeUrlRule = function (string $attribute, mixed $value, Closure $fail): void {
            if ($value === null || $value === '') {
                return;
            }
            if (! is_string($value)) {
                $fail('Đường dẫn hình ảnh không hợp lệ.');

                return;
            }
            $trimmed = trim($value);
            $isRelative = str_starts_with($trimmed, '/')
                && ! str_starts_with($trimmed, '//')
                && ! str_contains($trimmed, '\\');
            $isHttp = preg_match('/^https?:\/\/\S+$/i', $trimmed) === 1;
            if (! $isRelative && ! $isHttp) {
                $fail('Đường dẫn hình ảnh phải bắt đầu bằng /, http:// hoặc https://.');
            }
        };

        return [
            'name' => ['required', 'string', 'max:255'],
            'sku' => ['required', 'string', 'max:100', Rule::unique('products', 'sku')->ignore($productId)],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'brand_id' => ['nullable', 'integer', 'exists:brands,id'],
            'base_price' => ['required', 'numeric', 'gt:0', 'max:999999999'],
            'sale_price' => ['nullable', 'numeric', 'gte:0', 'lte:base_price'],
            'stock_quantity' => ['required', 'integer', 'min:0', 'max:1000000'],
            'description' => ['nullable', 'string', 'max:10000'],
            'specifications' => ['nullable', 'array'],
            'specifications.*' => ['nullable', 'string', 'max:255'],
            'thumbnail' => ['nullable', 'string', 'max:500', $safeUrlRule],
            'thumbnail_file' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
            'images' => ['nullable', 'array', 'max:8'],
            'images.*' => ['string', 'max:500', $safeUrlRule],
            'is_featured' => ['nullable', 'boolean'],
            'status' => ['nullable', 'in:draft,active,out_of_stock,archived'],
            'variants' => ['nullable', 'array', 'max:30'],
            'variants.*.id' => ['nullable', 'integer'],
            'variants.*.sku' => ['required', 'string', 'max:100', 'distinct'],
            'variants.*.variant_name' => ['required', 'string', 'max:150'],
            'variants.*.weight_grip' => ['nullable', 'string', 'max:50'],
            'variants.*.size' => ['nullable', 'string', 'max:30'],
            'variants.*.color' => ['nullable', 'string', 'max:60'],
            'variants.*.price' => ['required', 'numeric', 'gt:0', 'max:999999999'],
            'variants.*.stock_quantity' => ['required', 'integer', 'min:0', 'max:1000000'],
            'variants.*.is_active' => ['nullable', 'boolean'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $variants = $this->input('variants');
            if (! is_array($variants) || empty($variants)) {
                return;
            }

            $productParam = $this->route('product');
            $productId = $productParam instanceof Product ? $productParam->id : (int) $productParam;

            $ownedVariantIds = ProductVariant::query()
                ->where('product_id', $productId)
                ->pluck('id')
                ->all();

            foreach ($variants as $index => $variant) {
                if (! is_array($variant)) {
                    continue;
                }
                $sku = trim((string) ($variant['sku'] ?? ''));
                if ($sku === '') {
                    continue;
                }
                $incomingId = isset($variant['id']) && $variant['id'] !== '' ? (int) $variant['id'] : null;
                $ignoreId = ($incomingId !== null && in_array($incomingId, $ownedVariantIds, true))
                    ? $incomingId
                    : null;

                $exists = ProductVariant::query()
                    ->where('sku', $sku)
                    ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))
                    ->exists();

                if ($exists) {
                    $validator->errors()->add(
                        "variants.{$index}.sku",
                        "Mã SKU biến thể '{$sku}' đã tồn tại trong hệ thống."
                    );
                }
            }
        });
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Vui lòng nhập tên sản phẩm.',
            'sku.required' => 'Vui lòng nhập mã SKU sản phẩm.',
            'sku.unique' => 'Mã SKU sản phẩm này đã tồn tại.',
            'category_id.required' => 'Vui lòng chọn danh mục sản phẩm.',
            'category_id.exists' => 'Danh mục đã chọn không tồn tại.',
            'brand_id.exists' => 'Thương hiệu đã chọn không tồn tại.',
            'base_price.required' => 'Vui lòng nhập giá bán sản phẩm.',
            'base_price.gt' => 'Giá bán phải lớn hơn 0.',
            'sale_price.gte' => 'Giá khuyến mãi không được nhỏ hơn 0.',
            'sale_price.lte' => 'Giá khuyến mãi phải nhỏ hơn hoặc bằng giá bán.',
            'stock_quantity.required' => 'Vui lòng nhập số lượng tồn kho.',
            'stock_quantity.integer' => 'Số lượng tồn kho phải là số nguyên.',
            'stock_quantity.min' => 'Số lượng tồn kho không được âm.',
            'thumbnail_file.image' => 'Tệp ảnh đại diện phải là hình ảnh hợp lệ.',
            'thumbnail_file.mimes' => 'Chỉ hỗ trợ ảnh JPG, JPEG, PNG hoặc WebP.',
            'thumbnail_file.max' => 'Dung lượng ảnh đại diện tối đa 3MB.',
            'variants.*.sku.required' => 'Vui lòng nhập SKU cho từng biến thể.',
            'variants.*.sku.distinct' => 'Các biến thể không được trùng mã SKU.',
            'variants.*.variant_name.required' => 'Vui lòng nhập tên cho từng biến thể.',
            'variants.*.price.gt' => 'Giá biến thể phải lớn hơn 0.',
            'variants.*.stock_quantity.min' => 'Tồn kho biến thể không được âm.',
        ];
    }
}
