<?php

namespace App\Http\Requests\Auth;

use Closure;
use Illuminate\Support\Facades\Hash;

class PasswordChangeRequest extends AuthRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'current_password' => ['required', 'string', function (string $attribute, mixed $value, Closure $fail): void {
                $user = $this->user();
                if (! $user?->password || ! is_string($value) || ! Hash::check($value, $user->password)) {
                    $fail('Mật khẩu hiện tại không chính xác.');
                }
            }],
            'password' => array_merge($this->passwordRules(), [
                function (string $attribute, mixed $value, Closure $fail): void {
                    if (is_string($value) && hash_equals((string) $this->input('current_password'), $value)) {
                        $fail('Mật khẩu mới phải khác mật khẩu hiện tại.');
                    }
                },
            ]),
            'password_confirmation' => ['required', 'same:password'],
        ];
    }

    public function attributes(): array
    {
        return parent::attributes() + [
            'current_password' => 'mật khẩu hiện tại',
        ];
    }
}
