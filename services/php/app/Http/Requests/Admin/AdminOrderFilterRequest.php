<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class AdminOrderFilterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:100'],
            'order_status' => ['nullable', 'in:pending,confirmed,shipping,delivered,cancelled'],
            'payment_status' => ['nullable', 'in:unpaid,paid,failed,refunded'],
            'payment_method' => ['nullable', 'in:cod,stripe'],
            'handled_by' => ['nullable', 'integer', 'min:1'],
            'from_date' => ['nullable', 'date_format:Y-m-d'],
            'to_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from_date'],
            'sort_by' => ['nullable', 'in:id,created_at,total_amount'],
            'sort_dir' => ['nullable', 'in:asc,desc'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }
}
