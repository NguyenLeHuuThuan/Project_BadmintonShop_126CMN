<?php

namespace App\Http\Requests\Home;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

abstract class BaseHomeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function messages(): array
    {
        return [
            'integer' => ':attribute phải là số nguyên.',
            'min.numeric' => ':attribute phải lớn hơn hoặc bằng :min.',
            'max.numeric' => ':attribute không được vượt quá :max.',
        ];
    }

    protected function failedValidation(Validator $validator): void
    {
        throw new HttpResponseException(response()->json([
            'success' => false,
            'message' => 'Tham số truy vấn không hợp lệ.',
            'errors' => $validator->errors(),
        ], 422));
    }
}
