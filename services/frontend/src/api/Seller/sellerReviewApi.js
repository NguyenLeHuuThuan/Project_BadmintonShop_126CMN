import axiosClient from "./axiosClient";

// KAN-94 - API quản lý đánh giá Seller

const csrfUrl =
  axiosClient.defaults.baseURL
    .replace(/\/+$/, "")
    .replace(/\/api$/, "") +
  "/sanctum/csrf-cookie";

async function submitReply(method, id, reply) {
  const csrf = () =>
    axiosClient.get(csrfUrl, {
      withXSRFToken: false,
    });

  const submit = () =>
    axiosClient.request({
      method,
      url: `/seller/reviews/${id}/reply`,
      data: { reply },
      withXSRFToken: true,
    });

  const hasCsrf = document.cookie
    .split("; ")
    .some((cookie) => cookie.startsWith("XSRF-TOKEN="));

  if (!hasCsrf) {
    await csrf();
  }

  try {
    const res = await submit();
    return res.data;
  } catch (error) {
    // Làm mới CSRF Token nếu phiên hết hạn token
    if (error.response?.status !== 419) {
      throw error;
    }

    await csrf();

    const res = await submit();
    return res.data;
  }
}

const sellerReviewApi = {
  // Danh sách, tìm kiếm, lọc, sắp xếp và phân trang
  getReviews: async (params = {}, signal) => {
    const res = await axiosClient.get("/seller/reviews", {
      params,
      signal,
    });

    return res.data;
  },

  // Thống kê đánh giá
  getStatistics: async (signal) => {
    const res = await axiosClient.get("/seller/reviews/stats", {
      signal,
    });

    return res.data;
  },

  // Gửi phản hồi mới
  createReply: async (id, reply) => {
    return submitReply("post", id, reply);
  },

  // Chỉnh sửa phản hồi
  updateReply: async (id, reply) => {
    return submitReply("patch", id, reply);
  },
};

export default sellerReviewApi;