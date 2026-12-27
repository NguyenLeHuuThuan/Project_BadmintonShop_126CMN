<?php

namespace App\Http\Resources\Customer;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CartItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'product_id' => $this->product_id,
            'product_variant_id' => $this->product_variant_id,
            'quantity' => (int) $this->quantity,
            'unit_price' => (float) $this->computed_unit_price,
            'line_total' => (float) $this->computed_line_total,
            'max_stock' => (int) $this->computed_max_stock,
            'product' => [
                'id' => $this->product->id,
                'name' => $this->product->name,
                'brand_name' => $this->product->brand?->name,
                'base_price' => (float) $this->product->base_price,
                'sale_price' => $this->product->sale_price !== null
                    ? (float) $this->product->sale_price
                    : null,
                'thumbnail' => $this->product->thumbnail,
            ],
            'variant' => $this->variant ? [
                'id' => $this->variant->id,
                'variant_name' => $this->variant->variant_name,
                'price' => (float) $this->variant->price,
                'stock_quantity' => (int) $this->variant->stock_quantity,
            ] : null,
        ];
    }
}
