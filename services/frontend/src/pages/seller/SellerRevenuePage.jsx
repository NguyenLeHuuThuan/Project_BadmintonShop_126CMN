import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  Search,
  Wallet,
  X,
} from "lucide-react";
import SellerLayout from "../../layouts/Seller/SellerLayout";
import SellerRevenueOverviewChart from "../../components/common/Seller/SellerRevenueOverviewChart";
import TransactionDetailModal from "../../components/common/Seller/TransactionDetailModal";
import sellerRevenueApi, {
  formatDateVN,
  getDateRangeForPeriod,
  PAYMENT_PROVIDER_META,
  PAYMENT_STATUS_META,
  REVENUE_GROUP_BY_OPTIONS,
  REVENUE_PERIOD_OPTIONS,
  toIsoDateLocal,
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
            className={`w-8 h-8 rounded font-seller-headline font-semibold text-xs border transition-colors duration-150 tabular-nums ${
              page === currentPage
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

const EMPTY_SUMMARY = {
  totalRevenue: 0,
  paidRevenue: 0,
  netReceivedAmount: 0,
  grossCollectedAmount: 0,
  pendingAmount: 0,
  refundedAmount: 0,
  failedAmount: 0,
  totalOrdersCount: 0,
  paidOrdersCount: 0,
  cancelledOrdersCount: 0,
  totalTransactions: 0,
  succeededTransactions: 0,
  pendingTransactions: 0,
  failedTransactions: 0,
  refundedTransactions: 0,
  byProvider: {},
};

export default function SellerRevenuePage() {
  const todayIso = useMemo(() => toIsoDateLocal(new Date()), []);
  const monthStartIso = useMemo(() => {
    const now = new Date();
    return toIsoDateLocal(new Date(now.getFullYear(), now.getMonth(), 1));
  }, []);

  const [activeTab, setActiveTab] = useState("overview");
  const [period, setPeriod] = useState("30d");
  const [groupBy, setGroupBy] = useState("day");
  const [customStart, setCustomStart] = useState(monthStartIso);
  const [customEnd, setCustomEnd] = useState(todayIso);

  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [revenueSeries, setRevenueSeries] = useState([]);
  const [revenueTableRows, setRevenueTableRows] = useState([]);
  const [statsLoading, setStatsLoading] = useState(true);

  const [transactions, setTransactions] = useState([]);
  const [txPagination, setTxPagination] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 5,
    total: 0,
  });
  const [historyLoading, setHistoryLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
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
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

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

  // Tự động gợi ý groupBy phù hợp khi đổi sang Toàn thời gian / Năm nay
  const handlePeriodChange = (nextPeriod) => {
    setPeriod(nextPeriod);
    if (nextPeriod === "this_year" && groupBy === "day") {
      setGroupBy("month");
    } else if (nextPeriod === "today" && groupBy !== "day") {
      setGroupBy("day");
    }
  };

  // 1. Tải thống kê doanh thu (ngày / tháng / năm) & số tiền thực nhận
  useEffect(() => {
    let cancelled = false;
    setStatsLoading(true);
    setErrorMsg("");

    const params = {
      period,
      group_by: groupBy,
      ...(period === "custom"
        ? { start_date: customStart, end_date: customEnd }
        : {}),
    };

    sellerRevenueApi
      .getStatistics(params)
      .then((res) => {
        if (!cancelled && res?.success) {
          setSummary(res.data?.summary || EMPTY_SUMMARY);
          setRevenueSeries(res.data?.series || []);
          setRevenueTableRows(res.data?.tableRows || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err?.response?.data?.message ||
              "Không thể tải thống kê doanh thu từ máy chủ."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setStatsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [period, groupBy, customStart, customEnd, reloadTick]);

  // 2. Tải lịch sử giao dịch có lọc & phân trang từ Backend
  useEffect(() => {
    let cancelled = false;
    setHistoryLoading(true);

    const params = {
      period,
      ...(period === "custom"
        ? { start_date: customStart, end_date: customEnd }
        : {}),
      ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      ...(providerFilter !== "all" ? { provider: providerFilter } : {}),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      page: txPage,
      per_page: txPageSize,
    };

    sellerRevenueApi
      .getHistory(params)
      .then((res) => {
        if (!cancelled && res?.success) {
          setTransactions(res.data?.items || []);
          if (res.data?.pagination) {
            setTxPagination(res.data.pagination);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err?.response?.data?.message ||
              "Không thể tải lịch sử giao dịch từ máy chủ."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    period,
    customStart,
    customEnd,
    statusFilter,
    providerFilter,
    debouncedSearch,
    txPage,
    txPageSize,
    reloadTick,
  ]);

  useEffect(() => {
    setStatsPage(1);
    setTxPage(1);
  }, [period, customStart, customEnd]);

  useEffect(() => {
    setStatsPage(1);
  }, [groupBy, statsPageSize]);

  useEffect(() => {
    setTxPage(1);
  }, [debouncedSearch, statusFilter, providerFilter, txPageSize]);

  const statsTotalPages = Math.max(
    1,
    Math.ceil(revenueTableRows.length / statsPageSize)
  );
  const paginatedStatsRows = revenueTableRows.slice(
    (statsPage - 1) * statsPageSize,
    statsPage * statsPageSize
  );

  const resetTransactionFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("all");
    setProviderFilter("all");
  };

  const handleExportCsv = () => {
    if (revenueTableRows.length === 0) {
      pushToast("Không có dữ liệu thống kê để xuất báo cáo.");
      return;
    }

    const headers = [
      "Thoi gian",
      "So don hang",
      "Tong giao dich",
      "Giao dich thanh cong",
      "Tong gia tri don (VND)",
      "Hoan tra (VND)",
      "So tien thuc nhan (VND)",
    ];

    const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;

    const lines = [
      headers.map(escapeCsv).join(","),
      ...revenueTableRows.map((row) =>
        [
          row.displayDate || formatDateVN(row.date),
          row.ordersCount,
          row.transactionsCount,
          row.succeededTransactionsCount ?? 0,
          row.grossRevenue ?? 0,
          row.refundedAmount ?? 0,
          row.netReceivedAmount ?? row.revenue ?? 0,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `thong-ke-doanh-thu-${groupBy}-${todayIso}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    pushToast("Đã xuất file báo cáo doanh thu (.csv mở bằng Excel).");
  };

  const groupByTitleLabel =
    groupBy === "year"
      ? "theo năm"
      : groupBy === "month"
        ? "theo tháng"
        : "theo ngày";

  const tabClass = (tabKey) =>
    activeTab === tabKey
      ? "px-4 py-2 rounded bg-seller-secondary text-white font-seller-headline font-semibold text-xs transition-colors duration-150"
      : "px-4 py-2 rounded border border-seller-outline-variant bg-seller-surface text-seller-on-surface font-seller-headline font-semibold text-xs hover:border-seller-primary transition-colors duration-150";

  const providerRows = ["stripe", "cod"]
    .map((key) => summary.byProvider?.[key])
    .filter(Boolean);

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
            Quản lý doanh thu & Giao dịch
          </h1>
          <p className="font-seller-body text-sm text-seller-on-surface-variant mt-1">
            Thống kê doanh thu ngày/tháng/năm, lịch sử giao dịch và số tiền thực nhận của SportPro Store
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded bg-seller-surface border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-secondary tabular-nums">
            <Calendar
              className="w-3.5 h-3.5 text-seller-primary shrink-0"
              aria-hidden="true"
            />
            <span>
              {dateRange.start && dateRange.end
                ? `${formatDateVN(dateRange.start)} — ${formatDateVN(dateRange.end)}`
                : "Toàn bộ lịch sử"}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            disabled={statsLoading || historyLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-seller-outline-variant bg-seller-surface text-seller-on-surface hover:border-seller-primary font-seller-headline font-semibold text-xs disabled:opacity-50 transition-colors duration-150"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                statsLoading || historyLoading ? "animate-spin" : ""
              }`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Làm mới</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-seller-primary hover:bg-seller-primary-hover text-white font-seller-headline font-semibold text-xs transition-colors duration-150 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Xuất báo cáo Excel</span>
          </button>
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

      {/* Bộ lọc khoảng thời gian + Nhóm thống kê Ngày / Tháng / Năm */}
      <section className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {REVENUE_PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => handlePeriodChange(opt.key)}
                className={`px-3 py-1.5 rounded font-seller-headline font-semibold text-xs transition-colors duration-150 ${
                  period === opt.key
                    ? "bg-seller-primary text-white"
                    : "border border-seller-outline-variant bg-seller-surface text-seller-on-surface hover:border-seller-primary"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Nhóm theo:
            </span>
            <div className="inline-flex rounded border border-seller-outline-variant bg-seller-surface-low p-0.5">
              {REVENUE_GROUP_BY_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setGroupBy(opt.key)}
                  className={`px-2.5 py-1 rounded font-seller-headline font-semibold text-xs transition-colors duration-150 ${
                    groupBy === opt.key
                      ? "bg-seller-secondary text-white"
                      : "text-seller-on-surface-variant hover:text-seller-on-surface"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {period === "custom" && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-seller-outline-variant text-xs font-seller-body">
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
      </section>

      {/* 5 Thẻ KPI: Tổng giá trị đơn, Số tiền thực nhận, Chờ thu, Tổng giao dịch, Hoàn trả */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Tổng giá trị đơn
            </span>
            <Wallet
              className="w-4 h-4 text-seller-secondary shrink-0"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-lg font-bold text-seller-secondary tabular-nums leading-tight">
            {formatPrice(summary.totalRevenue)}
          </p>
          <span className="font-seller-body text-xs text-seller-on-surface-variant tabular-nums">
            {summary.totalOrdersCount} đơn chưa hủy
          </span>
        </div>

        <div className="rounded-lg bg-seller-surface border border-seller-primary/40 p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-seller-headline font-semibold text-xs text-seller-primary">
              Số tiền thực nhận
            </span>
            <CheckCircle2
              className="w-4 h-4 text-seller-primary shrink-0"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-lg font-bold text-seller-primary tabular-nums leading-tight">
            {formatPrice(summary.netReceivedAmount)}
          </p>
          <span className="font-seller-body text-xs text-seller-on-primary-container bg-seller-primary-container self-start px-2 py-0.5 rounded tabular-nums">
            {summary.succeededTransactions} giao dịch thành công
          </span>
        </div>

        <div className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              Đang chờ thu (COD)
            </span>
            <Clock
              className="w-4 h-4 text-seller-warning shrink-0"
              aria-hidden="true"
            />
          </div>
          <p className="font-seller-headline text-lg font-bold text-seller-secondary tabular-nums leading-tight">
            {formatPrice(summary.pendingAmount)}
          </p>
          <span className="font-seller-body text-xs text-seller-on-warning-container bg-seller-warning-container self-start px-2 py-0.5 rounded tabular-nums">
            {summary.pendingTransactions} giao dịch đang xử lý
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
          <span className="font-seller-body text-xs text-seller-on-surface-variant tabular-nums">
            {summary.paidOrdersCount} đơn paid • {summary.failedTransactions} lỗi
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
          <span className="font-seller-body text-xs text-seller-on-surface-variant tabular-nums">
            {summary.refundedTransactions} giao dịch refunded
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
          Tổng quan & Thống kê ({groupByTitleLabel})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("transactions")}
          className={tabClass("transactions")}
        >
          Lịch sử doanh thu & Giao dịch ({txPagination.total})
        </button>
      </div>

      {/* TAB 1: TỔNG QUAN DOANH THU & ĐỐI SOÁT THỰC NHẬN */}
      {activeTab === "overview" && (
        <div className="flex flex-col gap-6">
          <SellerRevenueOverviewChart data={revenueSeries} />

          {/* Đối soát giao dịch & số tiền thực nhận theo phương thức (Stripe / COD) */}
          {providerRows.length > 0 && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {providerRows.map((prov) => {
                const meta = PAYMENT_PROVIDER_META[prov.provider] || {
                  label: prov.provider,
                };
                return (
                  <div
                    key={prov.provider}
                    className="rounded-lg bg-seller-surface border border-seller-outline-variant p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between border-b border-seller-outline-variant pb-2.5">
                      <span className="font-seller-headline font-bold text-sm text-seller-secondary">
                        Kênh thanh toán: {meta.label}
                      </span>
                      <span className="font-seller-mono text-xs text-seller-on-surface-variant tabular-nums">
                        {prov.succeededCount}/{prov.count} giao dịch thành công
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-seller-on-surface-variant">
                          Thực nhận
                        </p>
                        <p className="font-seller-headline font-bold text-seller-primary tabular-nums mt-0.5">
                          {formatPrice(prov.netReceivedAmount)}
                        </p>
                      </div>
                      <div>
                        <p className="text-seller-on-surface-variant">
                          Chờ thu
                        </p>
                        <p className="font-seller-headline font-semibold text-seller-on-surface tabular-nums mt-0.5">
                          {formatPrice(prov.pendingAmount)}
                        </p>
                      </div>
                      <div>
                        <p className="text-seller-on-surface-variant">
                          Hoàn trả
                        </p>
                        <p className="font-seller-headline font-semibold text-seller-error tabular-nums mt-0.5">
                          {formatPrice(prov.refundedAmount)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* Bảng thống kê doanh thu theo ngày / tháng / năm */}
          <section className="rounded-lg bg-seller-surface border border-seller-outline-variant p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-seller-headline text-lg font-semibold text-seller-secondary">
                  Thống kê doanh thu {groupByTitleLabel}
                </h2>
                <p className="font-seller-body text-xs text-seller-on-surface-variant">
                  Tổng hợp số đơn hàng, giao dịch thành công, hoàn trả và số tiền thực nhận {groupByTitleLabel}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-seller-surface-low border-b border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
                    <th className="p-3.5">Thời gian</th>
                    <th className="p-3.5 text-center">Số đơn hàng</th>
                    <th className="p-3.5 text-center">Giao dịch (TC/Tổng)</th>
                    <th className="p-3.5 text-right">Tổng giá trị đơn</th>
                    <th className="p-3.5 text-right">Hoàn trả</th>
                    <th className="p-3.5 text-right">Số tiền thực nhận</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-seller-outline-variant font-seller-body text-sm">
                  {statsLoading && paginatedStatsRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-8 text-center text-seller-on-surface-variant"
                      >
                        Đang tải thống kê doanh thu...
                      </td>
                    </tr>
                  ) : paginatedStatsRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-8 text-center text-seller-on-surface-variant"
                      >
                        Không có dữ liệu thống kê trong khoảng thời gian đã chọn.
                      </td>
                    </tr>
                  ) : (
                    paginatedStatsRows.map((row) => (
                      <tr
                        key={row.date}
                        className="hover:bg-seller-surface-low/60"
                      >
                        <td className="p-3.5 font-seller-headline font-semibold text-seller-on-surface tabular-nums whitespace-nowrap">
                          {row.displayDate || formatDateVN(row.date)}
                        </td>
                        <td className="p-3.5 text-center tabular-nums whitespace-nowrap">
                          {row.ordersCount}
                        </td>
                        <td className="p-3.5 text-center tabular-nums whitespace-nowrap">
                          {row.succeededTransactionsCount ?? 0}/
                          {row.transactionsCount}
                        </td>
                        <td className="p-3.5 text-right tabular-nums whitespace-nowrap">
                          {formatPrice(row.grossRevenue ?? 0)}
                        </td>
                        <td className="p-3.5 text-right text-seller-error tabular-nums whitespace-nowrap">
                          {formatPrice(row.refundedAmount ?? 0)}
                        </td>
                        <td className="p-3.5 text-right font-seller-headline font-semibold text-seller-primary tabular-nums whitespace-nowrap">
                          {formatPrice(row.netReceivedAmount ?? row.revenue)}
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
              pageSizeOptions={[5, 10, 20]}
            />
          </section>
        </div>
      )}

      {/* TAB 2: LỊCH SỬ DOANH THU & GIAO DỊCH */}
      {activeTab === "transactions" && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-seller-headline text-[20px] font-bold text-seller-secondary">
              Lịch sử doanh thu & Giao dịch thanh toán
            </h2>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-initial">
                <Search
                  className="w-4 h-4 text-seller-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tìm mã giao dịch, mã đơn, khách..."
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
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-seller-surface-low border-b border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
                    <th className="p-3.5">Mã giao dịch</th>
                    <th className="p-3.5">Mã đơn / Khách hàng</th>
                    <th className="p-3.5">Ngày giao dịch</th>
                    <th className="p-3.5">Phương thức</th>
                    <th className="p-3.5 text-right">Giá trị GD</th>
                    <th className="p-3.5 text-right">Thực nhận</th>
                    <th className="p-3.5">Trạng thái</th>
                    <th className="p-3.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-seller-outline-variant font-seller-body text-sm">
                  {historyLoading && transactions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="p-10 text-center text-seller-on-surface-variant"
                      >
                        Đang tải lịch sử giao dịch...
                      </td>
                    </tr>
                  ) : transactions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-10 text-center">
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
                    transactions.map((tx) => {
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
                          <td className="p-3.5 whitespace-nowrap">
                            <span className="font-seller-mono text-[13px] text-seller-secondary block">
                              {tx.order_code}
                            </span>
                            <span className="text-xs text-seller-on-surface-variant">
                              {tx.shipping_name}
                            </span>
                          </td>
                          <td className="p-3.5 tabular-nums whitespace-nowrap">
                            {formatDateVN(tx.created_at)}
                          </td>
                          <td className="p-3.5 whitespace-nowrap">
                            {providerMeta.label}
                          </td>
                          <td className="p-3.5 text-right tabular-nums whitespace-nowrap">
                            {formatPrice(tx.amount)}
                          </td>
                          <td className="p-3.5 text-right font-seller-headline font-semibold text-seller-primary tabular-nums whitespace-nowrap">
                            {formatPrice(tx.net_received ?? 0)}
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

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-seller-outline-variant">
              {transactions.length === 0 ? (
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
                transactions.map((tx) => {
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
                            {tx.order_code} • {tx.shipping_name}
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
                        <div>
                          <span className="text-xs text-seller-on-surface-variant block">
                            Thực nhận:
                          </span>
                          <span className="font-seller-headline font-bold text-sm text-seller-primary tabular-nums">
                            {formatPrice(tx.net_received ?? 0)}
                          </span>
                        </div>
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
                currentPage={txPagination.current_page}
                totalPages={txPagination.last_page}
                totalItems={txPagination.total}
                pageSize={txPageSize}
                onPageChange={setTxPage}
                onPageSizeChange={setTxPageSize}
                pageSizeOptions={[5, 10, 20]}
              />
            </div>
          </div>
        </section>
      )}

      <TransactionDetailModal
        transaction={selectedTransaction}
        onClose={() => setSelectedTransaction(null)}
      />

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
