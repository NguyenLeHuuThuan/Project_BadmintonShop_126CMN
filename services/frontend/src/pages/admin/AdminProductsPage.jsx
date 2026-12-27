import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, Plus, Image as ImageIcon, X } from "lucide-react";
import AdminLayout from "../../layouts/Admin/AdminLayout";

const TAB_META = {
  products: {
    breadcrumb: "Quản lý sản phẩm",
    title: "Sản phẩm toàn hệ thống",
    searchPlaceholder: "Tìm tên hoặc mã SP..",
    addButtonLabel: "Thêm sản phẩm",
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

const EMPTY_PRODUCT_FORM = {
  code: "",
  name: "",
  category: "Vợt cầu lông",
  brand: "Yonex",
  sellerName: "",
  price: "",
  stock: "",
  imageUrl: "",
  status: "visible",
};

const EMPTY_CATALOG_FORM = {
  code: "",
  name: "",
  type: "category",
  description: "",
  status: "visible",
};

export default function AdminProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab = TAB_META[tabParam] ? tabParam : "products";

  // Dữ liệu sẽ được nạp từ Backend API sau (tạm để mảng rỗng)
  const [products, setProducts] = useState([]);
  const [catalogItems, setCatalogItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);

  const [search, setSearch] = useState("");
  const [filterValue, setFilterValue] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [catalogForm, setCatalogForm] = useState(EMPTY_CATALOG_FORM);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [toast, setToast] = useState("");

  // TODO: Khi nối BE, gọi API qua Axios trong useEffect để nạp dữ liệu vào 4 state trên

  useEffect(() => {
    setSearch("");
    setFilterValue("all");
    setShowAddModal(false);
  }, [activeTab]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };

  const handleTabChange = (tabKey) => {
    setSearchParams({ tab: tabKey });
  };

  const brandOptions = useMemo(() => {
    const brands = Array.from(new Set(products.map((item) => item.brand).filter(Boolean)));
    return brands.sort((a, b) => a.localeCompare(b, "vi"));
  }, [products]);

  const tabs = [
    { key: "products", label: `Sản phẩm (${products.length})` },
    { key: "catalog", label: "Danh mục & Thương hiệu" },
    { key: "orders", label: `Đơn hàng (${orders.length})` },
    { key: "payments", label: "Thanh toán & Hoàn tiền" },
  ];

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (activeTab === "products") {
      return products.filter((row) => {
        const matchBrand = filterValue === "all" || row.brand === filterValue;
        if (!matchBrand) return false;
        if (!q) return true;
        return [row.code, row.name, row.category, row.brand, row.sellerName]
          .filter(Boolean)
          .some((field) => field.toLowerCase().includes(q));
      });
    }

    if (activeTab === "catalog") {
      return catalogItems.filter((row) => {
        const matchType = filterValue === "all" || row.type === filterValue;
        if (!matchType) return false;
        if (!q) return true;
        return [row.code, row.name, row.description]
          .filter(Boolean)
          .some((field) => field.toLowerCase().includes(q));
      });
    }

    if (activeTab === "orders") {
      return orders.filter((row) => {
        const matchStatus = filterValue === "all" || row.status === filterValue;
        if (!matchStatus) return false;
        if (!q) return true;
        return [row.id, row.customerName, row.sellerName]
          .filter(Boolean)
          .some((field) => field.toLowerCase().includes(q));
      });
    }

    return payments.filter((row) => {
      const matchStatus = filterValue === "all" || row.status === filterValue;
      if (!matchStatus) return false;
      if (!q) return true;
      return [row.id, row.orderId, row.method]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(q));
    });
  }, [activeTab, products, catalogItems, orders, payments, search, filterValue]);

  const toggleProductVisibility = (code) => {
    // TODO: Khi nối BE, gọi API PATCH cập nhật trạng thái hiển thị sản phẩm
    setProducts((prev) =>
      prev.map((item) =>
        item.code === code
          ? { ...item, status: item.status === "visible" ? "hidden" : "visible" }
          : item
      )
    );
    showToast(`Đã cập nhật trạng thái hiển thị cho ${code}`);
  };

  const toggleCatalogVisibility = (code) => {
    // TODO: Khi nối BE, gọi API PATCH cập nhật trạng thái danh mục / thương hiệu
    setCatalogItems((prev) =>
      prev.map((item) =>
        item.code === code
          ? { ...item, status: item.status === "visible" ? "hidden" : "visible" }
          : item
      )
    );
    showToast(`Đã cập nhật trạng thái cho ${code}`);
  };

  const handleRefundPayment = (paymentId) => {
    // TODO: Khi nối BE, gọi API hoàn tiền Stripe / cập nhật bảng payments
    setPayments((prev) =>
      prev.map((item) => (item.id === paymentId ? { ...item, status: "refunded" } : item))
    );
    showToast(`Đã chuyển trạng thái hoàn tiền cho ${paymentId}`);
  };

  const handleAddProduct = (e) => {
    e.preventDefault();
    const code =
      productForm.code.trim().toUpperCase() ||
      `SP${String(products.length + 1).padStart(3, "0")}`;

    // TODO: Khi nối BE, gọi API POST /api/admin/products rồi tải lại danh sách
    setProducts((prev) => [
      {
        code,
        name: productForm.name.trim(),
        category: productForm.category.trim(),
        brand: productForm.brand.trim(),
        sellerName: productForm.sellerName.trim() || "Cửa hàng chính",
        price: Number(productForm.price) || 0,
        stock: Number(productForm.stock) || 0,
        imageUrl: productForm.imageUrl.trim(),
        status: productForm.status,
      },
      ...prev,
    ]);

    setProductForm(EMPTY_PRODUCT_FORM);
    setShowAddModal(false);
    showToast(`Đã thêm tạm sản phẩm ${code} (chưa lưu DB)`);
  };

  const handleAddCatalog = (e) => {
    e.preventDefault();
    const prefix = catalogForm.type === "category" ? "DM" : "TH";
    const code =
      catalogForm.code.trim().toUpperCase() ||
      `${prefix}${String(catalogItems.length + 1).padStart(3, "0")}`;

    // TODO: Khi nối BE, gọi API POST /api/admin/categories hoặc /api/admin/brands
    setCatalogItems((prev) => [
      {
        code,
        name: catalogForm.name.trim(),
        type: catalogForm.type,
        description: catalogForm.description.trim(),
        productCount: 0,
        status: catalogForm.status,
      },
      ...prev,
    ]);

    setCatalogForm(EMPTY_CATALOG_FORM);
    setShowAddModal(false);
    showToast(`Đã thêm tạm ${code} (chưa lưu DB)`);
  };

  const meta = TAB_META[activeTab];

  const renderFilterSelect = () => {
    if (activeTab === "products") {
      return (
        <select
          value={filterValue}
          onChange={(e) => setFilterValue(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        >
          <option value="all">Tất cả thương hiệu</option>
          {brandOptions.map((brand) => (
            <option key={brand} value={brand}>
              {brand}
            </option>
          ))}
        </select>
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

    if (activeTab === "orders") {
      return (
        <select
          value={filterValue}
          onChange={(e) => setFilterValue(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="pending">Chờ xác nhận</option>
          <option value="confirmed">Đã xác nhận</option>
          <option value="shipping">Đang giao</option>
          <option value="delivered">Đã giao</option>
          <option value="cancelled">Đã hủy</option>
        </select>
      );
    }

    return (
      <select
        value={filterValue}
        onChange={(e) => setFilterValue(e.target.value)}
        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
      >
        <option value="all">Tất cả trạng thái</option>
        <option value="paid">Đã thanh toán</option>
        <option value="unpaid">Chờ thanh toán</option>
        <option value="refunded">Đã hoàn tiền</option>
        <option value="failed">Thất bại</option>
      </select>
    );
  };

  return (
    <AdminLayout activeMenu={activeTab} breadcrumb={meta.breadcrumb}>
      {/* Toast thông báo */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#14233C] px-4 py-2.5 text-sm text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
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
            {renderFilterSelect()}
            {meta.addButtonLabel && (
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
                <span>{meta.addButtonLabel}</span>
              </button>
            )}
          </div>
        </div>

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
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-sm text-slate-500">
                      Chưa có dữ liệu sản phẩm (sẽ hiển thị khi kết nối API Backend).
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr key={row.code} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
                            {row.imageUrl ? (
                              <img
                                src={row.imageUrl}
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
                      <td className="px-4 py-3.5 text-slate-700">{row.sellerName}</td>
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
                          onClick={() => toggleProductVisibility(row.code)}
                          className="rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                        >
                          {row.status === "visible" ? "Ẩn" : "Hiện"}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === "catalog" && (
            <table className="w-full min-w-[760px] border-collapse text-left">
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
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-500">
                      Chưa có dữ liệu danh mục / thương hiệu (sẽ hiển thị khi kết nối API Backend).
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr key={row.code} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 font-mono text-xs font-medium text-blue-600">
                        {row.code}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-800">{row.name}</td>
                      <td className="px-4 py-3.5 text-slate-700">
                        {row.type === "category" ? "Danh mục" : "Thương hiệu"}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{row.description || "—"}</td>
                      <td className="px-4 py-3.5 text-slate-800">{row.productCount}</td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => toggleCatalogVisibility(row.code)}
                          className="rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {row.status === "visible" ? "Ẩn" : "Hiện"}
                        </button>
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
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-sm text-slate-500">
                      Chưa có dữ liệu đơn hàng (sẽ hiển thị khi kết nối API Backend).
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 font-mono text-xs font-medium text-blue-600">
                        {row.id}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-800">
                        {row.customerName}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">{row.sellerName}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-blue-600">
                        {formatVND(row.totalAmount)}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{row.paymentMethod}</td>
                      <td className="px-4 py-3.5 text-slate-600">{row.createdAt}</td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(row)}
                          className="rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Xem
                        </button>
                      </td>
                    </tr>
                  ))
                )}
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
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-500">
                      Chưa có dữ liệu thanh toán (sẽ hiển thị khi kết nối API Backend).
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 font-mono text-xs font-medium text-blue-600">
                        {row.id}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                        {row.orderId}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">{row.method}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-blue-600">
                        {formatVND(row.amount)}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{row.paidAt}</td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        {row.status === "paid" ? (
                          <button
                            type="button"
                            onClick={() => handleRefundPayment(row.id)}
                            className="rounded-md bg-rose-50 px-3 py-1 text-xs font-medium text-rose-600 hover:bg-rose-100"
                          >
                            Hoàn tiền
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal Thêm sản phẩm */}
      {showAddModal && activeTab === "products" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Thêm sản phẩm mới</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Đóng"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddProduct} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Mã SP</label>
                  <input
                    type="text"
                    placeholder="SP001"
                    value={productForm.code}
                    onChange={(e) => setProductForm({ ...productForm, code: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Tên sản phẩm *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Vợt Yonex Astrox 100ZZ"
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Danh mục *
                  </label>
                  <input
                    type="text"
                    required
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Thương hiệu *
                  </label>
                  <input
                    type="text"
                    required
                    value={productForm.brand}
                    onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Người bán
                  </label>
                  <input
                    type="text"
                    placeholder="Cửa hàng chính"
                    value={productForm.sellerName}
                    onChange={(e) =>
                      setProductForm({ ...productForm, sellerName: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Giá bán (VNĐ) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Tồn kho *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={productForm.stock}
                    onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    URL hình ảnh (tùy chọn)
                  </label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={productForm.imageUrl}
                    onChange={(e) => setProductForm({ ...productForm, imageUrl: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Trạng thái
                  </label>
                  <select
                    value={productForm.status}
                    onChange={(e) => setProductForm({ ...productForm, status: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="visible">Hiển thị</option>
                    <option value="hidden">Đang ẩn</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Lưu sản phẩm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Thêm danh mục / thương hiệu */}
      {showAddModal && activeTab === "catalog" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Thêm danh mục / thương hiệu</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Đóng"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddCatalog} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Phân loại
                  </label>
                  <select
                    value={catalogForm.type}
                    onChange={(e) => setCatalogForm({ ...catalogForm, type: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="category">Danh mục</option>
                    <option value="brand">Thương hiệu</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Mã</label>
                  <input
                    type="text"
                    placeholder="DM001 / TH001"
                    value={catalogForm.code}
                    onChange={(e) => setCatalogForm({ ...catalogForm, code: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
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
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal chi tiết đơn hàng */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Chi tiết đơn hàng ({selectedOrder.id})
              </h2>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Đóng"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="space-y-2 text-sm text-slate-700">
              <div className="flex justify-between">
                <dt className="text-slate-500">Khách hàng:</dt>
                <dd className="font-medium">{selectedOrder.customerName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Người bán:</dt>
                <dd className="font-medium">{selectedOrder.sellerName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Tổng tiền:</dt>
                <dd className="font-semibold text-blue-600">
                  {formatVND(selectedOrder.totalAmount)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Trạng thái:</dt>
                <dd>
                  <StatusBadge status={selectedOrder.status} />
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}