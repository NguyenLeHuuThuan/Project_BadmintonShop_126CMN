<?php

namespace App\Http\Requests\Admin;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Validation\Rule;

class UpdateCustomerRequest extends StoreCustomerRequest
{
    public function rules(): array
    {
        $customer = User::query()
            ->where('role', UserRole::CUSTOMER->value)
            ->findOrFail($this->route('id'));

        $rules = parent::rules();

        $rules['email'] = [
            'required',
            'email',
            'max:255',
            Rule::unique('users', 'email')->ignore($customer),
        ];

        $rules['phone'] = [
            'required',
            'string',
            'regex:/^0[1-9][0-9]{8}$/D',
            Rule::unique('users', 'phone')->ignore($customer),
        ];

        return $rules;
    }
}