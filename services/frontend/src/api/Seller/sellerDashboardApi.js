import axiosClient from "./axiosClient";
import sellerProductApi from "./sellerProductApi";
import sellerOrderApi from "./sellerOrderApi";

export const DASHBOARD_PERIOD_OPTIONS = [
  { key: "6m", label: "6 tháng gần đây" },
  { key: "q4", label: "Quý 4 / 2026" },
  { key: "12m", label: "Cả năm 2026" },
];

const SERIES_BY_PERIOD = {
  "6m": {
    totalRevenue: 284500000,
    revenueGrowth: "+14% tháng này",
    totalOrdersHistorical: 128,
    storeRating: 4.8,
    totalReviewsCount: 92,
    monthly: [
      { month: "T7", revenueMillion: 26.5, orders: 14 },
      { month: "T8", revenueMillion: 34.2, orders: 18 },
      { month: "T9", revenueMillion: 38.0, orders: 17 },
      { month: "T10", revenueMillion: 51.4, orders: 24 },
      { month: "T11", revenueMillion: 62.8, orders: 26 },
      { month: "T12", revenueMillion: 71.6, orders: 29 },
    ],
  },
  q4: {
    totalRevenue: 185800000,
    revenueGrowth: "+18% so với Q3",
    totalOrdersHistorical: 79,
    storeRating: 4.8,
    totalReviewsCount: 54,
    monthly: [
      { month: "T10", revenueMillion: 51.4, orders: 24 },
      { month: "T11", revenueMillion: 62.8, orders: 26 },
      { month: "T12", revenueMillion: 71.6, orders: 29 },
    ],
  },
  "12m": {
    totalRevenue: 492300000,
    revenueGrowth: "+22% so với 2025",
    totalOrdersHistorical: 214,
    storeRating: 4.8,
    totalReviewsCount: 148,
    monthly: [
      { month: "T1", revenueMillion: 24.0, orders: 11 },
      { month: "T2", revenueMillion: 21.5, orders: 10 },
      { month: "T3", revenueMillion: 31.8, orders: 14 },
      { month: "T4", revenueMillion: 39.2, orders: 16 },
      { month: "T5", revenueMillion: 44.1, orders: 17 },
      { month: "T6", revenueMillion: 47.2, orders: 18 },
      { month: "T7", revenueMillion: 26.5, orders: 14 },
      { month: "T8", revenueMillion: 34.2, orders: 18 },
      { month: "T9", revenueMillion: 38.0, orders: 17 },
      { month: "T10", revenueMillion: 51.4, orders: 24 },
      { month: "T11", revenueMillion: 62.8, orders: 26 },
      { month: "T12", revenueMillion: 71.6, orders: 29 },
    ],
  },
};

const sellerDashboardApi = {
  /**
   * Tổng hợp dữ liệu Dashboard cửa hàng từ các module Sản phẩm & Đơn hàng.
   * TODO: Khi Backend Laravel hoàn thiện GET /api/seller/dashboard?period=6m thì gọi axiosClient.
   */
  getOverview: async (period = "6m") => {
    void axiosClient;
    // TODO: return axiosClient.get("/seller/dashboard", { params: { period } });

    const [productsRes, ordersRes, reviewsRes] = await Promise.all([
      sellerProductApi.getProducts(),
      sellerOrderApi.getOrders(),
      sellerOrderApi.getReviews(),
    ]);

    const products = productsRes?.data || [];
    const orders = ordersRes?.data || [];
    const reviews = reviewsRes?.data || [];

    const periodData = SERIES_BY_PERIOD[period] || SERIES_BY_PERIOD["6m"];

    const activeProducts = products.filter((p) => p.visible);
    const lowStockProducts = [...products]
      .filter((p) => p.stock <= 5)
      .sort((a, b) => a.stock - b.stock);
    const topSellingProducts = [...products]
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 4);

    const pendingOrders = orders.filter((o) => o.status === "Chờ xác nhận");
    const activeProcessingCount = orders.filter(
      (o) => o.status !== "Hoàn thành"
    ).length;

    const avgReviewFromList =
      reviews.length > 0
        ? Number(
            (
              reviews.reduce((sum, r) => sum + (r.stars || 0), 0) /
              reviews.length
            ).toFixed(1)
          )
        : periodData.storeRating;

    return {
      success: true,
      data: {
        period,
        kpis: {
          totalRevenue: periodData.totalRevenue,
          revenueGrowth: periodData.revenueGrowth,
          totalOrders: periodData.totalOrdersHistorical,
          pendingConfirmCount: pendingOrders.length,
          activeProcessingCount,
          activeProductsCount: activeProducts.length,
          totalProductsCount: products.length,
          lowStockCount: lowStockProducts.length,
          storeRating: periodData.storeRating,
          latestSampleRating: avgReviewFromList,
          totalReviewsCount: periodData.totalReviewsCount,
        },
        monthlySeries: periodData.monthly,
        recentOrders: orders.slice(0, 5),
        lowStockProducts,
        topSellingProducts,
      },
    };
  },
};

export default sellerDashboardApi;
