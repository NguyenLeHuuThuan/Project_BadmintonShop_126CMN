<?php

namespace App\Http\Requests\Home;

class HomeIndexRequest extends BaseHomeRequest
{
    public function rules(): array
    {
        return [
            'featured_limit' => ['sometimes', 'integer', 'min:1', 'max:12'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:24'],
        ];
    }

    public function attributes(): array
    {
        return [
            'featured_limit' => 'Số lượng sản phẩm nổi bật',
            'per_page' => 'Số sản phẩm mỗi trang',
        ];
    }

    public function featuredLimit(): int
    {
        return (int) $this->validated('featured_limit', 4);
    }

    public function perPage(): int
    {
        return (int) $this->validated('per_page', 4);
    }
}
