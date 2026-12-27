import React, { useRef, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import {
    User,
    MapPin,
    Lock,
    FileText,
    Star,
    LogOut,
} from "lucide-react";
import CustomerLayout from "../../layouts/Customer/CustomerLayout";
import { submitAuth } from "../../api/authApi";

const MENU_ITEMS = [
    { key: "profile", label: "Hồ sơ cá nhân", icon: User, path: "/profile" },
    { key: "address", label: "Sổ địa chỉ", icon: MapPin, path: "/profile/addresses" },
    { key: "password", label: "Đổi mật khẩu", icon: Lock, path: "/profile/password" },
    { key: "orders", label: "Lịch sử đơn hàng", icon: FileText, path: "/profile/orders" },
    { key: "reviews", label: "Đánh giá sản phẩm", icon: Star, path: "/profile/reviews" },
];

export default function ProfilePage() {
    const user = useOutletContext();
    const navigate = useNavigate();
    const logoutPending = useRef(false);
    const [logoutBusy, setLogoutBusy] = useState(false);
    const [logoutError, setLogoutError] = useState("");
    const [formData, setFormData] = useState({
        fullName: user.name,
        email: user.email,
        phone: user.phone ?? "",
        birthday: "",
        gender: "",
    });

    const logout = async () => {
        if (logoutPending.current) return;
        logoutPending.current = true;
        setLogoutBusy(true);
        setLogoutError("");
        try {
            await submitAuth("logout");
        } catch (error) {
            if (error.response?.status !== 401) {
                logoutPending.current = false;
                setLogoutBusy(false);
                setLogoutError("Không thể đăng xuất. Vui lòng thử lại.");
                return;
            }
        }

        localStorage.removeItem("auth_token");
        navigate("/login", {
            replace: true,
            state: { signedOut: true, notice: { kind: "success", text: "Đăng xuất thành công" } },
        });
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        // API cập nhật hồ sơ sẽ được nối tại đây.
        alert("Cập nhật thông tin thành công!");
    };

    return (
        <CustomerLayout>
            {/* Breadcrumb & Tiêu đề trang */}
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <nav className="text-xs text-gray-500 mb-1.5 flex items-center gap-1.5">
                        <Link to="/" className="hover:text-[#1B2B4B]">
                            Trang chủ
                        </Link>
                        <span>/</span>
                        <span className="text-gray-700">Tài khoản của tôi</span>
                    </nav>
                    <h1 className="text-2xl sm:text-3xl font-bold text-[#1B2B4B]">
                        Tài khoản khách hàng
                    </h1>
                </div>
            </div>

            {/* Bố cục chính: Sidebar trái + Nội dung phải */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
                {/* Cột trái: Sidebar Tài khoản */}
                <aside className="bg-white border border-gray-200 rounded-2xl p-4">
                    {/* Thông tin tóm tắt */}
                    <div className="flex items-center gap-3 pb-4 mb-3 border-b border-gray-100">
                        <div className="w-11 h-11 rounded-full bg-[#1B2B4B] text-white font-bold flex items-center justify-center shrink-0">
                            {user.name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase()}
                        </div>
                        <div className="min-w-0">
                            <h2 className="font-bold text-sm text-[#1B2B4B] truncate">
                                {formData.fullName}
                            </h2>
                            <p className="text-xs text-gray-500 truncate">{formData.email}</p>
                        </div>
                    </div>

                    {/* Menu điều hướng */}
                    <nav className="space-y-1">
                        {MENU_ITEMS.map((item) => {
                            const Icon = item.icon;
                            const isActive = item.key === "profile";
                            return (
                                <Link
                                    key={item.key}
                                    to={item.path}
                                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${isActive
                                            ? "bg-red-50 text-red-600"
                                            : "text-[#1B2B4B] hover:bg-gray-50"
                                        }`}
                                >
                                    <Icon className="w-4 h-4 shrink-0" />
                                    {item.label}
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Nút Đăng xuất */}
                    <div className="mt-4 pt-3 border-t border-gray-100">
                        <button
                            type="button"
                            onClick={logout}
                            disabled={logoutBusy}
                            aria-busy={logoutBusy}
                            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            <LogOut className="w-4 h-4 shrink-0" />
                            {logoutBusy ? "Đang đăng xuất…" : "Đăng xuất"}
                        </button>
                        {logoutError && <p role="alert" className="px-3.5 text-xs text-red-600">{logoutError}</p>}
                    </div>
                </aside>

                {/* Cột phải: Form Hồ sơ cá nhân */}
                <section className="lg:col-span-3 bg-white border border-gray-200 rounded-2xl p-6">
                    <h2 className="text-xl font-bold text-[#1B2B4B] pb-4 mb-6 border-b border-gray-100">
                        Hồ sơ cá nhân
                    </h2>

                    <form onSubmit={handleSubmit}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
                            {/* Họ và tên */}
                            <div>
                                <label className="block text-xs font-semibold text-[#1B2B4B] mb-1.5">
                                    Họ và tên
                                </label>
                                <input
                                    type="text"
                                    name="fullName"
                                    value={formData.fullName}
                                    onChange={handleChange}
                                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm text-[#1B2B4B] focus:outline-none focus:border-red-500 transition"
                                />
                            </div>

                            {/* Email */}
                            <div>
                                <label className="block text-xs font-semibold text-[#1B2B4B] mb-1.5">
                                    Email
                                </label>
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm text-[#1B2B4B] focus:outline-none focus:border-red-500 transition"
                                />
                            </div>

                            {/* Số điện thoại */}
                            <div>
                                <label className="block text-xs font-semibold text-[#1B2B4B] mb-1.5">
                                    Số điện thoại
                                </label>
                                <input
                                    type="tel"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm text-[#1B2B4B] focus:outline-none focus:border-red-500 transition"
                                />
                            </div>

                            {/* Ngày sinh */}
                            <div>
                                <label className="block text-xs font-semibold text-[#1B2B4B] mb-1.5">
                                    Ngày sinh
                                </label>
                                <input
                                    type="date"
                                    name="birthday"
                                    value={formData.birthday}
                                    onChange={handleChange}
                                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm text-[#1B2B4B] focus:outline-none focus:border-red-500 transition"
                                />
                            </div>
                        </div>

                        {/* Giới tính */}
                        <div className="mb-7">
                            <label className="block text-xs font-semibold text-[#1B2B4B] mb-2">
                                Giới tính
                            </label>
                            <div className="flex items-center gap-6">
                                {[
                                    { value: "male", label: "Nam" },
                                    { value: "female", label: "Nữ" },
                                    { value: "other", label: "Khác" },
                                ].map((option) => (
                                    <label
                                        key={option.value}
                                        className="flex items-center gap-2 text-sm text-[#1B2B4B] cursor-pointer"
                                    >
                                        <input
                                            type="radio"
                                            name="gender"
                                            value={option.value}
                                            checked={formData.gender === option.value}
                                            onChange={handleChange}
                                            className="accent-red-600 w-4 h-4"
                                        />
                                        <span>{option.label}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        {/* Nút hành động */}
                        <div className="flex items-center gap-3">
                            <button
                                type="submit"
                                className="px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl transition"
                            >
                                Cập nhật thông tin
                            </button>
                            <Link
                                to="/profile/password"
                                className="px-5 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-[#1B2B4B] text-sm font-semibold rounded-xl transition"
                            >
                                Đổi mật khẩu
                            </Link>
                        </div>
                    </form>
                </section>
            </div>
        </CustomerLayout>
    );
}
