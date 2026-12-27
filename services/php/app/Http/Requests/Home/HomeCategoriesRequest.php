<?php

namespace App\Http\Requests\Home;

class HomeCategoriesRequest extends BaseHomeRequest
{
    public function rules(): array
    {
        return [
            'limit' => ['sometimes', 'integer', 'min:1', 'max:50'],
        ];
    }

    public function attributes(): array
    {
        return [
            'limit' => 'Số lượng danh mục',
        ];
    }

    public function limit(): ?int
    {
        $limit = $this->validated('limit');

        return $limit !== null ? (int) $limit : null;
    }
}
