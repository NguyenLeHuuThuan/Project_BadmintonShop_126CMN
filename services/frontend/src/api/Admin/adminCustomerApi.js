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
// Cập nhật thông tin khách hàng
export async function updateCustomer(id, data) {
    const response = await apiClient.put(
        `/admin/customers/${id}`,
        data
    );

    return response.data.data;
}
// Khóa hoặc mở khóa tài khoản khách hàng
export async function updateCustomerStatus(id, status) {
    const response = await apiClient.patch(
        `/admin/customers/${id}/status`,
        { status }
    );

    return response.data.data;
}
// Xóa mềm tài khoản khách hàng
export async function deleteCustomer(id) {
    const response = await apiClient.delete(
        `/admin/customers/${id}`
    );

    return response.data;
}