import { useEffect } from "react";
import { X } from "lucide-react";
import { formatPrice } from "../../../utils/formatCurrency";

function getOrderStatusStyle(status) {
  switch (status) {
    case "Chờ xác nhận":
      return "bg-seller-warning-container text-seller-on-warning-container";
    case "Đang chuẩn bị":
      return "bg-seller-surface-high text-seller-on-surface";
    case "Đang giao hàng":
      return "bg-seller-secondary-container text-seller-secondary";
    case "Hoàn thành":
      return "bg-seller-primary-container text-seller-on-primary-container";
    case "Đã hủy":
      return "bg-seller-error-container text-seller-on-error-container";
    default:
      return "bg-seller-surface-container text-seller-on-surface-variant";
  }
}

export default function OrderDetailModal({ order, onClose }) {
  useEffect(() => {
    if (!order) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-seller-secondary/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-modal-title"
        className="w-full max-w-lg rounded-xl bg-seller-surface border border-seller-outline-variant p-6 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-seller-outline-variant pb-3">
          <h3
            id="order-modal-title"
            className="font-seller-headline text-lg font-semibold text-seller-secondary"
          >
            Chi tiết đơn {order.id}
          </h3>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-seller-outline-variant flex items-center justify-center text-seller-on-surface hover:border-seller-primary"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3 font-seller-body text-sm text-seller-on-surface">
          <p>
            <strong className="font-seller-headline font-semibold">
              Khách hàng:
            </strong>{" "}
            {order.customer} ({order.phone})
          </p>
          <p>
            <strong className="font-seller-headline font-semibold">
              Địa chỉ:
            </strong>{" "}
            {order.addr}
          </p>
          <p>
            <strong className="font-seller-headline font-semibold">
              Sản phẩm:
            </strong>{" "}
            {order.item}
          </p>
          <p>
            <strong className="font-seller-headline font-semibold">
              Tổng thanh toán:
            </strong>{" "}
            <span className="text-seller-primary font-seller-headline font-semibold tabular-nums">
              {formatPrice(order.total)}
            </span>
          </p>
          <p>
            <strong className="font-seller-headline font-semibold">
              Thanh toán (hệ thống xác nhận):
            </strong>{" "}
            {order.payStatus}
          </p>
          <div className="flex items-center gap-2">
            <strong className="font-seller-headline font-semibold">
              Trạng thái xử lý:
            </strong>
            <span
              className={`px-2.5 py-0.5 rounded font-seller-headline font-semibold text-xs ${getOrderStatusStyle(
                order.status
              )}`}
            >
              {order.status}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-seller-outline-variant pt-3">
          <p className="font-seller-body text-xs text-seller-on-surface-variant">
            * Trạng thái thanh toán do cổng thanh toán xác nhận tự động.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
