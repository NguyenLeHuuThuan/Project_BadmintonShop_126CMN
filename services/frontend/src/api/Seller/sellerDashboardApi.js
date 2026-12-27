import axiosClient from "./axiosClient";

export const DASHBOARD_PERIOD_OPTIONS = [
  { key: "6m", label: "6 tháng gần đây" },
  { key: "q4", label: "Quý hiện tại" },
  { key: "12m", label: "Cả năm nay" },
  { key: "30d", label: "30 ngày qua" },
];

const sellerDashboardApi = {
  /**
   * Tổng hợp toàn bộ dữ liệu Dashboard Seller (GET /api/seller/dashboard)
   */
  getOverview: async (period = "6m", extraParams = {}) => {
    const res = await axiosClient.get("/seller/dashboard", {
      params: { period, ...extraParams },
    });
    return res.data;
  },

  /**
   * Thống kê tổng doanh thu, số đơn hàng, số sản phẩm (GET /api/seller/dashboard/summary)
   */
  getSummary: async (period = "6m") => {
    const res = await axiosClient.get("/seller/dashboard/summary", {
      params: { period },
    });
    return res.data;
  },

  /**
   * Danh sách sản phẩm sắp hết hàng (GET /api/seller/dashboard/low-stock)
   */
  getLowStock: async (params = {}) => {
    const res = await axiosClient.get("/seller/dashboard/low-stock", { params });
    return res.data;
  },

  /**
   * Dữ liệu biểu đồ doanh thu theo thời gian (GET /api/seller/dashboard/revenue-chart)
   */
  getRevenueChart: async (period = "6m") => {
    const res = await axiosClient.get("/seller/dashboard/revenue-chart", {
      params: { period },
    });
    return res.data;
  },

  /**
   * Danh sách đơn hàng gần đây (GET /api/seller/dashboard/recent-orders)
   */
  getRecentOrders: async (limit = 5) => {
    const res = await axiosClient.get("/seller/dashboard/recent-orders", {
      params: { limit },
    });
    return res.data;
  },

  /**
   * Danh sách sản phẩm bán chạy (GET /api/seller/dashboard/top-products)
   */
  getTopProducts: async (limit = 4) => {
    const res = await axiosClient.get("/seller/dashboard/top-products", {
      params: { limit },
    });
    return res.data;
  },
};

export default sellerDashboardApi;
