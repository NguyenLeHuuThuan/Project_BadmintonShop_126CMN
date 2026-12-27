import axiosClient from "./axiosClient";

export const SELLER_PRODUCT_CATEGORIES = [
  "Vợt cầu lông",
  "Giày cầu lông",
  "Quần áo cầu lông",
  "Quả cầu lông",
  "Túi vợt, balo",
  "Phụ kiện cầu lông",
];

export const SELLER_PRODUCT_BRANDS = ["Yonex", "Li-Ning", "Victor", "Mizuno"];

export const MOCK_SELLER_PRODUCTS = [
  {
    id: 1,
    sku: "SP-YNX-100ZZ",
    name: "Vợt Yonex Astrox 100ZZ",
    category: "Vợt cầu lông",
    brand: "Yonex",
    price: 3990000,
    promo_price: 3790000,
    stock: 18,
    sold: 42,
    visible: true,
    weight_size: "4U (83g) / G5",
    material: "HM Graphite + Namd",
    description:
      "Vợt tấn công cao cấp chính hãng SportPro Store, bảo hành theo tiêu chuẩn nhà sản xuất.",
    image: "/images/racket_yonex_astrox100zz.jpg",
  },
  {
    id: 2,
    sku: "SP-LIN-AX90",
    name: "Vợt Li-Ning Axforce 90",
    category: "Vợt cầu lông",
    brand: "Li-Ning",
    price: 3500000,
    promo_price: 3290000,
    stock: 12,
    sold: 29,
    visible: true,
    weight_size: "4U / G5",
    material: "TB Nano + M50 Carbon",
    description: "Vợt cầu lông Li-Ning dòng Axforce cân bằng thiên công.",
    image: "/images/racket_lining_axforce90.jpg",
  },
  {
    id: 3,
    sku: "SP-YNX-PC65",
    name: "Giày Yonex Power Cushion",
    category: "Giày cầu lông",
    brand: "Yonex",
    price: 2590000,
    promo_price: 2390000,
    stock: 14,
    sold: 35,
    visible: true,
    weight_size: "Size 40 - 43",
    material: "Synthetic Leather + Power Cushion+",
    description:
      "Giày cầu lông êm chân, bám sân tốt cho tập luyện và thi đấu.",
    image: "/images/shoe_yonex_powercushion.jpg",
  },
  {
    id: 4,
    sku: "SP-VIC-A970",
    name: "Giày Victor A970",
    category: "Giày cầu lông",
    brand: "Victor",
    price: 1890000,
    promo_price: 1750000,
    stock: 2,
    sold: 19,
    visible: true,
    weight_size: "Size 39 - 43",
    material: "Microfiber PU + V-Tough",
    description: "Giày cầu lông Victor chống lật cổ chân, độ bền cao.",
    image: "/images/shoe_victor_a970.jpg",
  },
  {
    id: 5,
    sku: "SP-LIN-AO01",
    name: "Áo cầu lông Lining",
    category: "Quần áo cầu lông",
    brand: "Li-Ning",
    price: 490000,
    promo_price: 450000,
    stock: 4,
    sold: 51,
    visible: true,
    weight_size: "Size M / L / XL",
    material: "Polyester thoáng khí AT DRY",
    description: "Áo thi đấu cầu lông co giãn, thấm hút mồ hôi nhanh.",
    image: "/images/jersey_lining_badminton.jpg",
  },
  {
    id: 6,
    sku: "SP-YNX-AS50",
    name: "Quả cầu lông Yonex",
    category: "Quả cầu lông",
    brand: "Yonex",
    price: 299000,
    promo_price: 280000,
    stock: 0,
    sold: 118,
    visible: false,
    weight_size: "Ống 12 quả (Tốc độ 77)",
    material: "Lông ngỗng tự nhiên + đế gỗ bần",
    description: "Cầu lông Yonex bay ổn định, đạt chuẩn thi đấu.",
    image: "/images/shuttlecock_yonex_tube.jpg",
  },
];

const sellerProductApi = {
  /**
   * Lấy danh sách sản phẩm của người bán (GET /api/seller/products)
   */
  getProducts: (params = {}) => {
    // TODO: Kích hoạt khi Backend Laravel hoàn thiện endpoint /api/seller/products
    // return axiosClient.get("/seller/products", { params });
    void axiosClient;
    void params;
    return Promise.resolve({
      success: true,
      data: MOCK_SELLER_PRODUCTS,
    });
  },

  /**
   * Tạo sản phẩm mới (POST /api/seller/products)
   */
  createProduct: (payload) => {
    // TODO: return axiosClient.post("/seller/products", payload);
    return Promise.resolve({
      success: true,
      message: "Đã lưu sản phẩm mới vào SportPro Store",
      data: { id: Date.now(), sold: 0, visible: true, ...payload },
    });
  },

  /**
   * Cập nhật sản phẩm (PUT /api/seller/products/:id)
   */
  updateProduct: (id, payload) => {
    // TODO: return axiosClient.put(`/seller/products/${id}`, payload);
    return Promise.resolve({
      success: true,
      message: "Đã cập nhật thông tin sản phẩm",
      data: { id, ...payload },
    });
  },

  /**
   * Đổi trạng thái hiển thị sản phẩm (PATCH /api/seller/products/:id/visibility)
   */
  toggleVisibility: (id, visible) => {
    // TODO: return axiosClient.patch(`/seller/products/${id}/visibility`, { visible });
    return Promise.resolve({
      success: true,
      data: { id, visible },
    });
  },

  /**
   * Xóa sản phẩm (DELETE /api/seller/products/:id)
   */
  deleteProduct: (id) => {
    // TODO: return axiosClient.delete(`/seller/products/${id}`);
    return Promise.resolve({
      success: true,
      data: { id },
    });
  },

  /**
   * Cập nhật nhanh tồn kho (PATCH /api/seller/products/:id/stock)
   */
  adjustStock: (id, stock) => {
    // TODO: return axiosClient.patch(`/seller/products/${id}/stock`, { stock_quantity: stock });
    return Promise.resolve({
      success: true,
      data: { id, stock },
    });
  },
};

export default sellerProductApi;
