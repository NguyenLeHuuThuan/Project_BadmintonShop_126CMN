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
    /**
 * Lấy danh sách, tìm kiếm và lọc khách hàng.
 */
public function getCustomers(
    int $perPage = 10,
    ?string $search = null,
    ?string $status = null
): LengthAwarePaginator
{
    $keyword = trim($search ?? '');

    $query = User::query()
        ->select([
            'id',
            'name',
            'email',
            'phone',
            'status',
            'created_at',
        ])
        ->where('role', UserRole::CUSTOMER->value);

    // Tìm kiếm khách hàng
    if ($keyword !== '') {
        $query->where(function ($query) use ($keyword) {
            $pattern = '%' . addcslashes($keyword, '\\%_') . '%';

            $query->where('name', 'like', $pattern)
                ->orWhere('email', 'like', $pattern)
                ->orWhere('phone', 'like', $pattern);

            // Tìm theo mã KH003 hoặc ID 3
            if (preg_match('/^(?:KH)?([0-9]+)$/i', $keyword, $matches)) {
                $query->orWhere('id', (int) $matches[1]);
            }
        });
    }

    // Lọc trạng thái tài khoản
    if ($status !== null && $status !== '' && $status !== 'all') {
        $databaseStatus = $status === 'locked'
            ? 'banned'
            : $status;

        $query->where('status', $databaseStatus);
    }

    // Sắp xếp và phân trang
    return $query
        ->orderByDesc('created_at')
        ->orderByDesc('id')
        ->paginate($perPage);
}
    /**
     * Lấy thông tin chi tiết khách hàng theo ID.
     */
    public function getCustomerById(int $id): User
    {
        return User::query()
            ->select([
                'id',
                'name',
                'username',
                'email',
                'phone',
                'address',
                'birthday',
                'gender',
                'avatar',
                'status',
                'created_at',
                'updated_at',
            ])
            ->where('role', UserRole::CUSTOMER->value)
            ->findOrFail($id);
    }
        /**
     * Thêm khách hàng mới.
     */
    public function createCustomer(array $data): User
    {
        $customer = User::create([
            'name' => trim($data['name']),
            'email' => strtolower(trim($data['email'])),
            'phone' => trim($data['phone']),
            'role' => UserRole::CUSTOMER->value,
            'status' => ($data['status'] ?? 'active') === 'locked'
                ? 'banned'
                : 'active',
            'password' => null,
            'email_verified_at' => null,
        ]);

        return $this->getCustomerById($customer->id);
    }
        /**
     * Cập nhật thông tin khách hàng.
     */
    public function updateCustomer(int $id, array $data): User
    {
        $customer = User::query()
            ->where('role', UserRole::CUSTOMER->value)
            ->findOrFail($id);

        $customer->name = trim($data['name']);
        $customer->email = strtolower(trim($data['email']));
        $customer->phone = trim($data['phone']);

        // Yêu cầu xác thực lại khi thay đổi email
        if ($customer->isDirty('email')) {
            $customer->email_verified_at = null;
            $customer->verification_code = null;
            $customer->verification_code_expires_at = null;
        }

        // Cập nhật trạng thái nếu được gửi lên
        if (isset($data['status'])) {
            $customer->status = $data['status'] === 'locked'
                ? 'banned'
                : 'active';
        }

        $customer->save();

        return $this->getCustomerById($customer->id);
    }
}