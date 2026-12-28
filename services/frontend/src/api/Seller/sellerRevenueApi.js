import axiosClient from "./axiosClient";

export const REVENUE_PERIOD_OPTIONS = [
  { key: "today", label: "Hôm nay" },
  { key: "7d", label: "7 ngày qua" },
  { key: "30d", label: "30 ngày qua" },
  { key: "this_month", label: "Tháng này" },
  { key: "this_year", label: "Năm nay" },
  { key: "all", label: "Toàn thời gian" },
  { key: "custom", label: "Tùy chỉnh" },
];

export const REVENUE_GROUP_BY_OPTIONS = [
  { key: "day", label: "Theo ngày" },
  { key: "month", label: "Theo tháng" },
  { key: "year", label: "Theo năm" },
];

export const PAYMENT_STATUS_META = {
  succeeded: {
    label: "Thành công",
    badgeClass: "bg-seller-primary-container text-seller-on-primary-container",
  },
  pending: {
    label: "Đang xử lý",
    badgeClass: "bg-seller-warning-container text-seller-on-warning-container",
  },
  failed: {
    label: "Thất bại",
    badgeClass: "bg-seller-error-container text-seller-on-error-container",
  },
  refunded: {
    label: "Đã hoàn tiền",
    badgeClass: "bg-seller-secondary-container text-seller-secondary",
  },
};

export const PAYMENT_PROVIDER_META = {
  stripe: { label: "Stripe" },
  cod: { label: "COD" },
};

export const ORDER_STATUS_META = {
  pending: { label: "Chờ xác nhận" },
  confirmed: { label: "Đã xác nhận" },
  shipping: { label: "Đang giao hàng" },
  delivered: { label: "Đã giao hàng" },
  cancelled: { label: "Đã hủy" },
};

export function toIsoDateLocal(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDateRangeForPeriod(period, customStart, customEnd) {
  const now = new Date();
  const todayIso = toIsoDateLocal(now);

  if (period === "today") {
    return { start: todayIso, end: todayIso };
  }
  if (period === "7d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { start: toIsoDateLocal(start), end: todayIso };
  }
  if (period === "30d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    return { start: toIsoDateLocal(start), end: todayIso };
  }
  if (period === "this_month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start: toIsoDateLocal(start), end: todayIso };
  }
  if (period === "this_year") {
    const start = new Date(now.getFullYear(), 0, 1);
    const end = new Date(now.getFullYear(), 11, 31);
    return { start: toIsoDateLocal(start), end: toIsoDateLocal(end) };
  }
  if (period === "all") {
    return { start: null, end: null };
  }
  const monthStart = toIsoDateLocal(
    new Date(now.getFullYear(), now.getMonth(), 1)
  );
  return {
    start: customStart || monthStart,
    end: customEnd || todayIso,
  };
}

export function formatDateVN(isoDateOrTimestamp) {
  if (!isoDateOrTimestamp) return "—";
  const str = String(isoDateOrTimestamp);
  if (/^\d{4}$/.test(str)) {
    return `Năm ${str}`;
  }
  if (/^\d{4}-\d{2}$/.test(str)) {
    const [y, m] = str.split("-");
    return `Tháng ${m}/${y}`;
  }
  const [datePart, timePart] = str.split(" ");
  const [y, m, d] = datePart.split("-");
  if (!y || !m || !d) return str;
  return timePart ? `${d}/${m}/${y} ${timePart.slice(0, 5)}` : `${d}/${m}/${y}`;
}

const sellerRevenueApi = {
  /**
   * Tổng hợp thống kê + lịch sử doanh thu (GET /api/seller/revenue)
   */
  getOverview: async (params = {}) => {
    const res = await axiosClient.get("/seller/revenue", { params });
    return res.data;
  },

  /**
   * Thống kê doanh thu ngày/tháng/năm & giao dịch + số tiền thực nhận (GET /api/seller/revenue/statistics)
   */
  getStatistics: async (params = {}) => {
    const res = await axiosClient.get("/seller/revenue/statistics", { params });
    return res.data;
  },

  /**
   * Lịch sử doanh thu / giao dịch có lọc & phân trang (GET /api/seller/revenue/history)
   */
  getHistory: async (params = {}) => {
    const res = await axiosClient.get("/seller/revenue/history", { params });
    return res.data;
  },

  /**
   * Chi tiết một giao dịch thanh toán (GET /api/seller/revenue/transactions/:id)
   */
  getTransactionDetail: async (id) => {
    const res = await axiosClient.get(`/seller/revenue/transactions/${id}`);
    return res.data;
  },
};

export default sellerRevenueApi;
