import { Fragment, useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Package,
  RefreshCw,
} from "lucide-react";
import sellerInventoryApi, {
  extractInventoryApiError,
} from "../../../api/Seller/sellerInventoryApi";

function getInventoryStatus(stock, threshold = 5) {
  if (stock === 0) {
    return {
      cls: "bg-seller-error-container text-seller-on-error-container",
      label: "Hết hàng",
    };
  }
  if (stock <= threshold) {
    return {
      cls: "bg-seller-warning-container text-seller-on-warning-container",
      label: "Sắp hết hàng",
    };
  }
  return {
    cls: "bg-seller-primary-container text-seller-on-primary-container",
    label: "Còn hàng",
  };
}

const EMPTY_SUMMARY = {
  total_products: 0,
  total_units: 0,
  in_stock_count: 0,
  low_stock_count: 0,
  out_of_stock_count: 0,
  low_stock_threshold: 5,
};

export default function SellerInventoryTable({
  categories = [],
  onInventoryChanged,
  onToast,
}) {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [stockStatus, setStockStatus] = useState("all");
  const [page, setPage] = useState(1);

  const [expandedIds, setExpandedIds] = useState({});
  const [draftValues, setDraftValues] = useState({});
  const [busyKey, setBusyKey] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");

    const params = {
      page,
      per_page: 20,
      sort_by: "stock_quantity",
      sort_dir: "asc",
    };
    if (debouncedSearch) params.search = debouncedSearch;
    if (categoryId !== "all") params.category_id = categoryId;
    if (stockStatus !== "all") params.stock_status = stockStatus;

    sellerInventoryApi
      .getInventory(params, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        const data = res?.data ?? {};
        setItems(Array.isArray(data.items) ? data.items : []);
        setMeta(data.meta ?? { current_page: page, last_page: 1, per_page: 20, total: 0 });
        setSummary(data.summary ?? EMPTY_SUMMARY);
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.code === "ERR_CANCELED") return;
        setLoadError(extractInventoryApiError(err, "Không thể tải dữ liệu tồn kho."));
        setItems([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedSearch, categoryId, stockStatus, page, reloadTick]);

  const toggleExpand = (productId) => {
    setExpandedIds((prev) => ({ ...prev, [productId]: !prev[productId] }));
  };

  const setDraft = (key, value) => {
    setDraftValues((prev) => ({ ...prev, [key]: value }));
  };

  const runProductAdjust = async (product, payload, successLabel) => {
    const key = `p:${product.id}`;
    setBusyKey(key);
    try {
      await sellerInventoryApi.adjustProductStock(product.id, payload);
      setDraftValues((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      onToast?.(successLabel);
      setReloadTick((t) => t + 1);
      onInventoryChanged?.();
    } catch (err) {
      onToast?.(extractInventoryApiError(err, "Không thể cập nhật tồn kho sản phẩm."));
    } finally {
      setBusyKey(null);
    }
  };

  const runVariantAdjust = async (variant, payload, successLabel) => {
    const key = `v:${variant.id}`;
    setBusyKey(key);
    try {
      await sellerInventoryApi.adjustVariantStock(variant.id, payload);
      setDraftValues((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      onToast?.(successLabel);
      setReloadTick((t) => t + 1);
      onInventoryChanged?.();
    } catch (err) {
      onToast?.(extractInventoryApiError(err, "Không thể cập nhật tồn kho biến thể."));
    } finally {
      setBusyKey(null);
    }
  };

  const submitExactProductStock = (product) => {
    const key = `p:${product.id}`;
    const raw = draftValues[key];
    const parsed = Number(raw);
    if (raw === undefined || raw === "" || !Number.isInteger(parsed) || parsed < 0) {
      onToast?.("Số lượng tồn kho phải là số nguyên >= 0.");
      return;
    }
    runProductAdjust(
      product,
      { stock_quantity: parsed },
      `Đã cập nhật tồn kho "${product.name}" thành ${parsed}`
    );
  };

  const submitExactVariantStock = (variant) => {
    const key = `v:${variant.id}`;
    const raw = draftValues[key];
    const parsed = Number(raw);
    if (raw === undefined || raw === "" || !Number.isInteger(parsed) || parsed < 0) {
      onToast?.("Số lượng tồn kho biến thể phải là số nguyên >= 0.");
      return;
    }
    runVariantAdjust(
      variant,
      { stock_quantity: parsed },
      `Đã cập nhật tồn kho biến thể ${variant.sku} thành ${parsed}`
    );
  };

  const resetFilters = () => {
    setSearchQuery("");
    setDebouncedSearch("");
    setCategoryId("all");
    setStockStatus("all");
    setPage(1);
  };

  const threshold = summary.low_stock_threshold ?? 5;
  const currentPage = meta.current_page ?? page;
  const lastPage = Math.max(1, meta.last_page ?? 1);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-seller-headline text-[22px] font-bold text-seller-secondary">
          Quản lý tồn kho cửa hàng
        </h1>

        <div className="flex flex-wrap items-center gap-2 text-xs font-seller-headline font-semibold">
          <span className="px-2.5 py-1 rounded bg-seller-surface border border-seller-outline-variant text-seller-on-surface tabular-nums">
            Tổng SP: {summary.total_products ?? 0}
          </span>
          <span className="px-2.5 py-1 rounded bg-seller-surface border border-seller-outline-variant text-seller-secondary tabular-nums">
            Tổng tồn: {summary.total_units ?? 0}
          </span>
          <span className="px-2.5 py-1 rounded bg-seller-primary-container text-seller-on-primary-container tabular-nums">
            Còn hàng: {summary.in_stock_count ?? 0}
          </span>
          <span className="px-2.5 py-1 rounded bg-seller-warning-container text-seller-on-warning-container tabular-nums">
            Sắp hết hàng: {summary.low_stock_count ?? 0}
          </span>
          <span className="px-2.5 py-1 rounded bg-seller-error-container text-seller-on-error-container tabular-nums">
            Hết hàng: {summary.out_of_stock_count ?? 0}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Tìm tên SP, SKU sản phẩm hoặc SKU biến thể..."
          className="flex-1 min-w-[220px] max-w-md rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
        />

        <select
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setPage(1);
          }}
          className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
        >
          <option value="all">Tất cả danh mục</option>
          {categories.map((cat) => (
            <option key={cat.id} value={String(cat.id)}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          value={stockStatus}
          onChange={(e) => {
            setStockStatus(e.target.value);
            setPage(1);
          }}
          className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
        >
          <option value="all">Mọi tình trạng kho</option>
          <option value="in_stock">Còn hàng (&gt; {threshold})</option>
          <option value="low_stock">Sắp hết hàng (1–{threshold})</option>
          <option value="out_of_stock">Hết hàng (0)</option>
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

      <div className="rounded-lg bg-seller-surface border border-seller-outline-variant overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-seller-surface-low border-b border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
              <th className="p-3.5">SKU</th>
              <th className="p-3.5">Tên sản phẩm</th>
              <th className="p-3.5">Tồn kho</th>
              <th className="p-3.5">Đã bán</th>
              <th className="p-3.5">Tình trạng</th>
              <th className="p-3.5 text-right">Cập nhật nhanh</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-seller-outline-variant font-seller-body text-sm">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-seller-on-surface-variant">
                  Đang tải dữ liệu tồn kho...
                </td>
              </tr>
            ) : loadError ? (
              <tr>
                <td colSpan={6} className="p-8 text-center">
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
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center">
                  <div className="flex flex-col items-center gap-2 text-seller-on-surface-variant">
                    <Package className="w-8 h-8 text-seller-outline" aria-hidden="true" />
                    <p className="font-seller-headline font-semibold text-sm text-seller-on-surface">
                      Không tìm thấy sản phẩm trong kho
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
              items.map((product) => {
                const status = getInventoryStatus(product.stock, threshold);
                const variants = Array.isArray(product.variants) ? product.variants : [];
                const activeVariants = variants.filter((v) => v.is_active);
                const isMultiVariant = activeVariants.length > 1;
                const isExpanded = Boolean(expandedIds[product.id]);
                const pKey = `p:${product.id}`;
                const pBusy = busyKey === pKey;

                return (
                  <Fragment key={product.id}>
                    <tr>
                      <td className="p-3.5 font-seller-mono text-[13px] text-seller-primary whitespace-nowrap">
                        {product.sku}
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          {variants.length > 0 && (
                            <button
                              type="button"
                              aria-label={isExpanded ? "Thu gọn biến thể" : "Mở rộng biến thể"}
                              onClick={() => toggleExpand(product.id)}
                              className="p-1 rounded border border-seller-outline-variant hover:border-seller-primary"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          )}
                          <div>
                            <p className="font-seller-headline font-semibold text-sm text-seller-on-surface">
                              {product.name}
                            </p>
                            {variants.length > 0 && (
                              <p className="text-xs text-seller-on-surface-variant">
                                {variants.length} biến thể ({activeVariants.length} đang bật)
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 font-seller-headline font-semibold tabular-nums">
                        {product.stock}
                      </td>
                      <td className="p-3.5 tabular-nums">{product.sold ?? 0}</td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded font-seller-headline font-semibold text-xs ${status.cls}`}
                        >
                          {status.label}
                        </span>
                      </td>
                      <td className="p-3.5">
                        {isMultiVariant ? (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => toggleExpand(product.id)}
                              className="px-3 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-primary hover:border-seller-primary"
                            >
                              {isExpanded ? "Ẩn biến thể" : "Chỉnh theo biến thể"}
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={pBusy || product.stock <= 0}
                              onClick={() =>
                                runProductAdjust(
                                  product,
                                  { delta: -1 },
                                  `Đã giảm 1 tồn kho "${product.name}"`
                                )
                              }
                              className="px-2.5 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              -1
                            </button>
                            <button
                              type="button"
                              disabled={pBusy}
                              onClick={() =>
                                runProductAdjust(
                                  product,
                                  { delta: 1 },
                                  `Đã tăng 1 tồn kho "${product.name}"`
                                )
                              }
                              className="px-2.5 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary disabled:opacity-40"
                            >
                              +1
                            </button>
                            <button
                              type="button"
                              disabled={pBusy}
                              onClick={() =>
                                runProductAdjust(
                                  product,
                                  { delta: 5 },
                                  `Đã nhập thêm 5 "${product.name}" vào kho`
                                )
                              }
                              className="px-3 py-1 rounded bg-seller-primary hover:bg-seller-primary-hover text-white font-seller-headline font-semibold text-xs transition-colors duration-150 disabled:opacity-50"
                            >
                              +5 Kho
                            </button>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              disabled={pBusy}
                              aria-label={`Tồn kho mới cho ${product.sku}`}
                              value={draftValues[pKey] ?? String(product.stock)}
                              onChange={(e) => setDraft(pKey, e.target.value)}
                              className="w-16 rounded border border-seller-outline-variant px-2 py-1 text-xs tabular-nums"
                            />
                            <button
                              type="button"
                              disabled={pBusy}
                              onClick={() => submitExactProductStock(product)}
                              className="px-2.5 py-1 rounded border border-seller-primary text-seller-primary font-seller-headline font-semibold text-xs hover:bg-seller-primary-container disabled:opacity-50"
                            >
                              Lưu
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>

                    {isExpanded &&
                      variants.map((variant) => {
                        const vKey = `v:${variant.id}`;
                        const vBusy = busyKey === vKey;
                        const vStatus = getInventoryStatus(variant.stock_quantity, threshold);
                        return (
                          <tr key={vKey} className="bg-seller-surface-low/60">
                            <td className="p-3 pl-8 font-seller-mono text-xs text-seller-secondary whitespace-nowrap">
                              ↳ {variant.sku}
                            </td>
                            <td className="p-3 text-xs">
                              <span className="font-semibold text-seller-on-surface">
                                {variant.variant_name}
                              </span>
                              {!variant.is_active && (
                                <span className="ml-2 px-1.5 py-0.5 rounded bg-seller-surface-high text-[10px] text-seller-on-surface-variant">
                                  Đang tắt
                                </span>
                              )}
                            </td>
                            <td className="p-3 font-semibold text-xs tabular-nums">
                              {variant.stock_quantity}
                            </td>
                            <td className="p-3 text-xs text-seller-on-surface-variant">—</td>
                            <td className="p-3 whitespace-nowrap">
                              <span
                                className={`inline-block px-2 py-0.5 rounded font-seller-headline font-semibold text-[11px] ${vStatus.cls}`}
                              >
                                {vStatus.label}
                              </span>
                            </td>
                            <td className="p-3">
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={vBusy || variant.stock_quantity <= 0}
                                  onClick={() =>
                                    runVariantAdjust(
                                      variant,
                                      { delta: -1 },
                                      `Đã giảm 1 tồn kho biến thể ${variant.sku}`
                                    )
                                  }
                                  className="px-2 py-1 rounded border border-seller-outline-variant text-xs font-semibold disabled:opacity-40"
                                >
                                  -1
                                </button>
                                <button
                                  type="button"
                                  disabled={vBusy}
                                  onClick={() =>
                                    runVariantAdjust(
                                      variant,
                                      { delta: 1 },
                                      `Đã tăng 1 tồn kho biến thể ${variant.sku}`
                                    )
                                  }
                                  className="px-2 py-1 rounded border border-seller-outline-variant text-xs font-semibold disabled:opacity-40"
                                >
                                  +1
                                </button>
                                <button
                                  type="button"
                                  disabled={vBusy}
                                  onClick={() =>
                                    runVariantAdjust(
                                      variant,
                                      { delta: 5 },
                                      `Đã nhập thêm 5 biến thể ${variant.sku}`
                                    )
                                  }
                                  className="px-2.5 py-1 rounded bg-seller-primary text-white text-xs font-semibold disabled:opacity-50"
                                >
                                  +5
                                </button>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  disabled={vBusy}
                                  aria-label={`Tồn kho mới cho biến thể ${variant.sku}`}
                                  value={draftValues[vKey] ?? String(variant.stock_quantity)}
                                  onChange={(e) => setDraft(vKey, e.target.value)}
                                  className="w-16 rounded border border-seller-outline-variant px-2 py-1 text-xs tabular-nums"
                                />
                                <button
                                  type="button"
                                  disabled={vBusy}
                                  onClick={() => submitExactVariantStock(variant)}
                                  className="px-2.5 py-1 rounded border border-seller-primary text-seller-primary text-xs font-semibold hover:bg-seller-primary-container disabled:opacity-50"
                                >
                                  Lưu
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!loading && meta.total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-seller-on-surface-variant">
          <span className="tabular-nums">
            Hiển thị {items.length} / {meta.total} sản phẩm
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
    </section>
  );
}
