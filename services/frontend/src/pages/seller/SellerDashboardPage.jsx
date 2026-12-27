import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Package,
  Plus,
  ReceiptText,
  RefreshCw,
  Star,
  Wallet,
  X,
} from "lucide-react";
import SellerLayout from "../../layouts/Seller/SellerLayout";
import SellerRevenueChart from "../../components/common/Seller/SellerRevenueChart";
import SellerOrdersChart from "../../components/common/Seller/SellerOrdersChart";
import OrderDetailModal from "../../components/common/Seller/OrderDetailModal";
import sellerDashboardApi, {
  DASHBOARD_PERIOD_OPTIONS,
} from "../../api/Seller/sellerDashboardApi";
import { formatPrice } from "../../utils/formatCurrency";

const FALLBACK_PRODUCT_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" fill="#EDF1F7"/><text x="50%" y="52%" dominant-baseline="middle" text-anchor="middle" fill="#475569" font-family="sans-serif" font-size="11">SportPro</text></svg>'
  );

function getOrderBadgeClass(status) {
  switch (status) {
    case "Chờ xác nhận":
      return "bg-seller-warning-container text-seller-on-warning-container";
    case "Đang chuẩn bị":
      return "bg-seller-primary-container text-seller-on-primary-container";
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

const EMPTY_KPIS = {
  totalRevenue: 0,
  revenueGrowth: "0% tháng này",
  totalOrders: 0,
  pendingConfirmCount: 0,
  activeProcessingCount: 0,
  activeProductsCount: 0,
  totalProductsCount: 0,
  lowStockCount: 0,
  storeRating: 0,
  totalReviewsCount: 0,
};

export default function SellerDashboardPage() {
  const [period, setPeriod] = useState("6m");
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const logoutAction = useRef(null);
  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg("");

    sellerDashboardApi
      .getOverview(period)
      .then((res) => {
        if (!cancelled && res?.success) {
          setOverview(res.data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err?.response?.data?.message ||
              "Không thể tải dữ liệu Dashboard từ máy chủ."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [period, reloadTick]);

  useEffect(() => {
    if (!logoutModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setLogoutModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [logoutModalOpen]);

  const pushToast = useCallback((message) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message }]);
    const timer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
    timersRef.current.push(timer);
  }, []);

  void pushToast;

  const kpis = overview?.kpis || EMPTY_KPIS;
  const monthlySeries = overview?.monthlySeries || [];
  const recentOrders = overview?.recentOrders || [];
  const lowStockProducts = overview?.lowStockProducts || [];
  const topSellingProducts = overview?.topSellingProducts || [];

  return (
    <SellerLayout
      breadcrumb="Dashboard người bán"
      pendingOrderCount={kpis.activeProcessingCount}
      toasts={toasts}
      onLogout={(logout) => {
        logoutAction.current = logout;
        setLogoutModalOpen(true);
      }}
    >
      {/* Header tiêu đề + Bộ lọc kỳ + Nút thêm sản phẩm */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-seller-headline text-[26px] sm:text-[28px] font-bold text-seller-secondary leading-tight">
            Tổng quan SportPro Store
          </h1>
          <p className="font-seller-body text-sm text-seller-on-surface-variant mt-1">
            Chỉ hiển thị dữ liệu sản phẩm, đơn hàng và doanh thu thuộc cửa hàng của bạn
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Chọn khoảng thời gian thống kê"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-headline font-semibold text-xs text-seller-on-surface focus:outline-none focus:border-seller-primary"
          >
            {DASHBOARD_PERIOD_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            disabled={loading}
            aria-label="Làm mới dữ liệu"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-seller-outline-variant bg-seller-surface text-seller-on-surface hover:border-seller-primary font-seller-headline font-semibold text-xs disabled:opacity-50 transition-colors duration-150"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Làm mới</span>
          </button>

          <Link
            to="/seller/products?view=create"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-seller-primary hover:bg-seller-primary-hover text-white font-seller-headline font-semibold text-xs transition-colors duration-150"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Thêm sản phẩm mới</span>
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg bg-seller-error-container border border-seller-error/30 p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-seller-on-error-container"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            className="px-3 py-1.5 rounded bg-seller-surface border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* 5 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Tổng doanh thu
            </span>
            <Wallet
              className="w-4 h-4 text-seller-primary"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-[21px] font-bold text-seller-primary tabular-nums leading-tight">
            {formatPrice(kpis.totalRevenue)}
          </p>
          <span className="font-seller-body text-xs text-seller-on-primary-container bg-seller-primary-container self-start px-2 py-0.5 rounded">
            {kpis.revenueGrowth}
          </span>
        </div>

        <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Tổng đơn hàng
            </span>
            <ReceiptText
              className="w-4 h-4 text-seller-primary"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-[22px] font-bold text-seller-secondary tabular-nums leading-tight">
            {kpis.totalOrders}
          </p>
          <Link
            to="/seller/orders?view=orders"
            className="font-seller-body text-xs text-seller-on-warning-container bg-seller-warning-container self-start px-2 py-0.5 rounded hover:opacity-90"
          >
            {kpis.activeProcessingCount} đang cần xử lý
          </Link>
        </div>

        <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Sản phẩm đang bán
            </span>
            <Package
              className="w-4 h-4 text-seller-primary"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-[22px] font-bold text-seller-secondary tabular-nums leading-tight">
            {kpis.activeProductsCount}
            <span className="text-sm font-medium text-seller-on-surface-variant">
              /{kpis.totalProductsCount}
            </span>
          </p>
          <Link
            to="/seller/products?view=products"
            className="font-seller-body text-xs text-seller-on-surface-variant hover:text-seller-primary"
          >
            Thuộc SportPro Store →
          </Link>
        </div>

        <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Sắp hết / Hết hàng
            </span>
            <AlertTriangle
              className="w-4 h-4 text-seller-error"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-[22px] font-bold text-seller-error tabular-nums leading-tight">
            {kpis.lowStockCount}
          </p>
          <Link
            to="/seller/products?view=inventory"
            className="font-seller-headline font-semibold text-xs text-seller-primary hover:underline"
          >
            Cập nhật kho →
          </Link>
        </div>

        <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Đánh giá trung bình
            </span>
            <Star
              className="w-4 h-4 fill-amber-400 text-amber-400"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-[22px] font-bold text-seller-secondary tabular-nums leading-tight">
            {kpis.storeRating} / 5.0
          </p>
          <Link
            to="/seller/orders?view=reviews"
            className="font-seller-body text-xs text-seller-on-surface-variant tabular-nums hover:text-seller-primary"
          >
            Từ {kpis.totalReviewsCount} nhận xét →
          </Link>
        </div>
      </section>

      {/* 2 Biểu đồ: Doanh thu (đường) + Đơn hàng (cột) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SellerRevenueChart data={monthlySeries} />
        <SellerOrdersChart data={monthlySeries} />
      </section>

      {/* Hàng dưới: Đơn hàng mới nhất + Cảnh báo tồn kho & Bán chạy */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Đơn hàng mới nhất */}
        <div className="lg:col-span-7 rounded-lg bg-seller-surface border border-seller-outline-variant p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-seller-headline text-lg font-semibold text-seller-secondary">
              Đơn hàng mới nhất của cửa hàng
            </h2>
            <Link
              to="/seller/orders?view=orders"
              className="font-seller-headline font-semibold text-xs text-seller-primary hover:underline shrink-0"
            >
              Quản lý đơn →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
                  <th className="py-2.5 pr-3">Mã đơn</th>
                  <th className="py-2.5 pr-3">Khách hàng</th>
                  <th className="py-2.5 pr-3">Tổng tiền</th>
                  <th className="py-2.5 pr-3">Trạng thái</th>
                  <th className="py-2.5 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-seller-outline-variant font-seller-body text-sm">
                {loading && recentOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-xs text-seller-on-surface-variant"
                    >
                      Đang tải dữ liệu đơn hàng...
                    </td>
                  </tr>
                ) : recentOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-xs text-seller-on-surface-variant"
                    >
                      Chưa có đơn hàng nào trong hệ thống.
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((order) => (
                    <tr key={order.order_id || order.id}>
                      <td className="py-3 pr-3 font-seller-mono text-[13px] text-seller-primary whitespace-nowrap">
                        {order.id}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span className="font-seller-headline font-semibold text-sm text-seller-on-surface block">
                          {order.customer}
                        </span>
                        <span className="text-xs text-seller-on-surface-variant">
                          {order.date}
                        </span>
                      </td>
                      <td className="py-3 pr-3 font-seller-headline font-semibold tabular-nums whitespace-nowrap">
                        {formatPrice(order.total)}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded font-seller-headline font-semibold text-xs ${getOrderBadgeClass(
                            order.status
                          )}`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="px-2.5 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary transition-colors duration-150"
                        >
                          Xem
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Cột phải: Cảnh báo sắp hết hàng + Sản phẩm bán chạy */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-seller-headline text-lg font-semibold text-seller-secondary">
                Cảnh báo sắp hết hàng
              </h2>
              <Link
                to="/seller/products?view=inventory"
                className="font-seller-headline font-semibold text-xs text-seller-primary hover:underline"
              >
                Kho hàng →
              </Link>
            </div>

            {lowStockProducts.length === 0 ? (
              <p className="font-seller-body text-sm text-seller-on-surface-variant py-2">
                Tất cả sản phẩm hiện đều đủ tồn kho.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {lowStockProducts.map((item) => {
                  const isOut = item.stock === 0;
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded border flex items-center justify-between gap-3 ${
                        isOut
                          ? "bg-seller-error-container/50 border-seller-error/30"
                          : "bg-seller-warning-container/60 border-seller-warning/30"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-seller-headline font-semibold text-sm text-seller-on-surface truncate">
                          {item.name}
                        </p>
                        <p
                          className={`font-seller-body text-xs tabular-nums ${
                            isOut
                              ? "text-seller-on-error-container"
                              : "text-seller-on-warning-container"
                          }`}
                        >
                          {isOut
                            ? "Đã hết hàng (0 sản phẩm)"
                            : `Còn lại: ${item.stock} sản phẩm`}
                        </p>
                      </div>
                      <Link
                        to="/seller/products?view=inventory"
                        className="px-3 py-1 rounded bg-seller-surface border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-secondary hover:border-seller-primary shrink-0"
                      >
                        Nhập thêm
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-seller-headline text-lg font-semibold text-seller-secondary">
                Sản phẩm bán chạy
              </h2>
              <Link
                to="/seller/products?view=products"
                className="font-seller-headline font-semibold text-xs text-seller-primary hover:underline"
              >
                Tất cả SP →
              </Link>
            </div>

            {topSellingProducts.length === 0 ? (
              <p className="font-seller-body text-sm text-seller-on-surface-variant py-2">
                Chưa có dữ liệu sản phẩm bán chạy.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {topSellingProducts.map((product) => (
                  <div key={product.id} className="flex items-center gap-3">
                    <img
                      src={product.image || FALLBACK_PRODUCT_IMG}
                      alt={product.name}
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_PRODUCT_IMG;
                      }}
                      className="w-11 h-11 rounded object-cover border border-seller-outline-variant shrink-0 bg-seller-surface-container"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-seller-headline font-semibold text-sm text-seller-on-surface truncate">
                        {product.name}
                      </p>
                      <p className="font-seller-body text-xs text-seller-on-surface-variant tabular-nums">
                        Đã bán: {product.sold} • Tồn: {product.stock}
                      </p>
                    </div>
                    <span className="font-seller-headline font-semibold text-xs text-seller-primary tabular-nums whitespace-nowrap">
                      {formatPrice(product.promo_price || product.price)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <OrderDetailModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
      />

      {logoutModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-seller-secondary/50 p-4"
          onClick={() => setLogoutModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="seller-logout-title"
            className="w-full max-w-sm rounded-xl bg-seller-surface border border-seller-outline-variant p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3
                id="seller-logout-title"
                className="font-seller-headline text-lg font-semibold text-seller-secondary"
              >
                Xác nhận đăng xuất
              </h3>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setLogoutModalOpen(false)}
                className="w-8 h-8 rounded-full border border-seller-outline-variant flex items-center justify-center text-seller-on-surface hover:border-seller-primary"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="font-seller-body text-sm text-seller-on-surface-variant">
              Bạn muốn đăng xuất khỏi tài khoản người bán SportPro Store?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                className="px-4 py-2 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutModalOpen(false);
                  logoutAction.current?.();
                }}
                className="px-4 py-2 rounded bg-seller-error text-white font-seller-headline font-semibold text-xs hover:opacity-90"
              >
                Đăng xuất
              </button>
            </div>
          </div>
        </div>
      )}
    </SellerLayout>
  );
}
