<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SellerRegistration extends Model
{
    protected $fillable = [
        'user_id',
        'name',
        'store_name',
        'email',
        'phone',
        'address',
        'description',
        'status',
        'rejection_reason',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}