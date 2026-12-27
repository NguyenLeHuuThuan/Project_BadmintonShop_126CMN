<?php

namespace App\Http\Requests\Auth;

class RegisterRequest extends AuthRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:100'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['required', 'regex:/^(?:0|\+84)[1-9][0-9]{8}$/D'],
            'username' => ['required', 'string', 'min:4', 'max:30', 'regex:/^[a-z0-9_.]+$/D'],
            'password' => $this->passwordRules(),
            'password_confirmation' => ['required', 'same:password'],
            'terms' => ['accepted'],
        ];
    }
}
