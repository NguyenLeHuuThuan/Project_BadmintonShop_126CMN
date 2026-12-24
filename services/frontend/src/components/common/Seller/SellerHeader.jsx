import { Link } from "react-router-dom";
import { Bell, Menu } from "lucide-react";

export default function SellerHeader({ breadcrumb, onOpenMobile }) {
  return (
    <header className="h-16 bg-seller-surface border-b border-seller-outline-variant px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Mở menu"
          className="lg:hidden w-9 h-9 rounded border border-seller-outline-variant flex items-center justify-center text-seller-on-surface hover:border-seller-primary shrink-0"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-seller-body text-sm min-w-0"
        >
          <span className="text-seller-on-surface-variant truncate">
            SportPro Store
          </span>
          <span className="text-seller-outline">/</span>
          <span className="font-seller-headline font-semibold text-seller-on-surface truncate">
            {breadcrumb}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <Link
          to="/seller/finance?view=notifications"
          aria-label="Thông báo"
          className="relative w-9 h-9 rounded-full border border-seller-outline-variant flex items-center justify-center text-seller-on-surface hover:border-seller-primary transition-colors duration-150"
        >
          <Bell className="w-4 h-4" aria-hidden="true" />
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-seller-error text-white font-seller-headline font-semibold text-[11px] flex items-center justify-center tabular-nums">
            3
          </span>
        </Link>

        <Link
          to="/seller/finance?view=profile"
          className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full border border-seller-outline-variant hover:border-seller-primary transition-colors duration-150"
        >
          <span className="w-7 h-7 rounded-full bg-seller-primary text-white flex items-center justify-center font-seller-headline font-semibold text-xs">
            NA
          </span>
          <span className="hidden sm:inline font-seller-headline font-semibold text-xs text-seller-on-surface">
            Nguyễn Văn A
          </span>
        </Link>
      </div>
    </header>
  );
}
