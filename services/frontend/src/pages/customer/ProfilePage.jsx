import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useOutletContext } from "react-router-dom";
import { User, MapPin, Lock, FileText, Star, LogOut } from "lucide-react";
import CustomerLayout from "../../layouts/Customer/CustomerLayout";
import { logoutAccount } from "../../api/authApi";
import { AuthToast } from "../auth/AuthLayout";
import AddressBook from "./account/AddressBook";
import OrderHistory from "./account/OrderHistory";
import PasswordPanel from "./account/PasswordPanel";
import ProfileDetails from "./account/ProfileDetails";
import ReviewsPanel from "./account/ReviewsPanel";
import { useAccountAction } from "./account/useAccountData";

const menu = [
    ["", "Hồ sơ cá nhân", User], ["addresses", "Sổ địa chỉ", MapPin],
    ["password", "Đổi mật khẩu", Lock], ["orders", "Lịch sử đơn hàng", FileText],
    ["reviews", "Đánh giá sản phẩm", Star],
];

export default function ProfilePage() {
    const { user, updateUser } = useOutletContext();
    const navigate = useNavigate();
    const [notice, setNotice] = useState(null);
    const notify = (text, kind = "success") => setNotice(text ? { text, kind } : null);
    const { busy, run } = useAccountAction(notify);

    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(null), 5200);
        return () => clearTimeout(timer);
    }, [notice]);

    function logout() {
        run(async () => {
            await logoutAccount();
            return {};
        }, () => navigate("/login", {
            replace: true,
            state: { signedOut: true, notice: { kind: "success", text: "Đăng xuất thành công" } },
        }));
    }

    return (
        <CustomerLayout account={user}>
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <nav aria-label="Đường dẫn" className="text-xs text-gray-500 mb-1.5 flex items-center gap-1.5">
                        <Link to="/" className="hover:text-[#1B2B4B]">Trang chủ</Link><span>/</span>
                        <span className="text-gray-700">Tài khoản của tôi</span>
                    </nav>
                    <h1 className="text-2xl sm:text-3xl font-bold text-[#1B2B4B]">Tài khoản khách hàng</h1>
                </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start text-[#1B2B4B]">
                <aside className="min-w-0 bg-white border border-gray-200 rounded-2xl p-4">
                    <div className="flex items-center gap-3 pb-4 mb-3 border-b border-gray-100">
                        <div className="size-11 rounded-full bg-[#1B2B4B] text-white font-bold flex items-center justify-center shrink-0">
                            {user.name?.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase() || "KH"}
                        </div>
                        <div className="min-w-0">
                            <h2 className="truncate text-sm font-bold" title={user.name}>{user.name}</h2>
                            <p className="truncate text-xs text-gray-500" title={user.email}>{user.email}</p>
                        </div>
                    </div>
                    <nav aria-label="Tài khoản khách hàng" className="flex gap-1 overflow-x-auto pb-1 lg:grid lg:pb-0">
                        {menu.map(([path, label, Icon]) =>
                            <NavLink key={path} to={path ? "/profile/" + path : "/profile"} end
                                className={({ isActive }) => "flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition "
                                    + (isActive ? "bg-red-50 text-red-700" : "hover:bg-gray-50")}>
                                <Icon className="size-4 shrink-0" aria-hidden="true" />{label}
                            </NavLink>
                        )}
                    </nav>
                    <div className="mt-3 border-t border-gray-100 pt-2">
                        <button type="button" disabled={busy} aria-busy={busy} onClick={logout}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-60">
                            <LogOut className="size-4 shrink-0" aria-hidden="true" />{busy ? "Đang đăng xuất…" : "Đăng xuất"}
                        </button>
                    </div>
                </aside>
                <section className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 sm:p-6 lg:col-span-3">
                    <Routes>
                        <Route index element={<ProfileDetails key={user.id} user={user} updateUser={updateUser} notify={notify} />} />
                        <Route path="addresses" element={<AddressBook notify={notify} />} />
                        <Route path="password" element={<PasswordPanel user={user} notify={notify} />} />
                        <Route path="orders" element={<OrderHistory notify={notify} />} />
                        <Route path="reviews" element={<ReviewsPanel notify={notify} />} />
                        <Route path="*" element={<Navigate to="/profile" replace />} />
                    </Routes>
                </section>
            </div>
            <AuthToast id="customer-account-toast" toast={notice} onDismiss={() => setNotice(null)} />
        </CustomerLayout>
    );
}
