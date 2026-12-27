/**
 * Dữ liệu DEMO cho Trang giỏ hàng (Shopping Cart Page).
 *
 * Lưu ý quan trọng:
 * - Đây là dữ liệu MOCK tạm thời phục vụ giao diện DEMO khi chưa kết nối Backend API giỏ hàng.
 * - Cấu trúc và tên trường được đối chiếu 1:1 từ schema & seed data trong `database/badminton_shop.sql`:
 *   + `carts`: id, user_id
 *   + `cart_items`: id, cart_id, product_id, product_variant_id, quantity
 *   + `products`: id, name, slug, sku, base_price, sale_price, stock_quantity, thumbnail
 *   + `product_variants`: id, product_id, sku, variant_name, weight_grip, size, color, price, stock_quantity
 *   + `brands`: name
 * - Không tự thêm các trường không tồn tại trong database (không có phí ship giả, thuế giả, voucher giả).
 */

export const CART_MOCK_ITEMS = [
    {
        id: 1,
        cart_id: 1,
        product_id: 1,
        product_variant_id: 1,
        quantity: 1,
        product: {
            id: 1,
            name: "Vợt cầu lông Yonex Astrox 100ZZ Kurenai",
            slug: "vot-cau-long-yonex-astrox-100zz-kurenai",
            sku: "YNX-AX100ZZ-KR",
            brand_name: "Yonex",
            base_price: 4690000,
            sale_price: 4450000,
            thumbnail: "https://placehold.co/600x600/0f172a/38bdf8?text=Yonex+Astrox+100ZZ",
        },
        variant: {
            id: 1,
            sku: "YNX-AX100ZZ-KR-4UG5",
            variant_name: "4U-G5 / Kurenai",
            weight_grip: "4U-G5",
            size: null,
            color: "Kurenai",
            price: 4450000,
            stock_quantity: 10,
        },
    },
    {
        id: 2,
        cart_id: 1,
        product_id: 5,
        product_variant_id: 7,
        quantity: 1,
        product: {
            id: 5,
            name: "Giày cầu lông Yonex Power Cushion 65Z3",
            slug: "giay-cau-long-yonex-power-cushion-65z3",
            sku: "YNX-SHB65Z3",
            brand_name: "Yonex",
            base_price: 2850000,
            sale_price: 2690000,
            thumbnail: "https://placehold.co/600x600/1e293b/f8fafc?text=Yonex+65Z3",
        },
        variant: {
            id: 7,
            sku: "YNX-SHB65Z3-41",
            variant_name: "Size 41 / Trắng Xanh",
            weight_grip: null,
            size: "41",
            color: "Trắng Xanh",
            price: 2690000,
            stock_quantity: 12,
        },
    },
    {
        id: 3,
        cart_id: 1,
        product_id: 6,
        product_variant_id: 9,
        quantity: 2,
        product: {
            id: 6,
            name: "Ống cầu lông Yonex Aerosensa 50 (12 quả)",
            slug: "ong-cau-long-yonex-aerosensa-50",
            sku: "YNX-AS50",
            brand_name: "Yonex",
            base_price: 890000,
            sale_price: null,
            thumbnail: "https://placehold.co/600x600/0f766e/ccfbf1?text=Yonex+AS-50",
        },
        variant: {
            id: 9,
            sku: "YNX-AS50-77",
            variant_name: "Tốc độ 77 (12 quả)",
            weight_grip: null,
            size: "77",
            color: "Trắng",
            price: 890000,
            stock_quantity: 50,
        },
    },
];
