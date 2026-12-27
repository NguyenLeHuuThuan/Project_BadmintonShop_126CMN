<?php

namespace App\Http\Requests\Auth;

class ProfileUpdateRequest extends AuthRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:100'],
            'email' => ['sometimes', 'required', 'email', 'in:'.$this->user()->email],
            'phone' => ['present', 'nullable', 'regex:/^(?:0|\+84)[1-9][0-9]{8}$/D'],
            'birthday' => ['sometimes', 'nullable', 'date_format:Y-m-d', 'before_or_equal:today'],
            'gender' => ['sometimes', 'nullable', 'in:male,female,other'],
        ];
    }

    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        foreach (['name', 'phone'] as $field) {
            if (is_string($this->input($field))) {
                $this->merge([$field => trim($this->input($field))]);
            }
        }
    }
}
