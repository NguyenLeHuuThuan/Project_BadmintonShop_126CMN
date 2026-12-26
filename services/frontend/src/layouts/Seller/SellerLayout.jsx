import { useState } from "react";
import SellerHeader from "../../components/common/Seller/SellerHeader";
import SellerSidebar from "../../components/common/Seller/SellerSidebar";
import SellerToast from "../../components/common/Seller/SellerToast";

export default function SellerLayout({
  breadcrumb,
  pendingOrderCount = 4,
  toasts = [],
  onLogout,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-seller-bg text-seller-on-surface font-seller-body antialiased">
      <SellerSidebar
        pendingOrderCount={pendingOrderCount}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={onLogout}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <SellerHeader
          breadcrumb={breadcrumb}
          onOpenMobile={() => setMobileOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 pb-24 flex flex-col gap-6">
          {children}
        </main>
      </div>

      <SellerToast toasts={toasts} />
    </div>
  );
}
