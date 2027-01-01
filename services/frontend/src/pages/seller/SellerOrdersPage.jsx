import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, ChevronLeft, ChevronRight, ReceiptText, RefreshCw } from "lucide-react";
import SellerLayout from "../../layouts/Seller/SellerLayout";
import OrderDetailModal from "../../components/common/Seller/OrderDetailModal";
import SellerReviewsSection from "../../components/common/Seller/SellerReviewsSection";
import sellerOrderApi, {
  MOCK_SELLER_REVIEWS,
  SELLER_ORDER_STATUS_OPTIONS,
  SELLER_PAYMENT_STATUS_LABELS,
  extractOrderApiError,
} from "../../api/Seller/sellerOrderApi";
import { formatPrice } from "../../utils/formatCurrency";

const VALID_VIEWS = ["orders", "reviews"];

const EMPTY_SUMMARY = {
  total_orders: 0,
  pending_count: 0,
  by_status: {
    pending: 0,
    confirmed: 0,
    shipping: 0,
    delivered: 0,
    cancelled: 0,
  },
};

function getOrderStatusBadgeClass(orderStatus) {
  switch (orderStatus) {
    case "pending":
      return "bg-seller-warning-container text-seller-on-warning-container";
    case "confirmed":
      return "bg-seller-surface-high text-seller-on-surface";
    case "shipping":
      return "bg-seller-secondary-container text-seller-secondary";
    case "delivered":
      return "bg-seller-primary-container text-seller-on-primary-container";
    case "cancelled":
      return "bg-seller-error-container text-seller-on-error-container";
    default:
      return "bg-seller-surface-container text-seller-on-surface-variant";
  }
}

export default function SellerOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawView = searchParams.get("view");
  const activeView = VALID_VIEWS.includes(rawView) ? rawView : "orders";

  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [reviews, setReviews] = useState(MOCK_SELLER_REVIEWS);
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [busyOrderId, setBusyOrderId] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalInitialStatus, setModalInitialStatus] = useState("");
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const pushToast = useCallback((message) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message }]);
    const timer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
    timersRef.current.push(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");

    const params = {
      page,
      per_page: 15,
      sort_by: "id",
      sort_dir: "desc",
    };
    if (debouncedSearch) params.search = debouncedSearch;
    if (statusFilter !== "all") params.order_status = statusFilter;
    if (paymentStatusFilter !== "all") params.payment_status = paymentStatusFilter;
    if (paymentMethodFilter !== "all") params.payment_method = paymentMethodFilter;

    sellerOrderApi
      .getOrders(params, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        const data = res?.data ?? {};
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setMeta(data.meta ?? { current_page: page, last_page: 1, per_page: 15, total: 0 });
        setSummary(data.summary ?? EMPTY_SUMMARY);
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.code === "ERR_CANCELED") return;
        setLoadError(extractOrderApiError(err, "Không thể tải danh sách đơn hàng."));
        setOrders([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [
    debouncedSearch,
    statusFilter,
    paymentStatusFilter,
    paymentMethodFilter,
    page,
    reloadTick,
  ]);

  const handleOpenDetail = async (order, focusStatus = "") => {
    setModalInitialStatus(focusStatus);
    setSelectedOrder(order);
    try {
      const res = await sellerOrderApi.getOrderDetail(order.id);
      if (res?.data) {
        setSelectedOrder(res.data);
      }
    } catch (err) {
      pushToast(extractOrderApiError(err, "Không thể tải chi tiết đơn hàng mới nhất."));
    }
  };

  const handleUpdateOrderStatus = async (orderId, payload) => {
    setBusyOrderId(orderId);
    try {
      const res = await sellerOrderApi.updateOrderStatus(orderId, payload);
      const updated = res?.data;
      pushToast(
        `Đã cập nhật đơn ${updated?.display_code || `#${orderId}`} sang "${
          updated?.status || payload.order_status
        }"`
      );
      setReloadTick((t) => t + 1);
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder(null);
      }
    } catch (err) {
      const msg = extractOrderApiError(err, "Không thể cập nhật trạng thái đơn hàng.");
      pushToast(msg);
      throw err;
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleQuickAction = async (order, targetStatus) => {
    try {
      await handleUpdateOrderStatus(order.id, { order_status: targetStatus });
    } catch {
      // Đã hiển thị thông báo lỗi qua pushToast
    }
  };

  const handleSubmitReply = (reviewId, replyText) => {
    setReviews((prev) =>
      prev.map((r) => (r.id === reviewId ? { ...r, reply: replyText } : r))
    );
    pushToast("Đã gửi phản hồi đánh giá");
  };

  const switchView = (nextView) => {
    setSearchParams({ view: nextView });
  };

  const resetFilters = () => {
    setStatusFilter("all");
    setPaymentStatusFilter("all");
    setPaymentMethodFilter("all");
    setSearchQuery("");
    setDebouncedSearch("");
    setPage(1);
  };

  const tabClass = (tabKey) =>
    activeView === tabKey
      ? "px-4 py-2 rounded bg-seller-secondary text-white font-seller-headline font-semibold text-xs transition-colors duration-150"
      : "px-4 py-2 rounded border border-seller-outline-variant bg-seller-surface text-seller-on-surface font-seller-headline font-semibold text-xs hover:border-seller-primary transition-colors duration-150";

  const kpiCards = [
    { key: "all", label: "Tổng đơn", value: summary.total_orders ?? 0, tone: "text-seller-secondary" },
    { key: "pending", label: "Chờ xác nhận", value: summary.by_status?.pending ?? 0, tone: "text-amber-600" },
    { key: "confirmed", label: "Đang chuẩn bị", value: summary.by_status?.confirmed ?? 0, tone: "text-seller-secondary" },
    { key: "shipping", label: "Đang giao", value: summary.by_status?.shipping ?? 0, tone: "text-seller-primary" },
    { key: "delivered", label: "Hoàn thành", value: summary.by_status?.delivered ?? 0, tone: "text-emerald-700" },
    { key: "cancelled", label: "Đã hủy", value: summary.by_status?.cancelled ?? 0, tone: "text-seller-error" },
  ];

  const currentPage = meta.current_page ?? page;
  const lastPage = Math.max(1, meta.last_page ?? 1);

  return (
    <SellerLayout
      breadcrumb={
        activeView === "reviews" ? "Đánh giá & Phản hồi" : "Đơn hàng của shop"
      }
      pendingOrderCount={summary.pending_count ?? 0}
      toasts={toasts}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-seller-outline-variant pb-4">
        <button type="button" onClick={() => switchView("orders")} className={tabClass("orders")}>
          Đơn hàng của cửa hàng ({summary.total_orders ?? 0})
        </button>
        <button type="button" onClick={() => switchView("reviews")} className={tabClass("reviews")}>
          Đánh giá & Phản hồi
        </button>
      </div>

      {activeView === "orders" && (
        <section className="flex flex-col gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {kpiCards.map((card) => (
              <button
                key={card.key}
                type="button"
                onClick={() => {
                  setStatusFilter(card.key);
                  setPage(1);
                }}
                className={`text-left rounded-lg border p-3 transition-colors duration-150 ${
                  statusFilter === card.key
                    ? "border-seller-primary bg-seller-primary-container/30"
                    : "border-seller-outline-variant bg-seller-surface hover:border-seller-primary"
                }`}
              >
                <p className="text-xs text-seller-on-surface-variant">{card.label}</p>
                <p className={`text-xl font-bold tabular-nums ${card.tone}`}>{card.value}</p>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-seller-headline text-[22px] font-bold text-seller-secondary">
              Danh sách đơn hàng
            </h1>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Mã đơn, khách hàng, SĐT, vận đơn..."
                className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
              />

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
              >
                <option value="all">Tất cả trạng thái</option>
                {SELLER_ORDER_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={paymentStatusFilter}
                onChange={(e) => {
                  setPaymentStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
              >
                <option value="all">Mọi thanh toán</option>
                {Object.entries(SELLER_PAYMENT_STATUS_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={paymentMethodFilter}
                onChange={(e) => {
                  setPaymentMethodFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
              >
                <option value="all">Mọi phương thức</option>
                <option value="cod">COD</option>
                <option value="stripe">Stripe</option>
              </select>

              <button
                type="button"
                disabled={loading}
                onClick={() => setReloadTick((t) => t + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-seller-outline-variant bg-seller-surface font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tải lại</span>
              </button>
            </div>
          </div>

          <div className="rounded-lg bg-seller-surface border border-seller-outline-variant overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-seller-surface-low border-b border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
                  <th className="p-3.5">Mã đơn</th>
                  <th className="p-3.5">Khách hàng</th>
                  <th className="p-3.5">Ngày đặt</th>
                  <th className="p-3.5">Tổng tiền</th>
                  <th className="p-3.5">Thanh toán (Hệ thống)</th>
                  <th className="p-3.5">Trạng thái xử lý</th>
                  <th className="p-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-seller-outline-variant font-seller-body text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-seller-on-surface-variant">
                      Đang tải danh sách đơn hàng...
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center">
                      <div className="flex flex-col items-center gap-2 text-seller-error">
                        <AlertCircle className="w-7 h-7" aria-hidden="true" />
                        <p className="font-semibold text-sm">{loadError}</p>
                        <button
                          type="button"
                          onClick={() => setReloadTick((t) => t + 1)}
                          className="mt-1 px-3 py-1.5 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-primary hover:border-seller-primary"
                        >
                          Thử lại
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center">
                      <div className="flex flex-col items-center gap-2 text-seller-on-surface-variant">
                        <ReceiptText className="w-8 h-8 text-seller-outline" aria-hidden="true" />
                        <p className="font-seller-headline font-semibold text-sm text-seller-on-surface">
                          Không có đơn hàng phù hợp
                        </p>
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="mt-1 px-3 py-1.5 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-primary hover:border-seller-primary"
                        >
                          Đặt lại bộ lọc
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const allowed = Array.isArray(order.allowed_next_statuses)
                      ? order.allowed_next_statuses
                      : [];
                    const isBusy = busyOrderId === order.id;

                    return (
                      <tr key={order.id}>
                        <td className="p-3.5 font-seller-mono text-[13px] text-seller-primary whitespace-nowrap">
                          {order.display_code || order.order_code}
                        </td>
                        <td className="p-3.5 whitespace-nowrap">
                          <p className="font-seller-headline font-semibold text-sm text-seller-on-surface">
                            {order.customer}
                          </p>
                          <p className="text-xs text-seller-on-surface-variant">{order.phone}</p>
                        </td>
                        <td className="p-3.5 tabular-nums whitespace-nowrap">{order.date}</td>
                        <td className="p-3.5 font-seller-headline font-semibold tabular-nums whitespace-nowrap">
                          {formatPrice(order.total_amount ?? order.total ?? 0)}
                        </td>
                        <td className="p-3.5 font-seller-body text-xs whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-seller-headline font-semibold text-xs ${
                              order.payment_status === "paid"
                                ? "bg-seller-primary-container text-seller-on-primary-container"
                                : order.payment_status === "failed"
                                ? "bg-seller-error-container text-seller-on-error-container"
                                : "bg-seller-warning-container text-seller-on-warning-container"
                            }`}
                          >
                            {order.payStatus}
                          </span>
                        </td>
                        <td className="p-3.5 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded font-seller-headline font-semibold text-xs ${getOrderStatusBadgeClass(
                              order.order_status
                            )}`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {allowed.includes("confirmed") && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleQuickAction(order, "confirmed")}
                                className="px-2.5 py-1 rounded bg-seller-primary text-white font-seller-headline font-semibold text-xs hover:bg-seller-primary-hover disabled:opacity-50"
                              >
                                Xác nhận
                              </button>
                            )}
                            {allowed.includes("shipping") && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleOpenDetail(order, "shipping")}
                                className="px-2.5 py-1 rounded bg-seller-secondary text-white font-seller-headline font-semibold text-xs hover:opacity-90 disabled:opacity-50"
                              >
                                Giao hàng
                              </button>
                            )}
                            {allowed.includes("delivered") && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleQuickAction(order, "delivered")}
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white font-seller-headline font-semibold text-xs hover:opacity-90 disabled:opacity-50"
                              >
                                Hoàn thành
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleOpenDetail(order)}
                              className="px-2.5 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary transition-colors duration-150 disabled:opacity-50"
                            >
                              Chi tiết
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {!loading && meta.total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-seller-on-surface-variant">
              <span className="tabular-nums">
                Hiển thị {orders.length} / {meta.total} đơn hàng
              </span>
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded border border-seller-outline-variant bg-seller-surface disabled:opacity-40"
                  aria-label="Trang trước"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="font-semibold text-seller-on-surface tabular-nums">
                  {currentPage} / {lastPage}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= lastPage}
                  onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                  className="p-1.5 rounded border border-seller-outline-variant bg-seller-surface disabled:opacity-40"
                  aria-label="Trang sau"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          <p className="font-seller-body text-xs text-seller-on-surface-variant">
            * Lưu ý phân quyền: Trạng thái thanh toán do hệ thống cổng thanh toán xác nhận tự động, người bán chỉ cập nhật trạng thái chuẩn bị, giao hàng hoặc hủy đơn có lý do.
          </p>
        </section>
      )}

      {activeView === "reviews" && (
        <SellerReviewsSection
          reviews={reviews}
          onSubmitReply={handleSubmitReply}
        />
      )}

      <OrderDetailModal
        order={selectedOrder}
        initialNextStatus={modalInitialStatus}
        onUpdateStatus={handleUpdateOrderStatus}
        onClose={() => {
          setSelectedOrder(null);
          setModalInitialStatus("");
        }}
      />
    </SellerLayout>
  );
}
