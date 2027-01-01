import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, ChevronLeft, ChevronRight, Package, RefreshCw, X } from "lucide-react";
import SellerLayout from "../../layouts/Seller/SellerLayout";
import SellerProductForm from "../../components/common/Seller/SellerProductForm";
import SellerInventoryTable from "../../components/common/Seller/SellerInventoryTable";
import sellerProductApi, {
  extractProductApiError,
} from "../../api/Seller/sellerProductApi";
import { formatPrice } from "../../utils/formatCurrency";

const VALID_VIEWS = ["products", "create", "inventory"];

const FALLBACK_PRODUCT_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" fill="#EDF1F7"/><text x="50%" y="52%" dominant-baseline="middle" text-anchor="middle" fill="#475569" font-family="sans-serif" font-size="11">SportPro</text></svg>'
  );

const EMPTY_SUMMARY = {
  total_products: 0,
  active_products: 0,
  hidden_products: 0,
  low_stock_count: 0,
  out_of_stock_count: 0,
};

export default function SellerProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawView = searchParams.get("view");
  const activeView = VALID_VIEWS.includes(rawView) ? rawView : "products";

  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 15, total: 0 });
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [editingProduct, setEditingProduct] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverErrors, setServerErrors] = useState({});

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const [selectedBrandId, setSelectedBrandId] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [busyProductId, setBusyProductId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (activeView !== "create") {
      setEditingProduct(null);
      setServerErrors({});
    }
  }, [activeView]);

  useEffect(() => {
    if (!deleteTarget) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !deleting) setDeleteTarget(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteTarget, deleting]);

  const pushToast = useCallback((message) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message }]);
    const timer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
    timersRef.current.push(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    sellerProductApi
      .getCatalogOptions(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setCategories(Array.isArray(res?.data?.categories) ? res.data.categories : []);
        setBrands(Array.isArray(res?.data?.brands) ? res.data.brands : []);
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.code === "ERR_CANCELED") return;
        pushToast(extractProductApiError(err, "Không thể tải danh mục và thương hiệu.").message);
      });
    return () => controller.abort();
  }, [pushToast]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");

    const params = {
      page,
      per_page: 15,
      sort_by: "id",
      sort_dir: "desc",
    };
    if (debouncedSearch) params.search = debouncedSearch;
    if (selectedCategoryId !== "all") params.category_id = selectedCategoryId;
    if (selectedBrandId !== "all") params.brand_id = selectedBrandId;
    if (statusFilter !== "all") params.status = statusFilter;
    if (lowStockOnly) params.low_stock = true;

    sellerProductApi
      .getProducts(params, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        const data = res?.data ?? {};
        setProducts(Array.isArray(data.products) ? data.products : []);
        setMeta(data.meta ?? { current_page: page, last_page: 1, per_page: 15, total: 0 });
        setSummary(data.summary ?? EMPTY_SUMMARY);
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.code === "ERR_CANCELED") return;
        setLoadError(extractProductApiError(err, "Không thể tải danh sách sản phẩm.").message);
        setProducts([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [
    debouncedSearch,
    selectedCategoryId,
    selectedBrandId,
    statusFilter,
    lowStockOnly,
    page,
    reloadTick,
  ]);

  const switchView = (nextView, options = {}) => {
    if (!options.keepEditing) {
      setEditingProduct(null);
      setServerErrors({});
    }
    setSearchParams({ view: nextView });
  };

  const handleToggleVisible = async (product) => {
    setBusyProductId(product.id);
    try {
      await sellerProductApi.toggleVisibility(product.id, !product.visible);
      pushToast(
        !product.visible
          ? `Đã hiển thị lại "${product.name}"`
          : `Đã ẩn sản phẩm "${product.name}"`
      );
      setReloadTick((t) => t + 1);
    } catch (err) {
      pushToast(extractProductApiError(err, "Không thể đổi trạng thái hiển thị.").message);
    } finally {
      setBusyProductId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await sellerProductApi.deleteProduct(deleteTarget.id);
      pushToast(`Đã xóa sản phẩm "${deleteTarget.name}"`);
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      pushToast(extractProductApiError(err, "Không thể xóa sản phẩm.").message);
    } finally {
      setDeleting(false);
    }
  };

  const handleStartEdit = async (product) => {
    setLoadingDetail(true);
    setServerErrors({});
    try {
      const res = await sellerProductApi.getProductDetail(product.id);
      setEditingProduct(res?.data ?? product);
      switchView("create", { keepEditing: true });
    } catch (err) {
      pushToast(extractProductApiError(err, "Không thể tải chi tiết sản phẩm.").message);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSaveProduct = async (payload, thumbnailFile) => {
    setSubmitting(true);
    setServerErrors({});
    try {
      const res = editingProduct
        ? await sellerProductApi.updateProduct(editingProduct.id, payload)
        : await sellerProductApi.createProduct(payload);

      const savedId = res?.data?.id ?? editingProduct?.id;
      if (thumbnailFile && savedId) {
        try {
          await sellerProductApi.uploadThumbnail(savedId, thumbnailFile);
        } catch (uploadErr) {
          pushToast(
            extractProductApiError(
              uploadErr,
              "Đã lưu sản phẩm nhưng tải ảnh đại diện thất bại."
            ).message
          );
        }
      }

      pushToast(
        editingProduct
          ? "Đã cập nhật thông tin sản phẩm"
          : "Đã tạo sản phẩm mới thành công"
      );
      setEditingProduct(null);
      setPage(1);
      setReloadTick((t) => t + 1);
      switchView("products");
    } catch (err) {
      const parsed = extractProductApiError(err, "Không thể lưu sản phẩm.");
      setServerErrors(parsed.fieldErrors);
      pushToast(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleInventoryAdjustFallback = () => {
    pushToast("Vui lòng cập nhật tồn kho từ tab Quản lý tồn kho sau khi đồng bộ API.");
    setReloadTick((t) => t + 1);
  };

  const resetFilters = () => {
    setSearchQuery("");
    setDebouncedSearch("");
    setSelectedCategoryId("all");
    setSelectedBrandId("all");
    setStatusFilter("all");
    setLowStockOnly(false);
    setPage(1);
  };

  const breadcrumbMap = {
    products: "Danh sách sản phẩm",
    create: editingProduct ? "Chỉnh sửa sản phẩm" : "Thêm / Sửa sản phẩm",
    inventory: "Quản lý tồn kho",
  };

  const tabClass = (tabKey) =>
    activeView === tabKey
      ? "px-4 py-2 rounded bg-seller-secondary text-white font-seller-headline font-semibold text-xs transition-colors duration-150"
      : "px-4 py-2 rounded border border-seller-outline-variant bg-seller-surface text-seller-on-surface font-seller-headline font-semibold text-xs hover:border-seller-primary transition-colors duration-150";

  const currentPage = meta.current_page ?? page;
  const lastPage = Math.max(1, meta.last_page ?? 1);

  return (
    <SellerLayout breadcrumb={breadcrumbMap[activeView]} toasts={toasts}>
      <div className="flex flex-wrap items-center gap-2 border-b border-seller-outline-variant pb-4">
        <button type="button" onClick={() => switchView("products")} className={tabClass("products")}>
          Danh sách sản phẩm ({summary.total_products ?? 0})
        </button>
        <button type="button" onClick={() => switchView("create")} className={tabClass("create")}>
          + Thêm / Sửa sản phẩm
        </button>
        <button type="button" onClick={() => switchView("inventory")} className={tabClass("inventory")}>
          Quản lý tồn kho
        </button>
      </div>

      {activeView === "products" && (
        <section className="flex flex-col gap-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg border border-seller-outline-variant bg-seller-surface p-3.5">
              <p className="text-xs text-seller-on-surface-variant">Tổng sản phẩm</p>
              <p className="text-xl font-bold text-seller-secondary tabular-nums">
                {summary.total_products ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-seller-outline-variant bg-seller-surface p-3.5">
              <p className="text-xs text-seller-on-surface-variant">Đang hiển thị</p>
              <p className="text-xl font-bold text-seller-primary tabular-nums">
                {summary.active_products ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-seller-outline-variant bg-seller-surface p-3.5">
              <p className="text-xs text-seller-on-surface-variant">Sắp hết hàng</p>
              <p className="text-xl font-bold text-amber-600 tabular-nums">
                {summary.low_stock_count ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-seller-outline-variant bg-seller-surface p-3.5">
              <p className="text-xs text-seller-on-surface-variant">Hết hàng</p>
              <p className="text-xl font-bold text-seller-error tabular-nums">
                {summary.out_of_stock_count ?? 0}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-seller-headline text-[22px] font-bold text-seller-secondary">
              Sản phẩm cửa hàng
            </h1>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm tên hoặc mã SKU..."
                className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
              />

              <select
                value={selectedCategoryId}
                onChange={(e) => {
                  setSelectedCategoryId(e.target.value);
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
                value={selectedBrandId}
                onChange={(e) => {
                  setSelectedBrandId(e.target.value);
                  setPage(1);
                }}
                className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
              >
                <option value="all">Tất cả thương hiệu</option>
                {brands.map((brand) => (
                  <option key={brand.id} value={String(brand.id)}>
                    {brand.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
              >
                <option value="all">Mọi trạng thái</option>
                <option value="visible">Đang bán</option>
                <option value="hidden">Đang ẩn / Nháp</option>
                <option value="out_of_stock">Hết hàng</option>
              </select>

              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-seller-outline-variant bg-seller-surface font-seller-headline font-semibold text-xs text-seller-on-surface cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={lowStockOnly}
                  onChange={(e) => {
                    setLowStockOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="rounded accent-seller-primary"
                />
                <span>Sắp hết hàng</span>
              </label>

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
          </div>

          <div className="rounded-lg bg-seller-surface border border-seller-outline-variant overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-seller-surface-low border-b border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface-variant">
                  <th className="p-3.5">Sản phẩm</th>
                  <th className="p-3.5">Danh mục</th>
                  <th className="p-3.5">Thương hiệu</th>
                  <th className="p-3.5">Giá bán</th>
                  <th className="p-3.5">Tồn kho</th>
                  <th className="p-3.5">Đã bán</th>
                  <th className="p-3.5">Trạng thái</th>
                  <th className="p-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-seller-outline-variant font-seller-body text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-seller-on-surface-variant">
                      Đang tải danh sách sản phẩm...
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center">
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
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center">
                      <div className="flex flex-col items-center gap-2 text-seller-on-surface-variant">
                        <Package className="w-8 h-8 text-seller-outline" aria-hidden="true" />
                        <p className="font-seller-headline font-semibold text-sm text-seller-on-surface">
                          Không tìm thấy sản phẩm phù hợp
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
                  products.map((product) => {
                    const effectivePrice =
                      product.promo_price !== null && product.promo_price > 0
                        ? product.promo_price
                        : product.price;
                    const rowBusy = busyProductId === product.id || loadingDetail;
                    return (
                      <tr key={product.id}>
                        <td className="p-3.5">
                          <div className="flex items-center gap-3 min-w-[210px]">
                            <img
                              src={product.image || FALLBACK_PRODUCT_IMG}
                              alt={product.name}
                              onError={(e) => {
                                e.currentTarget.src = FALLBACK_PRODUCT_IMG;
                              }}
                              className="w-10 h-10 rounded object-cover border border-seller-outline-variant shrink-0 bg-seller-surface-container"
                            />
                            <div>
                              <p className="font-seller-headline font-semibold text-sm text-seller-on-surface">
                                {product.name}
                              </p>
                              <p className="font-seller-mono text-[13px] text-seller-on-surface-variant">
                                {product.sku}
                                {product.variants_count > 0
                                  ? ` · ${product.variants_count} biến thể`
                                  : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3.5 whitespace-nowrap">{product.category}</td>
                        <td className="p-3.5 font-seller-headline font-semibold whitespace-nowrap">
                          {product.brand}
                        </td>
                        <td className="p-3.5 whitespace-nowrap tabular-nums">
                          <span className="font-seller-headline font-semibold text-seller-primary block">
                            {formatPrice(effectivePrice)}
                          </span>
                          {product.promo_price !== null &&
                            product.promo_price > 0 &&
                            product.promo_price < product.price && (
                              <span className="text-xs text-seller-on-surface-variant line-through">
                                {formatPrice(product.price)}
                              </span>
                            )}
                        </td>
                        <td
                          className={`p-3.5 tabular-nums ${
                            product.stock <= 5
                              ? "text-seller-error font-seller-headline font-semibold"
                              : ""
                          }`}
                        >
                          {product.stock}
                        </td>
                        <td className="p-3.5 tabular-nums">{product.sold ?? 0}</td>
                        <td className="p-3.5 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded font-seller-headline font-semibold text-xs ${
                              product.status === "out_of_stock"
                                ? "bg-seller-warning-container text-seller-on-warning-container"
                                : product.visible
                                ? "bg-seller-primary-container text-seller-on-primary-container"
                                : "bg-seller-surface-high text-seller-on-surface-variant"
                            }`}
                          >
                            {product.status === "out_of_stock"
                              ? "Hết hàng"
                              : product.status === "draft"
                              ? "Bản nháp"
                              : product.visible
                              ? "Đang bán"
                              : "Đang ẩn"}
                          </span>
                        </td>
                        <td className="p-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => handleStartEdit(product)}
                              className="px-2.5 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary disabled:opacity-50"
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => handleToggleVisible(product)}
                              className="px-2.5 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary disabled:opacity-50"
                            >
                              {product.visible ? "Ẩn" : "Hiện"}
                            </button>
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => setDeleteTarget(product)}
                              className="px-2.5 py-1 rounded bg-seller-error-container text-seller-on-error-container font-seller-headline font-semibold text-xs hover:opacity-90 disabled:opacity-50"
                            >
                              Xóa
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {!loading && meta.total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-seller-on-surface-variant">
              <span className="tabular-nums">
                Hiển thị {products.length} / {meta.total} sản phẩm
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
      )}

      {activeView === "create" && (
        <SellerProductForm
          editingProduct={editingProduct}
          categories={categories}
          brands={brands}
          submitting={submitting}
          serverErrors={serverErrors}
          onSave={handleSaveProduct}
          onCancel={() => switchView("products")}
        />
      )}

      {activeView === "inventory" && (
        <SellerInventoryTable
          products={products}
          onAdjustStock={handleInventoryAdjustFallback}
        />
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-seller-secondary/50 p-4"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-product-title"
            className="w-full max-w-md rounded-xl bg-seller-surface border border-seller-outline-variant p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-seller-outline-variant pb-3">
              <h3
                id="delete-product-title"
                className="font-seller-headline text-lg font-semibold text-seller-secondary"
              >
                Xác nhận xóa sản phẩm
              </h3>
              <button
                type="button"
                aria-label="Đóng"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="w-8 h-8 rounded-full border border-seller-outline-variant flex items-center justify-center text-seller-on-surface hover:border-seller-primary disabled:opacity-50"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="font-seller-body text-sm text-seller-on-surface">
              Bạn có chắc chắn muốn xóa sản phẩm{" "}
              <strong className="font-seller-headline font-semibold">
                {deleteTarget.name}
              </strong>{" "}
              (<span className="font-seller-mono text-xs">{deleteTarget.sku}</span>)?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-seller-error text-white font-seller-headline font-semibold text-xs hover:opacity-90 disabled:opacity-50"
              >
                {deleting ? "Đang xóa..." : "Xóa sản phẩm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </SellerLayout>
  );
}
