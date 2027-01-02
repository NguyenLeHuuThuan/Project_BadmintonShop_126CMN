import React, { useEffect, useState } from "react";
import { Search, Heart, ShoppingCart, User } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { readAuthSession } from "../../../api/authApi";
import { cartApi } from "../../../api/Customer/accountApi";

const ACCOUNT_PATHS = {
    seller: "/seller/finance?view=profile",
    admin: "/admin/profile",
    customer: "/profile",
};

const NAV_LINKS = [
    { label: "Trang chủ", to: "/", exact: true },
    { label: "Sản phẩm", to: "/products", exact: true },
    { label: "Vợt cầu lông", to: "/products?category=racket" },
    { label: "Giày cầu lông", to: "/products?category=shoes" },
    { label: "Quả cầu lông", to: "/products?category=shuttlecock" },
    { label: "Bao vợt & Balo", to: "/products?category=bag" },
    { label: "Phụ kiện", to: "/products?category=accessory" },
];

export default function Header({ account, cartQuantity }) {
    const location = useLocation();
    const navigate = useNavigate();
    const [sessionUser, setSessionUser] = useState(null);
    const [cartCount, setCartCount] = useState(null);
    const [searchKeyword, setSearchKeyword] = useState(() => {
        return new URLSearchParams(location.search).get("search") || "";
    });

    // Đồng bộ ô tìm kiếm khi URL ?search=... thay đổi từ trang Sản phẩm
    useEffect(() => {
        const currentSearch = new URLSearchParams(location.search).get("search") || "";
        setSearchKeyword(currentSearch);
    }, [location.search]);

    // Xử lý khi người dùng nhấn Tìm hoặc Enter trên thanh tìm kiếm
    const handleSearchSubmit = (e) => {
        e.preventDefault();
        const params = new URLSearchParams(location.pathname === "/products" ? location.search : "");
        const trimmed = searchKeyword.trim();
        if (trimmed) {
            params.set("search", trimmed);
        } else {
            params.delete("search");
        }
        params.delete("page");
        const queryString = params.toString();
        navigate(queryString ? `/products?${queryString}` : "/products");
    };
    useEffect(() => {
        if (account !== undefined) return;
        let active = true;
        readAuthSession().then(session => { if (active) setSessionUser(session.user); })
            .catch(() => { if (active) setSessionUser(null); });
        return () => { active = false; };
    }, [account, location.pathname]);
    const user = account === undefined ? sessionUser : account;
    const accountPath = user ? (ACCOUNT_PATHS[user.role] ?? "/profile") : "/login";
    useEffect(() => {
        if (cartQuantity !== undefined || user?.role !== "customer") return;
        const controller = new AbortController();
        cartApi.list(controller.signal).then(items => {
            if (!controller.signal.aborted) setCartCount(items.reduce((sum, item) => sum + item.quantity, 0));
        }).catch(() => {
            if (!controller.signal.aborted) setCartCount(null);
        });
        return () => controller.abort();
    }, [user?.id, user?.role, cartQuantity, location.pathname]);
    useEffect(() => {
        const handleCartUpdated = (event) => {
            const nextQty = event?.detail?.totalQuantity;
            if (typeof nextQty === "number") {
                setCartCount(nextQty);
            }
        };
        window.addEventListener("cart:updated", handleCartUpdated);
        return () => window.removeEventListener("cart:updated", handleCartUpdated);
    }, []);
    const currentFullUrl = `${location.pathname}${location.search}`;

    const isNavActive = (item) => {
        if (item.exact) {
            return location.pathname === item.to && !location.search;
        }
        return currentFullUrl === item.to;
    };

    return (
        <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
            <div className="max-w-7xl mx-auto px-4 min-h-20 py-3 flex flex-wrap md:flex-nowrap items-center justify-between gap-4 md:gap-6">
                <Link to="/" className="flex items-center gap-2 shrink-0">
                    <div className="w-10 h-10 bg-red-600 rounded-xl flex items-center justify-center text-white font-bold text-xl">
                        B
                    </div>
                    <span className="text-xl font-bold text-[#1B2B4B]">
                        Badminton<span className="text-red-600">Shop</span>
                    </span>
                </Link>

                <div className="order-3 md:order-2 w-full md:flex-1 md:max-w-2xl">
                    <form
                        onSubmit={handleSearchSubmit}
                        className="relative flex items-center bg-gray-100 rounded-full p-1 pl-4 border border-gray-200"
                    >
                        <Search className="w-4 h-4 text-gray-400 mr-2 shrink-0" />
                        <input
                            type="text"
                            value={searchKeyword}
                            onChange={(e) => setSearchKeyword(e.target.value)}
                            placeholder="Tìm vợt Yonex, giày Victor, cầu lông..."
                            className="w-full bg-transparent text-sm text-gray-700 outline-none"
                        />
                        <button
                            type="submit"
                            className="bg-[#1B2B4B] hover:bg-[#142038] text-white text-sm font-medium px-5 sm:px-6 py-2 rounded-full transition shrink-0"
                        >
                            Tìm
                        </button>
                    </form>
                </div>

                <div className="order-2 md:order-3 flex items-center gap-2 sm:gap-4 shrink-0">
                    <button
                        type="button"
                        aria-label="Yêu thích"
                        className="relative p-2 text-gray-700 hover:text-red-600 transition"
                    >
                        <Heart className="w-6 h-6" />
                        <span className="absolute top-0 right-0 bg-red-600 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                            2
                        </span>
                    </button>

                    <Link
                        to="/cart"
                        aria-label="Giỏ hàng"
                        className={`relative p-2 transition ${location.pathname === "/cart"
                            ? "text-red-600"
                            : "text-gray-700 hover:text-[#1B2B4B]"
                            }`}
                    >
                        <ShoppingCart className="w-6 h-6" />
                        <span className="absolute top-0 right-0 bg-red-600 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                            {cartQuantity ?? (user?.role === "customer" ? cartCount ?? 0 : 0)}
                        </span>
                    </Link>

                    <Link
                        to={accountPath}
                        title={user ? `${user.name} · ${user.email}` : "Đăng nhập / Tài khoản"}
                        aria-label={user ? `Tài khoản của ${user.name}` : "Tài khoản"}
                        className="flex items-center gap-2 border border-gray-200 rounded-full px-3 sm:px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
                    >
                        <User className="w-4 h-4" />
                        <span className="hidden sm:inline">Tài khoản</span>
                    </Link>
                </div>
            </div>

            <nav className="max-w-7xl mx-auto px-4 border-t border-gray-100 overflow-x-auto">
                <ul className="flex items-center gap-6 sm:gap-8 text-sm font-medium whitespace-nowrap">
                    {NAV_LINKS.map((item) => {
                        const active = isNavActive(item);
                        return (
                            <li key={item.label}>
                                <Link
                                    to={item.to}
                                    className={`block py-3 border-b-2 transition ${active
                                        ? "border-red-600 text-red-600"
                                        : "border-transparent text-gray-700 hover:text-red-600"
                                        }`}
                                >
                                    {item.label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>
        </header>
    );
}
