import axiosClient from "./axiosClient";

export const ORDER_STATUS_OPTIONS = [
  "Chờ xác nhận",
  "Đang chuẩn bị",
  "Đang giao hàng",
  "Hoàn thành",
];

export const MOCK_SELLER_ORDERS = [
  {
    id: "#SP882",
    customer: "Nguyễn Văn Minh",
    phone: "0909123456",
    addr: "268 Lý Thường Kiệt, Q.10, TP.HCM",
    date: "16/12/2026",
    total: 3990000,
    payStatus: "Đã thanh toán (Stripe)",
    status: "Chờ xác nhận",
    item: "Vợt Yonex Astrox 100ZZ (x1)",
  },
  {
    id: "#SP881",
    customer: "Trần Thị Lan",
    phone: "0912345678",
    addr: "120 Nguyễn Trãi, Q.1, TP.HCM",
    date: "15/12/2026",
    total: 2590000,
    payStatus: "Chưa thanh toán (COD)",
    status: "Đang chuẩn bị",
    item: "Giày Yonex Power Cushion (x1)",
  },
  {
    id: "#SP879",
    customer: "Phạm Quốc Bảo",
    phone: "0934567890",
    addr: "88 Cách Mạng Tháng 8, Q.3, TP.HCM",
    date: "15/12/2026",
    total: 3500000,
    payStatus: "Đã thanh toán (Stripe)",
    status: "Đang giao hàng",
    item: "Vợt Li-Ning Axforce 90 (x1)",
  },
  {
    id: "#SP880",
    customer: "Lê Hoàng Phúc",
    phone: "0987654321",
    addr: "45 Lê Lợi, Q.3, TP.HCM",
    date: "14/12/2026",
    total: 598000,
    payStatus: "Đã thanh toán (COD)",
    status: "Hoàn thành",
    item: "Quả cầu lông Yonex (x2)",
  },
];

export const MOCK_SELLER_REVIEWS = [
  {
    id: 1,
    customer: "Trần Hoàng Nam",
    product: "Vợt Yonex Astrox 100ZZ",
    stars: 5,
    text: "Vợt đầm tay, shop căng cước rất chuẩn.",
    date: "15/12/2026",
    reply: "",
  },
  {
    id: 2,
    customer: "Lê Minh Anh",
    product: "Giày Yonex Power Cushion",
    stars: 5,
    text: "Giày nhẹ, êm chân, giao hàng nhanh.",
    date: "12/12/2026",
    reply: "Cảm ơn bạn đã ủng hộ SportPro Store!",
  },
];

const sellerOrderApi = {
  /**
   * Lấy danh sách đơn hàng của shop (GET /api/seller/orders)
   */
  getOrders: (params = {}) => {
    // TODO: Kích hoạt khi Backend Laravel hoàn thiện endpoint /api/seller/orders
    // return axiosClient.get("/seller/orders", { params });
    void axiosClient;
    void params;
    return Promise.resolve({
      success: true,
      data: MOCK_SELLER_ORDERS,
    });
  },

  /**
   * Cập nhật trạng thái xử lý đơn hàng (PATCH /api/seller/orders/:id/status)
   * Lưu ý phân quyền: Seller chỉ cập nhật trạng thái xử lý/giao hàng, không chỉnh sửa payment_status.
   */
  updateOrderStatus: (orderId, status) => {
    // TODO: return axiosClient.patch(`/seller/orders/${encodeURIComponent(orderId)}/status`, { order_status: status });
    return Promise.resolve({
      success: true,
      data: { id: orderId, status },
    });
  },

  /**
   * Lấy danh sách đánh giá sản phẩm của shop (GET /api/seller/reviews)
   */
  getReviews: () => {
    // TODO: return axiosClient.get("/seller/reviews");
    return Promise.resolve({
      success: true,
      data: MOCK_SELLER_REVIEWS,
    });
  },

  /**
   * Gửi phản hồi đánh giá (POST /api/seller/reviews/:id/reply)
   */
  replyReview: (reviewId, reply) => {
    // TODO: return axiosClient.post(`/seller/reviews/${reviewId}/reply`, { reply });
    return Promise.resolve({
      success: true,
      data: { id: reviewId, reply },
    });
  },
};

export default sellerOrderApi;
