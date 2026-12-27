import { useState } from "react";
import { Link } from "react-router-dom";
import {
  LayoutGrid,
  Users,
  Store,
  UserPlus,
  Building2,
  Package,
  Layers,
  FileText,
  CreditCard,
  MessageSquare,
  ArrowLeft,
  Menu,
  X,
} from "lucide-react";

const NAV_SECTIONS = [
  {
    title: "TỔNG QUAN",
    items: [
      { key: "dashboard", label: "Dashboard", icon: LayoutGrid, to: "/admin/customers" },
    ],
  },
  {
    title: "QUẢN LÝ TÀI KHOẢN",
    items: [
      {
        key: "customers",
        label: "Quản lý khách hàng",
        icon: Users,
        to: "/admin/customers?tab=customers",
      },
      {
        key: "sellers",
        label: "Quản lý người bán",
        icon: Store,
        to: "/admin/customers?tab=sellers",
      },
      {
        key: "requests",
        label: "Duyệt đăng ký",
        icon: UserPlus,
        to: "/admin/customers?tab=requests",
        showPendingBadge: true,
      },
    ],
  },
  {
    title: "QUẢN LÝ KINH DOANH",
    items: [
      {
        key: "stores",
        label: "Quản lý cửa hàng",
        icon: Building2,
        to: "/admin/customers?tab=stores",
      },
      {
        key: "products",
        label: "Quản lý sản phẩm",
        icon: Package,
        to: "/admin/products?tab=products",
      },
      {
        key: "catalog",
        label: "Danh mục & Thương hiệu",
        icon: Layers,
        to: "/admin/products?tab=catalog",
      },
      {
        key: "orders",
        label: "Quản lý đơn hàng",
        icon: FileText,
        to: "/admin/products?tab=orders",
      },
      {
        key: "payments",
        label: "Quản lý thanh toán",
        icon: CreditCard,
        to: "/admin/products?tab=payments",
      },
    ],
  },
  {
    title: "NỘI DUNG & HỆ THỐNG",
    items: [
      {
        key: "reviews",
        label: "Đánh giá, Nội dung & Báo cáo",
        icon: MessageSquare,
        to: "/admin/products?tab=products",
      },
    ],
  },
];

export default function AdminLayout({
  activeMenu = "customers",
  breadcrumb = "Quản lý khách hàng",
  pendingCount = 0,
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#14233C] text-slate-300">
      {/* Logo */}
      <div className="flex items-center justify-between px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <span className="text-base font-extrabold leading-none">B</span>
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold text-white">BadmintonShop</div>
            <div className="text-[11px] text-slate-400">Khu vực Quản trị</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Đóng menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Menu */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400/80">
              {section.title}
            </div>
            <ul className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeMenu === item.key;

                return (
                  <li key={item.key}>
                    <Link
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-blue-600 text-white shadow-sm"
                          : "text-slate-300 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.showPendingBadge && pendingCount > 0 && (
                        <span className="ml-2 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-300 px-1.5 text-[11px] font-bold text-slate-900">
                          {pendingCount}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer link */}
      <div className="border-t border-white/10 p-4">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Về Dashboard</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F6FA]">
      {/* Sidebar Desktop */}
      <aside className="hidden w-64 shrink-0 lg:block">{renderSidebarContent()}</aside>

      {/* Sidebar Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[80vw] shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-sm">
              <span className="text-slate-400">Admin</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-medium text-slate-700">{breadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#14233C] text-xs font-bold text-white">
              QT
            </div>
            <span className="hidden text-xs font-medium text-slate-700 sm:inline">
              Quản trị viên
            </span>
          </div>
        </header>

        {/* Body */}
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}