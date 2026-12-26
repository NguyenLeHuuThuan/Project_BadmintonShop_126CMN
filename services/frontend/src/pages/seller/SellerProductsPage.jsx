import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Package, X } from "lucide-react";
import SellerLayout from "../../layouts/Seller/SellerLayout";
import SellerProductForm from "../../components/common/Seller/SellerProductForm";
import SellerInventoryTable from "../../components/common/Seller/SellerInventoryTable";
import {
  MOCK_SELLER_PRODUCTS,
  SELLER_PRODUCT_CATEGORIES,
} from "../../api/Seller/sellerProductApi";
import { formatPrice } from "../../utils/formatCurrency";

const VALID_VIEWS = ["products", "create", "inventory"];

const FALLBACK_PRODUCT_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" fill="#EDF1F7"/><text x="50%" y="52%" dominant-baseline="middle" text-anchor="middle" fill="#475569" font-family="sans-serif" font-size="11">SportPro</text></svg>'
  );

export default function SellerProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawView = searchParams.get("view");
  const activeView = VALID_VIEWS.includes(rawView) ? rawView : "products";

  const [products, setProducts] = useState(MOCK_SELLER_PRODUCTS);
  const [editingProduct, setEditingProduct] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    if (activeView !== "create") {
      setEditingProduct(null);
    }
  }, [activeView]);

  useEffect(() => {
    if (!deleteTarget) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setDeleteTarget(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteTarget]);

  const pushToast = useCallback((message) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message }]);
    const timer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
    timersRef.current.push(timer);
  }, []);

  const switchView = (nextView, options = {}) => {
    if (!options.keepEditing) {
      setEditingProduct(null);
    }
    setSearchParams({ view: nextView });
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat =
        selectedCategory === "all" || p.category === selectedCategory;
      const matchLow = !lowStockOnly || p.stock <= 5;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return matchCat && matchLow && matchSearch;
    });
  }, [products, searchQuery, selectedCategory, lowStockOnly]);

  const handleToggleVisible = (productId) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, visible: !p.visible } : p))
    );
    pushToast("Đã đổi trạng thái hiển thị");
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
    setDeleteTarget(null);
    pushToast("Đã xóa sản phẩm");
  };

  const handleStartEdit = (product) => {
    setEditingProduct(product);
    switchView("create", { keepEditing: true });
  };

  const handleSaveProduct = (formData) => {
    if (editingProduct) {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === editingProduct.id ? { ...p, ...formData } : p
        )
      );
      setEditingProduct(null);
      switchView("products");
      pushToast("Đã cập nhật thông tin sản phẩm");
      return;
    }

    const nextProduct = {
      id: Date.now(),
      ...formData,
      sold: 0,
      visible: true,
      image: "/images/racket_yonex_astrox100zz.jpg",
    };
    setProducts((prev) => [nextProduct, ...prev]);
    switchView("products");
    pushToast("Đã lưu sản phẩm mới vào SportPro Store");
  };

  const handleAdjustStock = (productId, delta) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, stock: Math.max(0, p.stock + delta) } : p
      )
    );
    if (delta === 5) {
      pushToast("Đã nhập thêm 5 sản phẩm vào kho");
    } else if (delta > 0) {
      pushToast(`Đã tăng thêm ${delta} sản phẩm vào kho`);
    } else {
      pushToast("Đã cập nhật giảm tồn kho");
    }
  };

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedCategory("all");
    setLowStockOnly(false);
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

  return (
    <SellerLayout
      breadcrumb={breadcrumbMap[activeView]}
      toasts={toasts}
      onLogout={() => pushToast("Đã đăng xuất khỏi phiên làm việc mẫu")}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-seller-outline-variant pb-4">
        <button
          type="button"
          onClick={() => switchView("products")}
          className={tabClass("products")}
        >
          Danh sách sản phẩm
        </button>
        <button
          type="button"
          onClick={() => switchView("create")}
          className={tabClass("create")}
        >
          + Thêm / Sửa sản phẩm
        </button>
        <button
          type="button"
          onClick={() => switchView("inventory")}
          className={tabClass("inventory")}
        >
          Quản lý tồn kho
        </button>
      </div>

      {activeView === "products" && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-seller-headline text-[22px] font-bold text-seller-secondary">
              Sản phẩm của SportPro Store
            </h1>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên hoặc mã SP..."
                className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
              />

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="rounded border border-seller-outline-variant bg-seller-surface px-3 py-2 font-seller-body text-sm text-seller-on-surface focus:outline-none focus:border-seller-primary"
              >
                <option value="all">Tất cả danh mục</option>
                {SELLER_PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-seller-outline-variant bg-seller-surface font-seller-headline font-semibold text-xs text-seller-on-surface cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={lowStockOnly}
                  onChange={(e) => setLowStockOnly(e.target.checked)}
                  className="rounded accent-seller-primary"
                />
                <span>Sắp hết hàng</span>
              </label>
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
                  <th className="p-3.5">Trạng thái</th>
                  <th className="p-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-seller-outline-variant font-seller-body text-sm">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center">
                      <div className="flex flex-col items-center gap-2 text-seller-on-surface-variant">
                        <Package className="w-8 h-8 text-seller-outline" />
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
                  filteredProducts.map((product) => (
                    <tr key={product.id}>
                      <td className="p-3.5">
                        <div className="flex items-center gap-3 min-w-[210px]">
                          <img
                            src={product.image}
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
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        {product.category}
                      </td>
                      <td className="p-3.5 font-seller-headline font-semibold whitespace-nowrap">
                        {product.brand}
                      </td>
                      <td className="p-3.5 font-seller-headline font-semibold text-seller-primary tabular-nums whitespace-nowrap">
                        {formatPrice(product.price)}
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
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded font-seller-headline font-semibold text-xs ${
                            product.visible
                              ? "bg-seller-primary-container text-seller-on-primary-container"
                              : "bg-seller-surface-high text-seller-on-surface-variant"
                          }`}
                        >
                          {product.visible ? "Đang bán" : "Đang ẩn"}
                        </span>
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(product)}
                            className="px-2.5 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleVisible(product.id)}
                            className="px-2.5 py-1 rounded border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary"
                          >
                            Ẩn/Hiện
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(product)}
                            className="px-2.5 py-1 rounded bg-seller-error-container text-seller-on-error-container font-seller-headline font-semibold text-xs hover:opacity-90"
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeView === "create" && (
        <SellerProductForm
          editingProduct={editingProduct}
          existingSkus={products.map((p) => p.sku)}
          onSave={handleSaveProduct}
          onCancel={() => switchView("products")}
        />
      )}

      {activeView === "inventory" && (
        <SellerInventoryTable
          products={products}
          onAdjustStock={handleAdjustStock}
        />
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-seller-secondary/50 p-4"
          onClick={() => setDeleteTarget(null)}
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
                onClick={() => setDeleteTarget(null)}
                className="w-8 h-8 rounded-full border border-seller-outline-variant flex items-center justify-center text-seller-on-surface hover:border-seller-primary"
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
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-seller-outline-variant font-seller-headline font-semibold text-xs text-seller-on-surface hover:border-seller-primary"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-seller-error text-white font-seller-headline font-semibold text-xs hover:opacity-90"
              >
                Xóa sản phẩm
              </button>
            </div>
          </div>
        </div>
      )}
    </SellerLayout>
  );
}
