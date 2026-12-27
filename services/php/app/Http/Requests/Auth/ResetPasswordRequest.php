<?php

namespace App\Http\Requests\Auth;

class ResetPasswordRequest extends AuthRequest
{
    public function rules(): array
    {
        return [
            'password' => $this->passwordRules(),
            'password_confirmation' => ['required', 'same:password'],
        ];
    }
}
