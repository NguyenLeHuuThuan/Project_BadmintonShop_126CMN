import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ConfirmModal,
    DataTable,
    Dialog,
    FilterBar,
    Icon,
    KpiCard,
    KpiGrid,
    PageHeader,
    StatusBadge,
    Toast,
} from "./components";
import {
    createAdminBrand,
    createAdminCategory,
    deleteAdminBrand,
    deleteAdminCategory,
    getAdminBrands,
    getAdminCategories,
    getAdminProducts,
    updateAdminBrand,
    updateAdminCategory,
} from "../api/Admin/adminCatalogApi";

const STORE_KEY = "__adminCatalogStore";
const CACHE_TTL_MS = 60_000;

function getStore() {
    if (!globalThis[STORE_KEY]) {
        globalThis[STORE_KEY] = {
            productsLoaded: false,
            productsFetchedAt: 0,
            productsPromise: null,
            productsError: "",
            products: [],
            catalogLoaded: false,
            catalogFetchedAt: 0,
            catalogPromise: null,
            catalogError: "",
            categories: [],
            brands: [],
            productsFilters: {
                search: "",
                categoryFilter: "all",
                brandFilter: "all",
                statusFilter: "all",
            },
            categoriesFilters: {
                search: "",
                typeFilter: "all",
                statusFilter: "all",
            },
            listeners: new Set(),
        };
    }
    return globalThis[STORE_KEY];
}

function notifyStore() {
    const store = getStore();
    store.listeners.forEach((listener) => listener());
}

function clearStoreData() {
    const store = getStore();
    store.productsLoaded = false;
    store.productsFetchedAt = 0;
    store.products = [];
    store.catalogLoaded = false;
    store.catalogFetchedAt = 0;
    store.categories = [];
    store.brands = [];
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

function toSlug(value) {
    return normalizeText(value)
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function isTempId(id) {
    return String(id).startsWith("temp-");
}

function getApiErrorMessage(err, fallback = "Đã có lỗi xảy ra.") {
    const data = err?.response?.data;
    if (data?.errors && typeof data.errors === "object") {
        const firstField = Object.values(data.errors)[0];
        if (Array.isArray(firstField) && firstField[0]) return firstField[0];
    }
    return data?.message || fallback;
}

function ensureCatalog({ force = false } = {}) {
    const store = getStore();
    const isFresh =
        store.catalogLoaded && Date.now() - store.catalogFetchedAt < CACHE_TTL_MS;

    if (!force && isFresh) {
        return Promise.resolve({
            categories: store.categories,
            brands: store.brands,
        });
    }
    if (store.catalogPromise) return store.catalogPromise;

    store.catalogPromise = Promise.all([getAdminCategories(), getAdminBrands()])
        .then(([catRes, brandRes]) => {
            const catRows = Array.isArray(catRes.data?.data) ? catRes.data.data : [];
            const brandRows = Array.isArray(brandRes.data?.data) ? brandRes.data.data : [];
            store.categories = catRows;
            store.brands = brandRows;
            store.catalogLoaded = true;
            store.catalogFetchedAt = Date.now();
            store.catalogError = "";
            notifyStore();
            return { categories: catRows, brands: brandRows };
        })
        .catch((err) => {
            const status = err?.response?.status;
            const msg = getApiErrorMessage(err, "Không thể tải danh mục và thương hiệu.");
            if (status === 401 || status === 403) {
                clearStoreData();
                store.catalogError = msg;
                store.productsError = msg;
            } else if (!store.catalogLoaded) {
                store.catalogError = msg;
            }
            notifyStore();
            return { categories: store.categories, brands: store.brands };
        })
        .finally(() => {
            store.catalogPromise = null;
        });

    return store.catalogPromise;
}

// Tải trước danh sách sản phẩm ở chế độ nền để bấm sang /admin/products mở 0ms
function prefetchProducts() {
    const store = getStore();
    const isFresh =
        store.productsLoaded && Date.now() - store.productsFetchedAt < CACHE_TTL_MS;
    if (isFresh || store.productsPromise) return;

    store.productsPromise = getAdminProducts()
        .then((res) => {
            const rows = Array.isArray(res.data?.data) ? res.data.data : [];
            store.products = rows;
            store.productsLoaded = true;
            store.productsFetchedAt = Date.now();
            store.productsError = "";
            notifyStore();
        })
        .catch((err) => {
            const status = err?.response?.status;
            if (status === 401 || status === 403) {
                const msg = getApiErrorMessage(err, "Không có quyền truy cập.");
                clearStoreData();
                store.catalogError = msg;
                store.productsError = msg;
                notifyStore();
            }
        })
        .finally(() => {
            store.productsPromise = null;
        });
}

const EMPTY_FORM = {
    id: null,
    type: "category",
    name: "",
    slug: "",
    description: "",
    is_active: true,
};

export default function Categories() {
    const initialStore = getStore();

    const [categories, setCategories] = useState(() => initialStore.categories);
    const [brands, setBrands] = useState(() => initialStore.brands);
    const [loading, setLoading] = useState(
        () => !initialStore.catalogLoaded && !initialStore.catalogError
    );
    const [errorMsg, setErrorMsg] = useState(() => initialStore.catalogError);

    const [search, setSearch] = useState(() => initialStore.categoriesFilters.search);
    const [typeFilter, setTypeFilter] = useState(
        () => initialStore.categoriesFilters.typeFilter
    );
    const [statusFilter, setStatusFilter] = useState(
        () => initialStore.categoriesFilters.statusFilter
    );

    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);
    const [formError, setFormError] = useState("");

    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleteError, setDeleteError] = useState("");

    const [toast, setToast] = useState({ message: "", error: false });
    const toastTimerRef = useRef(null);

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

    useEffect(() => {
        const store = getStore();
        const sync = () => {
            setCategories(store.categories);
            setBrands(store.brands);
            setLoading(!store.catalogLoaded && !store.catalogError);
            setErrorMsg(store.catalogError);
        };

        store.listeners.add(sync);
        sync();
        ensureCatalog();
        const prefetchTimer = setTimeout(() => {
            prefetchProducts();
        }, 0);

        return () => {
            clearTimeout(prefetchTimer);
            store.listeners.delete(sync);
        };
    }, []);

    function updateFilter(key, value, setter) {
        const store = getStore();
        store.categoriesFilters[key] = value;
        setter(value);
    }

    function handleReset() {
        const store = getStore();
        store.categoriesFilters = {
            search: "",
            typeFilter: "all",
            statusFilter: "all",
        };
        setSearch("");
        setTypeFilter("all");
        setStatusFilter("all");
    }

    const summary = useMemo(() => {
        let visible = 0;
        for (let i = 0; i < categories.length; i += 1) {
            if (categories[i].is_active) visible += 1;
        }
        for (let i = 0; i < brands.length; i += 1) {
            if (brands[i].is_active) visible += 1;
        }
        const total = categories.length + brands.length;
        return {
            categories: categories.length,
            brands: brands.length,
            visible,
            hidden: total - visible,
        };
    }, [categories, brands]);

    const rows = useMemo(() => {
        const needle = normalizeText(search);
        const source =
            typeFilter === "category"
                ? categories
                : typeFilter === "brand"
                    ? brands
                    : [...categories, ...brands];

        return source.filter((item) => {
            if (statusFilter === "visible" && !item.is_active) return false;
            if (statusFilter === "hidden" && item.is_active) return false;
            if (!needle) return true;

            return (
                normalizeText(item.name).includes(needle) ||
                normalizeText(item.slug).includes(needle) ||
                normalizeText(item.code).includes(needle)
            );
        });
    }, [categories, brands, search, typeFilter, statusFilter]);

    function openCreateModal() {
        setForm(EMPTY_FORM);
        setFormError("");
        setShowModal(true);
    }

    function openEditModal(row) {
        if (isTempId(row.id)) {
            showToast("Mục này đang được tạo, thử lại sau giây lát.", true);
            return;
        }
        setForm({
            id: row.id,
            type: row.type,
            name: row.name || "",
            slug: row.slug || "",
            description: row.description || "",
            is_active: Boolean(row.is_active),
        });
        setFormError("");
        setShowModal(true);
    }

    function openDeleteModal(row) {
        if (isTempId(row.id)) {
            showToast("Mục này đang được tạo, thử lại sau giây lát.", true);
            return;
        }
        setDeleteError("");
        setDeleteTarget(row);
    }

    async function handleSave(e) {
        e.preventDefault();
        const store = getStore();
        const isCategory = form.type === "category";
        const listKey = isCategory ? "categories" : "brands";
        const label = isCategory ? "danh mục" : "thương hiệu";
        const savedForm = { ...form };
        const trimmedName = form.name.trim();
        const computedSlug = form.slug.trim() || toSlug(trimmedName);

        if (!trimmedName) {
            setFormError(`Tên ${label} không được để trống.`);
            return;
        }

        // Kiểm tra trùng ngay tại client (0ms)
        const currentList = store[listKey];
        const duplicateName = currentList.some(
            (item) =>
                item.id !== form.id &&
                item.name.trim().toLocaleLowerCase("vi") === trimmedName.toLocaleLowerCase("vi")
        );
        if (duplicateName) {
            setFormError(`Tên ${label} "${trimmedName}" đã tồn tại.`);
            return;
        }

        const duplicateSlug =
            computedSlug &&
            currentList.some((item) => item.id !== form.id && item.slug === computedSlug);
        if (duplicateSlug) {
            setFormError(`Slug "${computedSlug}" đã tồn tại.`);
            return;
        }

        const payload = {
            name: trimmedName,
            slug: form.slug.trim() || undefined,
            description: form.description.trim() || null,
            is_active: Boolean(form.is_active),
        };

        const isEdit = Boolean(form.id);

        if (!isEdit) {
            const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const optimisticItem = {
                id: tempId,
                code: isCategory ? "DM..." : "TH...",
                type: form.type,
                name: trimmedName,
                slug: computedSlug,
                description: form.description.trim(),
                product_count: 0,
                is_active: Boolean(form.is_active),
                status: form.is_active ? "visible" : "hidden",
            };

            // Đóng modal & chèn dòng mới ngay lập tức (0ms)
            store[listKey] = [optimisticItem, ...store[listKey]];
            store.catalogFetchedAt = Date.now();
            setShowModal(false);
            setFormError("");
            notifyStore();
            showToast(`Tạo ${label} thành công.`);

            try {
                const res = isCategory
                    ? await createAdminCategory(payload)
                    : await createAdminBrand(payload);
                const serverItem = res.data?.data;
                if (serverItem) {
                    store[listKey] = store[listKey].map((item) =>
                        item.id === tempId ? serverItem : item
                    );
                    store.catalogFetchedAt = Date.now();
                    notifyStore();
                }
            } catch (err) {
                const status = err?.response?.status;
                const msg = getApiErrorMessage(err, `Không thể tạo ${label}.`);
                store[listKey] = store[listKey].filter((item) => item.id !== tempId);
                if (status === 401 || status === 403) {
                    clearStoreData();
                    store.catalogError = msg;
                    store.productsError = msg;
                } else {
                    setForm(savedForm);
                    setFormError(msg);
                    setShowModal(true);
                }
                notifyStore();
                showToast(msg, true);
            }
            return;
        }

        // Cập nhật lạc quan (0ms), đồng bộ luôn tên danh mục/thương hiệu ở store.products
        const prevList = store[listKey];
        const prevProducts = store.products;
        const targetRow = prevList.find((item) => item.id === form.id);
        if (!targetRow) return;

        const optimisticUpdated = {
            ...targetRow,
            name: trimmedName,
            slug: computedSlug || targetRow.slug,
            description: form.description.trim(),
            is_active: Boolean(form.is_active),
            status: form.is_active ? "visible" : "hidden",
        };

        store[listKey] = prevList.map((item) =>
            item.id === form.id ? optimisticUpdated : item
        );
        if (store.productsLoaded) {
            store.products = prevProducts.map((p) =>
                isCategory && String(p.category_id) === String(form.id)
                    ? { ...p, category: trimmedName }
                    : !isCategory && String(p.brand_id) === String(form.id)
                        ? { ...p, brand: trimmedName }
                        : p
            );
        }
        store.catalogFetchedAt = Date.now();
        setShowModal(false);
        setFormError("");
        notifyStore();
        showToast(`Cập nhật ${label} thành công.`);

        try {
            const res = isCategory
                ? await updateAdminCategory(form.id, payload)
                : await updateAdminBrand(form.id, payload);
            const serverItem = res.data?.data;
            if (serverItem) {
                store[listKey] = store[listKey].map((item) =>
                    item.id === form.id ? serverItem : item
                );
                if (store.productsLoaded) {
                    store.products = store.products.map((p) =>
                        isCategory && String(p.category_id) === String(form.id)
                            ? { ...p, category: serverItem.name }
                            : !isCategory && String(p.brand_id) === String(form.id)
                                ? { ...p, brand: serverItem.name }
                                : p
                    );
                }
                store.catalogFetchedAt = Date.now();
                notifyStore();
            }
        } catch (err) {
            const status = err?.response?.status;
            const msg = getApiErrorMessage(err, `Không thể cập nhật ${label}.`);
            if (status === 401 || status === 403) {
                clearStoreData();
                store.catalogError = msg;
                store.productsError = msg;
            } else {
                store[listKey] = prevList;
                store.products = prevProducts;
                setForm(savedForm);
                setFormError(msg);
                setShowModal(true);
            }
            notifyStore();
            showToast(msg, true);
        }
    }

    async function handleConfirmDelete() {
        if (!deleteTarget) return;
        const target = deleteTarget;
        const isCategory = target.type === "category";
        const label = isCategory ? "danh mục" : "thương hiệu";

        // Chặn ngay tại client nếu đang có sản phẩm (0ms, đỡ tốn 1 request 409)
        if (Number(target.product_count) > 0) {
            setDeleteError(
                `Không thể xóa ${label} đang có sản phẩm. Hãy chuyển hoặc xóa sản phẩm trước.`
            );
            return;
        }

        const store = getStore();
        const listKey = isCategory ? "categories" : "brands";
        const prevList = store[listKey];
        const filterKey = isCategory ? "categoryFilter" : "brandFilter";
        const prevFilter = store.productsFilters[filterKey];

        // Đóng modal & xóa khỏi UI ngay lập tức (0ms)
        store[listKey] = prevList.filter((item) => item.id !== target.id);
        if (String(prevFilter) === String(target.id)) {
            store.productsFilters[filterKey] = "all";
        }
        store.catalogFetchedAt = Date.now();
        setDeleteTarget(null);
        setDeleteError("");
        notifyStore();
        showToast(`Đã xóa ${label}.`);

        try {
            if (isCategory) {
                await deleteAdminCategory(target.id);
            } else {
                await deleteAdminBrand(target.id);
            }
        } catch (err) {
            const status = err?.response?.status;
            const msg = getApiErrorMessage(err, `Không thể xóa ${label}.`);
            if (status === 401 || status === 403) {
                clearStoreData();
                store.catalogError = msg;
                store.productsError = msg;
            } else {
                store[listKey] = prevList;
                store.productsFilters[filterKey] = prevFilter;
            }
            notifyStore();
            showToast(msg, true);
        }
    }

    return (
        <>
            <PageHeader
                title="Danh mục & Thương hiệu"
                description="Thêm, sửa, xóa danh mục và thương hiệu sản phẩm."
                action={
                    <button type="button" className="btn primary" onClick={openCreateModal}>
                        <Icon>add</Icon>
                        Thêm danh mục / TH
                    </button>
                }
            />

            <KpiGrid label="Tổng quan danh mục và thương hiệu">
                <KpiCard
                    icon="category"
                    tone="blue"
                    label="Danh mục"
                    value={summary.categories}
                    active={typeFilter === "category"}
                    onClick={() =>
                        updateFilter(
                            "typeFilter",
                            typeFilter === "category" ? "all" : "category",
                            setTypeFilter
                        )
                    }
                />
                <KpiCard
                    icon="sell"
                    tone="violet"
                    label="Thương hiệu"
                    value={summary.brands}
                    active={typeFilter === "brand"}
                    onClick={() =>
                        updateFilter(
                            "typeFilter",
                            typeFilter === "brand" ? "all" : "brand",
                            setTypeFilter
                        )
                    }
                />
                <KpiCard
                    icon="visibility"
                    tone="green"
                    label="Đang hiển thị"
                    value={summary.visible}
                    active={statusFilter === "visible"}
                    onClick={() =>
                        updateFilter(
                            "statusFilter",
                            statusFilter === "visible" ? "all" : "visible",
                            setStatusFilter
                        )
                    }
                />
                <KpiCard
                    icon="visibility_off"
                    tone="gray"
                    label="Đang ẩn"
                    value={summary.hidden}
                    active={statusFilter === "hidden"}
                    onClick={() =>
                        updateFilter(
                            "statusFilter",
                            statusFilter === "hidden" ? "all" : "hidden",
                            setStatusFilter
                        )
                    }
                />
            </KpiGrid>

            <FilterBar title="Bộ lọc" onReset={handleReset}>
                <label>
                    Tìm kiếm
                    <span className="search-input">
                        <Icon>search</Icon>
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => updateFilter("search", e.target.value, setSearch)}
                            placeholder="Tìm tên, mã hoặc slug..."
                        />
                    </span>
                </label>

                <label>
                    Phân loại
                    <select
                        value={typeFilter}
                        onChange={(e) =>
                            updateFilter("typeFilter", e.target.value, setTypeFilter)
                        }
                    >
                        <option value="all">Tất cả phân loại</option>
                        <option value="category">Danh mục</option>
                        <option value="brand">Thương hiệu</option>
                    </select>
                </label>

                <label>
                    Trạng thái
                    <select
                        value={statusFilter}
                        onChange={(e) =>
                            updateFilter("statusFilter", e.target.value, setStatusFilter)
                        }
                    >
                        <option value="all">Tất cả trạng thái</option>
                        <option value="visible">Hiển thị</option>
                        <option value="hidden">Đang ẩn</option>
                    </select>
                </label>
            </FilterBar>

            <section className="ad-card ad-list">
                <div className="card-title">
                    <h2>
                        Danh sách danh mục &amp; thương hiệu
                        <span className="count">{rows.length}</span>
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

                <DataTable
                    label="Danh sách danh mục và thương hiệu"
                    columns={[
                        "Mã",
                        "Tên",
                        "Phân loại",
                        "Slug",
                        "Mô tả",
                        "Số sản phẩm",
                        "Trạng thái",
                        "Thao tác",
                    ]}
                >
                    {loading ? (
                        <tr>
                            <td colSpan={8} className="empty">
                                Đang tải danh mục &amp; thương hiệu…
                            </td>
                        </tr>
                    ) : rows.length === 0 ? (
                        <tr>
                            <td colSpan={8} className="empty">
                                Không có danh mục / thương hiệu phù hợp.
                            </td>
                        </tr>
                    ) : (
                        rows.map((row) => (
                            <tr key={`${row.type}-${row.id}`}>
                                <td className="code">{row.code}</td>
                                <td>
                                    <strong>{row.name}</strong>
                                </td>
                                <td>{row.type === "category" ? "Danh mục" : "Thương hiệu"}</td>
                                <td>{row.slug}</td>
                                <td>{row.description || "—"}</td>
                                <td>{row.product_count}</td>
                                <td>
                                    <StatusBadge
                                        value={row.is_active ? "active" : "hidden"}
                                        label={row.is_active ? "Hiển thị" : "Đang ẩn"}
                                    />
                                </td>
                                <td>
                                    <div className="row-tools">
                                        <button
                                            type="button"
                                            className="icon-btn"
                                            title="Sửa"
                                            aria-label={`Sửa ${row.name}`}
                                            onClick={() => openEditModal(row)}
                                        >
                                            <Icon>edit</Icon>
                                        </button>
                                        <button
                                            type="button"
                                            className="icon-btn"
                                            title="Xóa"
                                            aria-label={`Xóa ${row.name}`}
                                            onClick={() => openDeleteModal(row)}
                                        >
                                            <Icon>delete</Icon>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))
                    )}
                </DataTable>
            </section>

            {showModal && (
                <Dialog
                    title={
                        form.id
                            ? `Cập nhật ${form.type === "category" ? "danh mục" : "thương hiệu"}`
                            : "Thêm danh mục / thương hiệu"
                    }
                    onClose={() => setShowModal(false)}
                >
                    <form onSubmit={handleSave} style={{ display: "grid", gap: 14 }}>
                        <div className="ad-pair">
                            <label>
                                Phân loại
                                <select
                                    value={form.type}
                                    disabled={Boolean(form.id)}
                                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                                >
                                    <option value="category">Danh mục</option>
                                    <option value="brand">Thương hiệu</option>
                                </select>
                            </label>
                            <label>
                                Trạng thái
                                <select
                                    value={form.is_active ? "active" : "hidden"}
                                    onChange={(e) =>
                                        setForm({ ...form, is_active: e.target.value === "active" })
                                    }
                                >
                                    <option value="active">Hiển thị</option>
                                    <option value="hidden">Đang ẩn</option>
                                </select>
                            </label>
                        </div>

                        <label>
                            Tên *
                            <input
                                type="text"
                                required
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                            />
                        </label>

                        <label>
                            Slug (tự tạo nếu để trống)
                            <input
                                type="text"
                                value={form.slug}
                                placeholder="vd: vot-cau-long"
                                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                            />
                        </label>

                        <label>
                            Mô tả
                            <textarea
                                rows={3}
                                value={form.description}
                                onChange={(e) =>
                                    setForm({ ...form, description: e.target.value })
                                }
                            />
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
                                onClick={() => setShowModal(false)}
                            >
                                Hủy
                            </button>
                            <button type="submit" className="btn primary">
                                {form.id ? "Cập nhật" : "Lưu"}
                            </button>
                        </div>
                    </form>
                </Dialog>
            )}

            {deleteTarget && (
                <ConfirmModal
                    title={`Xóa ${deleteTarget.type === "category" ? "danh mục" : "thương hiệu"}?`}
                    confirmLabel="Xóa"
                    danger
                    error={deleteError}
                    onClose={() => {
                        setDeleteError("");
                        setDeleteTarget(null);
                    }}
                    onConfirm={handleConfirmDelete}
                >
                    Bạn chắc chắn muốn xóa <strong>{deleteTarget.name}</strong>? Hành động này
                    không thể hoàn tác.
                </ConfirmModal>
            )}

            {toast.message && <Toast error={toast.error}>{toast.message}</Toast>}
        </>
    );
}