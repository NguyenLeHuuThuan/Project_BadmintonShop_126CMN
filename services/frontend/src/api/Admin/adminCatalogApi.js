import apiClient from "./axiosClient";

// Sản phẩm: xem, tìm kiếm, lọc & ẩn/hiện
export const getAdminProducts = (params = {}) =>
  apiClient.get("/admin/products", { params });

export const updateAdminProductVisibility = (productId, isActive) =>
  apiClient.patch(`/admin/products/${productId}/visibility`, { is_active: isActive });

// Danh mục: CRUD
export const getAdminCategories = (params = {}) =>
  apiClient.get("/admin/categories", { params });

export const createAdminCategory = (payload) =>
  apiClient.post("/admin/categories", payload);

export const updateAdminCategory = (id, payload) =>
  apiClient.put(`/admin/categories/${id}`, payload);

export const deleteAdminCategory = (id) =>
  apiClient.delete(`/admin/categories/${id}`);

// Thương hiệu: CRUD
export const getAdminBrands = (params = {}) =>
  apiClient.get("/admin/brands", { params });

export const createAdminBrand = (payload) =>
  apiClient.post("/admin/brands", payload);

export const updateAdminBrand = (id, payload) =>
  apiClient.put(`/admin/brands/${id}`, payload);

export const deleteAdminBrand = (id) =>
  apiClient.delete(`/admin/brands/${id}`);