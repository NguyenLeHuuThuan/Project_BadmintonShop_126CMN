<?php

namespace App\Http\Requests\Home;

class HomeFeaturedProductsRequest extends BaseHomeRequest
{
    public function rules(): array
    {
        return [
            'limit' => ['sometimes', 'integer', 'min:1', 'max:12'],
        ];
    }

    public function attributes(): array
    {
        return [
            'limit' => 'Số lượng sản phẩm nổi bật',
        ];
    }

    public function limit(): int
    {
        return (int) $this->validated('limit', 4);
    }
}
