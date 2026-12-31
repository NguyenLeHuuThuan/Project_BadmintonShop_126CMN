import apiClient from "./axiosClient";

// Lấy thống kê tổng quan Dashboard
export async function getDashboardSummary() {
    const response = await apiClient.get("/admin/dashboard/summary");

    return response.data.data;
}