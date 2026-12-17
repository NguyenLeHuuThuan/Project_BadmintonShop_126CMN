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