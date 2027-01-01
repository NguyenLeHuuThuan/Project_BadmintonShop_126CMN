import axiosClient from "./axiosClient";

function hasXsrfCookie() {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((cookie) => cookie.startsWith("XSRF-TOKEN="));
}

async function ensureCsrfCookie() {
  const baseUrl = String(axiosClient.defaults.baseURL || "http://localhost:8000/api").replace(
    /\/+$/,
    ""
  );
  await axiosClient.get(baseUrl.replace(/\/api$/, "") + "/sanctum/csrf-cookie", {
    withXSRFToken: false,
  });
}

async function mutateWithCsrf(requestFn) {
  if (!hasXsrfCookie()) {
    await ensureCsrfCookie();
  }

  try {
    const res = await requestFn();
    return res.data;
  } catch (error) {
    if (error?.response?.status !== 419) throw error;
    await ensureCsrfCookie();
    const res = await requestFn();
    return res.data;
  }
}

export function extractProductApiError(err, fallback = "Đã có lỗi xảy ra.") {
  const data = err?.response?.data;
  const rawErrors = data?.errors;
  const fieldErrors = {};

  if (rawErrors && typeof rawErrors === "object") {
    for (const [key, messages] of Object.entries(rawErrors)) {
      if (Array.isArray(messages) && messages[0]) {
        fieldErrors[key] = String(messages[0]);
      } else if (typeof messages === "string" && messages.trim()) {
        fieldErrors[key] = messages.trim();
      }
    }
  }

  const firstFieldMessage = Object.values(fieldErrors)[0];
  return {
    message: firstFieldMessage || data?.message || err?.message || fallback,
    fieldErrors,
  };
}

const sellerProductApi = {
  getCatalogOptions: async (signal) => {
    const res = await axiosClient.get("/seller/catalog-options", {
      signal,
      withXSRFToken: false,
    });
    return res.data;
  },

  getProducts: async (params = {}, signal) => {
    const res = await axiosClient.get("/seller/products", {
      params,
      signal,
      withXSRFToken: false,
    });
    return res.data;
  },

  getProductDetail: async (id, signal) => {
    const res = await axiosClient.get(`/seller/products/${id}`, {
      signal,
      withXSRFToken: false,
    });
    return res.data;
  },

  createProduct: (payload) =>
    mutateWithCsrf(() => axiosClient.post("/seller/products", payload)),

  updateProduct: (id, payload) =>
    mutateWithCsrf(() => axiosClient.put(`/seller/products/${id}`, payload)),

  uploadThumbnail: (id, file) => {
    const formData = new FormData();
    formData.append("thumbnail", file);
    return mutateWithCsrf(() =>
      axiosClient.post(`/seller/products/${id}/thumbnail`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
    );
  },

  toggleVisibility: (id, visible) =>
    mutateWithCsrf(() =>
      axiosClient.patch(`/seller/products/${id}/visibility`, { visible })
    ),

  deleteProduct: (id) =>
    mutateWithCsrf(() => axiosClient.delete(`/seller/products/${id}`)),
};

export default sellerProductApi;
