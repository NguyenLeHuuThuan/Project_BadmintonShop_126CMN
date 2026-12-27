<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class AdminOrderStatusUpdateRequest extends FormRequest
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
            'handled_by' => ['nullable', 'integer', 'exists:users,id'],
        ];
    }
}
