<?php

namespace App\Http\Requests\Seller;

use Illuminate\Foundation\Http\FormRequest;

class SellerOrderFilterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:100'],
            'order_status' => ['nullable', 'in:all,pending,confirmed,shipping,delivered,cancelled'],
            'payment_status' => ['nullable', 'in:all,unpaid,paid,failed,refunded'],
            'payment_method' => ['nullable', 'in:all,cod,stripe'],
            'from_date' => ['nullable', 'date_format:Y-m-d'],
            'to_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from_date'],
            'sort_by' => ['nullable', 'in:id,created_at,total_amount'],
            'sort_dir' => ['nullable', 'in:asc,desc'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'order_status.in' => 'Trạng thái đơn hàng lọc không hợp lệ.',
            'payment_status.in' => 'Trạng thái thanh toán lọc không hợp lệ.',
            'payment_method.in' => 'Phương thức thanh toán lọc không hợp lệ.',
            'to_date.after_or_equal' => 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.',
            'per_page.max' => 'Số đơn hàng mỗi trang tối đa là 100.',
        ];
    }
}
