<?php

namespace App\Services\Admin;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;

class AdminCustomerService
{
    /**
     * Lấy danh sách khách hàng
     */
    public function getCustomers(int $perPage = 10): LengthAwarePaginator
    {
        return User::query()
            ->select([
                'id',
                'name',
                'email',
                'phone',
                'status',
                'created_at',
            ])
            ->where('role', UserRole::CUSTOMER->value)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage);
    }
}