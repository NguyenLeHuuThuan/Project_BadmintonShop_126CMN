import {
    getAdminOrderDetail,
    getAdminOrders,
    updateAdminOrderStatus,
} from "../api/Admin/adminOrderApi.js";
import { formatDateTime } from "./format.js";
import { orderLabels, paymentLabels } from "./orderModel.js";

export function extractApiError(err, fallback = "Đã có lỗi xảy ra.") {
    const errors = err?.response?.data?.errors;
    if (errors && typeof errors === "object") {
        const firstField = Object.values(errors)[0];
        if (Array.isArray(firstField) && firstField[0]) {
            return String(firstField[0]);
        }
    }
    return err?.response?.data?.message || err?.message || fallback;
}

export async function fetchAdminOrders(params = {}, signal) {
    const response = await getAdminOrders(params, signal);
    return response?.data ?? {
        orders: [],
        meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
        summary: { total_orders: 0, paid_revenue: 0, by_status: {} },
        handlers: [],
    };
}

export async function fetchAdminOrderDetail(orderId, signal) {
    const response = await getAdminOrderDetail(orderId, signal);
    return response?.data ?? null;
}

export async function updateAdminOrder(orderId, payload) {
    const response = await updateAdminOrderStatus(orderId, payload);
    return response?.data ?? null;
}

export async function bulkUpdateAdminOrders(orderIds, payload) {
    const updatedIds = [];
    const failed = [];

    for (const id of orderIds) {
        try {
            await updateAdminOrderStatus(id, payload);
            updatedIds.push(id);
        } catch (err) {
            failed.push({
                id,
                message: extractApiError(err, `Không thể cập nhật đơn #${id}.`),
            });
        }
    }

    return { updatedIds, failed };
}

export const quantity = (order) =>
    Number(
        order?.total_quantity ??
            (Array.isArray(order?.items)
                ? order.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
                : 0)
    );

export function exportOrders(rows) {
    const records = [
        [
            "Mã đơn",
            "Khách hàng",
            "Điện thoại",
            "Người xử lý",
            "Số lượng",
            "Tổng tiền (VND)",
            "Phương thức",
            "Thanh toán",
            "Trạng thái",
            "Mã vận đơn",
            "Ngày tạo",
        ],
        ...rows.map((o) => [
            o.order_code ?? "",
            o.shipping?.name || o.customer?.name || "",
            o.shipping?.phone || o.customer?.phone || "",
            o.handler?.name || "Chưa phân công",
            quantity(o),
            o.total_amount ?? 0,
            (o.payment_method || o.payment?.provider || "").toUpperCase(),
            paymentLabels[o.payment_status] || o.payment_status || "",
            orderLabels[o.order_status] || o.order_status || "",
            o.tracking_code || "",
            o.created_at ? formatDateTime(o.created_at) : "",
        ]),
    ];
    const cell = (value) => '"' + String(value ?? "").replaceAll('"', '""') + '"';
    const csv = records.map((row) => row.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "badmintonshop-don-hang.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
