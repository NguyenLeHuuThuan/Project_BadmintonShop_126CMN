<?php

namespace App\Http\Requests\Home;

class HomeProductsRequest extends BaseHomeRequest
{
    public function rules(): array
    {
        return [
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:24'],
        ];
    }

    public function attributes(): array
    {
        return [
            'page' => 'Số trang',
            'per_page' => 'Số sản phẩm mỗi trang',
        ];
    }

    public function page(): int
    {
        return (int) $this->validated('page', 1);
    }

    public function perPage(): int
    {
        return (int) $this->validated('per_page', 4);
    }
}
