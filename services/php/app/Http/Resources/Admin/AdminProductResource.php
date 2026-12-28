<?php

namespace App\Http\Resources\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $stock = $this->variants_sum_stock ?? $this->stock ?? 0;

        return [
            'id' => $this->id,
            'code' => $this->sku ?? sprintf('SP%03d', $this->id),
            'name' => $this->name,
            'category_id' => $this->category_id,
            'category' => $this->whenLoaded('category', fn () => $this->category?->name ?? '—'),
            'brand_id' => $this->brand_id,
            'brand' => $this->whenLoaded('brand', fn () => $this->brand?->name ?? '—'),
            'seller_name' => $this->seller_name ?? 'Cửa hàng chính',
            'price' => (float) ($this->price ?? $this->base_price ?? 0),
            'stock' => (int) $stock,
            'image_url' => $this->thumbnail ?? $this->image_url ?? null,
            'is_active' => (bool) $this->is_active,
            'status' => $this->is_active ? 'visible' : 'hidden',
        ];
    }
}