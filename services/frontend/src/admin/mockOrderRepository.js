import { nextStatuses } from "./orderModel.js";

export const stores = [{ id: 1, name: "BadmintonShop" }];

const customers = ["Nguyễn Minh Anh", "Trần Quốc Bảo", "Lê Hoàng Nam", "Phạm Thu Hà", "Võ Anh Thư", "Đặng Gia Huy", "Đỗ Minh Khôi", "Ngô Bảo Trâm"]
    .map((name, i) => ({ id: i + 1, name, phone: "09020100" + String(21 + i), email: "khach" + (i + 1) + "@example.test" }));
const catalog = [
    ["Vợt Yonex Astrox 77 Play", "4U · Xanh navy", "AX77-4U", 1290000],
    ["Ống cầu lông Vina Star", "12 quả · Tốc độ 77", "VS-77", 235000],
    ["Giày Victor A170", "Trắng · Size 41", "VA170-41", 920000],
    ["Quấn cán vợt Yonex AC102", "Trắng · 3 cuộn", "AC102-W", 95000],
    ["Túi vợt Li-Ning", "Đen · 2 ngăn", "LN-B02", 540000],
];
const paths = {
    PENDING: ["PENDING"], CONFIRMED: ["PENDING", "CONFIRMED"], PACKING: ["PENDING", "CONFIRMED", "PACKING"],
    SHIPPING: ["PENDING", "CONFIRMED", "PACKING", "SHIPPING"],
    COMPLETED: ["PENDING", "CONFIRMED", "PACKING", "SHIPPING", "COMPLETED"],
    CANCELLED: ["PENDING", "CANCELLED"],
};
paths.RETURN_REQUESTED = [...paths.COMPLETED, "RETURN_REQUESTED"];
paths.REFUNDED = [...paths.RETURN_REQUESTED, "REFUNDED"];
const seedStatuses = ["PENDING", "SHIPPING", "CONFIRMED", "COMPLETED", "PENDING", "PACKING", "CANCELLED", "COMPLETED", "RETURN_REQUESTED", "REFUNDED"];
function createOrder(i) {
    const id = 5240 - i;
    const created = Date.now() - (i * 11 + 8) * 3600000;
    const status = seedStatuses[i % seedStatuses.length];
    const customer = customers[i % customers.length];
    const items = Array.from({ length: 1 + i % 2 }, (_, j) => {
        const product = (i + j) % catalog.length;
        const [product_name, variant, variant_sku, unit_price] = catalog[product];
        const quantity = 1 + (i + j) % 3;
        return { id: id * 10 + j, order_id: id, product_id: product + 1, product_name, variant, variant_sku, quantity, unit_price, total_price: quantity * unit_price };
    });
    const subtotal = items.reduce((sum, item) => sum + item.total_price, 0);
    const shipping_fee = subtotal >= 1000000 ? 0 : 30000;
    const discount_amount = i % 4 === 0 ? 50000 : 0;
    const total_amount = subtotal + shipping_fee - discount_amount;
    const provider = i % 3 === 1 ? "stripe" : "cod";
    let payment_status = provider === "stripe" || ["COMPLETED", "RETURN_REQUESTED"].includes(status) ? "PAID" : "UNPAID";
    if (status === "REFUNDED") payment_status = "REFUNDED";
    if (status === "CANCELLED" && provider === "stripe") payment_status = "FAILED";
    const history = paths[status].map((to_status, j, path) => ({
        id: id * 100 + j, order_id: id, from_status: path[j - 1] ?? null, to_status,
        changed_by_admin_id: j ? 1 : null, reason: { CANCELLED: "Khách yêu cầu hủy.", REFUNDED: "Đã tiếp nhận hàng trả về." }[to_status] || "",
        created_at: new Date(created + j * 3600000).toISOString(),
    }));
    const shipped = paths[status].includes("SHIPPING");
    return {
        id, order_code: "#BS" + id, customer_id: customer.id, store_id: 1, coupon_id: discount_amount ? 1 : null,
        customer, store: stores[0], subtotal, shipping_fee, discount_amount, total_amount, status, payment_status,
        shipping_address_json: { name: customer.name, phone: customer.phone, address: (12 + i) + " Nguyễn Văn Cừ, TP. Hồ Chí Minh" },
        tracking_code: shipped ? "GHN" + (302100 + i) : "", carrier: shipped ? "Giao Hàng Nhanh" : "",
        note: i % 3 === 0 ? "Vui lòng gọi trước khi giao." : "", created_at: history[0].created_at, updated_at: history.at(-1).created_at,
        payment: { id: id + 100, order_id: id, provider, transaction_id: "PAY-" + id, amount: total_amount, status: payment_status },
        items, history,
    };
}
let orders;
export async function listOrders() {
    if (!orders) orders = Array.from({ length: 40 }, (_, i) => createOrder(i));
    return structuredClone(orders);
}
export async function updateOrders(ids, { status, reason = "", carrier, tracking_code }, adminId) {
    const selected = orders.filter(order => ids.includes(order.id));
    if (!adminId || !selected.length || selected.length !== ids.length || selected.some(order => !nextStatuses(order).includes(status))) {
        throw new Error("Có đơn không thể chuyển sang trạng thái này.");
    }
    if (["CANCELLED", "REFUNDED"].includes(status) && !reason.trim()) throw new Error("Vui lòng nhập lý do.");
    if (status === "SHIPPING" && (!carrier?.trim() || !tracking_code?.trim())) throw new Error("Vui lòng nhập đơn vị vận chuyển và mã vận đơn.");
    const now = new Date().toISOString();
    for (const order of selected) {
        order.history.push({ id: order.id * 100 + order.history.length, order_id: order.id, from_status: order.status, to_status: status,
            reason: reason.trim(), changed_by_admin_id: adminId, created_at: now });
        order.status = status;
        order.updated_at = now;
        if (carrier !== undefined) order.carrier = carrier.trim();
        if (tracking_code !== undefined) order.tracking_code = tracking_code.trim();
        if (status === "REFUNDED") order.payment_status = "REFUNDED";
        if (status === "COMPLETED" && order.payment.provider === "cod") order.payment_status = "PAID";
        order.payment.status = order.payment_status;
    }
    return listOrders();
}
