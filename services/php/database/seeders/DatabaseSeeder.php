<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::updateOrCreate(
            ['email' => 'admin@badmintonshop.local'],
            [
                'name' => 'Quản trị viên Hệ thống',
                'username' => 'admin',
                'phone' => '0900000001',
                'address' => 'TP. Hồ Chí Minh',
                'role' => UserRole::ADMIN,
                'status' => 'active',
                'email_verified_at' => now(),
                'password' => 'password123',
            ]
        );

        $seller = User::updateOrCreate(
            ['email' => 'seller@badmintonshop.local'],
            [
                'name' => 'Chủ cửa hàng Cầu Lông',
                'username' => 'seller',
                'phone' => '0900000002',
                'address' => 'TP. Hồ Chí Minh',
                'role' => UserRole::SELLER,
                'status' => 'active',
                'email_verified_at' => now(),
                'password' => 'password123',
            ]
        );

        User::updateOrCreate(
            ['email' => 'customer@badmintonshop.local'],
            [
                'name' => 'Khách hàng Mẫu',
                'username' => 'customer',
                'phone' => '0900000003',
                'address' => 'Quận Thủ Đức, TP. Hồ Chí Minh',
                'role' => UserRole::CUSTOMER,
                'status' => 'active',
                'email_verified_at' => now(),
                'password' => 'password123',
            ]
        );

        $categories = [
            'vot-cau-long' => Category::updateOrCreate(
                ['slug' => 'vot-cau-long'],
                ['name' => 'Vợt cầu lông', 'description' => 'Các dòng vợt tấn công, công thủ toàn diện và phản tạt tốc độ.']
            ),
            'giay-cau-long' => Category::updateOrCreate(
                ['slug' => 'giay-cau-long'],
                ['name' => 'Giày cầu lông', 'description' => 'Giày chuyên dụng bám sân, êm chân và bảo vệ cổ chân.']
            ),
            'qua-cau-long' => Category::updateOrCreate(
                ['slug' => 'qua-cau-long'],
                ['name' => 'Quả cầu lông', 'description' => 'Cầu lông vũ tự nhiên và cầu nhựa thi đấu chuẩn giải.']
            ),
            'bao-vot-balo' => Category::updateOrCreate(
                ['slug' => 'bao-vot-balo'],
                ['name' => 'Bao vợt & Balo', 'description' => 'Túi vợt cách nhiệt và balo cầu lông nhiều ngăn tiện dụng.']
            ),
            'phu-kien-cau-long' => Category::updateOrCreate(
                ['slug' => 'phu-kien-cau-long'],
                ['name' => 'Phụ kiện cầu lông', 'description' => 'Cước đan vợt, quấn cán, vớ và phụ kiện bảo hộ.']
            ),
        ];

        $brands = [
            'yonex' => Brand::updateOrCreate(
                ['slug' => 'yonex'],
                ['name' => 'Yonex', 'country' => 'Nhật Bản', 'description' => 'Thương hiệu cầu lông hàng đầu thế giới.']
            ),
            'victor' => Brand::updateOrCreate(
                ['slug' => 'victor'],
                ['name' => 'Victor', 'country' => 'Đài Loan', 'description' => 'Thương hiệu nổi tiếng với dòng vợt tốc độ và sức mạnh.']
            ),
            'li-ning' => Brand::updateOrCreate(
                ['slug' => 'li-ning'],
                ['name' => 'Li-Ning', 'country' => 'Trung Quốc', 'description' => 'Thương hiệu thể thao cao cấp chuyên dòng vợt kiểm soát và công thủ.']
            ),
            'mizuno' => Brand::updateOrCreate(
                ['slug' => 'mizuno'],
                ['name' => 'Mizuno', 'country' => 'Nhật Bản', 'description' => 'Thương hiệu nổi bật với công nghệ giày và vợt bền bỉ.']
            ),
        ];

        $sampleProducts = [
            [
                'category_id' => $categories['vot-cau-long']->id,
                'brand_id' => $brands['yonex']->id,
                'created_by' => $seller->id,
                'name' => 'Vợt cầu lông Yonex Astrox 100ZZ Kurenai',
                'slug' => 'vot-cau-long-yonex-astrox-100zz-kurenai',
                'sku' => 'YNX-AX100ZZ-KR',
                'description' => 'Dòng vợt thiên công cao cấp nổi tiếng với trục Hyper Slim Shaft siêu mỏng, hỗ trợ smash uy lực liên tục.',
                'specifications' => [
                    'weight' => '3U / 4U',
                    'grip' => 'G5',
                    'balance' => 'Nặng đầu (Head Heavy)',
                    'flex' => 'Siêu cứng (Extra Stiff)',
                    'max_tension' => '28 - 29 lbs',
                    'play_style' => 'Tấn công mạnh mẽ',
                ],
                'base_price' => 4690000,
                'sale_price' => 4450000,
                'stock_quantity' => 18,
                'thumbnail' => 'https://placehold.co/600x600/0f172a/38bdf8?text=Yonex+Astrox+100ZZ',
                'is_featured' => true,
                'variants' => [
                    ['sku' => 'YNX-AX100ZZ-KR-4UG5', 'variant_name' => '4U-G5 / Kurenai', 'weight_grip' => '4U-G5', 'color' => 'Kurenai', 'price' => 4450000, 'stock_quantity' => 10],
                    ['sku' => 'YNX-AX100ZZ-KR-3UG5', 'variant_name' => '3U-G5 / Kurenai', 'weight_grip' => '3U-G5', 'color' => 'Kurenai', 'price' => 4450000, 'stock_quantity' => 8],
                ],
            ],
            [
                'category_id' => $categories['vot-cau-long']->id,
                'brand_id' => $brands['yonex']->id,
                'created_by' => $seller->id,
                'name' => 'Vợt cầu lông Yonex Nanoflare 1000Z',
                'slug' => 'vot-cau-long-yonex-nanoflare-1000z',
                'sku' => 'YNX-NF1000Z',
                'description' => 'Siêu phẩm tốc độ phản tạt và đánh đôi với khung vợt khí động học tăng tốc độ vung vợt tối đa.',
                'specifications' => [
                    'weight' => '4U',
                    'grip' => 'G5',
                    'balance' => 'Nhẹ đầu (Head Light)',
                    'flex' => 'Siêu cứng (Extra Stiff)',
                    'max_tension' => '28 lbs',
                    'play_style' => 'Tốc độ, phản tạt, đánh đôi',
                ],
                'base_price' => 4550000,
                'sale_price' => 4290000,
                'stock_quantity' => 12,
                'thumbnail' => 'https://placehold.co/600x600/facc15/0f172a?text=Yonex+Nanoflare+1000Z',
                'is_featured' => true,
                'variants' => [
                    ['sku' => 'YNX-NF1000Z-4UG5', 'variant_name' => '4U-G5 / Lightning Yellow', 'weight_grip' => '4U-G5', 'color' => 'Vàng Đen', 'price' => 4290000, 'stock_quantity' => 12],
                ],
            ],
            [
                'category_id' => $categories['vot-cau-long']->id,
                'brand_id' => $brands['victor']->id,
                'created_by' => $seller->id,
                'name' => 'Vợt cầu lông Victor Thruster Ryuga II',
                'slug' => 'vot-cau-long-victor-thruster-ryuga-2',
                'sku' => 'VIC-TK-RYUGA2',
                'description' => 'Dòng vợt tấn công sử dụng cán Free Core giúp giảm chấn tốt và tạo lực đập cầu uy lực.',
                'specifications' => [
                    'weight' => '4U',
                    'grip' => 'G5',
                    'balance' => 'Nặng đầu',
                    'flex' => 'Cứng trung bình',
                    'max_tension' => '31 lbs',
                    'play_style' => 'Tấn công',
                ],
                'base_price' => 3490000,
                'sale_price' => null,
                'stock_quantity' => 15,
                'thumbnail' => 'https://placehold.co/600x600/312e81/e0e7ff?text=Victor+Ryuga+II',
                'is_featured' => true,
                'variants' => [
                    ['sku' => 'VIC-TK-RYUGA2-4UG5', 'variant_name' => '4U-G5 / Tím Đen', 'weight_grip' => '4U-G5', 'color' => 'Tím Đen', 'price' => 3490000, 'stock_quantity' => 15],
                ],
            ],
            [
                'category_id' => $categories['vot-cau-long']->id,
                'brand_id' => $brands['li-ning']->id,
                'created_by' => $seller->id,
                'name' => 'Vợt cầu lông Li-Ning Halbertec 8000',
                'slug' => 'vot-cau-long-li-ning-halbertec-8000',
                'sku' => 'LN-HBT8000',
                'description' => 'Vợt công thủ toàn diện thiên về kiểm soát cầu chính xác, dễ làm quen cho người chơi phong trào nâng cao.',
                'specifications' => [
                    'weight' => '4U',
                    'grip' => 'G5',
                    'balance' => 'Cân bằng',
                    'flex' => 'Trung bình',
                    'max_tension' => '30 lbs',
                    'play_style' => 'Công thủ toàn diện',
                ],
                'base_price' => 3850000,
                'sale_price' => 3650000,
                'stock_quantity' => 20,
                'thumbnail' => 'https://placehold.co/600x600/064e3b/a7f3d0?text=Li-Ning+Halbertec+8000',
                'is_featured' => true,
                'variants' => [
                    ['sku' => 'LN-HBT8000-4UG5', 'variant_name' => '4U-G5 / Xanh Hồng', 'weight_grip' => '4U-G5', 'color' => 'Xanh Hồng', 'price' => 3650000, 'stock_quantity' => 20],
                ],
            ],
            [
                'category_id' => $categories['giay-cau-long']->id,
                'brand_id' => $brands['yonex']->id,
                'created_by' => $seller->id,
                'name' => 'Giày cầu lông Yonex Power Cushion 65Z3',
                'slug' => 'giay-cau-long-yonex-power-cushion-65z3',
                'sku' => 'YNX-SHB65Z3',
                'description' => 'Đôi giày quốc dân của Yonex với đệm Power Cushion+ hấp thụ lực tối ưu và đế Radial Blade Sole chống trượt.',
                'specifications' => [
                    'cushion' => 'Power Cushion+',
                    'sole' => 'Radial Blade Sole',
                    'upper' => 'Synthetic Leather',
                    'fit' => 'Standard / Wide',
                ],
                'base_price' => 2850000,
                'sale_price' => 2690000,
                'stock_quantity' => 30,
                'thumbnail' => 'https://placehold.co/600x600/1e293b/f8fafc?text=Yonex+65Z3',
                'is_featured' => true,
                'variants' => [
                    ['sku' => 'YNX-SHB65Z3-40', 'variant_name' => 'Size 40 / Trắng Xanh', 'size' => '40', 'color' => 'Trắng Xanh', 'price' => 2690000, 'stock_quantity' => 10],
                    ['sku' => 'YNX-SHB65Z3-41', 'variant_name' => 'Size 41 / Trắng Xanh', 'size' => '41', 'color' => 'Trắng Xanh', 'price' => 2690000, 'stock_quantity' => 12],
                    ['sku' => 'YNX-SHB65Z3-42', 'variant_name' => 'Size 42 / Trắng Xanh', 'size' => '42', 'color' => 'Trắng Xanh', 'price' => 2690000, 'stock_quantity' => 8],
                ],
            ],
            [
                'category_id' => $categories['qua-cau-long']->id,
                'brand_id' => $brands['yonex']->id,
                'created_by' => $admin->id,
                'name' => 'Ống cầu lông Yonex Aerosensa 50 (12 quả)',
                'slug' => 'ong-cau-long-yonex-aerosensa-50',
                'sku' => 'YNX-AS50',
                'description' => 'Cầu lông vũ ngỗng cao cấp đạt chuẩn thi đấu quốc tế BWF, đường bay ổn định và độ bền cao.',
                'specifications' => [
                    'material' => 'Lông ngỗng tự nhiên',
                    'speed' => '77 / 78',
                    'pack' => '12 quả / ống',
                ],
                'base_price' => 890000,
                'sale_price' => null,
                'stock_quantity' => 50,
                'thumbnail' => 'https://placehold.co/600x600/0f766e/ccfbf1?text=Yonex+AS-50',
                'is_featured' => false,
                'variants' => [
                    ['sku' => 'YNX-AS50-77', 'variant_name' => 'Tốc độ 77 (12 quả)', 'size' => '77', 'color' => 'Trắng', 'price' => 890000, 'stock_quantity' => 50],
                ],
            ],
        ];

        foreach ($sampleProducts as $item) {
            $variants = $item['variants'];
            unset($item['variants']);

            $product = Product::updateOrCreate(['sku' => $item['sku']], $item);

            foreach ($variants as $variant) {
                ProductVariant::updateOrCreate(
                    ['sku' => $variant['sku']],
                    array_merge($variant, ['product_id' => $product->id])
                );
            }
        }

        $this->call(SellerDemoDataSeeder::class);
    }
}
