<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

class SellerDemoDataSeeder extends Seeder
{
    public function run(): void
    {
        $seller = User::query()->where('role', UserRole::SELLER)->first();
        $customer = User::query()->where('role', UserRole::CUSTOMER)->first();

        if (! $seller || ! $customer) {
            return;
        }

        $shoesCategory = Category::query()->where('slug', 'giay-cau-long')->first();
        $accessoryCategory = Category::query()->where('slug', 'phu-kien-cau-long')->first();
        $victor = Brand::query()->where('slug', 'victor')->first();
        $yonex = Brand::query()->where('slug', 'yonex')->first();

        // Bổ sung 3 sản phẩm sắp hết / hết hàng để test cảnh báo tồn kho trên Dashboard Seller
        if ($shoesCategory && $victor) {
            Product::query()->updateOrCreate(
                ['sku' => 'VIC-A970-NL'],
                [
                    'category_id' => $shoesCategory->id,
                    'brand_id' => $victor->id,
                    'created_by' => $seller->id,
                    'name' => 'Giày cầu lông Victor A970 NitroLite',
                    'slug' => 'giay-cau-long-victor-a970-nitrolite',
                    'description' => 'Giày cầu lông Victor cao cấp bảo vệ cổ chân và giảm chấn vượt trội.',
                    'specifications' => ['sole' => 'VSR Rubber', 'cushion' => 'NitroLite'],
                    'base_price' => 2450000,
                    'sale_price' => 2290000,
                    'stock_quantity' => 2,
                    'thumbnail' => '/images/shoe_victor_a970.jpg',
                    'is_featured' => false,
                    'status' => 'active',
                ]
            );
        }

        if ($accessoryCategory && $yonex) {
            Product::query()->updateOrCreate(
                ['sku' => 'YNX-BG65TI-10'],
                [
                    'category_id' => $accessoryCategory->id,
                    'brand_id' => $yonex->id,
                    'created_by' => $seller->id,
                    'name' => 'Combo 10 bộ cước đan vợt Yonex BG65 Titanium',
                    'slug' => 'combo-10-bo-cuoc-yonex-bg65-titanium',
                    'description' => 'Cước cầu lông bền bỉ, tiếng nổ vang, phù hợp người chơi phong trào.',
                    'specifications' => ['gauge' => '0.70mm', 'length' => '10m x 10'],
                    'base_price' => 1350000,
                    'sale_price' => 1250000,
                    'stock_quantity' => 4,
                    'thumbnail' => 'https://placehold.co/600x600/1e293b/38bdf8?text=Yonex+BG65Ti',
                    'is_featured' => false,
                    'status' => 'active',
                ]
            );

            Product::query()->updateOrCreate(
                ['sku' => 'YNX-AC102EX-30'],
                [
                    'category_id' => $accessoryCategory->id,
                    'brand_id' => $yonex->id,
                    'created_by' => $seller->id,
                    'name' => 'Hộp quấn cán vợt Yonex AC102EX (30 cuộn)',
                    'slug' => 'hop-quan-can-vot-yonex-ac102ex-30-cuon',
                    'description' => 'Quấn cán cao su non thấm hút mồ hôi và bám tay.',
                    'specifications' => ['pack' => '30 cuộn / hộp'],
                    'base_price' => 980000,
                    'sale_price' => 920000,
                    'stock_quantity' => 0,
                    'thumbnail' => 'https://placehold.co/600x600/334155/f8fafc?text=Yonex+AC102EX',
                    'is_featured' => false,
                    'status' => 'out_of_stock',
                ]
            );
        }

        $productsBySku = Product::query()->get()->keyBy('sku');
        $p100zz = $productsBySku->get('YNX-AX100ZZ-KR');
        $p1000z = $productsBySku->get('YNX-NF1000Z');
        $pRyuga = $productsBySku->get('VIC-TK-RYUGA2');
        $pHalbertec = $productsBySku->get('LN-HBT8000');
        $p65z3 = $productsBySku->get('YNX-SHB65Z3');
        $pAs50 = $productsBySku->get('YNX-AS50');

        if (! $p100zz || ! $p1000z || ! $pRyuga || ! $pHalbertec || ! $p65z3 || ! $pAs50) {
            return;
        }

        $now = CarbonImmutable::now();

        $sampleOrders = [
            [
                'order_code' => 'SP-DEMO-901',
                'shipping_name' => 'Nguyễn Văn Minh',
                'shipping_phone' => '0909123456',
                'shipping_address' => '268 Lý Thường Kiệt, Quận 10, TP.HCM',
                'payment_method' => 'stripe',
                'payment_status' => 'paid',
                'order_status' => 'confirmed',
                'created_at' => $now->subHours(2),
                'tx_id' => 'TXN-STR-DEMO-901',
                'tx_status' => 'succeeded',
                'items' => [
                    [$p100zz, '4U-G5 / Kurenai', 4450000, 1],
                ],
            ],
            [
                'order_code' => 'SP-DEMO-902',
                'shipping_name' => 'Trần Thị Lan',
                'shipping_phone' => '0912345678',
                'shipping_address' => '120 Nguyễn Trãi, Quận 1, TP.HCM',
                'payment_method' => 'cod',
                'payment_status' => 'unpaid',
                'order_status' => 'pending',
                'created_at' => $now->subHours(5),
                'tx_id' => 'TXN-COD-DEMO-902',
                'tx_status' => 'pending',
                'items' => [
                    [$p65z3, 'Size 41 / Trắng Xanh', 2690000, 1],
                ],
            ],
            [
                'order_code' => 'SP-DEMO-903',
                'shipping_name' => 'Phạm Quốc Bảo',
                'shipping_phone' => '0934567890',
                'shipping_address' => '88 Cách Mạng Tháng 8, Quận 3, TP.HCM',
                'payment_method' => 'stripe',
                'payment_status' => 'paid',
                'order_status' => 'shipping',
                'created_at' => $now->subDays(1)->setTime(15, 20),
                'tx_id' => 'TXN-STR-DEMO-903',
                'tx_status' => 'succeeded',
                'items' => [
                    [$pHalbertec, '4U-G5 / Xanh Hồng', 3650000, 1],
                    [$pAs50, 'Tốc độ 77 (12 quả)', 890000, 2],
                ],
            ],
            [
                'order_code' => 'SP-DEMO-904',
                'shipping_name' => 'Lê Hoàng Phúc',
                'shipping_phone' => '0987654321',
                'shipping_address' => '45 Lê Lợi, Quận 1, TP.HCM',
                'payment_method' => 'cod',
                'payment_status' => 'paid',
                'order_status' => 'delivered',
                'created_at' => $now->subDays(3)->setTime(11, 10),
                'tx_id' => 'TXN-COD-DEMO-904',
                'tx_status' => 'succeeded',
                'items' => [
                    [$pAs50, 'Tốc độ 77 (12 quả)', 890000, 3],
                ],
            ],
            [
                'order_code' => 'SP-DEMO-905',
                'shipping_name' => 'Đỗ Minh Tuấn',
                'shipping_phone' => '0978112233',
                'shipping_address' => '18 Võ Văn Ngân, TP. Thủ Đức, TP.HCM',
                'payment_method' => 'stripe',
                'payment_status' => 'refunded',
                'order_status' => 'cancelled',
                'created_at' => $now->subDays(5)->setTime(14, 0),
                'tx_id' => 'TXN-STR-DEMO-905',
                'tx_status' => 'refunded',
                'items' => [
                    [$p1000z, '4U-G5 / Lightning Yellow', 4290000, 1],
                ],
            ],
            [
                'order_code' => 'SP-DEMO-906',
                'shipping_name' => 'Võ Thanh Hằng',
                'shipping_phone' => '0966554433',
                'shipping_address' => '214 Nguyễn Văn Cừ, Quận 5, TP.HCM',
                'payment_method' => 'stripe',
                'payment_status' => 'paid',
                'order_status' => 'delivered',
                'created_at' => $now->subDays(9)->setTime(19, 30),
                'tx_id' => 'TXN-STR-DEMO-906',
                'tx_status' => 'succeeded',
                'items' => [
                    [$pRyuga, '4U-G5 / Tím Đen', 3490000, 1],
                    [$p65z3, 'Size 40 / Trắng Xanh', 2690000, 1],
                ],
            ],
            [
                'order_code' => 'SP-DEMO-907',
                'shipping_name' => 'Huỳnh Gia Huy',
                'shipping_phone' => '0944332211',
                'shipping_address' => '52 Điện Biên Phủ, Quận Bình Thạnh, TP.HCM',
                'payment_method' => 'stripe',
                'payment_status' => 'failed',
                'order_status' => 'cancelled',
                'created_at' => $now->subDays(14)->setTime(16, 45),
                'tx_id' => 'TXN-STR-DEMO-907',
                'tx_status' => 'failed',
                'items' => [
                    [$p65z3, 'Size 42 / Trắng Xanh', 2690000, 1],
                ],
            ],
            [
                'order_code' => 'SP-DEMO-908',
                'shipping_name' => 'Bùi Khánh Linh',
                'shipping_phone' => '0933887766',
                'shipping_address' => '102 Hoàng Văn Thụ, Quận Phú Nhuận, TP.HCM',
                'payment_method' => 'cod',
                'payment_status' => 'paid',
                'order_status' => 'delivered',
                'created_at' => $now->subMonths(1)->setDay(15)->setTime(10, 15),
                'tx_id' => 'TXN-COD-DEMO-908',
                'tx_status' => 'succeeded',
                'items' => [
                    [$p100zz, '3U-G5 / Kurenai', 4450000, 1],
                    [$pAs50, 'Tốc độ 77 (12 quả)', 890000, 2],
                ],
            ],
            [
                'order_code' => 'SP-DEMO-909',
                'shipping_name' => 'Ngô Đức Anh',
                'shipping_phone' => '0918223344',
                'shipping_address' => '75 Phan Đăng Lưu, Quận Phú Nhuận, TP.HCM',
                'payment_method' => 'stripe',
                'payment_status' => 'paid',
                'order_status' => 'delivered',
                'created_at' => $now->subMonths(2)->setDay(12)->setTime(13, 25),
                'tx_id' => 'TXN-STR-DEMO-909',
                'tx_status' => 'succeeded',
                'items' => [
                    [$p1000z, '4U-G5 / Lightning Yellow', 4290000, 1],
                    [$p65z3, 'Size 41 / Trắng Xanh', 2690000, 1],
                ],
            ],
            [
                'order_code' => 'SP-DEMO-910',
                'shipping_name' => 'Phan Thị Mai',
                'shipping_phone' => '0907665544',
                'shipping_address' => '19 Cộng Hòa, Quận Tân Bình, TP.HCM',
                'payment_method' => 'stripe',
                'payment_status' => 'paid',
                'order_status' => 'delivered',
                'created_at' => $now->subMonths(3)->setDay(18)->setTime(17, 10),
                'tx_id' => 'TXN-STR-DEMO-910',
                'tx_status' => 'succeeded',
                'items' => [
                    [$pHalbertec, '4U-G5 / Xanh Hồng', 3650000, 1],
                ],
            ],
            [
                'order_code' => 'SP-DEMO-911',
                'shipping_name' => 'Đặng Quốc Khánh',
                'shipping_phone' => '0988776655',
                'shipping_address' => '310 Nguyễn Thị Minh Khai, Quận 3, TP.HCM',
                'payment_method' => 'cod',
                'payment_status' => 'paid',
                'order_status' => 'delivered',
                'created_at' => $now->subMonths(4)->setDay(10)->setTime(9, 40),
                'tx_id' => 'TXN-COD-DEMO-911',
                'tx_status' => 'succeeded',
                'items' => [
                    [$pRyuga, '4U-G5 / Tím Đen', 3490000, 1],
                ],
            ],
            [
                'order_code' => 'SP-DEMO-912',
                'shipping_name' => 'Vũ Anh Kiệt',
                'shipping_phone' => '0905443322',
                'shipping_address' => '86 Lê Văn Việt, TP. Thủ Đức, TP.HCM',
                'payment_method' => 'stripe',
                'payment_status' => 'paid',
                'order_status' => 'delivered',
                'created_at' => $now->subYear()->setMonth(11)->setDay(20)->setTime(15, 0),
                'tx_id' => 'TXN-STR-DEMO-912',
                'tx_status' => 'succeeded',
                'items' => [
                    [$p100zz, '4U-G5 / Kurenai', 4450000, 1],
                    [$p65z3, 'Size 41 / Trắng Xanh', 2690000, 1],
                ],
            ],
        ];

        $deliveredOrderForReview = null;

        foreach ($sampleOrders as $row) {
            $subtotal = 0.0;
            foreach ($row['items'] as [$prod, $variantName, $unitPrice, $qty]) {
                $subtotal += $unitPrice * $qty;
            }

            /** @var CarbonImmutable $createdAt */
            $createdAt = $row['created_at'];

            $order = Order::query()->firstOrNew(['order_code' => $row['order_code']]);
            $order->timestamps = false;
            $order->forceFill([
                'user_id' => $customer->id,
                'handled_by' => $seller->id,
                'shipping_name' => $row['shipping_name'],
                'shipping_phone' => $row['shipping_phone'],
                'shipping_address' => $row['shipping_address'],
                'subtotal' => $subtotal,
                'shipping_fee' => 0,
                'discount_amount' => 0,
                'total_amount' => $subtotal,
                'payment_method' => $row['payment_method'],
                'payment_status' => $row['payment_status'],
                'order_status' => $row['order_status'],
                'delivered_at' => $row['order_status'] === 'delivered' ? $createdAt->addDays(2) : null,
                'cancelled_at' => $row['order_status'] === 'cancelled' ? $createdAt->addHour() : null,
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ])->save();

            $order->items()->delete();
            foreach ($row['items'] as [$prod, $variantName, $unitPrice, $qty]) {
                $orderItem = new OrderItem();
                $orderItem->timestamps = false;
                $orderItem->forceFill([
                    'order_id' => $order->id,
                    'product_id' => $prod->id,
                    'product_name' => $prod->name,
                    'variant_name' => $variantName,
                    'unit_price' => $unitPrice,
                    'quantity' => $qty,
                    'line_total' => $unitPrice * $qty,
                    'created_at' => $createdAt,
                    'updated_at' => $createdAt,
                ])->save();
            }

            $payment = Payment::query()->firstOrNew(['transaction_id' => $row['tx_id']]);
            $payment->timestamps = false;
            $payment->forceFill([
                'order_id' => $order->id,
                'provider' => $row['payment_method'],
                'transaction_id' => $row['tx_id'],
                'amount' => $subtotal,
                'currency' => 'VND',
                'status' => $row['tx_status'],
                'paid_at' => in_array($row['tx_status'], ['succeeded', 'refunded'], true)
                    ? $createdAt->addMinutes(2)
                    : null,
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ])->save();

            if ($row['order_status'] === 'delivered' && $deliveredOrderForReview === null) {
                $deliveredOrderForReview = $order;
            }
        }

        // Seed đánh giá mẫu cho cửa hàng
        if ($deliveredOrderForReview) {
            Review::query()->updateOrCreate(
                [
                    'user_id' => $customer->id,
                    'product_id' => $p100zz->id,
                    'order_id' => $deliveredOrderForReview->id,
                ],
                [
                    'rating' => 5,
                    'comment' => 'Vợt Yonex chính hãng đầm tay, shop đan cước rất chuẩn và giao nhanh.',
                    'is_approved' => true,
                ]
            );

            Review::query()->updateOrCreate(
                [
                    'user_id' => $customer->id,
                    'product_id' => $p65z3->id,
                    'order_id' => $deliveredOrderForReview->id,
                ],
                [
                    'rating' => 5,
                    'comment' => 'Giày êm chân, bám sân cực tốt, đóng gói cẩn thận.',
                    'is_approved' => true,
                ]
            );
        }
    }
}
