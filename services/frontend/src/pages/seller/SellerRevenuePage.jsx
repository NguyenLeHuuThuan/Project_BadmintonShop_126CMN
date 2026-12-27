import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileSpreadsheet,
  ReceiptText,
  RotateCcw,
  Search,
  Wallet,
  X,
} from "lucide-react";
import SellerLayout from "../../layouts/Seller/SellerLayout";
import SellerRevenueOverviewChart from "../../components/common/Seller/SellerRevenueOverviewChart";
import TransactionDetailModal from "../../components/common/Seller/TransactionDetailModal";
import sellerRevenueApi, {
  buildRevenueByDateSeries,
  computeRevenueSummary,
  DEMO_REFERENCE_DATE,
  formatDateVN,
  getDateRangeForPeriod,
  PAYMENT_PROVIDER_META,
  PAYMENT_STATUS_META,
  REVENUE_PERIOD_OPTIONS,
} from "../../api/Seller/sellerRevenueApi";
import { formatPrice } from "../../utils/formatCurrency";

function TablePagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [5, 10, 20],
}) {
  if (totalItems === 0) return null;

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, currentPage * pageSize);
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-seller-outline-variant">
      <div className="flex flex-wrap items-center gap-3 text-xs font-seller-body text-seller-on-surface-variant">
        <span className="tabular-nums">
          Hiển thị {startItem}–{endItem} trên {totalItems} bản ghi
        </span>
        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5">
            <span>Số dòng:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded border border-seller-outline-variant bg-seller-surface px-2 py-1 font-seller-headline font-semibold text-xs text-seller-on-surface focus:outline-none focus:border-seller-primary"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Trang trước"
          className="w-8 h-8 rounded border border-seller-outline-variant bg-seller-surface flex items-center justify-center text-seller-on-surface hover:border-seller-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>

        {pages.map((page) => (
          <button
            key={page}
            type="button"
            onClick={() => onPageChange(page)}
            aria-current={page === currentPage ? "page" : undefined}
            className={`w-8 h-8 rounded font-seller-headline font-semibold text-xs border transition-colors duration-150 tabular-nums ${page === currentPage
                ? "bg-seller-secondary text-white border-seller-secondary"
                : "bg-seller-surface text-seller-on-surface border-seller-outline-variant hover:border-seller-primary"
              }`}
          >
            {page}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label="Trang sau"
          className="w-8 h-8 rounded border border-seller-outline-variant bg-seller-surface flex items-center justify-center text-seller-on-surface hover:border-seller-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default function SellerRevenuePage() {
  const [activeTab, setActiveTab] = useState("overview");
  const [period, setPeriod] = useState("30d");
  const [customStart, setCustomStart] = useState("2026-12-01");
  const [customEnd, setCustomEnd] = useState(DEMO_REFERENCE_DATE);

  const [allTransactions, setAllTransactions] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [providerFilter, setProviderFilter] = useState("all");

  const [statsPage, setStatsPage] = useState(1);
  const [statsPageSize, setStatsPageSize] = useState(5);

  const [txPage, setTxPage] = useState(1);
  const [txPageSize, setTxPageSize] = useState(5);

  const [selectedTransaction, setSelectedTransaction] = useState(null);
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
    sellerRevenueApi.getTransactions().then((res) => {
      if (!cancelled && res?.success) {
        setAllTransactions(res.data || []);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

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

  const dateRange = useMemo(
    () => getDateRangeForPeriod(period, customStart, customEnd),
    [period, customStart, customEnd]
  );

  // Giao dịch thuộc khoảng thời gian đang chọn
  const periodTransactions = useMemo(() => {
    return allTransactions.filter((tx) => {
      const txDate = tx.created_at.slice(0, 10);
      if (dateRange.start && txDate < dateRange.start) return false;
      if (dateRange.end && txDate > dateRange.end) return false;
      return true;
    });
  }, [allTransactions, dateRange]);

  const summary = useMemo(
    () => computeRevenueSummary(periodTransactions),
    [periodTransactions]
  );

  const revenueByDate = useMemo(
    () => buildRevenueByDateSeries(periodTransactions),
    [periodTransactions]
  );

  // Sắp xếp bảng thống kê theo ngày mới nhất lên đầu
  const revenueTableRows = useMemo(
    () => [...revenueByDate].reverse(),
    [revenueByDate]
  );

  const statsTotalPages = Math.max(
    1,
    Math.ceil(revenueTableRows.length / statsPageSize)
  );
  const paginatedStatsRows = revenueTableRows.slice(
    (statsPage - 1) * statsPageSize,
    statsPage * statsPageSize
  );

  // Lọc thêm cho bảng lịch sử giao dịch
  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodTransactions.filter((tx) => {
      const matchStatus = statusFilter === "all" || tx.status === statusFilter;
      const matchProvider =
        providerFilter === "all" || tx.provider === providerFilter;
      const matchQuery =
        !q ||
        tx.transaction_id.toLowerCase().includes(q) ||
        tx.order_code.toLowerCase().includes(q) ||
        tx.shipping_name.toLowerCase().includes(q);
      return matchStatus && matchProvider && matchQuery;
    });
  }, [periodTransactions, searchQuery, statusFilter, providerFilter]);

  const txTotalPages = Math.max(
    1,
    Math.ceil(filteredTransactions.length / txPageSize)
  );
  const paginatedTransactions = filteredTransactions.slice(
    (txPage - 1) * txPageSize,
    txPage * txPageSize
  );

  // Reset trang khi thay đổi bộ lọc
  useEffect(() => {
    setStatsPage(1);
    setTxPage(1);
  }, [period, customStart, customEnd]);

  useEffect(() => {
    setTxPage(1);
  }, [searchQuery, statusFilter, providerFilter, txPageSize]);

  useEffect(() => {
    setStatsPage(1);
  }, [statsPageSize]);

  const resetTransactionFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setProviderFilter("all");
  };

  const tabClass = (tabKey) =>
    activeTab === tabKey
      ? "px-4 py-2 rounded bg-seller-secondary text-white font-seller-headline font-semibold text-xs transition-colors duration-150"
      : "px-4 py-2 rounded border border-seller-outline-variant bg-seller-surface text-seller-on-surface font-seller-headline font-semibold text-xs hover:border-seller-primary transition-colors duration-150";

  return (
    <SellerLayout
      breadcrumb="Doanh thu & Giao dịch"
      toasts={toasts}
      onLogout={(logout) => {
        logoutAction.current = logout;
        setLogoutModalOpen(true);
      }}
    >
      {/* Tiêu đề trang + Khoảng thời gian đang chọn */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-seller-headline text-[26px] sm:text-[28px] font-bold text-seller-secondary leading-tight">
            Quản lý doanh thu
          </h1>
          <p className="font-seller-body text-sm text-seller-on-surface-variant mt-1">
            Theo dõi doanh thu đơn hàng và lịch sử giao dịch thanh toán của SportPro Store
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded bg-seller-surface border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-secondary tabular-nums">
            <Calendar
              className="w-3.5 h-3.5 text-seller-primary shrink-0"
              aria-hidden="true"
            />
            <span>
              {formatDateVN(dateRange.start)} — {formatDateVN(dateRange.end)}
            </span>
          </div>

          <button
            type="button"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-seller-primary hover:bg-seller-primary-hover text-white font-seller-headline font-semibold text-xs transition-colors duration-150 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Xuất Excel theo tháng</span>
          </button>
        </div>
      </div>

      {/* Bộ lọc thời gian đồng bộ Seller Design System */}
      <section className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {REVENUE_PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setPeriod(opt.key)}
                className={`px-3 py-1.5 rounded font-seller-headline font-semibold text-xs transition-colors duration-150 ${period === opt.key
                    ? "bg-seller-primary text-white"
                    : "border border-seller-outline-variant bg-seller-surface text-seller-on-surface hover:border-seller-primary"
                  }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {period === "custom" && (
            <div className="flex flex-wrap items-center gap-2 text-xs font-seller-body">
              <label className="flex items-center gap-1.5 text-seller-on-surface-variant">
                <span>Từ:</span>
                <input
                  type="date"
                  value={customStart}
                  max={customEnd}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="rounded border border-seller-outline-variant bg-seller-surface px-2.5 py-1.5 font-seller-body text-xs text-seller-on-surface focus:outline-none focus:border-seller-primary"
                />
              </label>
              <label className="flex items-center gap-1.5 text-seller-on-surface-variant">
                <span>Đến:</span>
                <input
                  type="date"
                  value={customEnd}
                  min={customStart}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="rounded border border-seller-outline-variant bg-seller-surface px-2.5 py-1.5 font-seller-body text-xs text-seller-on-surface focus:outline-none focus:border-seller-primary"
                />
              </label>
            </div>
          )}
        </div>
      </section>

      {/* 6 Thẻ thống kê doanh thu (chỉ sử dụng chỉ số xác định được từ bảng orders & payments) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Tổng doanh thu
            </span>
            <Wallet
              className="w-4 h-4 text-seller-primary shrink-0"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-lg font-bold text-seller-secondary tabular-nums leading-tight">
            {formatPrice(summary.totalRevenue)}
          </p>
          <span className="font-seller-body text-xs text-seller-on-surface-variant">
            Đơn chưa hủy
          </span>
        </div>

        <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Doanh thu đã thanh toán
            </span>
            <CheckCircle2
              className="w-4 h-4 text-seller-primary shrink-0"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-lg font-bold text-seller-primary tabular-nums leading-tight">
            {formatPrice(summary.paidRevenue)}
          </p>
          <span className="font-seller-body text-xs text-seller-on-primary-container bg-seller-primary-container self-start px-2 py-0.5 rounded">
            Đã thu thành công
          </span>
        </div>

        <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Đơn đã thanh toán
            </span>
            <ReceiptText
              className="w-4 h-4 text-seller-primary shrink-0"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-[22px] font-bold text-seller-secondary tabular-nums leading-tight">
            {summary.paidOrdersCount}
          </p>
          <span className="font-seller-body text-xs text-seller-on-surface-variant">
            Trạng thái paid
          </span>
        </div>

        <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Tổng số giao dịch
            </span>
            <CreditCard
              className="w-4 h-4 text-seller-secondary shrink-0"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-[22px] font-bold text-seller-secondary tabular-nums leading-tight">
            {summary.totalTransactions}
          </p>
          <span className="font-seller-body text-xs text-seller-on-surface-variant">
            Stripe & COD
          </span>
        </div>
        <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Số tiền hoàn trả
            </span>
            <RotateCcw
              className="w-4 h-4 text-seller-error shrink-0"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-lg font-bold text-seller-error tabular-nums leading-tight">
            {formatPrice(summary.refundedAmount)}
          </p>
          <span className="font-seller-body text-xs text-seller-on-surface-variant">
            Giao dịch refunded
          </span>
        </div>
      </section>

      {/* Tabs phân chia Tổng quan doanh thu / Lịch sử giao dịch */}
      <div className="flex flex-wrap items-center gap-2 border-b border-seller-outline-variant pb-4">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={tabClass("overview")}
        >
          Tổng quan doanh thu
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("transactions")}
          className={tabClass("transactions")}
        >
          Lịch sử giao dịch ({periodTransactions.length})
        </button>
      </div>

      {/* TAB 1: TỔNG QUAN DOANH THU */}
      {activeTab === "overview" && (
        <div className="flex flex-col gap-6">
          <SellerRevenueOverviewChart data={revenueByDate} />

          {/* Bảng thống kê doanh thu theo thời gian */}
          <section className="rounded-lg bg-seller-surface border border-seller-outline-variant p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-seller-headline text-lg font-semibold text-seller-secondary">
                  Thống kê doanh thu theo ngày
                </h2>
                <p className="font-seller-body text-xs text-seller-on-surface-variant">
                  Tổng hợp số đơn hàng, số giao dịch và doanh thu đã thanh toán theo từng ngày
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-seller-surface-low border-b border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
                    <th className="p-3.5">Thời gian</th>
                    <th className="p-3.5 text-center">Số đơn hàng</th>
                    <th className="p-3.5 text-center">Số giao dịch</th>
                    <th className="p-3.5 text-right">Doanh thu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-seller-outline-variant font-seller-body text-sm">
                  {paginatedStatsRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="p-8 text-center text-seller-on-surface-variant"
                      >
                        Không có dữ liệu thống kê trong khoảng thời gian đã chọn.
                      </td>
                    </tr>
                  ) : (
                    paginatedStatsRows.map((row) => (
                      <tr key={row.date} className="hover:bg-seller-surface-low/60">
                        <td className="p-3.5 font-seller-headline font-semibold text-seller-on-surface tabular-nums whitespace-nowrap">
                          {formatDateVN(row.date)}
                        </td>
                        <td className="p-3.5 text-center tabular-nums whitespace-nowrap">
                          {row.ordersCount}
                        </td>
                        <td className="p-3.5 text-center tabular-nums whitespace-nowrap">
                          {row.transactionsCount}
                        </td>
                        <td className="p-3.5 text-right font-seller-headline font-semibold text-seller-primary tabular-nums whitespace-nowrap">
                          {formatPrice(row.revenue)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <TablePagination
              currentPage={statsPage}
              totalPages={statsTotalPages}
              totalItems={revenueTableRows.length}
              pageSize={statsPageSize}
              onPageChange={setStatsPage}
              onPageSizeChange={setStatsPageSize}
              pageSizeOptions={[5, 10]}
            />
          </section>
        </div>
      )}

      {/* TAB 2: LỊCH SỬ GIAO DỊCH */}
      {activeTab === "transactions" && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-seller-headline text-[20px] font-bold text-seller-secondary">
              Danh sách giao dịch thanh toán
            </h2>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-initial">
                <Search
                  className="w-4 h-4 text-seller-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm mã giao dịch, mã đơn..."
                  className="w-full sm:w-64 rounded border border-seller-outline-variant bg-seller-surface pl-9 pr-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
                />
              </div>

              <select
                aria-label="Lọc theo trạng thái giao dịch"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
              >
                <option value="all">Tất cả trạng thái</option>
                {Object.entries(PAYMENT_STATUS_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Lọc theo phương thức thanh toán"
                value={providerFilter}
                onChange={(e) => setProviderFilter(e.target.value)}
                className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
              >
                <option value="all">Tất cả phương thức</option>
                {Object.entries(PAYMENT_PROVIDER_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-0 sm:p-5 flex flex-col gap-4">
            {/* Bảng giao dịch trên Desktop / Tablet */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-seller-surface-low border-b border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
                    <th className="p-3.5">Mã giao dịch</th>
                    <th className="p-3.5">Mã đơn hàng</th>
                    <th className="p-3.5">Ngày giao dịch</th>
                    <th className="p-3.5">Phương thức</th>
                    <th className="p-3.5 text-right">Số tiền</th>
                    <th className="p-3.5">Trạng thái</th>
                    <th className="p-3.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-seller-outline-variant font-seller-body text-sm">
                  {paginatedTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-10 text-center">
                        <div className="flex flex-col items-center gap-2 text-seller-on-surface-variant">
                          <CreditCard className="w-8 h-8 text-seller-outline" />
                          <p className="font-seller-headline font-semibold text-sm text-seller-on-surface">
                            Không có giao dịch phù hợp
                          </p>
                          <button
                            type="button"
                            onClick={resetTransactionFilters}
                            className="mt-1 px-3 py-1.5 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-primary hover:border-seller-primary"
                          >
                            Đặt lại bộ lọc
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedTransactions.map((tx) => {
                      const statusMeta =
                        PAYMENT_STATUS_META[tx.status] ||
                        PAYMENT_STATUS_META.pending;
                      const providerMeta = PAYMENT_PROVIDER_META[
                        tx.provider
                      ] || { label: tx.provider };
                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-seller-surface-low/60"
                        >
                          <td className="p-3.5 font-seller-mono text-[13px] text-seller-primary whitespace-nowrap">
                            {tx.transaction_id}
                          </td>
                          <td className="p-3.5 font-seller-mono text-[13px] text-seller-secondary whitespace-nowrap">
                            {tx.order_code}
                          </td>
                          <td className="p-3.5 tabular-nums whitespace-nowrap">
                            {formatDateVN(tx.created_at)}
                          </td>
                          <td className="p-3.5 whitespace-nowrap">
                            {providerMeta.label}
                          </td>
                          <td className="p-3.5 text-right font-seller-headline font-semibold tabular-nums whitespace-nowrap">
                            {formatPrice(tx.amount)}
                          </td>
                          <td className="p-3.5 whitespace-nowrap">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded font-seller-headline font-semibold text-xs ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                          </td>
                          <td className="p-3.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedTransaction(tx)}
                              className="px-3 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary transition-colors duration-150"
                            >
                              Chi tiết
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Danh sách dạng Card trên Mobile (< 768px) để tránh tràn ngang */}
            <div className="md:hidden divide-y divide-seller-outline-variant">
              {paginatedTransactions.length === 0 ? (
                <div className="p-8 text-center flex flex-col items-center gap-2 text-seller-on-surface-variant">
                  <CreditCard className="w-8 h-8 text-seller-outline" />
                  <p className="font-seller-headline font-semibold text-sm text-seller-on-surface">
                    Không có giao dịch phù hợp
                  </p>
                  <button
                    type="button"
                    onClick={resetTransactionFilters}
                    className="mt-1 px-3 py-1.5 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-primary hover:border-seller-primary"
                  >
                    Đặt lại bộ lọc
                  </button>
                </div>
              ) : (
                paginatedTransactions.map((tx) => {
                  const statusMeta =
                    PAYMENT_STATUS_META[tx.status] ||
                    PAYMENT_STATUS_META.pending;
                  const providerMeta = PAYMENT_PROVIDER_META[tx.provider] || {
                    label: tx.provider,
                  };
                  return (
                    <div key={tx.id} className="p-4 flex flex-col gap-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-seller-mono text-xs text-seller-primary truncate">
                            {tx.transaction_id}
                          </p>
                          <p className="font-seller-mono text-xs text-seller-on-surface-variant">
                            {tx.order_code}
                          </p>
                        </div>
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded font-seller-headline font-semibold text-xs shrink-0 ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-seller-on-surface-variant">
                        <span>{providerMeta.label}</span>
                        <span className="tabular-nums">
                          {formatDateVN(tx.created_at)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-seller-outline-variant">
                        <span className="font-seller-headline font-bold text-sm text-seller-secondary tabular-nums">
                          {formatPrice(tx.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedTransaction(tx)}
                          className="px-3 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary"
                        >
                          Chi tiết
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-4 pb-4 sm:px-0 sm:pb-0">
              <TablePagination
                currentPage={txPage}
                totalPages={txTotalPages}
                totalItems={filteredTransactions.length}
                pageSize={txPageSize}
                onPageChange={setTxPage}
                onPageSizeChange={setTxPageSize}
                pageSizeOptions={[5, 10, 20]}
              />
            </div>
          </div>
        </section>
      )}

      {/* Modal chi tiết giao dịch */}
      <TransactionDetailModal
        transaction={selectedTransaction}
        onClose={() => setSelectedTransaction(null)}
      />

      {/* Modal xác nhận đăng xuất đồng bộ với SellerDashboardPage */}
      {logoutModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-seller-secondary/50 p-4"
          onClick={() => setLogoutModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="seller-revenue-logout-title"
            className="w-full max-w-sm rounded-xl bg-seller-surface border border-seller-outline-variant p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3
                id="seller-revenue-logout-title"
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
