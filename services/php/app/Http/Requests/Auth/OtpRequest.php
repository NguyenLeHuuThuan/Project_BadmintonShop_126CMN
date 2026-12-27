<?php

namespace App\Http\Requests\Auth;

class OtpRequest extends AuthRequest
{
    public function rules(): array
    {
        return ['code' => ['required', 'string', 'digits:6']];
    }
}
