<?php

namespace App\Http\Requests\Seller;

use App\Traits\ApiResponse;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Http\Exceptions\HttpResponseException;

class ReviewReplyRequest extends FormRequest
{
    use ApiResponse;

    public function authorize(): bool
    {
        // Phân quyền Seller được kiểm tra qua middleware.
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('reply'))) {
            $this->merge([
                'reply' => trim($this->input('reply')),
            ]);
        }
    }

    public function rules(): array
    {
        return [
            'reply' => [
                'required',
                'string',
                'max:500',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'reply.required' => 'Vui lòng nhập nội dung phản hồi.',

            'reply.string' => 'Nội dung phản hồi không hợp lệ.',

            'reply.max' => 'Phản hồi không được vượt quá 500 ký tự.',
        ];
    }

    protected function failedValidation(Validator $validator)
    {
        throw new HttpResponseException(
            $this->error(
                'Dữ liệu không hợp lệ.',
                422,
                $validator->errors()
            )
        );
    }
}