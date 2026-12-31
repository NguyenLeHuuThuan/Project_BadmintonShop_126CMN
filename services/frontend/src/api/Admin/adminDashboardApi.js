import apiClient from "./axiosClient";

// Lấy thống kê tổng quan Dashboard
export async function getDashboardSummary() {
    const response = await apiClient.get("/admin/dashboard/summary");

    return response.data.data;
}
// Lấy thống kê doanh thu theo tháng trong năm
export async function getMonthlyRevenue(year) {
    const response = await apiClient.get("/admin/dashboard/monthly-revenue", {
        params: { year }
    });

    return response.data.data;
}
// Lấy thống kê số lượng đơn hàng theo tháng trong năm
export async function getMonthlyOrders(year) {
    const response = await apiClient.get("/admin/dashboard/monthly-orders", {
        params: { year }
    });

    return response.data.data;
}
// Lấy thống kê trạng thái đơn hàng
export async function getOrderStatus() {
    const response = await apiClient.get("/admin/dashboard/order-status");

    return response.data.data;
}
// Lấy danh sách sản phẩm nổi bật
export async function getFeaturedProducts(limit = 5) {
    const response = await apiClient.get("/home/featured-products", {
        params: { limit }
    });

    return response.data.data;
}