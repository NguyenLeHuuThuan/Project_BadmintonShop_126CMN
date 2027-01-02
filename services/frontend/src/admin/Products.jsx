import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    DataTable,
    FilterBar,
    Icon,
    KpiCard,
    KpiGrid,
    PageHeader,
    StatusBadge,
    Toast,
} from "./components";
import {
    getAdminBrands,
    getAdminCategories,
    getAdminProducts,
    updateAdminProductVisibility,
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

function formatVND(amount) {
    const num = Number(amount);
    if (Number.isNaN(num)) return "0 VNĐ";
    return `${new Intl.NumberFormat("vi-VN").format(num)} VNĐ`;
}

function getApiErrorMessage(err, fallback = "Đã có lỗi xảy ra.") {
    const data = err?.response?.data;
    if (data?.errors && typeof data.errors === "object") {
        const firstField = Object.values(data.errors)[0];
        if (Array.isArray(firstField) && firstField[0]) return firstField[0];
    }
    return data?.message || fallback;
}

function ensureProducts({ force = false } = {}) {
    const store = getStore();
    const isFresh =
        store.productsLoaded && Date.now() - store.productsFetchedAt < CACHE_TTL_MS;

    if (!force && isFresh) return Promise.resolve(store.products);
    if (store.productsPromise) return store.productsPromise;

    store.productsPromise = getAdminProducts()
        .then((res) => {
            const rows = Array.isArray(res.data?.data) ? res.data.data : [];
            store.products = rows;
            store.productsLoaded = true;
            store.productsFetchedAt = Date.now();
            store.productsError = "";
            notifyStore();
            return rows;
        })
        .catch((err) => {
            const status = err?.response?.status;
            const msg = getApiErrorMessage(err, "Không thể tải danh sách sản phẩm.");
            if (status === 401 || status === 403) {
                clearStoreData();
                store.productsError = msg;
                store.catalogError = msg;
            } else if (!store.productsLoaded) {
                store.productsError = msg;
            }
            notifyStore();
            return store.products;
        })
        .finally(() => {
            store.productsPromise = null;
        });

    return store.productsPromise;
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

            if (
                store.productsFilters.categoryFilter !== "all" &&
                !catRows.some(
                    (c) => String(c.id) === String(store.productsFilters.categoryFilter)
                )
            ) {
                store.productsFilters.categoryFilter = "all";
            }
            if (
                store.productsFilters.brandFilter !== "all" &&
                !brandRows.some(
                    (b) => String(b.id) === String(store.productsFilters.brandFilter)
                )
            ) {
                store.productsFilters.brandFilter = "all";
            }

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

function ProductThumb({ src, alt }) {
    const [failedSrc, setFailedSrc] = useState(null);
    const boxStyle = {
        width: 40,
        height: 40,
        flex: "none",
        display: "grid",
        placeItems: "center",
        borderRadius: 8,
        border: "1px solid #cbd5e1",
        background: "#f5f7fa",
        color: "#64748b",
        overflow: "hidden",
    };

    if (src && src !== failedSrc) {
        return (
            <span style={boxStyle}>
                <img
                    src={src}
                    alt={alt}
                    loading="lazy"
                    decoding="async"
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    onError={() => setFailedSrc(src)}
                />
            </span>
        );
    }

    return (
        <span style={boxStyle} aria-hidden="true">
            <Icon>image</Icon>
        </span>
    );
}

export default function Products() {
    const initialStore = getStore();

    const [products, setProducts] = useState(() => initialStore.products);
    const [categories, setCategories] = useState(() => initialStore.categories);
    const [brands, setBrands] = useState(() => initialStore.brands);
    const [loading, setLoading] = useState(
        () => !initialStore.productsLoaded && !initialStore.productsError
    );
    const [errorMsg, setErrorMsg] = useState(() => initialStore.productsError);

    const [search, setSearch] = useState(() => initialStore.productsFilters.search);
    const [categoryFilter, setCategoryFilter] = useState(
        () => initialStore.productsFilters.categoryFilter
    );
    const [brandFilter, setBrandFilter] = useState(
        () => initialStore.productsFilters.brandFilter
    );
    const [statusFilter, setStatusFilter] = useState(
        () => initialStore.productsFilters.statusFilter
    );

    const [toast, setToast] = useState({ message: "", error: false });
    const toastTimerRef = useRef(null);
    const pendingIdsRef = useRef(new Set());

    const showToast = useCallback((message, error = false) => {
        setToast({ message, error });
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => {
            setToast({ message: "", error: false });
        }, 2600);
    }, []);

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        };
    }, []);

    // Đồng bộ tức thì với shared store + làm mới ngầm nếu cache hết hạn
    useEffect(() => {
        const store = getStore();
        const sync = () => {
            setProducts(store.products);
            setCategories(store.categories);
            setBrands(store.brands);
            setLoading(!store.productsLoaded && !store.productsError);
            setErrorMsg(store.productsError);
            setCategoryFilter(store.productsFilters.categoryFilter);
            setBrandFilter(store.productsFilters.brandFilter);
        };

        store.listeners.add(sync);
        sync();
        ensureProducts();
        ensureCatalog();

        return () => {
            store.listeners.delete(sync);
        };
    }, []);

    function updateFilter(key, value, setter) {
        const store = getStore();
        store.productsFilters[key] = value;
        setter(value);
    }

    function handleReset() {
        const store = getStore();
        store.productsFilters = {
            search: "",
            categoryFilter: "all",
            brandFilter: "all",
            statusFilter: "all",
        };
        setSearch("");
        setCategoryFilter("all");
        setBrandFilter("all");
        setStatusFilter("all");
    }

    const summary = useMemo(() => {
        let visible = 0;
        for (let i = 0; i < products.length; i += 1) {
            if (products[i].is_active) visible += 1;
        }
        return {
            total: products.length,
            visible,
            hidden: products.length - visible,
        };
    }, [products]);

    const filteredProducts = useMemo(() => {
        const needle = normalizeText(search);
        return products.filter((item) => {
            if (
                categoryFilter !== "all" &&
                String(item.category_id) !== String(categoryFilter)
            ) {
                return false;
            }
            if (brandFilter !== "all" && String(item.brand_id) !== String(brandFilter)) {
                return false;
            }
            if (statusFilter === "visible" && !item.is_active) return false;
            if (statusFilter === "hidden" && item.is_active) return false;
            if (!needle) return true;

            return (
                normalizeText(item.name).includes(needle) ||
                normalizeText(item.code).includes(needle)
            );
        });
    }, [products, search, categoryFilter, brandFilter, statusFilter]);

    async function handleToggleVisibility(row) {
        if (pendingIdsRef.current.has(row.id)) return;
        pendingIdsRef.current.add(row.id);

        const store = getStore();
        const prevRow = row;
        const nextActive = !row.is_active;
        const optimisticRow = {
            ...row,
            is_active: nextActive,
            status: nextActive ? "visible" : "hidden",
        };

        // Cập nhật UI ngay (0ms), không hiện "Đang lưu…"
        store.products = store.products.map((item) =>
            item.id === row.id ? optimisticRow : item
        );
        store.productsFetchedAt = Date.now();
        notifyStore();
        showToast(nextActive ? "Đã hiển thị sản phẩm." : "Đã ẩn sản phẩm.");

        try {
            const res = await updateAdminProductVisibility(row.id, nextActive);
            const serverRow = res.data?.data;
            if (serverRow) {
                store.products = store.products.map((item) =>
                    item.id === row.id ? serverRow : item
                );
                store.productsFetchedAt = Date.now();
                notifyStore();
            }
        } catch (err) {
            const status = err?.response?.status;
            const msg = getApiErrorMessage(err, "Cập nhật trạng thái thất bại.");
            if (status === 401 || status === 403) {
                clearStoreData();
                store.productsError = msg;
                store.catalogError = msg;
                notifyStore();
            } else {
                store.products = store.products.map((item) =>
                    item.id === row.id ? prevRow : item
                );
                notifyStore();
                showToast(msg, true);
            }
        } finally {
            pendingIdsRef.current.delete(row.id);
        }
    }

    return (
        <>
            <PageHeader
                title="Sản phẩm"
                description="Xem, tìm kiếm, lọc và ẩn hoặc hiển thị sản phẩm toàn hệ thống."
            />

            <KpiGrid label="Tổng quan sản phẩm">
                <KpiCard
                    icon="inventory_2"
                    tone="blue"
                    label="Tổng sản phẩm"
                    value={summary.total}
                    active={statusFilter === "all"}
                    onClick={() => updateFilter("statusFilter", "all", setStatusFilter)}
                />
                <KpiCard
                    icon="visibility"
                    tone="green"
                    label="Đang hiển thị"
                    value={summary.visible}
                    active={statusFilter === "visible"}
                    onClick={() => updateFilter("statusFilter", "visible", setStatusFilter)}
                />
                <KpiCard
                    icon="visibility_off"
                    tone="gray"
                    label="Đang ẩn"
                    value={summary.hidden}
                    active={statusFilter === "hidden"}
                    onClick={() => updateFilter("statusFilter", "hidden", setStatusFilter)}
                />
            </KpiGrid>

            <FilterBar title="Bộ lọc sản phẩm" onReset={handleReset}>
                <label>
                    Tìm kiếm
                    <span className="search-input">
                        <Icon>search</Icon>
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => updateFilter("search", e.target.value, setSearch)}
                            placeholder="Tìm tên hoặc mã SP..."
                        />
                    </span>
                </label>

                <label>
                    Danh mục
                    <select
                        value={categoryFilter}
                        onChange={(e) =>
                            updateFilter("categoryFilter", e.target.value, setCategoryFilter)
                        }
                    >
                        <option value="all">Tất cả danh mục</option>
                        {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                                {cat.name}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Thương hiệu
                    <select
                        value={brandFilter}
                        onChange={(e) =>
                            updateFilter("brandFilter", e.target.value, setBrandFilter)
                        }
                    >
                        <option value="all">Tất cả thương hiệu</option>
                        {brands.map((brand) => (
                            <option key={brand.id} value={brand.id}>
                                {brand.name}
                            </option>
                        ))}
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
                        Danh sách sản phẩm
                        <span className="count">{filteredProducts.length}</span>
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
                    label="Danh sách sản phẩm toàn hệ thống"
                    columns={[
                        "Sản phẩm",
                        "Danh mục",
                        "Thương hiệu",
                        "Người bán",
                        "Giá bán",
                        "Tồn kho",
                        "Trạng thái",
                        "Thao tác",
                    ]}
                >
                    {loading ? (
                        <tr>
                            <td colSpan={8} className="empty">
                                Đang tải sản phẩm…
                            </td>
                        </tr>
                    ) : filteredProducts.length === 0 ? (
                        <tr>
                            <td colSpan={8} className="empty">
                                Không có sản phẩm phù hợp.
                            </td>
                        </tr>
                    ) : (
                        filteredProducts.map((row) => (
                            <tr key={row.id}>
                                <td>
                                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                        <ProductThumb src={row.image_url} alt={row.name} />
                                        <div>
                                            <strong>{row.name}</strong>
                                            <small className="code">{row.code}</small>
                                        </div>
                                    </div>
                                </td>
                                <td>{row.category}</td>
                                <td>{row.brand}</td>
                                <td>{row.seller_name}</td>
                                <td style={{ whiteSpace: "nowrap", fontWeight: 600, color: "#1d4ed8" }}>
                                    {formatVND(row.price)}
                                </td>
                                <td>{row.stock}</td>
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
                                            className="btn"
                                            style={{ minHeight: 34, padding: "4px 10px" }}
                                            onClick={() => handleToggleVisibility(row)}
                                        >
                                            <Icon>{row.is_active ? "visibility_off" : "visibility"}</Icon>
                                            {row.is_active ? "Ẩn" : "Hiện"}
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))
                    )}
                </DataTable>
            </section>

            {toast.message && <Toast error={toast.error}>{toast.message}</Toast>}
        </>
    );
}