export const orderLabels = {
    pending: "Chờ xác nhận",
    confirmed: "Đã xác nhận",
    shipping: "Đang giao hàng",
    delivered: "Hoàn thành",
    cancelled: "Đã hủy",
};

export const paymentLabels = {
    unpaid: "Chưa thanh toán",
    paid: "Đã thanh toán",
    failed: "Thanh toán thất bại",
    refunded: "Đã hoàn tiền",
};

export const paymentMethodLabels = {
    cod: "COD",
    stripe: "Stripe",
};

const transitions = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["shipping", "cancelled"],
    shipping: ["delivered", "cancelled"],
    delivered: [],
    cancelled: [],
};

export const nextStatuses = (order) =>
    Array.isArray(order?.allowed_next_statuses)
        ? order.allowed_next_statuses
        : (transitions[order?.order_status] ?? []);
