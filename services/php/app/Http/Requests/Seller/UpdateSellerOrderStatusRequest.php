<?php

namespace App\Http\Requests\Seller;

use Illuminate\Foundation\Http\FormRequest;

class UpdateSellerOrderStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'order_status' => ['required', 'in:pending,confirmed,shipping,delivered,cancelled'],
            'tracking_code' => ['nullable', 'string', 'max:100'],
            'cancellation_reason' => ['required_if:order_status,cancelled', 'nullable', 'string', 'max:150'],
            'note' => ['nullable', 'string', 'max:1000'],
            'payment_status' => ['prohibited'],
        ];
    }

    public function messages(): array
    {
        return [
            'order_status.required' => 'Vui lòng chọn trạng thái đơn hàng mới.',
            'order_status.in' => 'Trạng thái đơn hàng không hợp lệ.',
            'cancellation_reason.required_if' => 'Vui lòng nhập lý do hủy đơn hàng.',
            'cancellation_reason.max' => 'Lý do hủy đơn hàng tối đa 150 ký tự.',
            'tracking_code.max' => 'Mã vận đơn tối đa 100 ký tự.',
            'note.max' => 'Ghi chú tối đa 1000 ký tự.',
            'payment_status.prohibited' => 'Người bán không có quyền thay đổi trạng thái thanh toán của hệ thống.',
        ];
    }
}
