<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\SellerRegistration;
use App\Models\Store;
use App\Models\User;
use Illuminate\Database\Seeder;

class AdminAccountsSeeder extends Seeder
{
    public function run(): void
    {
        $seller1 = User::withTrashed()->firstOrCreate(
            ['email' => 'seller1@badmintonshop.local'],
            [
                'name' => 'Nguyễn Minh Khôi',
                'username' => 'seller_khoi',
                'phone' => '0912000001',
                'role' => UserRole::SELLER,
                'status' => 'active',
                'password' => 'password123',
            ]
        );

        $seller2 = User::withTrashed()->firstOrCreate(
            ['email' => 'seller2@badmintonshop.local'],
            [
                'name' => 'Trần Thu Thảo',
                'username' => 'seller_thao',
                'phone' => '0912000002',
                'role' => UserRole::SELLER,
                'status' => 'active',
                'password' => 'password123',
            ]
        );

        User::withTrashed()->firstOrCreate(
            ['email' => 'seller3@badmintonshop.local'],
            [
                'name' => 'Lê Quốc Bảo',
                'username' => 'seller_bao',
                'phone' => '0912000003',
                'role' => UserRole::SELLER,
                'status' => 'banned',
                'password' => 'password123',
            ]
        );

        SellerRegistration::firstOrCreate(
            ['email' => 'reg.pending@badmintonshop.local'],
            [
                'user_id' => null,
                'name' => 'Phạm Gia Hưng',
                'store_name' => 'Hưng Badminton Pro',
                'phone' => '0933000001',
                'address' => '12 Nguyễn Văn Linh, Đà Nẵng',
                'description' => 'Chuyên vợt và giày cầu lông chính hãng Yonex, Victor.',
                'status' => 'pending',
                'rejection_reason' => null,
            ]
        );

        SellerRegistration::firstOrCreate(
            ['email' => 'reg.approved@badmintonshop.local'],
            [
                'user_id' => null,
                'name' => 'Võ Mỹ Linh',
                'store_name' => 'Linh Sport Shop',
                'phone' => '0933000002',
                'address' => '45 Lê Duẩn, Đà Nẵng',
                'description' => 'Cung cấp phụ kiện cầu lông và dịch vụ căng cước.',
                'status' => 'approved',
                'rejection_reason' => null,
            ]
        );

        SellerRegistration::firstOrCreate(
            ['email' => 'reg.rejected@badmintonshop.local'],
            [
                'user_id' => null,
                'name' => 'Đặng Hoàng Nam',
                'store_name' => 'Nam Cầu Lông',
                'phone' => '0933000003',
                'address' => '88 Hùng Vương, Huế',
                'description' => 'Đăng ký bán lẻ vợt cầu lông cũ và mới.',
                'status' => 'rejected',
                'rejection_reason' => 'Thiếu ảnh giấy phép kinh doanh rõ nét.',
            ]
        );

        Store::firstOrCreate(
            ['email' => 'store1@badmintonshop.local'],
            [
                'owner_id' => $seller1->id,
                'name' => 'Khôi Badminton Center',
                'phone' => '0912000001',
                'status' => 'active',
            ]
        );

        Store::firstOrCreate(
            ['email' => 'store2@badmintonshop.local'],
            [
                'owner_id' => $seller2->id,
                'name' => 'Thảo Victor Store',
                'phone' => '0912000002',
                'status' => 'locked',
            ]
        );
    }
}