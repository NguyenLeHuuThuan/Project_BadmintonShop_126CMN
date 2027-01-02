import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ConfirmModal,
    DataTable,
    Dialog,
    FilterBar,
    Icon,
    PageHeader,
    StatusBadge,
    Toast,
} from "./components";
import { getCustomers, getCustomerById, createCustomer, updateCustomer, updateCustomerStatus, deleteCustomer } from "../api/Admin/adminCustomerApi";
import {
    approveAdminSellerRegistration,
    createAdminSeller,
    deleteAdminSeller,
    getAdminSeller,
    getAdminSellerRegistration,
    getAdminSellerRegistrations,
    getAdminSellers,
    getAdminStore,
    getAdminStores,
    rejectAdminSellerRegistration,
    updateAdminSeller,
    updateAdminSellerStatus,
    updateAdminStoreStatus,
} from "../api/Admin/adminAccountsApi";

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
        description: "Thêm, xem, sửa, xóa và khóa/mở khóa tài khoản người bán.",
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
        description: "Xem hồ sơ, duyệt hoặc từ chối đăng ký người bán (kèm lưu lý do).",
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
        description: "Xem thông tin cửa hàng và cập nhật trạng thái hoạt động.",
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
    inactive: { value: "PENDING", label: "Chưa kích hoạt" },
    pending: { value: "PENDING", label: "Chờ duyệt" },
    approved: { value: "active", label: "Đã duyệt" },
    rejected: { value: "rejected", label: "Từ chối" },
};

function getStore() {
    if (!globalThis[STORE_KEY]) {
        globalThis[STORE_KEY] = {
            customers: [],
            sellers: [],
            requests: [],
            stores: [],
            loaded: {
                sellers: false,
                "approve-sellers": false,
                stores: false,
            },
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

function getApiErrorMessage(err, fallback = "Đã có lỗi xảy ra.") {
    const data = err?.response?.data;
    if (data?.errors && typeof data.errors === "object") {
        const firstField = Object.values(data.errors)[0];
        if (Array.isArray(firstField) && firstField[0]) return firstField[0];
    }
    return data?.message || fallback;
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

    const [loading, setLoading] = useState(false);
    // Phân trang danh sách khách hàng
    const [customerPage, setCustomerPage] = useState(1);
    const [customerPageSize, setCustomerPageSize] = useState(10);
    const [customerRefresh, setCustomerRefresh] = useState(0);

    const [customerMeta, setCustomerMeta] = useState({
        current_page: 1,
        per_page: 10,
        last_page: 1,
        total: 0
    });
    const [errorMsg, setErrorMsg] = useState("");
    const [busyId, setBusyId] = useState(null);

    // Modal thêm / sửa Khách hàng (mock) hoặc Người bán (BE)
    const [editingItem, setEditingItem] = useState(null);
    const [formError, setFormError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    // Modal xác nhận xóa Người bán
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleteError, setDeleteError] = useState("");
    const [deleting, setDeleting] = useState(false);

    // Modal xem chi tiết Hồ sơ đăng ký hoặc Cửa hàng
    const [detailItem, setDetailItem] = useState(null);

    // Modal từ chối hồ sơ (bắt buộc nhập lý do)
    const [rejectTarget, setRejectTarget] = useState(null);
    const [rejectReason, setRejectReason] = useState("");
    const [rejectError, setRejectError] = useState("");

    const [toast, setToast] = useState({ message: "", error: false });
    const toastTimerRef = useRef(null);
    const customerDetailRef = useRef(null);

    useEffect(() => {
        return () => {
            customerDetailRef.current?.abort();
        };
    }, [view]);

    const showToast = useCallback((message, error = false) => {
        setToast({ message, error });
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => {
            setToast({ message: "", error: false });
        }, 2800);
    }, []);

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        };
    }, []);

    const updateDataset = useCallback((sourceKey, updater) => {
        const store = getStore();
        const nextRows = typeof updater === "function" ? updater(store[sourceKey]) : updater;
        store[sourceKey] = nextRows;
        setDatasets((prev) => ({ ...prev, [sourceKey]: nextRows }));
    }, []);

    // Reset modal khi chuyển tab + nạp dữ liệu từ Laravel API cho 3 tab BE
    useEffect(() => {
        setEditingItem(null);
        setFormError("");
        setDeleteTarget(null);
        setDeleteError("");
        setDetailItem(null);
        setRejectTarget(null);
        setRejectReason("");
        setRejectError("");
        setErrorMsg("");

        if (view === "customers") {
            const controller = new AbortController();

            async function loadCustomers() {
                setLoading(true);

                try {
                    const data = await getCustomers({
                    page: customerPage,
                    per_page: customerPageSize,
                    search: filters.customers.search.trim(),
                    status: filters.customers.status
                }, controller.signal);

                    if (controller.signal.aborted) return;

                    const rows = data.customers.map(customer => ({
                        id: customer.id,
                        code: `KH${String(customer.id).padStart(3, "0")}`,
                        name: customer.name,
                        email: customer.email,
                        phone: customer.phone ?? "",
                        status: customer.status === "banned"
                            ? "locked"
                            : customer.status,
                        createdAt: customer.created_at
                            ? new Date(customer.created_at)
                                .toLocaleDateString("vi-VN", {
                                    day: "2-digit",
                                    month: "2-digit",
                                    year: "numeric"
                                })
                            : "—"
                    }));

                    updateDataset("customers", rows);
                    setCustomerMeta(data.meta);
                } catch (err) {
                    if (!controller.signal.aborted) {
                        updateDataset("customers", []);
                        setErrorMsg(
                            getApiErrorMessage(
                                err,
                                "Không thể tải danh sách khách hàng."
                            )
                        );
                    }
                } finally {
                    if (!controller.signal.aborted) {
                        setLoading(false);
                    }
                }
            }

            const timer = setTimeout(() => {
            loadCustomers();
                }, 350);

                return () => {
                    clearTimeout(timer);
                    controller.abort();
                };
        }

        const store = getStore();
        if (store.loaded[view]) {
            setLoading(false);
            return;
        }

        let cancelled = false;
        async function loadView() {
            setLoading(true);
            try {
                if (view === "sellers") {
                    const res = await getAdminSellers();
                    if (cancelled) return;
                    const rows = Array.isArray(res.data?.data) ? res.data.data : [];
                    store.loaded.sellers = true;
                    updateDataset("sellers", rows);
                } else if (view === "approve-sellers") {
                    const res = await getAdminSellerRegistrations();
                    if (cancelled) return;
                    const rows = Array.isArray(res.data?.data) ? res.data.data : [];
                    store.loaded["approve-sellers"] = true;
                    updateDataset("requests", rows);
                } else if (view === "stores") {
                    const res = await getAdminStores();
                    if (cancelled) return;
                    const rows = Array.isArray(res.data?.data) ? res.data.data : [];
                    store.loaded.stores = true;
                    updateDataset("stores", rows);
                }
            } catch (err) {
                if (!cancelled) {
                    setErrorMsg(getApiErrorMessage(err, `Không thể tải danh sách ${meta.title.toLocaleLowerCase("vi")}.`));
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadView();
        return () => {
            cancelled = true;
        };
    }, [
    view,
    meta.title,
    updateDataset,
    customerPage,
    customerPageSize,
    filters.customers.search,
    filters.customers.status,
    customerRefresh
]);

    const currentRows = datasets[meta.sourceKey];
    const activeFilter = filters[view] || { search: "", status: "all" };

    const updateFilter = (field, value) => {
    const store = getStore();

    const nextViewFilter = {
        ...store.filters[view],
        [field]: value
    };

    store.filters[view] = nextViewFilter;

    setFilters((prev) => ({
        ...prev,
        [view]: nextViewFilter
    }));

    if (view === "customers") {
        setCustomerPage(1);
    }
};

    const handleReset = () => {
    const store = getStore();

    const emptyFilter = {
        search: "",
        status: "all"
    };

    store.filters[view] = emptyFilter;

    setFilters((prev) => ({
        ...prev,
        [view]: emptyFilter
    }));

    if (view === "customers") {
        setCustomerPage(1);
    }
};

    const filteredRows = useMemo(() => {
    // Khách hàng đã được tìm kiếm và lọc từ Backend
    if (view === "customers") {
        return currentRows;
    }

    const needle = normalizeText(activeFilter.search);
        return currentRows.filter((row) => {
            if (activeFilter.status !== "all" && row.status !== activeFilter.status) {
                return false;
            }
            if (!needle) return true;
            return [
                row.code,
                row.id,
                row.name,
                row.store_name,
                row.owner_name,
                row.email,
                row.phone,
            ]
                .filter(Boolean)
                .some((field) => normalizeText(field).includes(needle));
        });
    }, [view, currentRows, activeFilter.search, activeFilter.status]);

    const columns = useMemo(() => {
        const cols = [meta.codeHeader, meta.nameHeader];
        if (view === "stores") cols.push("Chủ cửa hàng");
        if (view === "approve-sellers") cols.push("Tên cửa hàng đăng ký");
        cols.push("Email", "Số điện thoại", meta.dateHeader, "Trạng thái", "Thao tác");
        return cols;
    }, [view, meta]);

    // ---------- Khách hàng (giữ mock cũ) ----------
    const handleAddCustomer = () => {
        customerDetailRef.current?.abort();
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

    // ---------- Người bán (CRUD BE) ----------
    const handleAddSeller = () => {
        setFormError("");
        setEditingItem({
            id: null,
            name: "",
            email: "",
            phone: "",
            status: "active",
            password: "",
        });
    };

    const handleOpenEdit = async (row) => {
        setFormError("");

        // Xem chi tiết khách hàng từ database
        if (view === "customers") {
            customerDetailRef.current?.abort();

            const controller = new AbortController();
            customerDetailRef.current = controller;

            try {
                const customer = await getCustomerById(
                    row.id,
                    controller.signal
                );

                if (controller.signal.aborted) return;

                setEditingItem({
                    ...customer,
                    code: `KH${String(customer.id).padStart(3, "0")}`,
                    phone: customer.phone ?? "",
                    address: customer.address ?? "",
                    birthday: customer.birthday ?? "",
                    gender: customer.gender ?? "",
                    status: customer.status === "banned"
                        ? "locked"
                        : customer.status,
                    createdAt: customer.created_at
                        ? new Date(customer.created_at)
                            .toLocaleDateString("vi-VN")
                        : "—"
                });
            } catch (err) {
                if (!controller.signal.aborted) {
                    showToast(
                        getApiErrorMessage(
                            err,
                            "Không thể tải thông tin khách hàng."
                        ),
                        true
                    );
                }
            }

            return;
        }

    // Giữ nguyên logic người bán
    setEditingItem({ ...row, password: "" });

    if (view === "sellers") {
        try {
            const res = await getAdminSeller(row.id);

            if (res.data?.data) {
                setEditingItem({
                    ...res.data.data,
                    password: ""
                });
            }
        } catch {
            // Giữ dữ liệu hiện có nếu request chi tiết lỗi
        }
    }
};

    const handleSaveForm = async (e) => {
        e.preventDefault();
        if (!editingItem || submitting) return;

        const name = String(editingItem.name || "").trim();
        const email = String(editingItem.email || "").trim().toLowerCase();
        const phone = String(editingItem.phone || "").trim();

        if (!name || !email || !phone) {
            setFormError("Vui lòng nhập đầy đủ thông tin!");
            return;
        }
        if (!/^0\d{9}$/.test(phone)) {
            setFormError("Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0!");
            return;
        }

        // Mock Khách hàng giữ nguyên
        // Quản lý khách hàng
if (view === "customers") {

    // Thêm khách hàng vào database
    if (editingItem.id === null) {
        setSubmitting(true);
        setFormError("");

        try {
            const payload = {
                name,
                email,
                phone,
                status: editingItem.status || "active"
            };

            await createCustomer(payload);

            setEditingItem(null);
            setFormError("");

            // Đặt lại bộ lọc và quay về trang đầu
            handleReset();

            // Tải lại danh sách từ database
            setCustomerRefresh(prev => prev + 1);

            showToast("Thêm khách hàng thành công!");

        } catch (err) {
            const errors = err.response?.data?.errors;

            if (errors) {
                const messages = Object.values(errors)
                    .flat()
                    .join(" ");

                setFormError(messages);
            } else {
                setFormError(
                    getApiErrorMessage(
                        err,
                        "Không thể thêm khách hàng."
                    )
                );
            }
        } finally {
            setSubmitting(false);
        }

        return;
    }

    // Giữ logic cập nhật tạm thời cho đến bước tiếp theo
        // Cập nhật khách hàng vào database
    setSubmitting(true);
    setFormError("");

    try {
        const payload = {
            name,
            email,
            phone
        };

        if (["active", "locked"].includes(editingItem.status)) {
            payload.status = editingItem.status;
        }

        await updateCustomer(editingItem.id, payload);

        // Đóng form sau khi cập nhật thành công
        setEditingItem(null);
        setFormError("");

        // Tải lại danh sách khách hàng từ database
        setCustomerRefresh(prev => prev + 1);

        showToast("Cập nhật khách hàng thành công!");

    } catch (err) {
        const errors = err.response?.data?.errors;

        if (errors) {
            const messages = Object.values(errors)
                .flat()
                .join(" ");

            setFormError(messages);
        } else {
            setFormError(
                getApiErrorMessage(
                    err,
                    "Không thể cập nhật thông tin khách hàng."
                )
            );
        }
    } finally {
        setSubmitting(false);
    }

    return;
}
        // Người bán (API Laravel -> MySQL)
        setSubmitting(true);
        setFormError("");
        try {
            const isCreate = editingItem.id === null;
            const payload = {
                name,
                email,
                phone,
                status: editingItem.status || "active",
            };
            if (isCreate && editingItem.password?.trim()) {
                payload.password = editingItem.password.trim();
            }

            const res = isCreate
                ? await createAdminSeller(payload)
                : await updateAdminSeller(editingItem.id, payload);
            const saved = res.data?.data;

            if (saved) {
                if (isCreate) {
                    updateDataset("sellers", (prev) => [saved, ...prev]);
                } else {
                    updateDataset("sellers", (prev) =>
                        prev.map((item) => (item.id === saved.id ? saved : item))
                    );
                }
            }

            setEditingItem(null);
            showToast(res.data?.message || (isCreate ? "Thêm người bán thành công." : "Cập nhật người bán thành công."));
        } catch (err) {
            setFormError(getApiErrorMessage(err, "Không thể lưu thông tin người bán."));
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleLock = async (row) => {
        const nextStatus = row.status === "active" ? "locked" : "active";

        if (view === "customers") {
        if (busyId !== null) return;

        if (!["active", "locked"].includes(row.status)) {
            showToast("Không thể thay đổi trạng thái tài khoản này.", true);
            return;
        }

        setBusyId(row.id);

        try {
            await updateCustomerStatus(row.id, nextStatus);

        // Quay lại trang trước nếu trang hiện tại hết dữ liệu
        // sau khi thay đổi trạng thái trong lúc đang lọc
            if (
                filters.customers.status !== "all" &&
                filteredRows.length === 1 &&
                customerPage > 1
            ) {
                setCustomerPage(prev => Math.max(1, prev - 1));
            }

            // Tải lại danh sách từ database
            setCustomerRefresh(prev => prev + 1);

            showToast(
                nextStatus === "locked"
                    ? "Khóa tài khoản khách hàng thành công!"
                    : "Mở khóa tài khoản khách hàng thành công!"
            );
        } catch (err) {
            showToast(
                getApiErrorMessage(
                    err,
                    "Không thể cập nhật trạng thái khách hàng."
                ),
                true
            );
        } finally {
            setBusyId(null);
        }

        return;
    }

        if (busyId !== null) return;
        setBusyId(row.id);
        try {
            const res =
                view === "sellers"
                    ? await updateAdminSellerStatus(row.id, nextStatus)
                    : await updateAdminStoreStatus(row.id, nextStatus);
            const updated = res.data?.data || { ...row, status: nextStatus };
            const sourceKey = view === "sellers" ? "sellers" : "stores";

            updateDataset(sourceKey, (prev) =>
                prev.map((item) => (item.id === row.id ? updated : item))
            );
            if (detailItem && detailItem.id === row.id) {
                setDetailItem(updated);
            }
            showToast(res.data?.message || "Đã cập nhật trạng thái.");
        } catch (err) {
            showToast(getApiErrorMessage(err, "Không thể cập nhật trạng thái."), true);
        } finally {
            setBusyId(null);
        }
    };
    // Xác nhận xóa mềm khách hàng
const handleConfirmDeleteCustomer = async () => {
    if (view !== "customers" || !deleteTarget || deleting) return;

    setDeleting(true);
    setDeleteError("");

    try {
        const result = await deleteCustomer(deleteTarget.id);

        setDeleteTarget(null);

        // Quay lại trang trước nếu xóa dòng cuối cùng
        if (filteredRows.length === 1 && customerPage > 1) {
            setCustomerPage(prev => Math.max(1, prev - 1));
        }

        // Tải lại danh sách từ database
        setCustomerRefresh(prev => prev + 1);

        showToast(result.message || "Xóa khách hàng thành công!");
    } catch (err) {
        setDeleteError(
            err.response?.status === 404
                ? "Khách hàng không tồn tại hoặc đã bị xóa."
                : getApiErrorMessage(err, "Không thể xóa khách hàng.")
        );
    } finally {
        setDeleting(false);
    }
};
    const handleConfirmDeleteSeller = async () => {
        if (!deleteTarget || deleting) return;
        setDeleting(true);
        setDeleteError("");
        try {
            const res = await deleteAdminSeller(deleteTarget.id);
            updateDataset("sellers", (prev) =>
                prev.filter((item) => item.id !== deleteTarget.id)
            );
            setDeleteTarget(null);
            showToast(res.data?.message || "Xóa người bán thành công.");
        } catch (err) {
            setDeleteError(getApiErrorMessage(err, "Không thể xóa người bán."));
        } finally {
            setDeleting(false);
        }
    };

    // ---------- Duyệt đăng ký & Xem chi tiết Cửa hàng ----------
    const handleOpenDetail = async (row) => {
        setDetailItem(row);
        try {
            const res =
                view === "approve-sellers"
                    ? await getAdminSellerRegistration(row.id)
                    : await getAdminStore(row.id);
            if (res.data?.data) {
                setDetailItem(res.data.data);
            }
        } catch (err) {
            showToast(getApiErrorMessage(err, "Không thể tải chi tiết."), true);
        }
    };

    const handleApproveRegistration = async (row) => {
        if (busyId !== null) return;
        setBusyId(row.id);
        try {
            const res = await approveAdminSellerRegistration(row.id);
            const updated = res.data?.data || {
                ...row,
                status: "approved",
                rejection_reason: null,
            };
            updateDataset("requests", (prev) =>
                prev.map((item) => (item.id === row.id ? updated : item))
            );
            if (updated.user_id) {
                getStore().loaded.sellers = false;
            }
            if (detailItem && detailItem.id === row.id) {
                setDetailItem(updated);
            }
            showToast(res.data?.message || "Đã duyệt hồ sơ đăng ký người bán.");
        } catch (err) {
            showToast(getApiErrorMessage(err, "Không thể duyệt hồ sơ."), true);
        } finally {
            setBusyId(null);
        }
    };

    const openRejectModal = (row) => {
        setRejectTarget(row);
        setRejectReason("");
        setRejectError("");
    };

    const handleConfirmReject = async (e) => {
        e.preventDefault();
        if (!rejectTarget || submitting) return;

        const trimmedReason = rejectReason.trim();
        if (!trimmedReason) {
            setRejectError("Vui lòng nhập lý do từ chối.");
            return;
        }

        setSubmitting(true);
        setRejectError("");
        try {
            const res = await rejectAdminSellerRegistration(rejectTarget.id, trimmedReason);
            const updated = res.data?.data || {
                ...rejectTarget,
                status: "rejected",
                rejection_reason: trimmedReason,
            };
            updateDataset("requests", (prev) =>
                prev.map((item) => (item.id === rejectTarget.id ? updated : item))
            );
            if (detailItem && detailItem.id === rejectTarget.id) {
                setDetailItem(updated);
            }
            setRejectTarget(null);
            setRejectReason("");
            showToast(res.data?.message || "Đã từ chối hồ sơ đăng ký.");
        } catch (err) {
            setRejectError(getApiErrorMessage(err, "Không thể từ chối hồ sơ."));
        } finally {
            setSubmitting(false);
        }
    };

    const emptyText =
        currentRows.length === 0
            ? "Chưa có dữ liệu."
            : "Không có dữ liệu phù hợp với bộ lọc.";

    return (
        <>
            <PageHeader
                title={meta.title}
                description={meta.description}
                action={
                    view === "customers" ? (
                        <button type="button" className="btn primary" onClick={handleAddCustomer}>
                            <Icon>add</Icon>
                            Thêm khách hàng
                        </button>
                    ) : view === "sellers" ? (
                        <button type="button" className="btn primary" onClick={handleAddSeller}>
                            <Icon>add</Icon>
                            Thêm người bán
                        </button>
                    ) : null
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
                        <span className="count">{view === "customers"? customerMeta.total: filteredRows.length}</span>
                    </h2>
                </div>

                {errorMsg && (
                    <p
                        className="ad-error"
                        role="alert"
                        style={{ margin: "0 16px 12px" }}
                    >
                        {errorMsg}
                    </p>
                )}

                <DataTable label={`Danh sách ${meta.title}`} columns={columns}>
                    {loading ? (
                        <tr>
                            <td colSpan={columns.length} className="empty">
                                Đang tải dữ liệu…
                            </td>
                        </tr>
                    ) : filteredRows.length === 0 ? (
                        <tr>
                            <td colSpan={columns.length} className="empty">
                                {emptyText}
                            </td>
                        </tr>
                    ) : (
                        filteredRows.map((row) => (
                            <tr key={row.id}>
                                <td className="code">{row.code || row.id}</td>
                                <td>
                                    <strong>
                                        {view === "stores" ? row.store_name : row.name}
                                    </strong>
                                </td>
                                {view === "stores" && <td>{row.owner_name}</td>}
                                {view === "approve-sellers" && <td>{row.store_name}</td>}
                                <td>{row.email}</td>
                                <td>{row.phone}</td>
                                <td>
                                    {view === "approve-sellers"
                                        ? row.submitted_at
                                        : view === "customers"
                                            ? row.createdAt
                                            : row.created_at}
                                </td>
                                <td>
                                    {renderStatus(row.status)}
                                    {view === "approve-sellers" &&
                                        row.status === "rejected" &&
                                        row.rejection_reason && (
                                            <small style={{ color: "#991b1b" }}>
                                                Lý do: {row.rejection_reason}
                                            </small>
                                        )}
                                </td>
                                <td>
                                    <div className="row-tools">
                                        {view === "approve-sellers" ? (
                                            <>
                                                <button
                                                    type="button"
                                                    className="btn"
                                                    style={ROW_BTN_STYLE}
                                                    onClick={() => handleOpenDetail(row)}
                                                >
                                                    Xem hồ sơ
                                                </button>
                                                {row.status === "pending" && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            className="btn"
                                                            style={SUCCESS_SOFT_STYLE}
                                                            disabled={busyId === row.id}
                                                            onClick={() =>
                                                                handleApproveRegistration(row)
                                                            }
                                                        >
                                                            Duyệt
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn"
                                                            style={DANGER_SOFT_STYLE}
                                                            disabled={busyId === row.id}
                                                            onClick={() => openRejectModal(row)}
                                                        >
                                                            Từ chối
                                                        </button>
                                                    </>
                                                )}
                                            </>
                                        ) : view === "stores" ? (
                                            <>
                                                <button
                                                    type="button"
                                                    className="btn"
                                                    style={ROW_BTN_STYLE}
                                                    onClick={() => handleOpenDetail(row)}
                                                >
                                                    Xem
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn"
                                                    style={
                                                        row.status === "active"
                                                            ? DANGER_SOFT_STYLE
                                                            : SUCCESS_SOFT_STYLE
                                                    }
                                                    disabled={busyId === row.id}
                                                    onClick={() => handleToggleLock(row)}
                                                >
                                                    {row.status === "active" ? "Khóa" : "Mở khóa"}
                                                </button>
                                            </>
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
                                                    disabled={busyId === row.id}
                                                    onClick={() => handleToggleLock(row)}
                                                >
                                                    {row.status === "active" ? "Khóa" : "Mở khóa"}
                                                </button>
                                                {view === "customers" && (
                                                <button
                                                    type="button"
                                                    className="icon-btn"
                                                    title="Xóa khách hàng"
                                                    aria-label={`Xóa ${row.name}`}
                                                    style={{ color: "#dc2626" }}
                                                    disabled={deleting || busyId !== null}
                                                    onClick={() => {
                                                        setDeleteError("");
                                                        setDeleteTarget(row);
                                                    }}
                                                >
                                                    <Icon>delete</Icon>
                                                </button>
                                            )}
                                                {view === "sellers" && (
                                                    <button
                                                        type="button"
                                                        className="icon-btn"
                                                        title="Xóa người bán"
                                                        aria-label={`Xóa ${row.name}`}
                                                        onClick={() => {
                                                            setDeleteError("");
                                                            setDeleteTarget(row);
                                                        }}
                                                    >
                                                        <Icon>delete</Icon>
                                                    </button>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))
                    )}
                </DataTable>
                {view === "customers" && !errorMsg && (
                    <footer className="pager">
                        <span>
                            Hiển thị{" "}
                            {customerMeta.total === 0
                                ? 0
                                : (customerMeta.current_page - 1)
                                    * customerMeta.per_page + 1}
                            {" - "}
                            {Math.min(
                                customerMeta.current_page * customerMeta.per_page,
                                customerMeta.total
                            )}
                            {" / "}
                            {customerMeta.total} khách hàng
                        </span>

                        <label
                            style={{
                                display: "flex",
                                alignItems: "center",
                                flexDirection: "row",
                                gap: "10px",
                                margin: 0,
                                whiteSpace: "nowrap"
                            }}
                        >
                            Số dòng:
                            <select
                                value={customerPageSize}
                                disabled={loading}
                                style={{
                                    width: "75px",
                                    height: "40px",
                                    margin: 0,
                                    padding: "0 10px"
                                }}
                                onChange={(e) => {
                                    setCustomerPageSize(Number(e.target.value));
                                    setCustomerPage(1);
                                }}
                            >
                                {[1, 2, 3, 4, 5, 10, 15, 20, 50].map(size => (
                                    <option key={size} value={size}>
                                        {size}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <button
                            type="button"
                            className="btn"
                            disabled={customerPage <= 1 || loading}
                            onClick={() => setCustomerPage(prev => prev - 1)}
                        >
                            <Icon>chevron_left</Icon>
                            Trước
                        </button>

                        <b>
                            {customerMeta.current_page} / {customerMeta.last_page}
                        </b>

                        <button
                            type="button"
                            className="btn"
                            disabled={
                                customerPage >= customerMeta.last_page || loading
                            }
                            onClick={() => setCustomerPage(prev => prev + 1)}
                        >
                            Sau
                            <Icon>chevron_right</Icon>
                        </button>
                    </footer>
                )}
            </section>

            {/* Modal Thêm / Sửa Khách hàng hoặc Người bán */}
            {editingItem && (view === "customers" || view === "sellers") && (
                <Dialog
                variant={
                    view === "customers" && editingItem.id != null
                        ? "customer-detail"
                        : undefined
                }
                    title={
                        editingItem.id === null
                            ? view === "customers"
                                ? "Thêm khách hàng"
                                : "Thêm người bán"
                            : `Xem / Sửa thông tin (${editingItem.code || editingItem.id})`
                    }
                    onClose={() => {
                        if (!submitting) {
                            setEditingItem(null);
                            setFormError("");
                        }
                    }}
                >
                    <form onSubmit={handleSaveForm} style={{ display: "grid", gap: 14 }}>
                        <div
    style={
        view === "customers" && editingItem.id != null
            ? {
                display: "grid",
                gridTemplateColumns:
                    "repeat(auto-fit, minmax(min(100%, 200px), 1fr))",
                gap: 14
            }
            : { display: "contents" }
    }
>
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
                        </div>
                        {/* Thông tin chi tiết khách hàng */}
                        {view === "customers" && editingItem.id != null && (
                            <div
                                style={{
                                    display: "grid",
                                    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                                    gap: 14,
                                    padding: 16,
                                    backgroundColor: "#f8fafc",
                                    border: "1px solid #e2e8f0",
                                    borderRadius: 12,
                                    fontSize: 14,
                                    overflowWrap: "anywhere"
                                }}
                            >
                                <strong
                                    style={{
                                        gridColumn: "1 / -1",
                                        fontSize: 16,
                                        color: "#172b4d"
                                    }}
                                >
                                    Thông tin bổ sung
                                </strong>

                                <div>
                                    <strong>Tên đăng nhập</strong>
                                    <div style={{ marginTop: 5 }}>
                                        {editingItem.username || "Chưa cập nhật"}
                                    </div>
                                </div>

                                <div>
                                    <strong>Ngày đăng ký</strong>
                                    <div style={{ marginTop: 5 }}>
                                        {editingItem.createdAt || "Chưa cập nhật"}
                                    </div>
                                </div>

                                <div>
                                    <strong>Ngày sinh</strong>
                                    <div style={{ marginTop: 5 }}>
                                        {editingItem.birthday
                                            ? new Date(editingItem.birthday)
                                                .toLocaleDateString("vi-VN")
                                            : "Chưa cập nhật"}
                                    </div>
                                </div>

                                <div>
                                    <strong>Giới tính</strong>
                                    <div style={{ marginTop: 5 }}>
                                        {editingItem.gender === "male"
                                            ? "Nam"
                                            : editingItem.gender === "female"
                                            ? "Nữ"
                                            : editingItem.gender === "other"
                                            ? "Khác"
                                            : "Chưa cập nhật"}
                                    </div>
                                </div>

                                <div style={{ gridColumn: "1 / -1" }}>
                                    <strong>Địa chỉ</strong>
                                    <div style={{ marginTop: 5 }}>
                                        {editingItem.address || "Chưa cập nhật"}
                                    </div>
                                </div>
                            </div>
                        )}
                        {view === "sellers" && editingItem.id === null && (
                            <label>
                                Mật khẩu (tối thiểu 8 ký tự, để trống sẽ tự tạo)
                                <input
                                    type="password"
                                    value={editingItem.password || ""}
                                    onChange={(e) =>
                                        setEditingItem({
                                            ...editingItem,
                                            password: e.target.value,
                                        })
                                    }
                                />
                            </label>
                        )}

                        {formError && (
                            <p className="ad-error" role="alert">
                                {formError}
                            </p>
                        )}

                        <div className="ad-actions">
                            <button
                                type="button"
                                className="btn"
                                disabled={submitting}
                                onClick={() => {
                                    setEditingItem(null);
                                    setFormError("");
                                }}
                            >
                                Hủy
                            </button>
                            <button type="submit" className="btn primary" disabled={submitting}>
                                {submitting
                                    ? "Đang lưu…"
                                    : editingItem.id === null
                                        ? view === "customers"
                                            ? "Thêm khách hàng"
                                            : "Thêm người bán"
                                        : "Lưu thay đổi"}
                            </button>
                        </div>
                    </form>
                </Dialog>
            )}
            {/* Modal xác nhận xóa khách hàng */}
{view === "customers" && deleteTarget && (
    <ConfirmModal
        title="Xóa khách hàng?"
        confirmLabel="Xóa"
        danger
        busy={deleting}
        error={deleteError}
        onClose={() => {
            if (!deleting) {
                setDeleteError("");
                setDeleteTarget(null);
            }
        }}
        onConfirm={handleConfirmDeleteCustomer}
    >
        Bạn có chắc chắn muốn xóa khách hàng{" "}
        <strong>{deleteTarget.name}</strong>{" "}
        ({deleteTarget.code})?
        <br />
        <br />
        Tài khoản sẽ được ẩn khỏi danh sách khách hàng.
        Dữ liệu và lịch sử giao dịch vẫn được lưu giữ.
    </ConfirmModal>
)}
            {/* Modal Xóa Người bán */}
            {view === "sellers" && deleteTarget && (
                <ConfirmModal
                    title="Xóa người bán?"
                    confirmLabel="Xóa"
                    danger
                    busy={deleting}
                    error={deleteError}
                    onClose={() => {
                        if (!deleting) {
                            setDeleteError("");
                            setDeleteTarget(null);
                        }
                    }}
                    onConfirm={handleConfirmDeleteSeller}
                >
                    Bạn chắc chắn muốn xóa người bán <strong>{deleteTarget.name}</strong> (
                    {deleteTarget.code})? Hành động này không thể hoàn tác.
                </ConfirmModal>
            )}

            {/* Modal Xem chi tiết Hồ sơ đăng ký hoặc Cửa hàng */}
            {detailItem && (view === "approve-sellers" || view === "stores") && (
                <Dialog
                    title={
                        view === "approve-sellers"
                            ? `Hồ sơ đăng ký (${detailItem.code})`
                            : `Thông tin cửa hàng (${detailItem.code})`
                    }
                    onClose={() => setDetailItem(null)}
                >
                    <dl className="ad-profile-meta" style={{ borderTop: 0, paddingTop: 0, marginTop: 0 }}>
                        <div>
                            <dt>Trạng thái</dt>
                            <dd style={{ marginTop: 4 }}>{renderStatus(detailItem.status)}</dd>
                        </div>
                        {view === "approve-sellers" ? (
                            <>
                                <div>
                                    <dt>Họ tên người đăng ký</dt>
                                    <dd>{detailItem.name}</dd>
                                </div>
                                <div>
                                    <dt>Tên cửa hàng đăng ký</dt>
                                    <dd>{detailItem.store_name}</dd>
                                </div>
                                <div>
                                    <dt>Email</dt>
                                    <dd>{detailItem.email}</dd>
                                </div>
                                <div>
                                    <dt>Số điện thoại</dt>
                                    <dd>{detailItem.phone}</dd>
                                </div>
                                <div>
                                    <dt>Địa chỉ</dt>
                                    <dd>{detailItem.address || "—"}</dd>
                                </div>
                                <div>
                                    <dt>Mô tả</dt>
                                    <dd>{detailItem.description || "—"}</dd>
                                </div>
                                <div>
                                    <dt>Ngày gửi</dt>
                                    <dd>{detailItem.submitted_at || "—"}</dd>
                                </div>
                                {detailItem.status === "rejected" && (
                                    <div>
                                        <dt>Lý do từ chối</dt>
                                        <dd className="ad-error" style={{ marginTop: 4 }}>
                                            {detailItem.rejection_reason || "—"}
                                        </dd>
                                    </div>
                                )}
                            </>
                        ) : (
                            <>
                                <div>
                                    <dt>Tên cửa hàng</dt>
                                    <dd>{detailItem.store_name}</dd>
                                </div>
                                <div>
                                    <dt>Chủ cửa hàng</dt>
                                    <dd>{detailItem.owner_name}</dd>
                                </div>
                                <div>
                                    <dt>Email</dt>
                                    <dd>{detailItem.email}</dd>
                                </div>
                                <div>
                                    <dt>Số điện thoại</dt>
                                    <dd>{detailItem.phone}</dd>
                                </div>
                                <div>
                                    <dt>Ngày đăng ký</dt>
                                    <dd>{detailItem.created_at || "—"}</dd>
                                </div>
                            </>
                        )}
                    </dl>

                    <div className="ad-actions">
                        {view === "approve-sellers" && detailItem.status === "pending" && (
                            <>
                                <button
                                    type="button"
                                    className="btn"
                                    style={DANGER_SOFT_STYLE}
                                    disabled={busyId === detailItem.id}
                                    onClick={() => openRejectModal(detailItem)}
                                >
                                    Từ chối
                                </button>
                                <button
                                    type="button"
                                    className="btn primary"
                                    disabled={busyId === detailItem.id}
                                    onClick={() => handleApproveRegistration(detailItem)}
                                >
                                    Duyệt hồ sơ
                                </button>
                            </>
                        )}
                        {view === "stores" && (
                            <button
                                type="button"
                                className="btn"
                                style={
                                    detailItem.status === "active"
                                        ? DANGER_SOFT_STYLE
                                        : SUCCESS_SOFT_STYLE
                                }
                                disabled={busyId === detailItem.id}
                                onClick={() => handleToggleLock(detailItem)}
                            >
                                {detailItem.status === "active"
                                    ? "Khóa cửa hàng"
                                    : "Mở khóa cửa hàng"}
                            </button>
                        )}
                        <button
                            type="button"
                            className="btn"
                            onClick={() => setDetailItem(null)}
                        >
                            Đóng
                        </button>
                    </div>
                </Dialog>
            )}

            {/* Modal Từ chối hồ sơ kèm nhập lý do */}
            {rejectTarget && (
                <Dialog
                    title={`Từ chối hồ sơ (${rejectTarget.code})`}
                    onClose={() => {
                        if (!submitting) {
                            setRejectTarget(null);
                            setRejectError("");
                        }
                    }}
                >
                    <form onSubmit={handleConfirmReject} style={{ display: "grid", gap: 14 }}>
                        <p>
                            Nhập lý do từ chối hồ sơ của <strong>{rejectTarget.name}</strong> (
                            {rejectTarget.store_name}):
                        </p>
                        <label>
                            Lý do từ chối *
                            <textarea
                                rows={3}
                                required
                                value={rejectReason}
                                placeholder="Ví dụ: Thiếu giấy phép kinh doanh hoặc thông tin chưa chính xác..."
                                onChange={(e) => setRejectReason(e.target.value)}
                            />
                        </label>

                        {rejectError && (
                            <p className="ad-error" role="alert">
                                {rejectError}
                            </p>
                        )}

                        <div className="ad-actions">
                            <button
                                type="button"
                                className="btn"
                                disabled={submitting}
                                onClick={() => {
                                    setRejectTarget(null);
                                    setRejectError("");
                                }}
                            >
                                Hủy
                            </button>
                            <button type="submit" className="btn danger" disabled={submitting}>
                                {submitting ? "Đang xử lý…" : "Xác nhận từ chối"}
                            </button>
                        </div>
                    </form>
                </Dialog>
            )}

            {toast.message && <Toast error={toast.error}>{toast.message}</Toast>}
        </>
    );
}