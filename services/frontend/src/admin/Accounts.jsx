import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DataTable, Dialog, FilterBar, Icon, PageHeader, Toast } from "./components";
import { StatusBadge } from "./components";
import mockCustomers from "./mockCustomers";

const STORE_KEY = "__adminAccountsStore";

const VIEW_META = {
    customers: {
        title: "Khách hàng",
        description: "Xem, tìm kiếm, lọc trạng thái, thêm, sửa và khóa/mở khóa khách hàng.",
        searchPlaceholder: "Tìm mã KH, tên, email, SĐT...",
        codeHeader: "Mã KH",
        nameHeader: "Họ tên",
        dateHeader: "Ngày đăng ký",
        sourceKey: "customers",
        statusOptions: [
            { value: "all", label: "Tất cả trạng thái" },
            { value: "active", label: "Hoạt động" },
            { value: "locked", label: "Đã khóa" },
        ],
    },
    sellers: {
        title: "Người bán",
        description: "Xem, tìm kiếm, lọc trạng thái, sửa và khóa/mở khóa tài khoản người bán.",
        searchPlaceholder: "Tìm mã NB, tên, email, SĐT...",
        codeHeader: "Mã NB",
        nameHeader: "Họ tên",
        dateHeader: "Ngày đăng ký",
        sourceKey: "sellers",
        statusOptions: [
            { value: "all", label: "Tất cả trạng thái" },
            { value: "active", label: "Hoạt động" },
            { value: "locked", label: "Đã khóa" },
        ],
    },
    "approve-sellers": {
        title: "Duyệt đăng ký",
        description: "Xem, tìm kiếm, duyệt hoặc từ chối hồ sơ đăng ký người bán.",
        searchPlaceholder: "Tìm mã đơn, tên, cửa hàng, email...",
        codeHeader: "Mã đơn",
        nameHeader: "Họ tên",
        dateHeader: "Ngày gửi",
        sourceKey: "requests",
        statusOptions: [
            { value: "all", label: "Tất cả trạng thái" },
            { value: "pending", label: "Chờ duyệt" },
            { value: "approved", label: "Đã duyệt" },
            { value: "rejected", label: "Từ chối" },
        ],
    },
    stores: {
        title: "Cửa hàng",
        description: "Xem, tìm kiếm, lọc trạng thái, sửa và khóa/mở khóa cửa hàng.",
        searchPlaceholder: "Tìm mã CH, tên cửa hàng, chủ CH...",
        codeHeader: "Mã CH",
        nameHeader: "Tên cửa hàng",
        dateHeader: "Ngày đăng ký",
        sourceKey: "stores",
        statusOptions: [
            { value: "all", label: "Tất cả trạng thái" },
            { value: "active", label: "Hoạt động" },
            { value: "locked", label: "Đã khóa" },
        ],
    },
};

const STATUS_BADGE_MAP = {
    active: { value: "active", label: "Hoạt động" },
    locked: { value: "banned", label: "Đã khóa" },
    pending: { value: "PENDING", label: "Chờ duyệt" },
    approved: { value: "active", label: "Đã duyệt" },
    rejected: { value: "rejected", label: "Từ chối" },
};

function getStore() {
    if (!globalThis[STORE_KEY]) {
        globalThis[STORE_KEY] = {
            // Dữ liệu BE sẽ nối sau; tạm nạp mockCustomers cho tab Khách hàng
            customers: [...mockCustomers],
            sellers: [],
            requests: [],
            stores: [],
            filters: {
                customers: { search: "", status: "all" },
                sellers: { search: "", status: "all" },
                "approve-sellers": { search: "", status: "all" },
                stores: { search: "", status: "all" },
            },
        };
    }
    return globalThis[STORE_KEY];
}

function normalizeText(value) {
    return String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase()
        .trim();
}

function renderStatus(status) {
    const cfg = STATUS_BADGE_MAP[status] || STATUS_BADGE_MAP.active;
    return <StatusBadge value={cfg.value} label={cfg.label} />;
}

const ROW_BTN_STYLE = { minHeight: 32, padding: "4px 10px" };
const DANGER_SOFT_STYLE = {
    ...ROW_BTN_STYLE,
    background: "#fee2e2",
    borderColor: "#fecaca",
    color: "#991b1b",
};
const SUCCESS_SOFT_STYLE = {
    ...ROW_BTN_STYLE,
    background: "#dcfce7",
    borderColor: "#bbf7d0",
    color: "#166534",
};

export default function Accounts({ view }) {
    const initialStore = getStore();
    const meta = VIEW_META[view] || VIEW_META.customers;

    const [datasets, setDatasets] = useState(() => ({
        customers: initialStore.customers,
        sellers: initialStore.sellers,
        requests: initialStore.requests,
        stores: initialStore.stores,
    }));
    const [filters, setFilters] = useState(() => ({
        customers: { ...initialStore.filters.customers },
        sellers: { ...initialStore.filters.sellers },
        "approve-sellers": { ...initialStore.filters["approve-sellers"] },
        stores: { ...initialStore.filters.stores },
    }));

    const [editingItem, setEditingItem] = useState(null);
    const [formError, setFormError] = useState("");
    const [toast, setToast] = useState("");
    const toastTimerRef = useRef(null);

    const showToast = useCallback((message) => {
        setToast(message);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToast(""), 2500);
    }, []);

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        };
    }, []);

    // Đóng modal khi chuyển sang mục khác ở sidebar để tránh giữ dữ liệu cũ
    useEffect(() => {
        setEditingItem(null);
        setFormError("");
    }, [view]);

    const currentRows = datasets[meta.sourceKey];
    const activeFilter = filters[view] || { search: "", status: "all" };

    const updateFilter = (field, value) => {
        const store = getStore();
        const nextViewFilter = { ...store.filters[view], [field]: value };
        store.filters[view] = nextViewFilter;
        setFilters((prev) => ({ ...prev, [view]: nextViewFilter }));
    };

    const handleReset = () => {
        const store = getStore();
        const emptyFilter = { search: "", status: "all" };
        store.filters[view] = emptyFilter;
        setFilters((prev) => ({ ...prev, [view]: emptyFilter }));
    };

    const updateDataset = (sourceKey, updater) => {
        const store = getStore();
        const nextRows = typeof updater === "function" ? updater(store[sourceKey]) : updater;
        store[sourceKey] = nextRows;
        setDatasets((prev) => ({ ...prev, [sourceKey]: nextRows }));
    };

    const filteredRows = useMemo(() => {
        const needle = normalizeText(activeFilter.search);
        return currentRows.filter((row) => {
            if (activeFilter.status !== "all" && row.status !== activeFilter.status) {
                return false;
            }
            if (!needle) return true;
            return [row.id, row.name, row.storeName, row.ownerName, row.email, row.phone]
                .filter(Boolean)
                .some((field) => normalizeText(field).includes(needle));
        });
    }, [currentRows, activeFilter.search, activeFilter.status]);

    const columns = useMemo(() => {
        const cols = [meta.codeHeader, meta.nameHeader];
        if (view === "stores") cols.push("Chủ cửa hàng");
        if (view === "approve-sellers") cols.push("Tên cửa hàng đăng ký");
        cols.push("Email", "Số điện thoại", meta.dateHeader, "Trạng thái", "Thao tác");
        return cols;
    }, [view, meta]);

    const handleToggleLock = (id) => {
        updateDataset(meta.sourceKey, (prev) =>
            prev.map((item) =>
                item.id === id
                    ? { ...item, status: item.status === "active" ? "locked" : "active" }
                    : item
            )
        );
        showToast(`Đã cập nhật trạng thái cho mã ${id}`);
    };

    const handleRequestAction = (req, decision) => {
        updateDataset("requests", (prev) =>
            prev.map((item) => (item.id === req.id ? { ...item, status: decision } : item))
        );
        showToast(
            decision === "approved"
                ? `Đã duyệt đơn đăng ký của ${req.name}`
                : `Đã từ chối đơn đăng ký ${req.id}`
        );
    };

    const handleAddCustomer = () => {
        setFormError("");
        setEditingItem({
            id: null,
            name: "",
            email: "",
            phone: "",
            status: "active",
            createdAt: new Date().toLocaleDateString("vi-VN"),
        });
    };

    const handleOpenEdit = (row) => {
        setFormError("");
        setEditingItem({ ...row });
    };

    const handleSaveEdit = (e) => {
        e.preventDefault();
        if (!editingItem) return;

        const email = String(editingItem.email || "").trim().toLowerCase();
        const phone = String(editingItem.phone || "").trim();

        if (view === "customers") {
            const name = String(editingItem.name || "").trim();
            if (!name || !email || !phone) {
                setFormError("Vui lòng nhập đầy đủ thông tin!");
                return;
            }
            if (!/^0\d{9}$/.test(phone)) {
                setFormError("Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0!");
                return;
            }

            const existingCustomers = getStore().customers;
            if (
                existingCustomers.some(
                    (c) => c.email.toLowerCase() === email && c.id !== editingItem.id
                )
            ) {
                setFormError("Email này đã được sử dụng!");
                return;
            }
            if (
                existingCustomers.some(
                    (c) => c.phone === phone && c.id !== editingItem.id
                )
            ) {
                setFormError("Số điện thoại này đã được sử dụng!");
                return;
            }

            const customerData = { ...editingItem, name, email, phone };

            if (editingItem.id === null) {
                const maxId = existingCustomers.reduce((max, c) => {
                    const num = Number(String(c.id).replace(/^KH/i, ""));
                    return Number.isFinite(num) ? Math.max(max, num) : max;
                }, 0);
                const newCustomer = {
                    ...customerData,
                    id: `KH${String(maxId + 1).padStart(3, "0")}`,
                };
                updateDataset("customers", (prev) => [newCustomer, ...prev]);
                handleReset();
                showToast("Thêm khách hàng thành công!");
            } else {
                updateDataset("customers", (prev) =>
                    prev.map((c) => (c.id === editingItem.id ? customerData : c))
                );
                showToast("Cập nhật khách hàng thành công!");
            }

            setEditingItem(null);
            setFormError("");
            return;
        }

        if (view === "stores") {
            const storeName = String(editingItem.storeName || "").trim();
            const ownerName = String(editingItem.ownerName || "").trim();
            if (!storeName || !ownerName || !email || !phone) {
                setFormError("Vui lòng nhập đầy đủ thông tin!");
                return;
            }
            updateDataset("stores", (prev) =>
                prev.map((item) =>
                    item.id === editingItem.id
                        ? { ...editingItem, storeName, ownerName, email, phone }
                        : item
                )
            );
        } else {
            const name = String(editingItem.name || "").trim();
            if (!name || !email || !phone) {
                setFormError("Vui lòng nhập đầy đủ thông tin!");
                return;
            }
            updateDataset("sellers", (prev) =>
                prev.map((item) =>
                    item.id === editingItem.id
                        ? { ...editingItem, name, email, phone }
                        : item
                )
            );
        }

        setEditingItem(null);
        setFormError("");
        showToast(`Đã lưu thay đổi cho ${editingItem.id}`);
    };

    const emptyText =
        currentRows.length === 0
            ? "Chưa có dữ liệu (sẽ hiển thị khi kết nối API Backend)."
            : "Không có dữ liệu phù hợp với bộ lọc.";

    return (
        <>
            <PageHeader
                title={meta.title}
                description={meta.description}
                action={
                    view === "customers" && (
                        <button type="button" className="btn primary" onClick={handleAddCustomer}>
                            <Icon>add</Icon>
                            Thêm khách hàng
                        </button>
                    )
                }
            />

            <FilterBar title="Bộ lọc" onReset={handleReset}>
                <label>
                    Tìm kiếm
                    <span className="search-input">
                        <Icon>search</Icon>
                        <input
                            type="search"
                            value={activeFilter.search}
                            onChange={(e) => updateFilter("search", e.target.value)}
                            placeholder={meta.searchPlaceholder}
                        />
                    </span>
                </label>

                <label>
                    Trạng thái
                    <select
                        value={activeFilter.status}
                        onChange={(e) => updateFilter("status", e.target.value)}
                    >
                        {meta.statusOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </label>
            </FilterBar>

            <section className="ad-card ad-list">
                <div className="card-title">
                    <h2>
                        Danh sách {meta.title.toLocaleLowerCase("vi")}
                        <span className="count">{filteredRows.length}</span>
                    </h2>
                </div>

                <DataTable label={`Danh sách ${meta.title}`} columns={columns}>
                    {filteredRows.length === 0 ? (
                        <tr>
                            <td colSpan={columns.length} className="empty">
                                {emptyText}
                            </td>
                        </tr>
                    ) : (
                        filteredRows.map((row) => (
                            <tr key={row.id}>
                                <td className="code">{row.id}</td>
                                <td>
                                    <strong>
                                        {view === "stores" ? row.storeName : row.name}
                                    </strong>
                                </td>
                                {view === "stores" && <td>{row.ownerName}</td>}
                                {view === "approve-sellers" && <td>{row.storeName}</td>}
                                <td>{row.email}</td>
                                <td>{row.phone}</td>
                                <td>
                                    {view === "approve-sellers"
                                        ? row.submittedAt
                                        : row.createdAt}
                                </td>
                                <td>{renderStatus(row.status)}</td>
                                <td>
                                    <div className="row-tools">
                                        {view === "approve-sellers" ? (
                                            row.status === "pending" ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="btn"
                                                        style={SUCCESS_SOFT_STYLE}
                                                        onClick={() =>
                                                            handleRequestAction(row, "approved")
                                                        }
                                                    >
                                                        Duyệt
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn"
                                                        style={DANGER_SOFT_STYLE}
                                                        onClick={() =>
                                                            handleRequestAction(row, "rejected")
                                                        }
                                                    >
                                                        Từ chối
                                                    </button>
                                                </>
                                            ) : (
                                                <small>Đã xử lý</small>
                                            )
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    className="btn"
                                                    style={ROW_BTN_STYLE}
                                                    onClick={() => handleOpenEdit(row)}
                                                >
                                                    Xem/Sửa
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn"
                                                    style={
                                                        row.status === "active"
                                                            ? DANGER_SOFT_STYLE
                                                            : SUCCESS_SOFT_STYLE
                                                    }
                                                    onClick={() => handleToggleLock(row.id)}
                                                >
                                                    {row.status === "active" ? "Khóa" : "Mở khóa"}
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))
                    )}
                </DataTable>
            </section>

            {editingItem && (
                <Dialog
                    title={
                        view === "customers" && editingItem.id === null
                            ? "Thêm khách hàng"
                            : `Xem / Sửa thông tin (${editingItem.id})`
                    }
                    onClose={() => {
                        setEditingItem(null);
                        setFormError("");
                    }}
                >
                    <form onSubmit={handleSaveEdit} style={{ display: "grid", gap: 14 }}>
                        {view === "stores" ? (
                            <>
                                <label>
                                    Tên cửa hàng *
                                    <input
                                        type="text"
                                        required
                                        value={editingItem.storeName || ""}
                                        onChange={(e) =>
                                            setEditingItem({
                                                ...editingItem,
                                                storeName: e.target.value,
                                            })
                                        }
                                    />
                                </label>
                                <label>
                                    Chủ cửa hàng *
                                    <input
                                        type="text"
                                        required
                                        value={editingItem.ownerName || ""}
                                        onChange={(e) =>
                                            setEditingItem({
                                                ...editingItem,
                                                ownerName: e.target.value,
                                            })
                                        }
                                    />
                                </label>
                            </>
                        ) : (
                            <label>
                                Họ tên *
                                <input
                                    type="text"
                                    required
                                    value={editingItem.name || ""}
                                    onChange={(e) =>
                                        setEditingItem({ ...editingItem, name: e.target.value })
                                    }
                                />
                            </label>
                        )}

                        <label>
                            Email *
                            <input
                                type="email"
                                required
                                value={editingItem.email || ""}
                                onChange={(e) =>
                                    setEditingItem({ ...editingItem, email: e.target.value })
                                }
                            />
                        </label>

                        <label>
                            Số điện thoại *
                            <input
                                type="text"
                                required
                                value={editingItem.phone || ""}
                                onChange={(e) =>
                                    setEditingItem({ ...editingItem, phone: e.target.value })
                                }
                            />
                        </label>

                        <label>
                            Trạng thái
                            <select
                                value={editingItem.status || "active"}
                                onChange={(e) =>
                                    setEditingItem({ ...editingItem, status: e.target.value })
                                }
                            >
                                <option value="active">Hoạt động</option>
                                <option value="locked">Đã khóa</option>
                            </select>
                        </label>

                        {formError && (
                            <p className="ad-error" role="alert">
                                {formError}
                            </p>
                        )}

                        <div className="ad-actions">
                            <button
                                type="button"
                                className="btn"
                                onClick={() => {
                                    setEditingItem(null);
                                    setFormError("");
                                }}
                            >
                                Hủy
                            </button>
                            <button type="submit" className="btn primary">
                                {view === "customers" && editingItem.id === null
                                    ? "Thêm khách hàng"
                                    : "Lưu thay đổi"}
                            </button>
                        </div>
                    </form>
                </Dialog>
            )}

            {toast && <Toast>{toast}</Toast>}
        </>
    );
}