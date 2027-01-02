<?php

namespace App\Http\Resources\Seller;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SellerReviewResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,

            'customer' => $this->user?->name
                ?? 'Khách hàng',

            'product' => $this->product?->name
                ?? 'Sản phẩm không còn tồn tại',

            'stars' => (int) $this->rating,

            'text' => $this->comment ?? '',

            'date' => $this->created_at?->format('d/m/Y'),

            'reply' => $this->seller_reply ?? '',

            'reply_date' => $this->replied_at
                ? $this->replied_at->format('d/m/Y H:i')
                : null,

            'status' => $this->seller_reply !== null
                ? 'replied'
                : 'unanswered',
        ];
    }
}