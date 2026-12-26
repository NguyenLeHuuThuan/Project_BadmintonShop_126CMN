import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  LayoutDashboard,
  LogOut,
  Package,
  PlusSquare,
  ReceiptText,
  Star,
  Store,
  User,
  Wallet,
  Warehouse,
  X,
} from "lucide-react";

function SidebarContent({ pendingOrderCount, onCloseMobile, onLogout }) {
  const { pathname, search } = useLocation();
  const currentView = new URLSearchParams(search).get("view");

  const isNavActive = (path, view) => {
    if (path === "/seller/revenue") {
      return (
        pathname === "/seller/revenue" ||
        (pathname === "/seller/finance" &&
          (!currentView || currentView === "revenue"))
      );
    }
    if (pathname !== path) return false;
    if (!view) return true;
    if (currentView) return currentView === view;
    if (path === "/seller/products") return view === "products";
    if (path === "/seller/orders") return view === "orders";
    return false;
  };

  const navLinkClass = (active) =>
    active
      ? "flex items-center justify-between gap-2.5 px-3 py-2 rounded bg-seller-primary text-white font-seller-headline font-semibold text-sm transition-colors duration-150"
      : "flex items-center justify-between gap-2.5 px-3 py-2 rounded text-seller-secondary-container hover:bg-seller-primary/20 hover:text-white font-seller-body text-sm transition-colors duration-150";

  const groups = [
    {
      title: "Tổng quan",
      items: [
        {
          label: "Dashboard",
          to: "/seller/dashboard",
          path: "/seller/dashboard",
          icon: LayoutDashboard,
        },
      ],
    },
    {
      title: "Quản lý cửa hàng",
      items: [
        {
          label: "Thông tin cửa hàng",
          to: "/seller/store",
          path: "/seller/store",
          icon: Store,
        },
      ],
    },
    {
      title: "Quản lý sản phẩm",
      items: [
        {
          label: "Danh sách sản phẩm",
          to: "/seller/products?view=products",
          path: "/seller/products",
          view: "products",
          icon: Package,
        },
        {
          label: "Thêm sản phẩm",
          to: "/seller/products?view=create",
          path: "/seller/products",
          view: "create",
          icon: PlusSquare,
        },
        {
          label: "Quản lý tồn kho",
          to: "/seller/products?view=inventory",
          path: "/seller/products",
          view: "inventory",
          icon: Warehouse,
        },
      ],
    },
    {
      title: "Bán hàng & CSKH",
      items: [
        {
          label: "Đơn hàng của shop",
          to: "/seller/orders?view=orders",
          path: "/seller/orders",
          view: "orders",
          icon: ReceiptText,
          badge: pendingOrderCount,
        },
        {
          label: "Đánh giá & Phản hồi",
          to: "/seller/orders?view=reviews",
          path: "/seller/orders",
          view: "reviews",
          icon: Star,
        },
      ],
    },
    {
      title: "Tài chính & Tài khoản",
      items: [
        {
          label: "Doanh thu & Giao dịch",
          to: "/seller/revenue",
          path: "/seller/revenue",
          icon: Wallet,
        },
        {
          label: "Thông báo",
          to: "/seller/finance?view=notifications",
          path: "/seller/finance",
          view: "notifications",
          icon: Bell,
        },
        {
          label: "Hồ sơ & Đổi mật khẩu",
          to: "/seller/finance?view=profile",
          path: "/seller/finance",
          view: "profile",
          icon: User,
        },
      ],
    },
  ];

  return (
    <>
      <div className="p-4 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <Link
            to="/seller/dashboard"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5"
          >
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-seller-primary text-white">
              <Store className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <span className="font-seller-headline font-semibold text-base text-white block leading-tight">
                SportPro Store
              </span>
              <span className="font-seller-headline font-semibold text-xs text-seller-primary-container block">
                Kênh Người Bán
              </span>
            </div>
          </Link>

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Đóng menu"
              className="lg:hidden w-8 h-8 rounded border border-seller-on-surface-variant flex items-center justify-center text-seller-secondary-container hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav aria-label="Menu người bán" className="flex flex-col gap-4">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="px-2.5 mb-1.5 font-seller-headline font-semibold text-xs text-seller-secondary-container uppercase tracking-wider">
                {group.title}
              </p>
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isNavActive(item.path, item.view);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={onCloseMobile}
                      className={navLinkClass(active)}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.badge === "number" && item.badge > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-seller-warning-container text-seller-on-warning-container font-seller-headline font-semibold text-xs tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="p-4 border-t border-seller-on-surface-variant flex flex-col gap-1">
        <Link
          to="/"
          onClick={onCloseMobile}
          className="flex items-center gap-2.5 px-3 py-2 rounded text-seller-secondary-container hover:bg-seller-primary/20 hover:text-white font-seller-headline font-semibold text-xs transition-colors duration-150"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Về trang khách hàng</span>
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-seller-error-container hover:bg-seller-error hover:text-white font-seller-headline font-semibold text-sm transition-colors duration-150"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </>
  );
}

export default function SellerSidebar({
  pendingOrderCount = 4,
  mobileOpen = false,
  onCloseMobile,
  onLogout,
}) {
  return (
    <>
      <aside className="hidden lg:flex w-64 shrink-0 min-h-screen bg-seller-secondary text-white flex-col justify-between border-r border-seller-outline-variant">
        <SidebarContent
          pendingOrderCount={pendingOrderCount}
          onLogout={onLogout}
        />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-seller-secondary/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[85vw] min-h-screen bg-seller-secondary text-white flex flex-col justify-between border-r border-seller-outline-variant overflow-y-auto">
            <SidebarContent
              pendingOrderCount={pendingOrderCount}
              onCloseMobile={onCloseMobile}
              onLogout={onLogout}
            />
          </aside>
        </div>
      )}
    </>
  );
}
