import { useState } from "react";
import { DataTable, Dialog, Icon, StatusBadge } from "./components";
import { formatVND, formatDateTime } from "./format";
import { nextStatuses, orderLabels, paymentLabels } from "./orderModel";

export default function OrderDetails({ order, mode, onClose, onUpdate }) {
    const allowed = nextStatuses(order);
    const [status, setStatus] = useState(mode === "cancel" ? "CANCELLED" : allowed[0] || "");
    const [reason, setReason] = useState("");
    const [carrier, setCarrier] = useState(order.carrier);
    const [tracking, setTracking] = useState(order.tracking_code);
    const [confirm, setConfirm] = useState(false);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const address = order.shipping_address_json;
    async function save(e) {
        e.preventDefault();
        if (busy) return;
        if (!confirm && ["CANCELLED", "REFUNDED"].includes(status)) { setConfirm(true); return; }
        setBusy(true);
        try {
            await onUpdate([order.id], { status, reason, carrier, tracking_code: tracking });
            onClose();
        } catch (err) { setError(err.message); setConfirm(false); }
        finally { setBusy(false); }
    }
    const editor = allowed.length > 0 && <form className="detail-section no-print" onSubmit={save}>
        <h3>Cập nhật trạng thái</h3>
        <fieldset disabled={confirm || busy}><label>Trạng thái mới<select value={status} onChange={e => setStatus(e.target.value)}>{allowed.map(s => <option key={s} value={s}>{orderLabels[s]}</option>)}</select></label>
        <div className="ad-pair"><label>Đơn vị vận chuyển<input value={carrier} required={status === "SHIPPING"} onChange={e => setCarrier(e.target.value)}/></label>
        <label>Mã vận đơn<input value={tracking} required={status === "SHIPPING"} onChange={e => setTracking(e.target.value)}/></label></div>
        <label>{["CANCELLED", "REFUNDED"].includes(status) ? "Lý do (bắt buộc)" : "Lý do cập nhật"}<textarea value={reason} required={["CANCELLED", "REFUNDED"].includes(status)} onChange={e => setReason(e.target.value)}/></label></fieldset>
        {error && <p className="ad-error" role="alert">{error}</p>}
        {confirm && <p role="alert">Xác nhận chuyển đơn {order.order_code} sang “{orderLabels[status]}”?</p>}
        <div className="ad-actions">{confirm && <button type="button" className="btn" onClick={() => setConfirm(false)}>Quay lại</button>}
        <button className={"btn " + (confirm ? "danger" : "primary")} disabled={busy}>{confirm ? "Xác nhận thay đổi" : "Lưu trạng thái"}</button></div>
    </form>;
    return <Dialog variant="drawer" title={"Chi tiết đơn " + order.order_code} onClose={onClose}>
        <div className="detail-summary"><div><StatusBadge value={order.status} label={orderLabels[order.status]}/><p>{formatDateTime(order.created_at)} · {order.store.name}</p></div>
            <button className="btn no-print" onClick={() => window.print()}><Icon>print</Icon>In phiếu giao</button></div>
        {mode !== "view" && editor}
        <section className="detail-section"><h3>Thông tin giao hàng</h3><strong>{address.name}</strong><p>{address.phone} · {order.customer.email}</p><p>{address.address}</p>
            {order.note && <p>Ghi chú: {order.note}</p>}{order.tracking_code && <p>{order.carrier} · {order.tracking_code}</p>}
        </section>
        <section className="detail-section"><h3>Sản phẩm</h3>
        <DataTable label="Sản phẩm trong đơn" className="items-table" columns={["Sản phẩm / SKU", "SL", "Đơn giá", "Thành tiền"]}>
            {order.items.map(item => <tr key={item.id}><td><b>{item.product_name}</b><small>{item.variant} · {item.variant_sku}</small></td><td>{item.quantity}</td><td>{formatVND(item.unit_price)}</td><td>{formatVND(item.total_price)}</td></tr>)}
        </DataTable>
        <dl className="totals">{[["Tạm tính", order.subtotal], ["Phí vận chuyển", order.shipping_fee], ["Giảm giá", -order.discount_amount], ["Tổng thanh toán", order.total_amount]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{formatVND(value)}</dd></div>)}</dl>
        <p className="payment-line"><StatusBadge value={order.payment_status} label={paymentLabels[order.payment_status]}/>{order.payment.provider.toUpperCase()} · {order.payment.transaction_id}</p></section>
        {mode === "view" && editor}
        <section className="detail-section no-print"><h3>Lịch sử trạng thái</h3><ol className="ad-timeline">{order.history.slice().reverse().map(event => <li key={event.id}>
            <strong>{event.from_status ? orderLabels[event.from_status] + " → " : ""}{orderLabels[event.to_status]}</strong>
            <small>{formatDateTime(event.created_at)} · {event.changed_by_admin_id ? "Quản trị viên #" + event.changed_by_admin_id : "Hệ thống"}</small>{event.reason && <p>{event.reason}</p>}
        </li>)}</ol></section>
    </Dialog>;
}
