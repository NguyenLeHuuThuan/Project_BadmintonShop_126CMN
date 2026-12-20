import React from "react";
import { Search, Heart, ShoppingCart, User } from "lucide-react";
import { Link } from "react-router-dom";

const NAV_LINKS = [
    { label: "Trang chủ", href: "/", active: false },
    { label: "Sản phẩm", href: "/products", active: true },
    { label: "Vợt cầu lông", href: "/products?category=racket", active: false },
    { label: "Giày cầu lông", href: "/products?category=shoes", active: false },
    { label: "Quần áo", href: "/products?category=clothing", active: false },
    { label: "Phụ kiện", href: "/products?category=accessory", active: false },
    { label: "Liên hệ", href: "/contact", active: false },
];

export default function Header() {
    return (
        <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
            <div className="max-w-7xl mx-auto px-4 h-20 flex items-center justify-between gap-6">
                <a href="/" className="flex items-center gap-2 shrink-0">
                    <div className="w-10 h-10 bg-red-600 rounded-xl flex items-center justify-center text-white font-bold text-xl">
                        B
                    </div>
                    <span className="text-xl font-bold text-[#1B2B4B]">
                        Badminton<span className="text-red-600">Shop</span>
                    </span>
                </a>

                <div className="flex-1 max-w-2xl">
                    <div className="relative flex items-center bg-gray-100 rounded-full p-1 pl-4 border border-gray-200">
                        <Search className="w-4 h-4 text-gray-400 mr-2 shrink-0" />
                        <input
                            type="text"
                            placeholder="Tìm vợt Yonex, giày Victor, cầu lông..."
                            className="w-full bg-transparent text-sm text-gray-700 outline-none"
                        />
                        <button
                            type="button"
                            className="bg-[#1B2B4B] hover:bg-[#142038] text-white text-sm font-medium px-6 py-2 rounded-full transition"
                        >
                            Tìm
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                    <button type="button" className="relative p-2 text-gray-700 hover:text-red-600">
                        <Heart className="w-6 h-6" />
                        <span className="absolute top-0 right-0 bg-red-600 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                            2
                        </span>
                    </button>

                    <button type="button" className="relative p-2 text-gray-700 hover:text-[#1B2B4B]">
                        <ShoppingCart className="w-6 h-6" />
                        <span className="absolute top-0 right-0 bg-red-600 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                            2
                        </span>
                    </button>

                    <Link
                        type="button"
                        className="flex items-center gap-2 border border-gray-200 rounded-full px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                        <User className="w-4 h-4" />
                        <span>Tài khoản</span>
                    </Link>
                </div>
            </div>

            <nav className="max-w-7xl mx-auto px-4 border-t border-gray-100">
                <ul className="flex items-center gap-8 text-sm font-medium">
                    {NAV_LINKS.map((item) => (
                        <li key={item.label}>
                            <a
                                href={item.href}
                                className={`block py-3 border-b-2 transition ${item.active
                                    ? "border-red-600 text-red-600"
                                    : "border-transparent text-gray-700 hover:text-red-600"
                                    }`}
                            >
                                {item.label}
                            </a>
                        </li>
                    ))}
                </ul>
            </nav>
        </header>
    );
}