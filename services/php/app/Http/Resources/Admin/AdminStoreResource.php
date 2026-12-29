<?php

namespace App\Http\Resources\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminStoreResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => sprintf('CH%03d', $this->id),
            'owner_id' => $this->owner_id,
            'store_name' => $this->name,
            'owner_name' => $this->whenLoaded('owner', fn () => $this->owner?->name ?? '—'),
            'email' => $this->email,
            'phone' => $this->phone,
            'status' => $this->status,
            'created_at' => $this->created_at?->format('d/m/Y'),
        ];
    }
}