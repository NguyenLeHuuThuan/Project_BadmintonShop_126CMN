  import { useCallback, useEffect, useMemo, useRef, useState } from "react";
  import { useSearchParams } from "react-router-dom";
  import { ReceiptText } from "lucide-react";
  import SellerLayout from "../../layouts/Seller/SellerLayout";
  import OrderDetailModal from "../../components/common/Seller/OrderDetailModal";
  import SellerReviewsSection from "../../components/common/Seller/SellerReviewsSection";
  import {
  MOCK_SELLER_ORDERS,
  ORDER_STATUS_OPTIONS,
} from "../../api/Seller/sellerOrderApi";
  import { formatPrice } from "../../utils/formatCurrency";

  const VALID_VIEWS = ["orders", "reviews"];

  export default function SellerOrdersPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const rawView = searchParams.get("view");
    const activeView = VALID_VIEWS.includes(rawView) ? rawView : "orders";
    const [orders, setOrders] = useState(MOCK_SELLER_ORDERS);
    const [statusFilter, setStatusFilter] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [toasts, setToasts] = useState([]);
    const timersRef = useRef([]);

    useEffect(() => {
      return () => {
        timersRef.current.forEach(clearTimeout);
      };
    }, []);

    const pushToast = useCallback((message) => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message }]);
      const timer = setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2600);
      timersRef.current.push(timer);
    }, []);

    const pendingOrderCount = useMemo(
      () => orders.filter((o) => o.status !== "Hoàn thành").length,
      [orders]
    );

    const filteredOrders = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return orders.filter((o) => {
        const matchStatus = statusFilter === "all" || o.status === statusFilter;
        const matchQuery =
          !q ||
          o.id.toLowerCase().includes(q) ||
          o.customer.toLowerCase().includes(q);
        return matchStatus && matchQuery;
      });
    }, [orders, statusFilter, searchQuery]);

    const handleStatusChange = (orderId, nextStatus) => {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
      );
      setSelectedOrder((prev) =>
        prev && prev.id === orderId ? { ...prev, status: nextStatus } : prev
      );
      pushToast(`Đã cập nhật xử lý đơn ${orderId}`);
    };
    const switchView = (nextView) => {
      setSearchParams({ view: nextView });
    };

    const resetFilters = () => {
      setStatusFilter("all");
      setSearchQuery("");
    };

    const tabClass = (tabKey) =>
      activeView === tabKey
        ? "px-4 py-2 rounded bg-seller-secondary text-white font-seller-headline font-semibold text-xs transition-colors duration-150"
        : "px-4 py-2 rounded border border-seller-outline-variant bg-seller-surface text-seller-on-surface font-seller-headline font-semibold text-xs hover:border-seller-primary transition-colors duration-150";

    return (
      <SellerLayout
        breadcrumb={
          activeView === "reviews" ? "Đánh giá & Phản hồi" : "Đơn hàng của shop"
        }
        pendingOrderCount={pendingOrderCount}
        toasts={toasts}
      >
        <div className="flex flex-wrap items-center gap-2 border-b border-seller-outline-variant pb-4">
          <button
            type="button"
            onClick={() => switchView("orders")}
            className={tabClass("orders")}
          >
            Đơn hàng của cửa hàng
          </button>
          <button
            type="button"
            onClick={() => switchView("reviews")}
            className={tabClass("reviews")}
          >
            Đánh giá & Phản hồi
          </button>
        </div>

        {activeView === "orders" && (
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="font-seller-headline text-[22px] font-bold text-seller-secondary">
                Danh sách đơn hàng (SportPro Store)
              </h1>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm mã đơn hoặc khách hàng..."
                  className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
                />

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
                >
                  <option value="all">Tất cả trạng thái</option>
                  {ORDER_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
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
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center">
                        <div className="flex flex-col items-center gap-2 text-seller-on-surface-variant">
                          <ReceiptText className="w-8 h-8 text-seller-outline" />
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
                    filteredOrders.map((order) => (
                      <tr key={order.id}>
                        <td className="p-3.5 font-seller-mono text-[13px] text-seller-primary whitespace-nowrap">
                          {order.id}
                        </td>
                        <td className="p-3.5 font-seller-headline font-semibold text-sm text-seller-on-surface whitespace-nowrap">
                          {order.customer}
                        </td>
                        <td className="p-3.5 tabular-nums whitespace-nowrap">
                          {order.date}
                        </td>
                        <td className="p-3.5 font-seller-headline font-semibold tabular-nums whitespace-nowrap">
                          {formatPrice(order.total)}
                        </td>
                        <td className="p-3.5 font-seller-body text-xs text-seller-on-surface-variant whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-seller-headline font-semibold text-xs ${
                              order.payStatus.startsWith("Đã thanh toán")
                                ? "bg-seller-primary-container text-seller-on-primary-container"
                                : "bg-seller-warning-container text-seller-on-warning-container"
                            }`}
                          >
                            {order.payStatus}
                          </span>
                        </td>
                        <td className="p-3.5 whitespace-nowrap">
                          <select
                            aria-label={`Trạng thái đơn ${order.id}`}
                            value={order.status}
                            onChange={(e) =>
                              handleStatusChange(order.id, e.target.value)
                            }
                            className="rounded border border-seller-outline-variant bg-seller-surface px-2 py-1 font-seller-headline font-semibold text-xs text-seller-on-surface focus:outline-none focus:border-seller-primary"
                          >
                            {ORDER_STATUS_OPTIONS.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            className="px-3 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary transition-colors duration-150"
                          >
                            Chi tiết
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <p className="font-seller-body text-xs text-seller-on-surface-variant">
              * Lưu ý phân quyền: Trạng thái thanh toán do hệ thống cổng thanh toán xác nhận tự động, người bán chỉ cập nhật trạng thái chuẩn bị và giao hàng.
            </p>
          </section>
        )}

       {activeView === "reviews" && (
        <SellerReviewsSection onNotify={pushToast} />
        )}
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
        />
      </SellerLayout>
    );
  }
