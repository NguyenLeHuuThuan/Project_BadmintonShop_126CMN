<?php

namespace App\Http\Requests\Auth;

use Closure;
use Illuminate\Foundation\Http\FormRequest;

abstract class AuthRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        foreach (['identifier', 'email', 'username'] as $field) {
            if (is_string($this->input($field))) {
                $this->merge([$field => strtolower(trim($this->input($field)))]);
            }
        }
    }

    protected function passwordRules(): array
    {
        return [
            'required',
            'string',
            'confirmed',
            'min:8',
            'regex:/^(?=.*\p{Lu})(?=.*\p{Ll})(?=.*\p{N})/us',
            function (string $attribute, mixed $value, Closure $fail): void {
                if (is_string($value) && (strlen($value) > 72 || str_contains($value, "\0"))) {
                    $fail('Mật khẩu phải có tối đa 72 byte và không chứa ký tự null.');
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            'required' => 'Vui lòng nhập :attribute.',
            'string' => ':attribute phải là văn bản.',
            'email' => 'Vui lòng nhập email hợp lệ.',
            'min.string' => ':attribute phải có ít nhất :min ký tự.',
            'max.string' => ':attribute chỉ được có tối đa :max ký tự.',
            'digits' => 'Vui lòng nhập đúng 6 chữ số.',
            'phone.regex' => 'Nhập số điện thoại Việt Nam gồm 10 số hoặc tương đương với đầu +84.',
            'username.regex' => 'Chỉ dùng chữ không dấu, số, dấu gạch dưới và dấu chấm.',
            'password.confirmed' => 'Hai mật khẩu chưa khớp.',
            'password.regex' => 'Mật khẩu phải có chữ hoa, chữ thường và ít nhất một chữ số.',
            'password.not_regex' => 'Mật khẩu có ký tự không hợp lệ.',
            'password_confirmation.same' => 'Hai mật khẩu chưa khớp.',
            'terms.accepted' => 'Vui lòng đồng ý với Điều khoản sử dụng.',
        ];
    }

    public function attributes(): array
    {
        return [
            'identifier' => 'email hoặc tên đăng nhập',
            'name' => 'họ và tên',
            'phone' => 'số điện thoại',
            'username' => 'tên đăng nhập',
            'password' => 'mật khẩu',
            'password_confirmation' => 'mật khẩu xác nhận',
            'code' => 'mã OTP',
        ];
    }
}
