<?php

namespace App\Http\Resources\Home;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class HomeProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $basePrice = (float) $this->base_price;
        $salePrice = $this->sale_price !== null ? (float) $this->sale_price : null;
        $hasDiscount = $salePrice !== null && $salePrice > 0 && $salePrice < $basePrice;

        $effectivePrice = $hasDiscount ? $salePrice : $basePrice;
        $originalPrice = $hasDiscount ? $basePrice : null;
        $discountPercent = $hasDiscount && $basePrice > 0
            ? (int) round((($basePrice - $salePrice) / $basePrice) * 100)
            : 0;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'brand_name' => $this->brand?->name,
            'thumbnail' => $this->thumbnail,
            'price' => $effectivePrice,
            'original_price' => $originalPrice,
            'discount_percent' => $discountPercent,
            'in_stock' => (int) $this->stock_quantity > 0,
            'rating' => $this->rating_avg !== null ? round((float) $this->rating_avg, 1) : 0,
            'review_count' => (int) ($this->review_count ?? 0),
        ];
    }
}
