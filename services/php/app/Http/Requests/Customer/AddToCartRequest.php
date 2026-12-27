<?php

namespace App\Http\Requests\Customer;

use Illuminate\Foundation\Http\FormRequest;

class AddToCartRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'product_id' => ['required', 'integer', 'min:1'],
            'product_variant_id' => ['nullable', 'integer', 'min:1'],
            'quantity' => ['sometimes', 'integer', 'min:1', 'max:999'],
        ];
    }

    public function messages(): array
    {
        return [
            'required' => 'Vui lòng cung cấp :attribute.',
            'integer' => ':attribute phải là số nguyên hợp lệ.',
            'min.numeric' => ':attribute phải lớn hơn hoặc bằng :min.',
            'max.numeric' => ':attribute không được vượt quá :max.',
        ];
    }

    public function attributes(): array
    {
        return [
            'product_id' => 'mã sản phẩm',
            'product_variant_id' => 'mã biến thể sản phẩm',
            'quantity' => 'số lượng',
        ];
    }

    public function productId(): int
    {
        return (int) $this->validated('product_id');
    }

    public function variantId(): ?int
    {
        $variantId = $this->validated('product_variant_id');

        return $variantId !== null ? (int) $variantId : null;
    }

    public function quantity(): int
    {
        return (int) $this->validated('quantity', 1);
    }
}
