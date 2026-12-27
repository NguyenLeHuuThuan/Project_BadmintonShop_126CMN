import { useEffect } from "react";
import { X } from "lucide-react";
import { formatPrice } from "../../../utils/formatCurrency";
import {
  formatDateVN,
  ORDER_STATUS_META,
  PAYMENT_PROVIDER_META,
  PAYMENT_STATUS_META,
} from "../../../api/Seller/sellerRevenueApi";

export default function TransactionDetailModal({ transaction, onClose }) {
  useEffect(() => {
    if (!transaction) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [transaction, onClose]);

  if (!transaction) return null;

  const statusMeta =
    PAYMENT_STATUS_META[transaction.status] || PAYMENT_STATUS_META.pending;
  const providerMeta = PAYMENT_PROVIDER_META[transaction.provider] || {
    label: transaction.provider,
  };
  const order = transaction.order || {};
  const orderStatusMeta = ORDER_STATUS_META[order.order_status] || {
    label: order.order_status || "—",
  };
  const netReceived =
    typeof transaction.net_received === "number"
      ? transaction.net_received
      : transaction.status === "succeeded" && order.order_status !== "cancelled"
        ? transaction.amount
        : 0;
  const orderItems = Array.isArray(order.items) ? order.items : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-seller-secondary/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="transaction-detail-title"
        className="w-full max-w-lg rounded-xl bg-seller-surface border border-seller-outline-variant p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-seller-outline-variant pb-4">
          <div>
            <h3
              id="transaction-detail-title"
              className="font-seller-headline text-lg font-bold text-seller-secondary"
            >
              Chi tiết giao dịch
            </h3>
            <p className="font-seller-mono text-xs text-seller-primary mt-0.5">
              {transaction.transaction_id}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-seller-outline-variant flex items-center justify-center text-seller-on-surface hover:border-seller-primary shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
          <div>
            <dt className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Mã đơn hàng
            </dt>
            <dd className="font-seller-mono text-[13px] text-seller-secondary mt-0.5">
              {transaction.order_code || "—"}
            </dd>
          </div>

          <div>
            <dt className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Trạng thái giao dịch
            </dt>
            <dd className="mt-1">
              <span
                className={`inline-block px-2.5 py-0.5 rounded font-seller-headline font-semibold text-xs ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
            </dd>
          </div>

          <div>
            <dt className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Khách hàng
            </dt>
            <dd className="font-seller-headline font-semibold text-seller-on-surface mt-0.5">
              {transaction.shipping_name || "—"}
            </dd>
          </div>

          <div>
            <dt className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Phương thức thanh toán
            </dt>
            <dd className="font-seller-body text-seller-on-surface mt-0.5">
              {providerMeta.label}
            </dd>
          </div>

          <div>
            <dt className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Ngày tạo giao dịch
            </dt>
            <dd className="font-seller-body text-seller-on-surface tabular-nums mt-0.5">
              {formatDateVN(transaction.created_at)}
            </dd>
          </div>

          <div>
            <dt className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Thời điểm thanh toán
            </dt>
            <dd className="font-seller-body text-seller-on-surface tabular-nums mt-0.5">
              {formatDateVN(transaction.paid_at)}
            </dd>
          </div>

          <div>
            <dt className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Trạng thái đơn hàng
            </dt>
            <dd className="font-seller-body text-seller-on-surface mt-0.5">
              {orderStatusMeta.label}
            </dd>
          </div>

          <div>
            <dt className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Đơn vị tiền tệ
            </dt>
            <dd className="font-seller-mono text-xs text-seller-on-surface mt-0.5">
              {transaction.currency || "VND"}
            </dd>
          </div>
        </dl>

        {orderItems.length > 0 && (
          <div className="rounded-lg border border-seller-outline-variant p-3.5 flex flex-col gap-2 text-xs">
            <p className="font-seller-headline font-semibold text-seller-secondary">
              Sản phẩm trong đơn ({orderItems.length})
            </p>
            <ul className="divide-y divide-seller-outline-variant">
              {orderItems.map((item) => (
                <li
                  key={item.id}
                  className="py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-seller-headline font-semibold text-seller-on-surface truncate">
                      {item.product_name}
                    </p>
                    {item.variant_name && (
                      <p className="text-seller-on-surface-variant">
                        {item.variant_name} × {item.quantity}
                      </p>
                    )}
                  </div>
                  <span className="font-seller-headline font-semibold tabular-nums whitespace-nowrap">
                    {formatPrice(item.line_total)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="rounded-lg bg-seller-surface-low border border-seller-outline-variant p-4 flex flex-col gap-2 text-sm">
          <div className="flex items-center justify-between text-seller-on-surface-variant">
            <span>Tạm tính đơn hàng</span>
            <span className="font-seller-headline font-semibold text-seller-on-surface tabular-nums">
              {formatPrice(order.subtotal || 0)}
            </span>
          </div>
          <div className="flex items-center justify-between text-seller-on-surface-variant">
            <span>Phí vận chuyển</span>
            <span className="font-seller-headline font-semibold text-seller-on-surface tabular-nums">
              {formatPrice(order.shipping_fee || 0)}
            </span>
          </div>
          <div className="flex items-center justify-between text-seller-on-surface-variant">
            <span>Giảm giá đơn hàng</span>
            <span className="font-seller-headline font-semibold text-seller-on-surface tabular-nums">
              {formatPrice(order.discount_amount || 0)}
            </span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-seller-outline-variant">
            <span className="font-seller-headline font-semibold text-seller-on-surface">
              Giá trị giao dịch
            </span>
            <span className="font-seller-headline font-semibold text-seller-on-surface tabular-nums">
              {formatPrice(transaction.amount)}
            </span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-seller-outline-variant">
            <span className="font-seller-headline font-bold text-seller-secondary">
              Số tiền thực nhận
            </span>
            <span className="font-seller-headline font-bold text-base text-seller-primary tabular-nums">
              {formatPrice(netReceived)}
            </span>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-seller-secondary hover:opacity-90 text-white font-seller-headline font-semibold text-xs transition-opacity duration-150"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
