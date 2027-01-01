import { useEffect, useState } from "react";
import { DataTable, Dialog, Icon, StatusBadge } from "./components";
import { formatDateTime, formatVND } from "./format";
import { nextStatuses, orderLabels, paymentLabels } from "./orderModel";
import { extractApiError, fetchAdminOrderDetail, updateAdminOrder } from "./orderRepository";

export default function OrderDetails({
    orderId,
    initialOrder = null,
    handlers = [],
    mode = "view",
    onClose,
    onUpdated,
}) {
    const [order, setOrder] = useState(initialOrder);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [reloadTick, setReloadTick] = useState(0);

    const [status, setStatus] = useState("");
    const [handledBy, setHandledBy] = useState("");
    const [trackingCode, setTrackingCode] = useState("");
    const [cancellationReason, setCancellationReason] = useState("");
    const [note, setNote] = useState("");
    const [confirmCancel, setConfirmCancel] = useState(false);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setLoadError("");

        fetchAdminOrderDetail(orderId, controller.signal)
            .then((detail) => {
                if (controller.signal.aborted || !detail) return;
                setOrder(detail);
            })
            .catch((err) => {
                if (controller.signal.aborted || err?.code === "ERR_CANCELED") return;
                setLoadError(extractApiError(err, "Không thể tải chi tiết đơn hàng."));
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
    }, [orderId, reloadTick]);

    useEffect(() => {
        if (!order) return;
        const allowed = nextStatuses(order);
        const preferred =
            mode === "cancel" && allowed.includes("cancelled")
                ? "cancelled"
                : allowed[0] || "";
        setStatus(preferred);
        setHandledBy(order.handler?.id ? String(order.handler.id) : "");
        setTrackingCode(order.tracking_code || "");
        setCancellationReason(order.cancellation_reason || "");
        setNote(order.note || "");
        setConfirmCancel(false);
        setError("");
    }, [order?.id, order?.order_status, mode]);

    if (!order) {
        return (
            <Dialog variant="drawer" title="Chi tiết đơn hàng" onClose={onClose}>
                {loading ? (
                    <p role="status">Đang tải chi tiết đơn hàng…</p>
                ) : (
                    <>
                        <p className="ad-error" role="alert">
                            {loadError || "Không tìm thấy đơn hàng."}
                        </p>
                        <div className="ad-actions">
                            <button
                                type="button"
                                className="btn"
                                onClick={() => setReloadTick((t) => t + 1)}
                            >
                                Thử lại
                            </button>
                        </div>
                    </>
                )}
            </Dialog>
        );
    }

    const allowed = nextStatuses(order);
    const shipping = order.shipping ?? {};
    const items = Array.isArray(order.items) ? order.items : [];
    const paymentProvider = (order.payment?.provider || order.payment_method || "").toUpperCase();

    const timeline = [
        {
            key: "created",
            title: "Tạo đơn hàng",
            time: order.created_at,
            actor: order.customer?.name || shipping.name || "Khách hàng",
            detail: "",
        },
        ...(order.delivered_at
            ? [
                  {
                      key: "delivered",
                      title: "Hoàn thành giao hàng",
                      time: order.delivered_at,
                      actor: order.handler?.name || "Hệ thống",
                      detail: order.tracking_code ? `Mã vận đơn: ${order.tracking_code}` : "",
                  },
              ]
            : []),
        ...(order.cancelled_at
            ? [
                  {
                      key: "cancelled",
                      title: "Đã hủy đơn hàng",
                      time: order.cancelled_at,
                      actor: order.handler?.name || "Hệ thống",
                      detail: order.cancellation_reason || "",
                  },
              ]
            : []),
        ...(order.updated_at &&
        order.updated_at !== order.created_at &&
        order.updated_at !== order.delivered_at &&
        order.updated_at !== order.cancelled_at
            ? [
                  {
                      key: "updated",
                      title: `Cập nhật gần nhất · ${orderLabels[order.order_status] || order.order_status}`,
                      time: order.updated_at,
                      actor: order.handler?.name || "Hệ thống",
                      detail: order.tracking_code ? `Mã vận đơn: ${order.tracking_code}` : "",
                  },
              ]
            : []),
    ];

    async function save(e) {
        e.preventDefault();
        if (busy || !status) return;
        setError("");

        if (status === "cancelled" && !cancellationReason.trim()) {
            setError("Vui lòng nhập lý do hủy đơn hàng.");
            return;
        }
        if (status === "cancelled" && !confirmCancel) {
            setConfirmCancel(true);
            return;
        }

        const payload = {
            order_status: status,
        };
        if (trackingCode.trim() !== (order.tracking_code || "")) {
            payload.tracking_code = trackingCode.trim() || null;
        } else if (trackingCode.trim()) {
            payload.tracking_code = trackingCode.trim();
        }
        if (status === "cancelled") {
            payload.cancellation_reason = cancellationReason.trim();
        }
        if (note.trim() !== (order.note || "")) {
            payload.note = note.trim() || null;
        }
        if (handledBy) {
            payload.handled_by = Number(handledBy);
        }

        setBusy(true);
        try {
            const updated = await updateAdminOrder(order.id, payload);
            if (updated) {
                setOrder(updated);
            }
            if (onUpdated) onUpdated(updated ?? order);
            onClose();
        } catch (err) {
            setError(extractApiError(err, "Không thể cập nhật trạng thái đơn hàng."));
            setConfirmCancel(false);
        } finally {
            setBusy(false);
        }
    }

    const editor = allowed.length > 0 && (
        <form className="detail-section no-print" onSubmit={save}>
            <h3>Cập nhật trạng thái</h3>
            <fieldset disabled={confirmCancel || busy}>
                <label>
                    Trạng thái mới
                    <select value={status} onChange={(e) => setStatus(e.target.value)}>
                        {allowed.map((s) => (
                            <option key={s} value={s}>
                                {orderLabels[s] || s}
                            </option>
                        ))}
                    </select>
                </label>

                <div className="ad-pair">
                    <label>
                        Người xử lý
                        <select value={handledBy} onChange={(e) => setHandledBy(e.target.value)}>
                            <option value="">Tự động gán tôi</option>
                            {handlers.map((h) => (
                                <option key={h.id} value={String(h.id)}>
                                    {h.name} ({h.role})
                                </option>
                            ))}
                        </select>
                    </label>
                    <label>
                        Mã vận đơn
                        <input
                            value={trackingCode}
                            maxLength={100}
                            placeholder="VD: GHN-2026-001"
                            onChange={(e) => setTrackingCode(e.target.value)}
                        />
                    </label>
                </div>

                {status === "cancelled" && (
                    <label>
                        Lý do hủy (bắt buộc)
                        <textarea
                            value={cancellationReason}
                            required
                            maxLength={150}
                            placeholder="Nhập lý do hủy đơn hàng..."
                            onChange={(e) => setCancellationReason(e.target.value)}
                        />
                    </label>
                )}

                <label>
                    Ghi chú đơn hàng
                    <textarea
                        value={note}
                        maxLength={1000}
                        placeholder="Ghi chú nội bộ hoặc giao hàng..."
                        onChange={(e) => setNote(e.target.value)}
                    />
                </label>
            </fieldset>

            {error && (
                <p className="ad-error" role="alert">
                    {error}
                </p>
            )}
            {confirmCancel && (
                <p role="alert">
                    Xác nhận hủy đơn <b>{order.order_code}</b>? Hành động này không thể hoàn tác.
                </p>
            )}
            <div className="ad-actions">
                {confirmCancel && (
                    <button
                        type="button"
                        className="btn"
                        disabled={busy}
                        onClick={() => setConfirmCancel(false)}
                    >
                        Quay lại
                    </button>
                )}
                <button
                    type="submit"
                    className={"btn " + (confirmCancel ? "danger" : "primary")}
                    disabled={busy}
                >
                    {busy ? "Đang lưu…" : confirmCancel ? "Xác nhận hủy đơn" : "Lưu trạng thái"}
                </button>
            </div>
        </form>
    );

    return (
        <Dialog variant="drawer" title={"Chi tiết đơn " + order.order_code} onClose={onClose}>
            <div className="detail-summary">
                <div>
                    <StatusBadge
                        value={order.order_status}
                        label={orderLabels[order.order_status] || order.order_status}
                    />
                    <p>
                        {order.created_at ? formatDateTime(order.created_at) : "—"} ·{" "}
                        {order.handler?.name || "Chưa phân công"}
                    </p>
                </div>
                <button type="button" className="btn no-print" onClick={() => window.print()}>
                    <Icon>print</Icon>In phiếu giao
                </button>
            </div>

            {loadError && (
                <div className="ad-error no-print" role="alert">
                    {loadError}{" "}
                    <button
                        type="button"
                        className="text-link"
                        onClick={() => setReloadTick((t) => t + 1)}
                    >
                        Thử lại
                    </button>
                </div>
            )}

            {mode !== "view" && editor}

            <section className="detail-section">
                <h3>Thông tin giao hàng</h3>
                <strong>{shipping.name || order.customer?.name || "—"}</strong>
                <p>
                    {shipping.phone || order.customer?.phone || "—"}
                    {order.customer?.email ? ` · ${order.customer.email}` : ""}
                </p>
                <p>{shipping.address || "—"}</p>
                {order.tracking_code && <p>Mã vận đơn: {order.tracking_code}</p>}
                {order.note && <p>Ghi chú: {order.note}</p>}
                {order.cancellation_reason && (
                    <p className="ad-error">Lý do hủy: {order.cancellation_reason}</p>
                )}
            </section>

            <section className="detail-section">
                <h3>Sản phẩm</h3>
                {loading && !items.length ? (
                    <p role="status">Đang tải sản phẩm…</p>
                ) : (
                    <DataTable
                        label="Sản phẩm trong đơn"
                        className="items-table"
                        columns={["Sản phẩm / SKU", "SL", "Đơn giá", "Thành tiền"]}
                    >
                        {items.map((item) => (
                            <tr key={item.id}>
                                <td>
                                    <b>{item.product_name}</b>
                                    <small>
                                        {[item.variant_name, item.sku].filter(Boolean).join(" · ") ||
                                            "—"}
                                    </small>
                                </td>
                                <td>{item.quantity}</td>
                                <td>{formatVND(item.unit_price ?? 0)}</td>
                                <td>{formatVND(item.line_total ?? 0)}</td>
                            </tr>
                        ))}
                        {!items.length && (
                            <tr>
                                <td colSpan="4" className="empty">
                                    Không có sản phẩm.
                                </td>
                            </tr>
                        )}
                    </DataTable>
                )}
                <dl className="totals">
                    {[
                        ["Tạm tính", order.subtotal ?? 0],
                        ["Phí vận chuyển", order.shipping_fee ?? 0],
                        ["Giảm giá", -(order.discount_amount ?? 0)],
                        ["Tổng thanh toán", order.total_amount ?? 0],
                    ].map(([label, value]) => (
                        <div key={label}>
                            <dt>{label}</dt>
                            <dd>{formatVND(value)}</dd>
                        </div>
                    ))}
                </dl>
                <p className="payment-line">
                    <StatusBadge
                        value={order.payment_status}
                        label={paymentLabels[order.payment_status] || order.payment_status}
                    />
                    {paymentProvider || "—"} ·{" "}
                    {order.payment?.transaction_id || "Chưa có mã giao dịch"}
                </p>
            </section>

            {mode === "view" && editor}

            <section className="detail-section no-print">
                <h3>Mốc thời gian đơn hàng</h3>
                <ol className="ad-timeline">
                    {timeline.map((event) => (
                        <li key={event.key}>
                            <strong>{event.title}</strong>
                            <small>
                                {event.time ? formatDateTime(event.time) : "—"} · {event.actor}
                            </small>
                            {event.detail && <p>{event.detail}</p>}
                        </li>
                    ))}
                </ol>
            </section>
        </Dialog>
    );
}
