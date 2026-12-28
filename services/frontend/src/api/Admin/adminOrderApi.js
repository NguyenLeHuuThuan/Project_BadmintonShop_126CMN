import axios from "axios";

const apiUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000/api").replace(/\/+$/, "");

const http = axios.create({
    baseURL: apiUrl,
    headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
    },
    withCredentials: true,
    withXSRFToken: true,
});

http.interceptors.request.use((config) => {
    const token = localStorage.getItem("auth_token");
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

async function ensureCsrfCookie() {
    await http.get(apiUrl.replace(/\/api$/, "") + "/sanctum/csrf-cookie", {
        withXSRFToken: false,
    });
}

async function patchWithCsrf(url, payload) {
    if (!document.cookie.split("; ").some((cookie) => cookie.startsWith("XSRF-TOKEN="))) {
        await ensureCsrfCookie();
    }

    try {
        const { data } = await http.patch(url, payload);
        return data;
    } catch (error) {
        if (error.response?.status !== 419) throw error;
        await ensureCsrfCookie();
        const { data } = await http.patch(url, payload);
        return data;
    }
}

export const ADMIN_ORDER_STATUSES = [
    "pending",
    "confirmed",
    "shipping",
    "delivered",
    "cancelled",
];

export const ADMIN_ORDER_STATUS_LABELS = {
    pending: "Chờ xác nhận",
    confirmed: "Đã xác nhận",
    shipping: "Đang giao hàng",
    delivered: "Hoàn thành",
    cancelled: "Đã hủy",
};

export const ADMIN_PAYMENT_STATUSES = [
    "unpaid",
    "paid",
    "failed",
    "refunded",
];

export const ADMIN_PAYMENT_STATUS_LABELS = {
    unpaid: "Chưa thanh toán",
    paid: "Đã thanh toán",
    failed: "Thanh toán thất bại",
    refunded: "Đã hoàn tiền",
};

export async function getAdminOrders(params = {}, signal) {
    const { data } = await http.get("/admin/orders", {
        params,
        signal,
        withXSRFToken: false,
    });
    return data;
}

export async function getAdminOrderDetail(orderId, signal) {
    const { data } = await http.get(`/admin/orders/${orderId}`, {
        signal,
        withXSRFToken: false,
    });
    return data;
}

export async function updateAdminOrderStatus(orderId, payload) {
    return patchWithCsrf(`/admin/orders/${orderId}/status`, payload);
}

const adminOrderApi = {
    getAdminOrders,
    getAdminOrderDetail,
    updateAdminOrderStatus,
};

export default adminOrderApi;
