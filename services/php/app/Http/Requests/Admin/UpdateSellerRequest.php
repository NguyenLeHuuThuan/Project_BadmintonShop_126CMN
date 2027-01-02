<?php

namespace App\Http\Requests\Admin;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSellerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $seller = $this->route('seller');
        $sellerId = $seller instanceof User ? $seller->id : $seller;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($sellerId)],
            'phone' => ['sometimes', 'required', 'string', 'regex:/^0\d{9}$/', Rule::unique('users', 'phone')->ignore($sellerId)],
            'status' => ['sometimes', Rule::in(['active', 'banned'])],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Họ tên không được để trống.',
            'email.required' => 'Email không được để trống.',
            'email.email' => 'Email không đúng định dạng.',
            'email.unique' => 'Email này đã được sử dụng.',
            'phone.required' => 'Số điện thoại không được để trống.',
            'phone.regex' => 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0.',
            'phone.unique' => 'Số điện thoại này đã được sử dụng.',
            'status.in' => 'Trạng thái không hợp lệ.',
        ];
    }
}