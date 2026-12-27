export const orderLabels = {
    PENDING: "Chờ xác nhận", CONFIRMED: "Đã xác nhận", PACKING: "Đang đóng gói",
    SHIPPING: "Đang giao", COMPLETED: "Hoàn thành", CANCELLED: "Đã hủy",
    RETURN_REQUESTED: "Yêu cầu hoàn trả", REFUNDED: "Đã hoàn tiền",
};
export const paymentLabels = { UNPAID: "Chưa thanh toán", PAID: "Đã thanh toán", REFUNDED: "Đã hoàn tiền", FAILED: "Thất bại" };
const transitions = {
    PENDING: ["CONFIRMED", "CANCELLED"], CONFIRMED: ["PACKING", "CANCELLED"],
    PACKING: ["SHIPPING", "CANCELLED"], SHIPPING: ["COMPLETED"], COMPLETED: ["RETURN_REQUESTED"],
    RETURN_REQUESTED: ["REFUNDED"], CANCELLED: ["REFUNDED"], REFUNDED: [],
};
export const nextStatuses = order => transitions[order.status].filter(status => status !== "REFUNDED" || order.payment_status === "PAID");
