import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '../../layouts/Admin/AdminLayout';
import mockCustomers from './mockCustomers';

const TAB_META = {
  customers: {
    breadcrumb: 'Quản lý khách hàng',
    title: 'Danh sách khách hàng',
    searchPlaceholder: 'Tìm tên, email, SĐT..',
    statusOptions: [
      { value: 'all', label: 'Tất cả trạng thái' },
      { value: 'active', label: 'Hoạt động' },
      { value: 'locked', label: 'Đã khóa' },
    ],
  },
  sellers: {
    breadcrumb: 'Quản lý người bán',
    title: 'Danh sách người bán',
    searchPlaceholder: 'Tìm tên, email, SĐT..',
    statusOptions: [
      { value: 'all', label: 'Tất cả trạng thái' },
      { value: 'active', label: 'Hoạt động' },
      { value: 'locked', label: 'Đã khóa' },
    ],
  },
  requests: {
    breadcrumb: 'Duyệt đăng ký người bán',
    title: 'Danh sách duyệt đăng ký người bán',
    searchPlaceholder: 'Tìm tên, email, cửa hàng..',
    statusOptions: [
      { value: 'all', label: 'Tất cả trạng thái' },
      { value: 'pending', label: 'Chờ duyệt' },
      { value: 'approved', label: 'Đã duyệt' },
      { value: 'rejected', label: 'Từ chối' },
    ],
  },
  stores: {
    breadcrumb: 'Quản lý cửa hàng',
    title: 'Danh sách cửa hàng',
    searchPlaceholder: 'Tìm mã CH, tên cửa hàng, chủ CH..',
    statusOptions: [
      { value: 'all', label: 'Tất cả trạng thái' },
      { value: 'active', label: 'Hoạt động' },
      { value: 'locked', label: 'Đã khóa' },
    ],
  },
};

function StatusBadge({ status }) {
  const styles = {
    active: { label: 'Hoạt động', cls: 'bg-emerald-50 text-emerald-600' },
    locked: { label: 'Đã khóa', cls: 'bg-rose-50 text-rose-600' },
    pending: { label: 'Chờ duyệt', cls: 'bg-amber-50 text-amber-700' },
    approved: { label: 'Đã duyệt', cls: 'bg-emerald-50 text-emerald-600' },
    rejected: { label: 'Từ chối', cls: 'bg-slate-100 text-slate-600' },
  };
  const cfg = styles[status] || styles.active;

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export default function AdminAccountsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab = TAB_META[tabParam] ? tabParam : 'customers';

  // Dữ liệu sẽ được nạp từ Backend API sau (tạm để mảng rỗng)
  const [customers, setCustomers] = useState(mockCustomers);
  const [sellers, setSellers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [stores, setStores] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editingItem, setEditingItem] = useState(null);
  const [toast, setToast] = useState('');

  // TODO: Khi nối BE, gọi API qua Axios trong useEffect để nạp dữ liệu vào 4 state trên

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const handleTabChange = (tabKey) => {
    setSearch('');
    setStatusFilter('all');
    setSearchParams({ tab: tabKey });
  };

  const pendingCount = useMemo(
    () => requests.filter((item) => item.status === 'pending').length,
    [requests]
  );

  const tabs = [
    { key: 'customers', label: `Khách hàng (${customers.length})` },
    { key: 'sellers', label: `Người bán (${sellers.length})` },
    { key: 'requests', label: `Duyệt đăng ký người bán (${pendingCount})` },
    { key: 'stores', label: `Cửa hàng (${stores.length})` },
  ];

  const filteredRows = useMemo(() => {
    const source =
      activeTab === 'customers'
        ? customers
        : activeTab === 'sellers'
          ? sellers
          : activeTab === 'requests'
            ? requests
            : stores;

    const q = search.trim().toLowerCase();
    return source.filter((row) => {
      const matchStatus = statusFilter === 'all' || row.status === statusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      return [row.id, row.name, row.storeName, row.ownerName, row.email, row.phone]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(q));
    });
  }, [activeTab, customers, sellers, requests, stores, search, statusFilter]);

  const toggleLock = (id) => {
    // TODO: Khi nối BE, gọi API PATCH cập nhật trạng thái rồi mới cập nhật state
    const updater = (prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: item.status === 'active' ? 'locked' : 'active' }
          : item
      );

    if (activeTab === 'customers') setCustomers(updater);
    if (activeTab === 'sellers') setSellers(updater);
    if (activeTab === 'stores') setStores(updater);
    showToast(`Đã cập nhật trạng thái cho mã ${id}`);
  };

  const handleRequestAction = (req, decision) => {
    // TODO: Khi nối BE, gọi API duyệt / từ chối đăng ký người bán và tải lại danh sách
    setRequests((prev) =>
      prev.map((item) => (item.id === req.id ? { ...item, status: decision } : item))
    );

    if (decision === 'approved') {
      showToast(`Đã duyệt đơn đăng ký của ${req.name}`);
    } else {
      showToast(`Đã từ chối đơn đăng ký ${req.id}`);
    }
  };
  // Mở form thêm khách hàng
const handleAddCustomer = () => {
    setEditingItem({
        id: null,
        name: '',
        email: '',
        phone: '',
        status: 'active',
        createdAt: new Date().toLocaleDateString('vi-VN'),
    });
};
  const handleSaveEdit = (e) => {
    e.preventDefault();

    if (!editingItem) return;

    // Xử lý riêng tab khách hàng
    if (activeTab === 'customers') {
        const name = editingItem.name.trim();
        const email = editingItem.email.trim().toLowerCase();
        const phone = editingItem.phone.trim();

        // Kiểm tra thông tin nhập
        if (!name || !email || !phone) {
            alert('Vui lòng nhập đầy đủ thông tin!');
            return;
        }

        // Kiểm tra số điện thoại
        if (!/^0\d{9}$/.test(phone)) {
            alert('Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0!');
            return;
        }

        // Kiểm tra trùng email
        const emailExists = customers.some(
            (customer) =>
                customer.email.toLowerCase() === email &&
                customer.id !== editingItem.id
        );

        if (emailExists) {
            alert('Email này đã được sử dụng!');
            return;
        }

        // Kiểm tra trùng số điện thoại
        const phoneExists = customers.some(
            (customer) =>
                customer.phone === phone &&
                customer.id !== editingItem.id
        );

        if (phoneExists) {
            alert('Số điện thoại này đã được sử dụng!');
            return;
        }

        const customerData = {
            ...editingItem,
            name,
            email,
            phone,
        };

        // Thêm khách hàng mới
        if (editingItem.id === null) {
            const maxId = customers.reduce((max, customer) => {
                const number = Number(customer.id.replace('KH', ''));
                return Math.max(max, number);
            }, 0);

            const newCustomer = {
                ...customerData,
                id: `KH${String(maxId + 1).padStart(3, '0')}`,
            };

            setCustomers((prev) => [newCustomer, ...prev]);

            setSearch('');
            setStatusFilter('all');

            showToast('Thêm khách hàng thành công!');
        } else {
            // Cập nhật khách hàng
            setCustomers((prev) =>
                prev.map((customer) =>
                    customer.id === editingItem.id
                        ? customerData
                        : customer
                )
            );

            showToast('Cập nhật khách hàng thành công!');
        }

        setEditingItem(null);
        return;
    }

    // Giữ nguyên xử lý người bán và cửa hàng
    const updater = (prev) =>
        prev.map((item) =>
            item.id === editingItem.id
                ? { ...editingItem }
                : item
        );

    if (activeTab === 'sellers') setSellers(updater);
    if (activeTab === 'stores') setStores(updater);

    setEditingItem(null);
    showToast(`Đã lưu thay đổi cho ${editingItem.id}`);
};

  const meta = TAB_META[activeTab];
  const colSpan = activeTab === 'stores' || activeTab === 'requests' ? 8 : 7;

  return (
    <AdminLayout
      activeMenu={activeTab}
      breadcrumb={meta.breadcrumb}
      pendingCount={pendingCount}
      onSelectMenu={handleTabChange}
    >
      {/* Toast thông báo */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#14233C] px-4 py-2.5 text-sm text-white shadow-lg">
          <svg
            className="h-4 w-4 text-emerald-400"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="m9 12 2 2 4-4" />
          </svg>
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
                  ? 'border-[#14233C] bg-[#14233C] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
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
          {activeTab === 'customers' && (
    <button
        type="button"
        onClick={handleAddCustomer}
        className="flex items-center gap-2 rounded-lg bg-blue-600
                   px-4 py-2 text-sm font-semibold text-white
                   transition-colors hover:bg-blue-700"
    >
        <span className="text-lg leading-none">+</span>
        Thêm khách hàng
    </button>
)}
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={meta.searchPlaceholder}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:w-56"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {meta.statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                <th className="px-6 py-3">
                  {activeTab === 'customers'
                    ? 'Mã KH'
                    : activeTab === 'sellers'
                      ? 'Mã NB'
                      : activeTab === 'requests'
                        ? 'Mã đơn'
                        : 'Mã CH'}
                </th>
                <th className="px-4 py-3">
                  {activeTab === 'stores' ? 'Tên cửa hàng' : 'Họ tên'}
                </th>
                {activeTab === 'stores' && <th className="px-4 py-3">Chủ cửa hàng</th>}
                {activeTab === 'requests' && <th className="px-4 py-3">Tên cửa hàng đăng ký</th>}
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Số điện thoại</th>
                <th className="px-4 py-3">
                  {activeTab === 'requests' ? 'Ngày gửi' : 'Ngày đăng ký'}
                </th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-6 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={colSpan} className="px-6 py-12 text-center text-sm text-slate-500">
                    Chưa có dữ liệu (sẽ hiển thị khi kết nối API Backend).
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-mono text-xs font-medium text-blue-600">
                      {row.id}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-800">
                      {activeTab === 'stores' ? row.storeName : row.name}
                    </td>
                    {activeTab === 'stores' && (
                      <td className="px-4 py-3.5 text-slate-700">{row.ownerName}</td>
                    )}
                    {activeTab === 'requests' && (
                      <td className="px-4 py-3.5 text-slate-700">{row.storeName}</td>
                    )}
                    <td className="px-4 py-3.5 text-slate-600">{row.email}</td>
                    <td className="px-4 py-3.5 text-slate-700">{row.phone}</td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {activeTab === 'requests' ? row.submittedAt : row.createdAt}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        {activeTab === 'requests' ? (
                          row.status === 'pending' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRequestAction(row, 'approved')}
                                className="rounded-md bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                              >
                                Duyệt
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRequestAction(row, 'rejected')}
                                className="rounded-md bg-rose-50 px-3 py-1 text-xs font-medium text-rose-600 hover:bg-rose-100"
                              >
                                Từ chối
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400">Đã xử lý</span>
                          )
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditingItem({ ...row })}
                              className="rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Xem/Sửa
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleLock(row.id)}
                              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                                row.status === 'active'
                                  ? 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              {row.status === 'active' ? 'Khóa' : 'Mở khóa'}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Xem / Sửa */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {activeTab === 'customers' && editingItem.id === null
    ? 'Thêm khách hàng'
    : `Xem / Sửa thông tin (${editingItem.id})`}
              </h2>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Đóng"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              {activeTab === 'stores' ? (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Tên cửa hàng
                    </label>
                    <input
                      type="text"
                      value={editingItem.storeName || ''}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, storeName: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Chủ cửa hàng
                    </label>
                    <input
                      type="text"
                      value={editingItem.ownerName || ''}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, ownerName: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      required
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Họ tên</label>
                  <input
                    type="text"
                    value={editingItem.name || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Email</label>
                <input
                  type="email"
                  value={editingItem.email || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Số điện thoại
                </label>
                <input
                  type="text"
                  value={editingItem.phone || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, phone: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Trạng thái</label>
                <select
                  value={editingItem.status || 'active'}
                  onChange={(e) => setEditingItem({ ...editingItem, status: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="active">Hoạt động</option>
                  <option value="locked">Đã khóa</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  {activeTab === 'customers' && editingItem.id === null
    ? 'Thêm khách hàng'
    : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}