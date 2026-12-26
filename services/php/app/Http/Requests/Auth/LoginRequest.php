<?php

namespace App\Http\Requests\Auth;

class LoginRequest extends AuthRequest
{
    public function rules(): array
    {
        return [
            'identifier' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string', 'max:255', 'not_regex:/\x00/'],
            'remember' => ['sometimes', 'boolean'],
            'intended' => ['nullable', 'string', 'max:2048'],
        ];
    }
}
