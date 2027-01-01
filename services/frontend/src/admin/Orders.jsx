import { useEffect, useMemo, useRef, useState } from "react";
import {
    ConfirmModal,
    DataTable,
    FilterBar,
    Icon,
    KpiCard,
    KpiGrid,
    PageHeader,
    StatusBadge,
    Toast,
} from "./components";
import { formatDateTime, formatVND } from "./format";
import OrderDetails from "./OrderDetails";
import { nextStatuses, orderLabels, paymentLabels, paymentMethodLabels } from "./orderModel";
import {
    bulkUpdateAdminOrders,
    exportOrders,
    extractApiError,
    fetchAdminOrders,
    quantity,
} from "./orderRepository";

const emptyFilters = {
    search: "",
    order_status: "",
    payment_status: "",
    payment_method: "",
    handled_by: "",
    from_date: "",
    to_date: "",
};

const EMPTY_SUMMARY = {
    total_orders: 0,
    paid_revenue: 0,
    by_status: {
        pending: 0,
        confirmed: 0,
        shipping: 0,
        delivered: 0,
        cancelled: 0,
    },
};

function Options({ label, value, options, onChange }) {
    return (
        <label>
            {label}
            <select value={value} onChange={(e) => onChange(e.target.value)}>
                <option value="">Tất cả</option>
                {Object.entries(options).map(([key, name]) => (
                    <option key={key} value={key}>
                        {name}
                    </option>
                ))}
            </select>
        </label>
    );
}

function ToolButton({ label, icon, ...props }) {
    return (
        <button type="button" className="icon-btn" title={label} aria-label={label} {...props}>
            <Icon>{icon}</Icon>
        </button>
    );
}

export default function Orders() {
    const [orders, setOrders] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
    const [summary, setSummary] = useState(EMPTY_SUMMARY);
    const [handlers, setHandlers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [reloadTick, setReloadTick] = useState(0);

    const [filters, setFilters] = useState(emptyFilters);
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [quick, setQuick] = useState("all");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);
    const [ids, setIds] = useState([]);
    const [detail, setDetail] = useState(null);
    const [bulk, setBulk] = useState("");
    const [busy, setBusy] = useState(false);
    const [bulkError, setBulkError] = useState("");
    const [toast, setToast] = useState(null);
    const allRef = useRef(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(filters.search.trim());
        }, 300);
        return () => clearTimeout(timer);
    }, [filters.search]);

    useEffect(() => {
        if (!toast) return undefined;
        const timer = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(timer);
    }, [toast]);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setLoadError("");

        const params = {
            page,
            per_page: pageSize,
            sort_by: "id",
            sort_dir: "desc",
        };
        if (debouncedSearch) params.search = debouncedSearch;
        if (filters.order_status) params.order_status = filters.order_status;
        if (filters.payment_status) params.payment_status = filters.payment_status;
        if (filters.payment_method) params.payment_method = filters.payment_method;
        if (filters.handled_by) params.handled_by = filters.handled_by;
        if (filters.from_date) params.from_date = filters.from_date;
        if (filters.to_date) params.to_date = filters.to_date;

        fetchAdminOrders(params, controller.signal)
            .then((data) => {
                if (controller.signal.aborted) return;
                setOrders(Array.isArray(data.orders) ? data.orders : []);
                setMeta(
                    data.meta ?? {
                        current_page: page,
                        last_page: 1,
                        per_page: pageSize,
                        total: 0,
                    }
                );
                setSummary(data.summary ?? EMPTY_SUMMARY);
                setHandlers(Array.isArray(data.handlers) ? data.handlers : []);
                setIds([]);
            })
            .catch((err) => {
                if (controller.signal.aborted || err?.code === "ERR_CANCELED") return;
                setLoadError(extractApiError(err, "Không thể tải danh sách đơn hàng."));
                setOrders([]);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
    }, [
        debouncedSearch,
        filters.order_status,
        filters.payment_status,
        filters.payment_method,
        filters.handled_by,
        filters.from_date,
        filters.to_date,
        page,
        pageSize,
        reloadTick,
    ]);

    const handlerOptions = useMemo(
        () => Object.fromEntries(handlers.map((h) => [String(h.id), `${h.name} (${h.role})`])),
        [handlers]
    );

    const kpiCards = [
        { key: "all", label: "Tổng đơn", icon: "receipt_long", tone: "blue", value: summary.total_orders ?? 0 },
        {
            key: "pending",
            label: "Chờ xác nhận",
            icon: "schedule",
            tone: "amber",
            value: summary.by_status?.pending ?? 0,
        },
        {
            key: "shipping",
            label: "Đang giao",
            icon: "local_shipping",
            tone: "blue",
            value: summary.by_status?.shipping ?? 0,
        },
        {
            key: "delivered",
            label: "Hoàn thành",
            icon: "task_alt",
            tone: "green",
            value: summary.by_status?.delivered ?? 0,
        },
        {
            key: "cancelled",
            label: "Đã hủy",
            icon: "cancel",
            tone: "red",
            value: summary.by_status?.cancelled ?? 0,
        },
        {
            key: "revenue",
            label: "Doanh thu thực nhận",
            icon: "account_balance_wallet",
            tone: "green",
            value: formatVND(summary.paid_revenue ?? 0),
        },
    ];

    const selected = orders.filter((o) => ids.includes(o.id));
    const allChecked = orders.length > 0 && orders.every((o) => ids.includes(o.id));

    useEffect(() => {
        if (allRef.current) {
            allRef.current.indeterminate = !allChecked && orders.some((o) => ids.includes(o.id));
        }
    }, [allChecked, ids, orders]);

    function applyFilter(nextFilters, nextQuick = quick) {
        setFilters(nextFilters);
        setQuick(nextQuick);
        setPage(1);
        setIds([]);
    }

    function handleField(key, value) {
        applyFilter({ ...filters, [key]: value }, "all");
    }

    function handleQuickFilter(key) {
        if (key === "all") {
            applyFilter(emptyFilters, "all");
        } else if (key === "revenue") {
            applyFilter({ ...emptyFilters, payment_status: "paid" }, "revenue");
        } else {
            applyFilter({ ...emptyFilters, order_status: key }, key);
        }
    }

    function download(rows) {
        exportOrders(rows);
        setToast({ text: `Đã xuất ${rows.length} đơn hàng.`, error: false });
    }

    async function applyBulk() {
        setBusy(true);
        setBulkError("");
        try {
            const { updatedIds, failed } = await bulkUpdateAdminOrders(ids, { order_status: bulk });
            setBulk("");
            setIds([]);
            setReloadTick((t) => t + 1);
            if (failed.length === 0) {
                setToast({
                    text: `Đã cập nhật ${updatedIds.length} đơn hàng sang “${orderLabels[bulk]}”.`,
                    error: false,
                });
            } else {
                setToast({
                    text: `Đã cập nhật ${updatedIds.length} đơn, lỗi ${failed.length} đơn (${failed[0].message}).`,
                    error: true,
                });
            }
        } catch (err) {
            setBulkError(extractApiError(err, "Không thể cập nhật hàng loạt."));
        } finally {
            setBusy(false);
        }
    }

    const total = meta.total ?? 0;
    const current = meta.current_page ?? page;
    const pages = Math.max(1, meta.last_page ?? 1);
    const startIndex = total ? (current - 1) * pageSize + 1 : 0;
    const endIndex = Math.min(current * pageSize, total);

    const activeQuickCard = kpiCards.find((card) => card.key === quick);

    return (
        <>
            <PageHeader
                title="Quản lý đơn hàng"
                description="Theo dõi, lọc và cập nhật trạng thái đơn hàng từ hệ thống."
                action={
                    <div className="ad-actions" style={{ marginTop: 0 }}>
                        <button
                            type="button"
                            className="btn"
                            disabled={loading}
                            onClick={() => setReloadTick((t) => t + 1)}
                        >
                            <Icon>refresh</Icon>Tải lại
                        </button>
                        <button
                            type="button"
                            className="btn"
                            disabled={!orders.length}
                            onClick={() => download(orders)}
                        >
                            <Icon>download</Icon>Xuất CSV
                        </button>
                    </div>
                }
            />

            <KpiGrid label="Lọc nhanh đơn hàng">
                {kpiCards.map((card) => (
                    <KpiCard
                        key={card.key}
                        icon={card.icon}
                        tone={card.tone}
                        label={card.label}
                        value={loading && !total && card.key !== "revenue" ? "—" : card.value}
                        active={quick === card.key}
                        onClick={() => handleQuickFilter(card.key)}
                    />
                ))}
            </KpiGrid>

            <FilterBar title="Bộ lọc đơn hàng" onReset={() => applyFilter(emptyFilters, "all")}>
                <label className="find-order">
                    Tìm kiếm
                    <span className="search-input">
                        <Icon>search</Icon>
                        <input
                            type="search"
                            placeholder="Mã đơn, tên, SĐT, email, mã vận đơn, sản phẩm"
                            value={filters.search}
                            onChange={(e) => handleField("search", e.target.value)}
                        />
                    </span>
                </label>
                <Options
                    label="Trạng thái đơn"
                    value={filters.order_status}
                    options={orderLabels}
                    onChange={(v) => handleField("order_status", v)}
                />
                <Options
                    label="Thanh toán"
                    value={filters.payment_status}
                    options={paymentLabels}
                    onChange={(v) => handleField("payment_status", v)}
                />
                <Options
                    label="Phương thức"
                    value={filters.payment_method}
                    options={paymentMethodLabels}
                    onChange={(v) => handleField("payment_method", v)}
                />
                <Options
                    label="Người xử lý"
                    value={filters.handled_by}
                    options={handlerOptions}
                    onChange={(v) => handleField("handled_by", v)}
                />
                <label>
                    Từ ngày
                    <input
                        type="date"
                        max={filters.to_date || undefined}
                        value={filters.from_date}
                        onChange={(e) => handleField("from_date", e.target.value)}
                    />
                </label>
                <label>
                    Đến ngày
                    <input
                        type="date"
                        min={filters.from_date || undefined}
                        value={filters.to_date}
                        onChange={(e) => handleField("to_date", e.target.value)}
                    />
                </label>
            </FilterBar>

            <section className="ad-card ad-list">
                <div className="card-title">
                    <h2>
                        Danh sách đơn hàng <span className="count">{total}</span>
                    </h2>
                    {quick !== "all" && activeQuickCard && (
                        <button
                            type="button"
                            className="filter-chip"
                            onClick={() => handleQuickFilter("all")}
                        >
                            {activeQuickCard.label} <Icon>close</Icon>
                        </button>
                    )}
                </div>

                {!!ids.length && (
                    <div className="bulk-bar">
                        <b>Đã chọn {ids.length}</b>
                        {[
                            ["confirmed", "Xác nhận hàng loạt"],
                            ["shipping", "Chuyển sang đang giao"],
                        ].map(([target, label]) => (
                            <button
                                key={target}
                                type="button"
                                className="btn"
                                disabled={!selected.every((o) => nextStatuses(o).includes(target))}
                                onClick={() => {
                                    setBulkError("");
                                    setBulk(target);
                                }}
                            >
                                {label}
                            </button>
                        ))}
                        <button type="button" className="btn" onClick={() => download(selected)}>
                            Xuất danh sách
                        </button>
                        <button type="button" className="text-link" onClick={() => setIds([])}>
                            Bỏ chọn
                        </button>
                    </div>
                )}

                <DataTable
                    label="Danh sách đơn hàng"
                    className="orders-table"
                    columns={[
                        <input
                            type="checkbox"
                            aria-label="Chọn cả trang"
                            ref={allRef}
                            checked={allChecked}
                            disabled={!orders.length}
                            onChange={() =>
                                setIds(allChecked ? [] : orders.map((o) => o.id))
                            }
                        />,
                        "Mã đơn",
                        "Khách hàng",
                        "Người xử lý",
                        "SL",
                        "Tổng tiền",
                        "Thanh toán",
                        "Trạng thái",
                        "Ngày tạo",
                        "Thao tác",
                    ]}
                >
                    {!loading &&
                        orders.map((o) => (
                            <tr key={o.id}>
                                <td>
                                    <input
                                        aria-label={"Chọn " + o.order_code}
                                        type="checkbox"
                                        checked={ids.includes(o.id)}
                                        onChange={(e) =>
                                            setIds(
                                                e.target.checked
                                                    ? [...ids, o.id]
                                                    : ids.filter((id) => id !== o.id)
                                            )
                                        }
                                    />
                                </td>
                                <td>
                                    <button
                                        type="button"
                                        className="code"
                                        onClick={() => setDetail({ order: o, mode: "view" })}
                                    >
                                        {o.order_code}
                                    </button>
                                </td>
                                <td>
                                    <b>{o.shipping?.name || o.customer?.name || "—"}</b>
                                    <small>{o.shipping?.phone || o.customer?.phone || ""}</small>
                                </td>
                                <td>{o.handler?.name || "Chưa phân công"}</td>
                                <td>{quantity(o)}</td>
                                <td>
                                    <b>{formatVND(o.total_amount ?? 0)}</b>
                                </td>
                                <td>
                                    <StatusBadge
                                        value={o.payment_status}
                                        label={paymentLabels[o.payment_status] || o.payment_status}
                                    />
                                    <small>
                                        {(o.payment?.provider || o.payment_method || "").toUpperCase()}
                                    </small>
                                </td>
                                <td>
                                    <StatusBadge
                                        value={o.order_status}
                                        label={orderLabels[o.order_status] || o.order_status}
                                    />
                                </td>
                                <td>{o.created_at ? formatDateTime(o.created_at) : "—"}</td>
                                <td>
                                    <div className="row-tools">
                                        <ToolButton
                                            label={"Xem " + o.order_code}
                                            icon="visibility"
                                            onClick={() => setDetail({ order: o, mode: "view" })}
                                        />
                                        <ToolButton
                                            label={"Cập nhật " + o.order_code}
                                            icon="edit"
                                            disabled={!nextStatuses(o).length}
                                            onClick={() => setDetail({ order: o, mode: "edit" })}
                                        />
                                        <ToolButton
                                            label={"Hủy " + o.order_code}
                                            icon="cancel"
                                            disabled={!nextStatuses(o).includes("cancelled")}
                                            onClick={() => setDetail({ order: o, mode: "cancel" })}
                                        />
                                    </div>
                                </td>
                            </tr>
                        ))}

                    {(loading || loadError || !orders.length) && (
                        <tr>
                            <td colSpan="10" className="empty">
                                {loading ? (
                                    <span role="status">Đang tải đơn hàng…</span>
                                ) : loadError ? (
                                    <>
                                        <p role="alert">{loadError}</p>
                                        <button
                                            type="button"
                                            className="text-link"
                                            onClick={() => setReloadTick((t) => t + 1)}
                                        >
                                            Thử lại
                                        </button>
                                    </>
                                ) : (
                                    <span role="status">Không tìm thấy đơn hàng phù hợp.</span>
                                )}
                            </td>
                        </tr>
                    )}
                </DataTable>

                <footer className="pager">
                    <span>
                        {startIndex}–{endIndex} trong {total} đơn
                    </span>
                    <label>
                        <select
                            aria-label="Số đơn mỗi trang"
                            value={pageSize}
                            onChange={(e) => {
                                setPageSize(Number(e.target.value));
                                setPage(1);
                            }}
                        >
                            {[10, 15, 30, 50].map((n) => (
                                <option key={n} value={n}>
                                    {n} / trang
                                </option>
                            ))}
                        </select>
                    </label>
                    <ToolButton
                        label="Trang trước"
                        icon="chevron_left"
                        disabled={current <= 1 || loading}
                        onClick={() => setPage(current - 1)}
                    />
                    <b>
                        {current} / {pages}
                    </b>
                    <ToolButton
                        label="Trang sau"
                        icon="chevron_right"
                        disabled={current >= pages || loading}
                        onClick={() => setPage(current + 1)}
                    />
                </footer>
            </section>

            {detail && (
                <OrderDetails
                    orderId={detail.order.id}
                    initialOrder={detail.order}
                    handlers={handlers}
                    mode={detail.mode}
                    onClose={() => setDetail(null)}
                    onUpdated={(updated) => {
                        setReloadTick((t) => t + 1);
                        setToast({
                            text: `Đã cập nhật đơn ${updated?.order_code || detail.order.order_code}.`,
                            error: false,
                        });
                    }}
                />
            )}

            {bulk && (
                <ConfirmModal
                    title="Cập nhật đơn đã chọn"
                    onClose={() => setBulk("")}
                    onConfirm={applyBulk}
                    busy={busy}
                    error={bulkError}
                >
                    Chuyển {ids.length} đơn hàng sang “{orderLabels[bulk]}”?
                </ConfirmModal>
            )}

            {toast && <Toast error={toast.error}>{toast.text}</Toast>}
        </>
    );
}
