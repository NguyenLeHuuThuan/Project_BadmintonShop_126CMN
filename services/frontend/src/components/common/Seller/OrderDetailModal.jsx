import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { formatPrice } from "../../../utils/formatCurrency";
import {
  SELLER_ORDER_STATUS_LABELS,
  extractOrderApiError,
} from "../../../api/Seller/sellerOrderApi";

function getOrderStatusStyle(status) {
  switch (status) {
    case "Chờ xác nhận":
    case "pending":
      return "bg-seller-warning-container text-seller-on-warning-container";
    case "Đang chuẩn bị":
    case "confirmed":
      return "bg-seller-surface-high text-seller-on-surface";
    case "Đang giao hàng":
    case "shipping":
      return "bg-seller-secondary-container text-seller-secondary";
    case "Hoàn thành":
    case "delivered":
      return "bg-seller-primary-container text-seller-on-primary-container";
    case "Đã hủy":
    case "cancelled":
      return "bg-seller-error-container text-seller-on-error-container";
    default:
      return "bg-seller-surface-container text-seller-on-surface-variant";
  }
}

export default function OrderDetailModal({
  order,
  initialNextStatus = "",
  onUpdateStatus,
  onClose,
}) {
  const allowedNext = Array.isArray(order?.allowed_next_statuses)
    ? order.allowed_next_statuses
    : [];

  const [nextStatus, setNextStatus] = useState("");
  const [trackingCode, setTrackingCode] = useState("");
  const [cancellationReason, setCancellationReason] = useState("");
  const [note, setNote] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!order) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [order, onClose, submitting]);

  useEffect(() => {
    if (!order) return;
    const preferred =
      initialNextStatus && allowedNext.includes(initialNextStatus)
        ? initialNextStatus
        : allowedNext[0] || "";
    setNextStatus(preferred);
    setTrackingCode(order.tracking_code || "");
    setCancellationReason(order.cancellation_reason || "");
    setNote(order.note || "");
    setErrorMsg("");
  }, [order?.id, order?.order_status, initialNextStatus]);

  if (!order) return null;

  const displayCode = order.display_code || order.order_code || order.id;
  const itemsList = Array.isArray(order.items) ? order.items : [];
  const totalAmount = order.total_amount ?? order.total ?? 0;
  const canEditStatus = typeof onUpdateStatus === "function" && allowedNext.length > 0;

  const handleSubmitStatus = async (e) => {
    e.preventDefault();
    if (!canEditStatus || !nextStatus || submitting) return;
    setErrorMsg("");

    if (nextStatus === "cancelled" && !cancellationReason.trim()) {
      setErrorMsg("Vui lòng nhập lý do hủy đơn hàng.");
      return;
    }

    const payload = { order_status: nextStatus };
    if (trackingCode.trim()) {
      payload.tracking_code = trackingCode.trim();
    }
    if (nextStatus === "cancelled") {
      payload.cancellation_reason = cancellationReason.trim();
    }
    if (note.trim() !== (order.note || "")) {
      payload.note = note.trim() || null;
    }

    setSubmitting(true);
    try {
      await onUpdateStatus(order.id, payload);
    } catch (err) {
      setErrorMsg(extractOrderApiError(err, "Không thể cập nhật trạng thái đơn hàng."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-seller-secondary/50 p-4 overflow-y-auto"
      onClick={() => !submitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-modal-title"
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl bg-seller-surface border border-seller-outline-variant p-6 flex flex-col gap-4 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-seller-outline-variant pb-3">
          <h3
            id="order-modal-title"
            className="font-seller-headline text-lg font-semibold text-seller-secondary"
          >
            Chi tiết đơn {displayCode}
          </h3>
          <button
            type="button"
            aria-label="Đóng"
            disabled={submitting}
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-seller-outline-variant flex items-center justify-center text-seller-on-surface hover:border-seller-primary disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-2.5 font-seller-body text-sm text-seller-on-surface">
          <p>
            <strong className="font-seller-headline font-semibold">Khách hàng:</strong>{" "}
            {order.customer} {order.phone ? `(${order.phone})` : ""}
          </p>
          <p>
            <strong className="font-seller-headline font-semibold">Địa chỉ:</strong>{" "}
            {order.addr || "—"}
          </p>
          {order.date && (
            <p>
              <strong className="font-seller-headline font-semibold">Ngày đặt:</strong>{" "}
              {order.date}
            </p>
          )}
          {order.tracking_code && (
            <p>
              <strong className="font-seller-headline font-semibold">Mã vận đơn:</strong>{" "}
              <span className="font-seller-mono text-xs text-seller-primary">
                {order.tracking_code}
              </span>
            </p>
          )}
          {order.note && (
            <p>
              <strong className="font-seller-headline font-semibold">Ghi chú:</strong>{" "}
              {order.note}
            </p>
          )}
          {order.cancellation_reason && (
            <p className="rounded bg-seller-error-container text-seller-on-error-container px-3 py-2 text-xs">
              <strong>Lý do hủy:</strong> {order.cancellation_reason}
            </p>
          )}

          {itemsList.length > 0 ? (
            <div className="mt-1 rounded-lg border border-seller-outline-variant overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-seller-surface-low border-b border-seller-outline-variant text-seller-on-surface-variant">
                    <th className="p-2.5">Sản phẩm</th>
                    <th className="p-2.5 text-center">SL</th>
                    <th className="p-2.5 text-right">Đơn giá</th>
                    <th className="p-2.5 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-seller-outline-variant">
                  {itemsList.map((item, idx) => (
                    <tr key={item.id ?? idx}>
                      <td className="p-2.5">
                        <p className="font-semibold text-seller-on-surface">{item.product_name}</p>
                        {(item.variant_name || item.sku) && (
                          <p className="text-[11px] text-seller-on-surface-variant">
                            {[item.variant_name, item.sku].filter(Boolean).join(" · ")}
                          </p>
                        )}
                      </td>
                      <td className="p-2.5 text-center tabular-nums">{item.quantity}</td>
                      <td className="p-2.5 text-right tabular-nums whitespace-nowrap">
                        {formatPrice(item.unit_price ?? 0)}
                      </td>
                      <td className="p-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                        {formatPrice(item.line_total ?? 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>
              <strong className="font-seller-headline font-semibold">Sản phẩm:</strong>{" "}
              {order.item || "—"}
            </p>
          )}

          <div className="rounded-lg bg-seller-surface-low border border-seller-outline-variant p-3 flex flex-col gap-1 text-xs">
            {order.subtotal !== undefined && (
              <div className="flex justify-between">
                <span>Tạm tính</span>
                <span className="tabular-nums">{formatPrice(order.subtotal)}</span>
              </div>
            )}
            {order.shipping_fee !== undefined && (
              <div className="flex justify-between">
                <span>Phí vận chuyển</span>
                <span className="tabular-nums">{formatPrice(order.shipping_fee)}</span>
              </div>
            )}
            {Number(order.discount_amount || 0) > 0 && (
              <div className="flex justify-between">
                <span>Giảm giá</span>
                <span className="tabular-nums">-{formatPrice(order.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between pt-1.5 mt-1 border-t border-seller-outline-variant text-sm font-seller-headline font-semibold">
              <span>Tổng thanh toán</span>
              <span className="text-seller-primary tabular-nums">{formatPrice(totalAmount)}</span>
            </div>
          </div>

          <p>
            <strong className="font-seller-headline font-semibold">
              Thanh toán (hệ thống xác nhận):
            </strong>{" "}
            {order.payStatus}
          </p>
          <div className="flex items-center gap-2">
            <strong className="font-seller-headline font-semibold">Trạng thái xử lý:</strong>
            <span
              className={`px-2.5 py-0.5 rounded font-seller-headline font-semibold text-xs ${getOrderStatusStyle(
                order.status || order.order_status
              )}`}
            >
              {order.status || SELLER_ORDER_STATUS_LABELS[order.order_status] || order.order_status}
            </span>
          </div>
        </div>

        {canEditStatus && (
          <form
            onSubmit={handleSubmitStatus}
            className="border-t border-seller-outline-variant pt-4 flex flex-col gap-3"
          >
            <h4 className="font-seller-headline font-semibold text-sm text-seller-secondary">
              Cập nhật trạng thái xử lý
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold">Trạng thái tiếp theo</span>
                <select
                  value={nextStatus}
                  disabled={submitting}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="rounded border border-seller-outline-variant bg-seller-surface px-2.5 py-2 text-sm focus:outline-none focus:border-seller-primary"
                >
                  {allowedNext.map((s) => (
                    <option key={s} value={s}>
                      {SELLER_ORDER_STATUS_LABELS[s] || s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold">Mã vận đơn</span>
                <input
                  type="text"
                  maxLength={100}
                  disabled={submitting}
                  value={trackingCode}
                  placeholder="VD: GHN-2026-001"
                  onChange={(e) => setTrackingCode(e.target.value)}
                  className="rounded border border-seller-outline-variant bg-seller-surface px-2.5 py-2 text-sm focus:outline-none focus:border-seller-primary"
                />
              </label>
            </div>

            {nextStatus === "cancelled" && (
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold">Lý do hủy (bắt buộc)</span>
                <textarea
                  rows={2}
                  required
                  maxLength={150}
                  disabled={submitting}
                  value={cancellationReason}
                  placeholder="Nhập lý do hủy đơn hàng..."
                  onChange={(e) => setCancellationReason(e.target.value)}
                  className="rounded border border-seller-outline-variant bg-seller-surface px-2.5 py-2 text-sm focus:outline-none focus:border-seller-primary"
                />
              </label>
            )}

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-semibold">Ghi chú xử lý</span>
              <textarea
                rows={2}
                maxLength={1000}
                disabled={submitting}
                value={note}
                placeholder="Ghi chú nội bộ / giao hàng..."
                onChange={(e) => setNote(e.target.value)}
                className="rounded border border-seller-outline-variant bg-seller-surface px-2.5 py-2 text-sm focus:outline-none focus:border-seller-primary"
              />
            </label>

            {errorMsg && (
              <p role="alert" className="text-xs text-seller-error font-semibold">
                {errorMsg}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="submit"
                disabled={submitting}
                className={`px-4 py-2 rounded-lg text-white font-seller-headline font-semibold text-xs disabled:opacity-50 ${
                  nextStatus === "cancelled"
                    ? "bg-seller-error hover:opacity-90"
                    : "bg-seller-primary hover:bg-seller-primary-hover"
                }`}
              >
                {submitting
                  ? "Đang lưu..."
                  : nextStatus === "cancelled"
                  ? "Xác nhận hủy đơn"
                  : "Cập nhật trạng thái"}
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-seller-outline-variant pt-3">
          <p className="font-seller-body text-xs text-seller-on-surface-variant">
            * Trạng thái thanh toán do cổng thanh toán xác nhận tự động.
          </p>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary disabled:opacity-50"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
