<?php

namespace App\Http\Requests\Customer;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCartItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'quantity' => ['required', 'integer', 'min:1', 'max:999'],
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
            'quantity' => 'số lượng',
        ];
    }

    public function quantity(): int
    {
        return (int) $this->validated('quantity');
    }
}
