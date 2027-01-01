import axiosClient from "./axiosClient";

function hasXsrfCookie() {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((cookie) => cookie.startsWith("XSRF-TOKEN="));
}

async function ensureCsrfCookie() {
  const baseUrl = String(axiosClient.defaults.baseURL || "http://localhost:8000/api").replace(
    /\/+$/,
    ""
  );
  await axiosClient.get(baseUrl.replace(/\/api$/, "") + "/sanctum/csrf-cookie", {
    withXSRFToken: false,
  });
}

async function mutateWithCsrf(requestFn) {
  if (!hasXsrfCookie()) {
    await ensureCsrfCookie();
  }

  try {
    const res = await requestFn();
    return res.data;
  } catch (error) {
    if (error?.response?.status !== 419) throw error;
    await ensureCsrfCookie();
    const res = await requestFn();
    return res.data;
  }
}

export const SELLER_ORDER_STATUS_LABELS = {
  pending: "Chờ xác nhận",
  confirmed: "Đang chuẩn bị",
  shipping: "Đang giao hàng",
  delivered: "Hoàn thành",
  cancelled: "Đã hủy",
};

export const SELLER_ORDER_STATUS_OPTIONS = [
  { value: "pending", label: "Chờ xác nhận" },
  { value: "confirmed", label: "Đang chuẩn bị" },
  { value: "shipping", label: "Đang giao hàng" },
  { value: "delivered", label: "Hoàn thành" },
  { value: "cancelled", label: "Đã hủy" },
];

export const SELLER_PAYMENT_STATUS_LABELS = {
  unpaid: "Chưa thanh toán",
  paid: "Đã thanh toán",
  failed: "Thanh toán lỗi",
  refunded: "Đã hoàn tiền",
};

export function extractOrderApiError(err, fallback = "Đã có lỗi xảy ra.") {
  const data = err?.response?.data;
  const rawErrors = data?.errors;
  if (rawErrors && typeof rawErrors === "object") {
    const first = Object.values(rawErrors)[0];
    if (Array.isArray(first) && first[0]) return String(first[0]);
  }
  return data?.message || err?.message || fallback;
}

// Giữ dữ liệu tạm cho phân hệ Đánh giá & Phản hồi (KAN-46 của thành viên khác)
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
  getOrders: async (params = {}, signal) => {
    const res = await axiosClient.get("/seller/orders", {
      params,
      signal,
      withXSRFToken: false,
    });
    return res.data;
  },

  /**
   * Lấy chi tiết đơn hàng của shop (GET /api/seller/orders/:id)
   */
  getOrderDetail: async (orderId, signal) => {
    const res = await axiosClient.get(`/seller/orders/${orderId}`, {
      signal,
      withXSRFToken: false,
    });
    return res.data;
  },

  /**
   * Cập nhật trạng thái xử lý đơn hàng (PATCH /api/seller/orders/:id/status)
   * Lưu ý phân quyền: Seller chỉ cập nhật trạng thái xử lý/giao hàng, không chỉnh sửa payment_status.
   */
  updateOrderStatus: (orderId, payload) =>
    mutateWithCsrf(() =>
      axiosClient.patch(`/seller/orders/${orderId}/status`, payload)
    ),

  /**
   * Lấy danh sách đánh giá sản phẩm của shop (tạm giữ cho KAN-46)
   */
  getReviews: () => {
    return Promise.resolve({
      success: true,
      data: MOCK_SELLER_REVIEWS,
    });
  },

  /**
   * Gửi phản hồi đánh giá (tạm giữ cho KAN-46)
   */
  replyReview: (reviewId, reply) => {
    return Promise.resolve({
      success: true,
      data: { id: reviewId, reply },
    });
  },
};

export default sellerOrderApi;
