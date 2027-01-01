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

export function extractInventoryApiError(err, fallback = "Không thể cập nhật tồn kho.") {
  const data = err?.response?.data;
  const rawErrors = data?.errors;
  if (rawErrors && typeof rawErrors === "object") {
    const first = Object.values(rawErrors)[0];
    if (Array.isArray(first) && first[0]) return String(first[0]);
  }
  return data?.message || err?.message || fallback;
}

const sellerInventoryApi = {
  getInventory: async (params = {}, signal) => {
    const res = await axiosClient.get("/seller/inventory", {
      params,
      signal,
      withXSRFToken: false,
    });
    return res.data;
  },

  adjustProductStock: (productId, payload) =>
    mutateWithCsrf(() =>
      axiosClient.patch(`/seller/inventory/products/${productId}/stock`, payload)
    ),

  adjustVariantStock: (variantId, payload) =>
    mutateWithCsrf(() =>
      axiosClient.patch(`/seller/inventory/variants/${variantId}/stock`, payload)
    ),
};

export default sellerInventoryApi;
