<?php

namespace App\Http\Requests\Seller;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class AdjustInventoryStockRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'stock_quantity' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'delta' => ['nullable', 'integer', 'min:-100000', 'max:100000', 'not_in:0'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $hasStock = $this->input('stock_quantity') !== null && $this->input('stock_quantity') !== '';
            $hasDelta = $this->input('delta') !== null && $this->input('delta') !== '';

            if (! $hasStock && ! $hasDelta) {
                $validator->errors()->add(
                    'stock_quantity',
                    'Vui lòng truyền số lượng tồn kho mới (stock_quantity) hoặc mức thay đổi (delta).'
                );
            } elseif ($hasStock && $hasDelta) {
                $validator->errors()->add(
                    'stock_quantity',
                    'Chỉ truyền một trong hai trường stock_quantity hoặc delta.'
                );
            }
        });
    }

    public function messages(): array
    {
        return [
            'stock_quantity.integer' => 'Số lượng tồn kho phải là số nguyên.',
            'stock_quantity.min' => 'Số lượng tồn kho không thể nhỏ hơn 0.',
            'stock_quantity.max' => 'Số lượng tồn kho vượt quá giới hạn cho phép.',
            'delta.integer' => 'Mức thay đổi tồn kho phải là số nguyên.',
            'delta.not_in' => 'Mức thay đổi tồn kho phải khác 0.',
        ];
    }
}
