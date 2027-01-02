<?php

namespace App\Http\Resources\Seller;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SellerProductResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $specs = is_array($this->specifications) ? $this->specifications : [];
        $category = $this->relationLoaded('category') ? $this->category : null;
        $brand = $this->relationLoaded('brand') ? $this->brand : null;
        $variants = $this->relationLoaded('variants') ? $this->variants : collect();

        $basePrice = (float) $this->base_price;
        $salePrice = $this->sale_price !== null ? (float) $this->sale_price : null;
        $stock = (int) $this->stock_quantity;
        $isVisible = in_array($this->status, ['active', 'out_of_stock'], true);

        return [
            'id' => $this->id,
            'sku' => $this->sku,
            'name' => $this->name,
            'slug' => $this->slug,
            'category_id' => $this->category_id,
            'category' => $category?->name ?? '—',
            'brand_id' => $this->brand_id,
            'brand' => $brand?->name ?? '—',
            'base_price' => $basePrice,
            'price' => $basePrice,
            'sale_price' => $salePrice,
            'promo_price' => $salePrice,
            'stock_quantity' => $stock,
            'stock' => $stock,
            'sold' => (int) ($this->sold_quantity ?? 0),
            'status' => $this->status,
            'visible' => $isVisible,
            'is_featured' => (bool) $this->is_featured,
            'weight_size' => (string) ($specs['weight_size'] ?? $specs['weight'] ?? ''),
            'material' => (string) ($specs['material'] ?? ''),
            'specifications' => $specs,
            'description' => $this->description ?? '',
            'thumbnail' => $this->thumbnail,
            'image' => $this->thumbnail,
            'images' => is_array($this->images) ? array_values($this->images) : [],
            'variants_count' => $variants->count(),
            'variants' => $variants->map(fn ($variant) => [
                'id' => $variant->id,
                'sku' => $variant->sku,
                'variant_name' => $variant->variant_name,
                'weight_grip' => $variant->weight_grip,
                'size' => $variant->size,
                'color' => $variant->color,
                'price' => (float) $variant->price,
                'stock_quantity' => (int) $variant->stock_quantity,
                'is_active' => (bool) $variant->is_active,
            ])->values()->all(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
