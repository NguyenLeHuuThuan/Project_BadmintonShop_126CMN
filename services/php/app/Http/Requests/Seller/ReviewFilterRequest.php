<?php

namespace App\Http\Requests\Seller;

use App\Traits\ApiResponse;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Http\Exceptions\HttpResponseException;

class ReviewFilterRequest extends FormRequest
{
    use ApiResponse;

    public function authorize(): bool
    {
        // Phân quyền Seller được kiểm tra qua middleware.
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => 'nullable|string|max:255',

            'rating' => 'nullable|integer|min:1|max:5',

            'status' => 'nullable|in:all,replied,unanswered',

            'sort' => 'nullable|in:newest,oldest,highest,lowest',

            'page' => 'nullable|integer|min:1',

            'per_page' => 'nullable|integer|min:1|max:50',
        ];
    }

    public function messages(): array
    {
        return [
            'search.max' => 'Từ khóa tìm kiếm không được vượt quá 255 ký tự.',

            'rating.integer' => 'Số sao phải là số nguyên.',
            'rating.min' => 'Số sao tối thiểu là 1.',
            'rating.max' => 'Số sao tối đa là 5.',

            'status.in' => 'Trạng thái phản hồi không hợp lệ.',

            'sort.in' => 'Kiểu sắp xếp không hợp lệ.',

            'page.min' => 'Số trang phải lớn hơn hoặc bằng 1.',

            'per_page.max' => 'Mỗi trang tối đa 50 đánh giá.',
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