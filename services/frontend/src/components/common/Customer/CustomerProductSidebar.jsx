import React from "react";
import { MOCK_CATEGORIES as CATEGORIES, MOCK_BRANDS as BRANDS } from "../../../api/Customer/ProductApi";

export default function ProductSidebar() {
    return (
        <aside className="bg-white border border-gray-200 rounded-2xl p-6 h-fit">
            {/* Tiêu đề & nút Đặt lại */}
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <h2 className="font-bold text-[#1B2B4B] text-base">Bộ lọc sản phẩm</h2>
                <button
                    type="button"
                    className="text-xs font-medium text-red-600 hover:underline"
                >
                    Đặt lại
                </button>
            </div>

            {/* Nhóm 1: Danh mục */}
            <div className="py-5 border-b border-gray-100">
                <h3 className="font-semibold text-sm text-[#1B2B4B] mb-3">Danh mục</h3>
                <div className="space-y-2.5">
                    {CATEGORIES.map((cat, index) => (
                        <label
                            key={cat.id}
                            className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer"
                        >
                            <input
                                type="radio"
                                name="category"
                                defaultChecked={index === 0} // Mặc định chọn "Tất cả sản phẩm"
                                className="accent-red-600 w-4 h-4"
                            />
                            <span>{cat.label}</span>
                        </label>
                    ))}
                </div>
            </div>

            {/* Nhóm 2: Thương hiệu */}
            <div className="py-5 border-b border-gray-100">
                <h3 className="font-semibold text-sm text-[#1B2B4B] mb-3">Thương hiệu</h3>
                <div className="space-y-2.5">
                    {BRANDS.map((brand) => (
                        <label
                            key={brand}
                            className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer"
                        >
                            <input
                                type="radio"
                                name="brand"
                                className="accent-red-600 w-4 h-4"
                            />
                            <span>{brand}</span>
                        </label>
                    ))}
                </div>
            </div>

            {/* Nhóm 3: Khoảng giá */}
            <div className="py-5 border-b border-gray-100">
                <h3 className="font-semibold text-sm text-[#1B2B4B] mb-3">Khoảng giá</h3>
                <select className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-700 outline-none bg-white">
                    <option value="all">Tất cả mức giá</option>
                    <option value="under-500">Dưới 500.000 VNĐ</option>
                    <option value="500-2000">500.000 - 2.000.000 VNĐ</option>
                    <option value="2000-4000">2.000.000 - 4.000.000 VNĐ</option>
                    <option value="over-4000">Trên 4.000.000 VNĐ</option>
                </select>
            </div>

            {/* Nhóm 4: Đánh giá & Kho */}
            <div className="pt-5">
                <h3 className="font-semibold text-sm text-[#1B2B4B] mb-3">
                    Đánh giá & Kho
                </h3>
                <div className="space-y-2.5">
                    <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                        <input type="radio" name="rating" className="accent-red-600 w-4 h-4" />
                        <span>Từ 4.8 sao trở lên</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                        <input
                            type="checkbox"
                            defaultChecked
                            className="accent-red-600 w-4 h-4 rounded"
                        />
                        <span>Chỉ hiện sản phẩm còn hàng</span>
                    </label>
                </div>
            </div>
        </aside>
    );
}