import apiClient from "./axiosClient";

// Lấy danh sách khách hàng
export async function getCustomers(params = {}, signal) {
    const response = await apiClient.get("/admin/customers", {
        params,
        signal
    });

    return response.data.data;
}
// Lấy thông tin chi tiết khách hàng theo ID
export async function getCustomerById(id, signal) {
    const response = await apiClient.get(
        `/admin/customers/${id}`,
        {
            signal
        }
    );

    return response.data.data;
}
// Thêm khách hàng mới
export async function createCustomer(data) {
    const response = await apiClient.post(
        "/admin/customers",
        data
    );

    return response.data.data;
}