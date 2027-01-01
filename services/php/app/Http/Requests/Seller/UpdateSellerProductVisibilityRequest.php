<?php

namespace App\Http\Requests\Seller;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateSellerProductVisibilityRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'visible' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'status' => ['nullable', 'in:draft,active,out_of_stock,archived'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if (! $this->has('visible') && ! $this->has('is_active') && ! $this->has('status')) {
                $validator->errors()->add('visible', 'Vui lòng cung cấp trạng thái hiển thị cần cập nhật.');
            }
        });
    }

    public function messages(): array
    {
        return [
            'status.in' => 'Trạng thái sản phẩm không hợp lệ.',
        ];
    }
}
