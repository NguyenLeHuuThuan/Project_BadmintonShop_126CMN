<?php

namespace App\Http\Requests\Seller;

use Illuminate\Foundation\Http\FormRequest;

class SellerProductFilterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $lowStock = $this->input('low_stock');
        if ($lowStock !== null && $lowStock !== '') {
            $parsed = filter_var($lowStock, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            $this->merge([
                'low_stock' => $parsed ?? $lowStock,
            ]);
        } elseif ($lowStock === '') {
            $this->merge(['low_stock' => null]);
        }
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'brand_id' => ['nullable', 'integer', 'exists:brands,id'],
            'status' => ['nullable', 'in:all,draft,active,out_of_stock,archived,visible,hidden'],
            'low_stock' => ['nullable', 'boolean'],
            'low_stock_threshold' => ['nullable', 'integer', 'min:0', 'max:100'],
            'sort_by' => ['nullable', 'in:id,name,base_price,stock_quantity,created_at'],
            'sort_dir' => ['nullable', 'in:asc,desc'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'category_id.exists' => 'Danh mục đã chọn không tồn tại.',
            'brand_id.exists' => 'Thương hiệu đã chọn không tồn tại.',
            'status.in' => 'Trạng thái lọc sản phẩm không hợp lệ.',
            'low_stock.boolean' => 'Bộ lọc sắp hết hàng không hợp lệ.',
            'per_page.max' => 'Số sản phẩm mỗi trang tối đa là 100.',
        ];
    }
}
