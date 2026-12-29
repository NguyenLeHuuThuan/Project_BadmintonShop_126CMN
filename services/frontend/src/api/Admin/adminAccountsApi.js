import axiosClient from "./axiosClient";

// Người bán (CRUD)
export const getAdminSellers = () => axiosClient.get("/admin/sellers");
export const getAdminSeller = (id) => axiosClient.get(`/admin/sellers/${id}`);
export const createAdminSeller = (payload) => axiosClient.post("/admin/sellers", payload);
export const updateAdminSeller = (id, payload) => axiosClient.put(`/admin/sellers/${id}`, payload);
export const updateAdminSellerStatus = (id, status) =>
    axiosClient.patch(`/admin/sellers/${id}`, { status });
export const deleteAdminSeller = (id) => axiosClient.delete(`/admin/sellers/${id}`);

// Duyệt đăng ký người bán
export const getAdminSellerRegistrations = () =>
    axiosClient.get("/admin/seller-registrations");
export const getAdminSellerRegistration = (id) =>
    axiosClient.get(`/admin/seller-registrations/${id}`);
export const approveAdminSellerRegistration = (id) =>
    axiosClient.patch(`/admin/seller-registrations/${id}/approve`);
export const rejectAdminSellerRegistration = (id, rejectionReason) =>
    axiosClient.patch(`/admin/seller-registrations/${id}/reject`, {
        rejection_reason: rejectionReason,
    });

// Cửa hàng (Xem, cập nhật trạng thái)
export const getAdminStores = () => axiosClient.get("/admin/stores");
export const getAdminStore = (id) => axiosClient.get(`/admin/stores/${id}`);
export const updateAdminStoreStatus = (id, status) =>
    axiosClient.patch(`/admin/stores/${id}/status`, { status });