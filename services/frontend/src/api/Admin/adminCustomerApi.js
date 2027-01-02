import apiClient from "./axiosClient";

// Lấy danh sách khách hàng
export async function getCustomers(params = {}, signal) {
    const response = await apiClient.get("/admin/customers", {
        params,
        signal
    });

    return response.data.data;
}