import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { logoutAccount } from "../../api/authApi";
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
  const [logoutError, setLogoutError] = useState("");
  const [logoutBusy, setLogoutBusy] = useState(false);
  const navigate = useNavigate();
  const { user } = useOutletContext() ?? {};

  const logout = async () => {
    if (logoutBusy) return;
    setLogoutBusy(true);
    setLogoutError("");
    try {
      await logoutAccount();
      navigate("/login", {
        replace: true,
        state: { signedOut: true, notice: { kind: "success", text: "Đã đăng xuất." } },
      });
    } catch {
      setLogoutError("Không thể đăng xuất. Vui lòng thử lại.");
      setLogoutBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-seller-bg text-seller-on-surface font-seller-body antialiased">
      <SellerSidebar
        pendingOrderCount={pendingOrderCount}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={onLogout ? () => onLogout(logout) : logout}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <SellerHeader
          breadcrumb={breadcrumb}
          user={user}
          onOpenMobile={() => setMobileOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 pb-24 flex flex-col gap-6">
          {logoutError && <p role="alert" className="text-seller-error text-sm">{logoutError}</p>}
          {children}
        </main>
      </div>

      <SellerToast toasts={toasts} />
    </div>
  );
}
