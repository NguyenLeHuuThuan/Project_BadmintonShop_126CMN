import axiosClient from "./axiosClient";

export const MOCK_CATEGORIES = [
    { id: "all", name: "Tất cả sản phẩm", slug: "all" },
    { id: "vot-cau-long", name: "Vợt cầu lông", slug: "vot-cau-long" },
    { id: "giay-cau-long", name: "Giày cầu lông", slug: "giay-cau-long" },
    { id: "qua-cau-long", name: "Quả cầu lông", slug: "qua-cau-long" },
    { id: "bao-vot-balo", name: "Bao vợt & Balo", slug: "bao-vot-balo" },
    { id: "phu-kien-cau-long", name: "Phụ kiện cầu lông", slug: "phu-kien-cau-long" },
];

export const MOCK_BRANDS = [
    { id: "yonex", name: "Yonex", slug: "yonex" },
    { id: "victor", name: "Victor", slug: "victor" },
    { id: "li-ning", name: "Li-Ning", slug: "li-ning" },
    { id: "mizuno", name: "Mizuno", slug: "mizuno" },
];

const productApi = {
    /**
     * Gọi API GET /api/products để lấy danh sách sản phẩm kèm lọc, tìm kiếm và phân trang.
     * @param {Object} params - { category, brand, price_range, min_rating, in_stock, sort, page, per_page, search }
     * @param {AbortSignal} signal - Tín hiệu hủy request khi component unmount hoặc đổi filter.
     */
    getProducts: async (params = {}, signal) => {
        const cleanParams = Object.fromEntries(
            Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
        );
        const response = await axiosClient.get("/products", {
            params: cleanParams,
            signal,
        });
        return response.data?.data;
    },

    /**
     * Gọi API GET /api/products/{id} để lấy thông tin chi tiết một sản phẩm.
     * @param {string|number} id - ID hoặc slug sản phẩm.
     * @param {AbortSignal} signal - Tín hiệu hủy request.
     */
    getProductDetail: async (id, signal) => {
        const response = await axiosClient.get(`/products/${id}`, { signal });
        return response.data?.data;
    },
};

export default productApi;
