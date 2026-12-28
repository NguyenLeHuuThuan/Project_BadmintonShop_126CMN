import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, Plus, Image as ImageIcon, X, Pencil, Trash2, AlertCircle } from "lucide-react";
import AdminLayout from "../../layouts/Admin/AdminLayout";
import {
  getAdminProducts,
  updateAdminProductVisibility,
  getAdminCategories,
  createAdminCategory,
  updateAdminCategory,
  deleteAdminCategory,
  getAdminBrands,
  createAdminBrand,
  updateAdminBrand,
  deleteAdminBrand,
} from "../../api/Admin/adminCatalogApi";

const TAB_META = {
  products: {
    breadcrumb: "Quản lý sản phẩm",
    title: "Sản phẩm toàn hệ thống",
    searchPlaceholder: "Tìm tên hoặc mã SP..",
    addButtonLabel: null,
  },
  catalog: {
    breadcrumb: "Danh mục & Thương hiệu",
    title: "Danh mục & Thương hiệu",
    searchPlaceholder: "Tìm mã hoặc tên..",
    addButtonLabel: "Thêm danh mục / TH",
  },
  orders: {
    breadcrumb: "Quản lý đơn hàng",
    title: "Đơn hàng toàn hệ thống",
    searchPlaceholder: "Tìm mã đơn, khách hàng..",
    addButtonLabel: null,
  },
  payments: {
    breadcrumb: "Quản lý thanh toán",
    title: "Thanh toán & Hoàn tiền",
    searchPlaceholder: "Tìm mã GD, mã đơn..",
    addButtonLabel: null,
  },
};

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

function StatusBadge({ status }) {
  const styles = {
    visible: { label: "Hiển thị", cls: "bg-emerald-50 text-emerald-600" },
    hidden: { label: "Đang ẩn", cls: "bg-slate-100 text-slate-600" },
    pending: { label: "Chờ xác nhận", cls: "bg-amber-50 text-amber-700" },
    confirmed: { label: "Đã xác nhận", cls: "bg-blue-50 text-blue-600" },
    shipping: { label: "Đang giao", cls: "bg-indigo-50 text-indigo-600" },
    delivered: { label: "Đã giao", cls: "bg-emerald-50 text-emerald-600" },
    cancelled: { label: "Đã hủy", cls: "bg-rose-50 text-rose-600" },
    paid: { label: "Đã thanh toán", cls: "bg-emerald-50 text-emerald-600" },
    unpaid: { label: "Chờ thanh toán", cls: "bg-amber-50 text-amber-700" },
    refunded: { label: "Đã hoàn tiền", cls: "bg-slate-100 text-slate-600" },
    failed: { label: "Thất bại", cls: "bg-rose-50 text-rose-600" },
  };
  const cfg = styles[status] || { label: status || "—", cls: "bg-slate-100 text-slate-600" };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

const EMPTY_CATALOG_FORM = {
  id: null,
  type: "category",
  name: "",
  slug: "",
  description: "",
  is_active: true,
};

export default function AdminProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab = TAB_META[tabParam] ? tabParam : "products";

  // Dữ liệu thật từ Backend cho Sản phẩm, Danh mục & Thương hiệu
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  // Đơn hàng & Thanh toán: chưa làm BE nên giữ nguyên mảng rỗng
  const [orders] = useState([]);
  const [payments] = useState([]);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterValue, setFilterValue] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [catalogForm, setCatalogForm] = useState(EMPTY_CATALOG_FORM);
  const [toast, setToast] = useState({ message: "", type: "success" });

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: "", type: "success" }), 3000);
  }, []);

  // Debounce từ khóa tìm kiếm 300ms để tránh spam API
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setSearch("");
    setDebouncedSearch("");
    setFilterValue("all");
    setCategoryFilter("all");
    setStatusFilter("all");
    setShowCatalogModal(false);
    setErrorMsg("");
  }, [activeTab]);

  const fetchCatalog = useCallback(async (searchText = "") => {
    const params = searchText ? { search: searchText } : {};
    const [catRes, brandRes] = await Promise.all([
      getAdminCategories(params),
      getAdminBrands(params),
    ]);
    setCategories(Array.isArray(catRes.data?.data) ? catRes.data.data : []);
    setBrands(Array.isArray(brandRes.data?.data) ? brandRes.data.data : []);
  }, []);

  const fetchProducts = useCallback(async () => {
    const params = {};
    if (debouncedSearch) params.search = debouncedSearch;
    if (filterValue !== "all") params.brand_id = filterValue;
    if (categoryFilter !== "all") params.category_id = categoryFilter;
    if (statusFilter !== "all") params.status = statusFilter;

    const res = await getAdminProducts(params);
    setProducts(Array.isArray(res.data?.data) ? res.data.data : []);
  }, [debouncedSearch, filterValue, categoryFilter, statusFilter]);

  // Nạp dữ liệu danh mục & thương hiệu để dùng cả cho dropdown lọc ở tab Sản phẩm
  useEffect(() => {
    if (activeTab !== "products" && activeTab !== "catalog") return;

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        if (activeTab === "products") {
          await Promise.all([fetchProducts(), fetchCatalog("")]);
        } else {
          await fetchCatalog(debouncedSearch);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            getApiErrorMessage(err, "Không thể tải dữ liệu. Kiểm tra đăng nhập quyền Admin.")
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [activeTab, debouncedSearch, fetchProducts, fetchCatalog]);

  const handleTabChange = (tabKey) => {
    setSearchParams({ tab: tabKey });
  };

  const catalogRows = useMemo(() => {
    const merged = [...categories, ...brands];
    if (filterValue === "all") return merged;
    return merged.filter((item) => item.type === filterValue);
  }, [categories, brands, filterValue]);

  const tabs = [
    { key: "products", label: `Sản phẩm (${products.length})` },
    { key: "catalog", label: "Danh mục & Thương hiệu" },
    { key: "orders", label: `Đơn hàng (${orders.length})` },
    { key: "payments", label: "Thanh toán & Hoàn tiền" },
  ];

  const handleToggleProductVisibility = async (row) => {
    try {
      const nextActive = !row.is_active;
      const res = await updateAdminProductVisibility(row.id, nextActive);
      const updated = res.data?.data;
      if (updated) {
        setProducts((prev) => prev.map((item) => (item.id === row.id ? updated : item)));
      }
      showToast(res.data?.message || "Đã cập nhật trạng thái sản phẩm.");
    } catch (err) {
      showToast(getApiErrorMessage(err, "Cập nhật trạng thái thất bại."), "error");
    }
  };

  const openCreateCatalogModal = () => {
    setCatalogForm(EMPTY_CATALOG_FORM);
    setShowCatalogModal(true);
  };

  const openEditCatalogModal = (row) => {
    setCatalogForm({
      id: row.id,
      type: row.type,
      name: row.name || "",
      slug: row.slug || "",
      description: row.description || "",
      is_active: Boolean(row.is_active),
    });
    setShowCatalogModal(true);
  };

  const handleSaveCatalog = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const payload = {
      name: catalogForm.name.trim(),
      slug: catalogForm.slug.trim() || undefined,
      description: catalogForm.description.trim() || null,
      is_active: Boolean(catalogForm.is_active),
    };

    try {
      const isEdit = Boolean(catalogForm.id);
      let res;
      if (catalogForm.type === "category") {
        res = isEdit
          ? await updateAdminCategory(catalogForm.id, payload)
          : await createAdminCategory(payload);
      } else {
        res = isEdit
          ? await updateAdminBrand(catalogForm.id, payload)
          : await createAdminBrand(payload);
      }

      setShowCatalogModal(false);
      await fetchCatalog(debouncedSearch);
      showToast(res.data?.message || "Lưu thành công.");
    } catch (err) {
      showToast(getApiErrorMessage(err, "Không thể lưu dữ liệu."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCatalog = async (row) => {
    const label = row.type === "category" ? "danh mục" : "thương hiệu";
    if (!window.confirm(`Bạn chắc chắn muốn xóa ${label} "${row.name}"?`)) return;

    try {
      const res =
        row.type === "category"
          ? await deleteAdminCategory(row.id)
          : await deleteAdminBrand(row.id);

      await fetchCatalog(debouncedSearch);
      showToast(res.data?.message || `Đã xóa ${label}.`);
    } catch (err) {
      showToast(getApiErrorMessage(err, `Không thể xóa ${label}.`), "error");
    }
  };

  const meta = TAB_META[activeTab];

  const renderFilterControls = () => {
    if (activeTab === "products") {
      return (
        <>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="all">Tất cả danh mục</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <select
            value={filterValue}
            onChange={(e) => setFilterValue(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="all">Tất cả thương hiệu</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="visible">Hiển thị</option>
            <option value="hidden">Đang ẩn</option>
          </select>
        </>
      );
    }

    if (activeTab === "catalog") {
      return (
        <select
          value={filterValue}
          onChange={(e) => setFilterValue(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        >
          <option value="all">Tất cả phân loại</option>
          <option value="category">Danh mục</option>
          <option value="brand">Thương hiệu</option>
        </select>
      );
    }

    return null;
  };

  return (
    <AdminLayout activeMenu={activeTab} breadcrumb={meta.breadcrumb}>
      {/* Toast thông báo */}
      {toast.message && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm text-white shadow-lg ${
            toast.type === "error" ? "bg-rose-600" : "bg-[#14233C]"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle className="h-4 w-4 text-white" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Hàng nút Tab */}
      <div className="mb-5 flex flex-wrap gap-2.5">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabChange(tab.key)}
              className={`rounded-lg border px-4 py-2 text-xs font-semibold transition-colors ${
                isActive
                  ? "border-[#14233C] bg-[#14233C] text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Card bảng dữ liệu */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {/* Header Card */}
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <h1 className="text-lg font-bold text-slate-900">{meta.title}</h1>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={meta.searchPlaceholder}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:w-52"
            />
            {renderFilterControls()}
            {meta.addButtonLabel && (
              <button
                type="button"
                onClick={openCreateCatalogModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
                <span>{meta.addButtonLabel}</span>
              </button>
            )}
          </div>
        </div>

        {/* Thông báo lỗi API */}
        {errorMsg && (
          <div className="mx-6 mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          {activeTab === "products" && (
            <table className="w-full min-w-[880px] border-collapse text-left">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                  <th className="px-6 py-3">Sản phẩm</th>
                  <th className="px-4 py-3">Danh mục</th>
                  <th className="px-4 py-3">Thương hiệu</th>
                  <th className="px-4 py-3">Người bán</th>
                  <th className="px-4 py-3">Giá bán</th>
                  <th className="px-4 py-3">Tồn kho</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-6 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-sm text-slate-500">
                      Đang tải sản phẩm...
                    </td>
                  </tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-sm text-slate-500">
                      Không có sản phẩm phù hợp.
                    </td>
                  </tr>
                ) : (
                  products.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
                            {row.image_url ? (
                              <img
                                src={row.image_url}
                                alt={row.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="h-5 w-5" strokeWidth={1.8} />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800">{row.name}</div>
                            <div className="font-mono text-xs text-slate-500">{row.code}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">{row.category}</td>
                      <td className="px-4 py-3.5 text-slate-700">{row.brand}</td>
                      <td className="px-4 py-3.5 text-slate-700">{row.seller_name}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-blue-600">
                        {formatVND(row.price)}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-800">{row.stock}</td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleProductVisibility(row)}
                          className="rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                        >
                          {row.is_active ? "Ẩn" : "Hiện"}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === "catalog" && (
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                  <th className="px-6 py-3">Mã</th>
                  <th className="px-4 py-3">Tên</th>
                  <th className="px-4 py-3">Phân loại</th>
                  <th className="px-4 py-3">Mô tả</th>
                  <th className="px-4 py-3">Số sản phẩm</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-6 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-500">
                      Đang tải danh mục &amp; thương hiệu...
                    </td>
                  </tr>
                ) : catalogRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-500">
                      Không có danh mục / thương hiệu phù hợp.
                    </td>
                  </tr>
                ) : (
                  catalogRows.map((row) => (
                    <tr
                      key={`${row.type}-${row.id}`}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-6 py-3.5 font-mono text-xs font-medium text-blue-600">
                        {row.code}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-800">{row.name}</td>
                      <td className="px-4 py-3.5 text-slate-700">
                        {row.type === "category" ? "Danh mục" : "Thương hiệu"}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{row.description || "—"}</td>
                      <td className="px-4 py-3.5 text-slate-800">{row.product_count}</td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditCatalogModal(row)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCatalog(row)}
                            className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Xóa</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === "orders" && (
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                  <th className="px-6 py-3">Mã đơn</th>
                  <th className="px-4 py-3">Khách hàng</th>
                  <th className="px-4 py-3">Người bán</th>
                  <th className="px-4 py-3">Tổng tiền</th>
                  <th className="px-4 py-3">Thanh toán</th>
                  <th className="px-4 py-3">Ngày đặt</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-6 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-sm text-slate-500">
                    Chưa có dữ liệu đơn hàng (chưa làm API Backend ở task này).
                  </td>
                </tr>
              </tbody>
            </table>
          )}

          {activeTab === "payments" && (
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                  <th className="px-6 py-3">Mã GD</th>
                  <th className="px-4 py-3">Mã đơn</th>
                  <th className="px-4 py-3">Phương thức</th>
                  <th className="px-4 py-3">Số tiền</th>
                  <th className="px-4 py-3">Ngày giao dịch</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-6 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-500">
                    Chưa có dữ liệu thanh toán (chưa làm API Backend ở task này).
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal Thêm / Sửa Danh mục hoặc Thương hiệu */}
      {showCatalogModal && activeTab === "catalog" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {catalogForm.id
                  ? `Cập nhật ${catalogForm.type === "category" ? "danh mục" : "thương hiệu"}`
                  : "Thêm danh mục / thương hiệu"}
              </h2>
              <button
                type="button"
                onClick={() => setShowCatalogModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Đóng"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCatalog} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Phân loại
                  </label>
                  <select
                    value={catalogForm.type}
                    disabled={Boolean(catalogForm.id)}
                    onChange={(e) => setCatalogForm({ ...catalogForm, type: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-slate-100"
                  >
                    <option value="category">Danh mục</option>
                    <option value="brand">Thương hiệu</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Trạng thái
                  </label>
                  <select
                    value={catalogForm.is_active ? "active" : "hidden"}
                    onChange={(e) =>
                      setCatalogForm({ ...catalogForm, is_active: e.target.value === "active" })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="active">Hiển thị</option>
                    <option value="hidden">Đang ẩn</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Tên *</label>
                <input
                  type="text"
                  required
                  value={catalogForm.name}
                  onChange={(e) => setCatalogForm({ ...catalogForm, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Slug (tự tạo nếu để trống)
                </label>
                <input
                  type="text"
                  placeholder="vd: vot-cau-long"
                  value={catalogForm.slug}
                  onChange={(e) => setCatalogForm({ ...catalogForm, slug: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Mô tả</label>
                <textarea
                  rows={2}
                  value={catalogForm.description}
                  onChange={(e) =>
                    setCatalogForm({ ...catalogForm, description: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCatalogModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting ? "Đang lưu..." : catalogForm.id ? "Cập nhật" : "Lưu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}