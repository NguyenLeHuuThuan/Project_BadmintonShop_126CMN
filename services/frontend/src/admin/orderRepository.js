import { formatDateTime } from "./format.js";
import { orderLabels, paymentLabels } from "./orderModel.js";

export { listOrders, stores, updateOrders } from "./mockOrderRepository.js";

export function exportOrders(rows) {
    const records = [["Mã đơn", "Khách hàng", "Điện thoại", "Cửa hàng", "Số lượng", "Tổng tiền (VND)", "Phương thức", "Thanh toán", "Trạng thái", "Ngày tạo"],
        ...rows.map(o => [o.order_code, o.customer.name, o.customer.phone, o.store.name, quantity(o), o.total_amount,
            o.payment.provider, paymentLabels[o.payment_status], orderLabels[o.status], formatDateTime(o.created_at)])];
    const cell = value => '"' + String(value).replaceAll('"', '""') + '"';
    const csv = records.map(row => row.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], {type: "text/csv;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "badmintonshop-don-hang.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const quantity = order => order.items.reduce((sum, item) => sum + item.quantity, 0);
