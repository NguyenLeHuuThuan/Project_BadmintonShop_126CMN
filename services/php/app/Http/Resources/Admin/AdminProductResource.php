<?php

namespace App\Http\Resources\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $isActive = $this->status === 'active';
        $price = ((float) ($this->sale_price ?? 0) > 0)
            ? (float) $this->sale_price
            : (float) ($this->base_price ?? 0);
        $stock = (int) ($this->variants_sum_stock_quantity ?? $this->stock_quantity ?? 0);

        return [
            'id' => $this->id,
            'code' => $this->sku ?? sprintf('SP%03d', $this->id),
            'name' => $this->name,
            'category_id' => $this->category_id,
            'category' => $this->whenLoaded('category', fn () => $this->category?->name ?? '—'),
            'brand_id' => $this->brand_id,
            'brand' => $this->whenLoaded('brand', fn () => $this->brand?->name ?? '—'),
            'seller_name' => $this->whenLoaded('creator', fn () => $this->creator?->name ?? 'Cửa hàng chính'),
            'price' => $price,
            'stock' => $stock,
            'image_url' => $this->thumbnail ?: null,
            'is_active' => $isActive,
            'status' => $isActive ? 'visible' : 'hidden',
        ];
    }
}