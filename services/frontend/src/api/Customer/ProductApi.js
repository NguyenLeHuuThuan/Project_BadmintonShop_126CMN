import axiosClient from "./axiosClient";

// Dữ liệu mẫu bám sát giao diện để test UI (sẽ xóa khi Backend Laravel trả API thật)
export const MOCK_PRODUCTS = [
    {
        id: 1,
        name: "Quả cầu lông Yonex",
        brand: "YONEX",
        category: "shuttlecock",
        price: 299000,
        original_price: 340000,
        discount_percent: 12,
        rating: 4.9,
        review_count: 210,
        in_stock: true,
        is_favorite: false,
        image: "https://placehold.co/400x400/e5e7eb/1e293b?text=Qua+Cau+Yonex",
    },
    {
        id: 2,
        name: "Quấn cán & Cước Yonex",
        brand: "YONEX",
        category: "accessory",
        price: 150000,
        original_price: 180000,
        discount_percent: 17,
        rating: 4.7,
        review_count: 115,
        in_stock: true,
        is_favorite: false,
        image: "https://placehold.co/400x400/e5e7eb/1e293b?text=Quan+Can+Yonex",
    },
    {
        id: 3,
        name: "Vợt Yonex Astrox 100ZZ",
        brand: "YONEX",
        category: "racket",
        price: 3990000,
        original_price: 4590000,
        discount_percent: 13,
        rating: 4.9,
        review_count: 128,
        in_stock: true,
        is_favorite: true,
        image: "https://placehold.co/400x400/e5e7eb/1e293b?text=Yonex+Astrox+100ZZ",
    },
    {
        id: 4,
        name: "Giày Yonex Power Cushion",
        brand: "YONEX",
        category: "shoes",
        price: 2590000,
        original_price: 2890000,
        discount_percent: 10,
        rating: 4.9,
        review_count: 94,
        in_stock: true,
        is_favorite: true,
        image: "https://placehold.co/400x400/e5e7eb/1e293b?text=Giay+Yonex+PC",
    },
    {
        id: 5,
        name: "Vợt Lining Axforce 90",
        brand: "LINING",
        category: "racket",
        price: 3500000,
        original_price: 3950000,
        discount_percent: 11,
        rating: 4.8,
        review_count: 86,
        in_stock: true,
        is_favorite: false,
        image: "https://placehold.co/400x400/e5e7eb/1e293b?text=Lining+Axforce+90",
    },
    {
        id: 6,
        name: "Giày Victor A970",
        brand: "VICTOR",
        category: "shoes",
        price: 1890000,
        original_price: 2150000,
        discount_percent: 12,
        rating: 4.7,
        review_count: 64,
        in_stock: true,
        is_favorite: false,
        image: "https://placehold.co/400x400/e5e7eb/1e293b?text=Giay+Victor+A970",
    },
];

// dữ liệu mẫu dùng cho chi tiét sản phẩm customer
export const MOCK_PRODUCT_DETAIL = {
    id: 1,
    brand: "YONEX",
    name: "Vợt Yonex Astrox 100ZZ",
    inStock: true,
    rating: 4.9,
    reviewCount: 128,
    price: 3990000,
    originalPrice: 4590000,
    discount: 13,
    images: [
        "https://via.placeholder.com/600x600?text=Astrox+100ZZ+1",
        "https://via.placeholder.com/600x600?text=Astrox+100ZZ+2",
        "https://via.placeholder.com/600x600?text=Bag+Yonex",
        "https://via.placeholder.com/600x600?text=Grip+Yonex",
    ],
    weights: ["4U G5 (83g)", "3U G5 (88g)"],
    colors: ["Đỏ Navy (Kurenai)", "Xanh Đen (Dark Navy)"],
    description: [
        "Yonex Astrox 100ZZ là cây vợt tấn công đỉnh cao được thiết kế cho những pha đập cầu uy lực và tốc độ vung vợt nhanh. Công nghệ trục vợt Hyper Slim Shaft kết hợp cùng vật liệu Namd giúp tăng khả năng phục hồi tức thì sau mỗi cú đánh.",
        "Sản phẩm phù hợp với người chơi trình độ trung bình khá trở lên, vận động viên đánh đơn hoặc đánh đôi chuyên vị trí cầu sau.",
    ],
    specs: [
        { label: "Độ cứng thân vợt", value: "Siêu cứng (Extra Stiff)" },
        { label: "Điểm cân bằng", value: "Nặng đầu (302 mm)" },
        { label: "Trọng lượng", value: "4U (83g) / 3U (88g)" },
        { label: "Mức căng tối đa", value: "12.5 kg (28 lbs)" },
        { label: "Xuất xứ", value: "Nhật Bản" },
    ],
    reviews: [
        {
            id: 1,
            author: "Trần Hoàng Nam",
            date: "12/12/2026",
            rating: 5,
            content: "Vợt đầm tay, smash rất cắm và thoát cầu. Shop căng sẵn cước BG65 Ti chuẩn 11kg, giao hàng nhanh.",
        },
        {
            id: 2,
            author: "Lê Minh Anh",
            date: "08/12/2026",
            rating: 5,
            content: "Hàng chính hãng đầy đủ tem Sunrise, màu Đỏ Navy bên ngoài rất đẹp và sắc nét.",
        },
    ],
    relatedProducts: [
        { id: 2, name: "Vợt Lining Axforce 90", price: 3500000, image: "https://via.placeholder.com/300x300?text=Axforce+90" },
        { id: 3, name: "Giày Yonex Power Cushion", price: 2590000, image: "https://via.placeholder.com/300x300?text=Power+Cushion" },
        { id: 4, name: "Túi cầu lông Yonex", price: 1200000, image: "https://via.placeholder.com/300x300?text=Yonex+Bag" },
        { id: 5, name: "Quấn cán & Cước Yonex", price: 150000, image: "https://via.placeholder.com/300x300?text=Grip" },
    ],
};

export const MOCK_CATEGORIES = [
    { id: "all", label: "Tất cả sản phẩm" },
    { id: "racket", label: "Vợt cầu lông" },
    { id: "shoes", label: "Giày cầu lông" },
    { id: "clothing", label: "Quần áo cầu lông" },
    { id: "bag", label: "Túi vợt, balo" },
    { id: "shuttlecock", label: "Quả cầu lông" },
    { id: "accessory", label: "Phụ kiện cầu lông" },
];

export const MOCK_BRANDS = ["Yonex", "Lining", "Victor", "Mizuno"];

const productApi = {
    /**
     * Lấy danh sách sản phẩm từ Laravel API (GET /api/products)
     * @param {Object} params - { category, brand, price_range, sort, page, search }
     */
    getProducts: (params = {}) => {
        // TODO: Bỏ comment dòng dưới khi API Laravel đã hoàn thiện
        // return axiosClient.get("/products", { params });

        return Promise.resolve({
            data: MOCK_PRODUCTS,
            total: 8,
            current_page: 1,
            last_page: 2,
        });
    },
};

export default productApi;