import React from "react";
import CustomerLayout from "../../layouts/Customer/CustomerLayout";
import ProductCard from "../../components/common/Customer/CustomerProductCard";
import Pagination from "../../components/common/Customer/CustomerProductPagination";
import { MOCK_PRODUCTS, MOCK_CATEGORIES, MOCK_BRANDS } from "../../api/Customer/ProductApi";

// Sidebar bộ lọc đặt nội bộ trong trang Sản phẩm để không làm rác thư mục components/
function ProductSidebar() {
    return (
        <aside className="bg-white border border-gray-200 rounded-2xl p-6 h-fit">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <h2 className="font-bold text-[#1B2B4B] text-base">Bộ lọc sản phẩm</h2>
                <button type="button" className="text-xs font-medium text-red-600 hover:underline">
                    Đặt lại
                </button>
            </div>

            <div className="py-5 border-b border-gray-100">
                <h3 className="font-semibold text-sm text-[#1B2B4B] mb-3">Danh mục</h3>
                <div className="space-y-2.5">
                    {MOCK_CATEGORIES.map((cat, index) => (
                        <label key={cat.id} className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                            <input
                                type="radio"
                                name="category"
                                defaultChecked={index === 0}
                                className="accent-red-600 w-4 h-4"
                            />
                            <span>{cat.label}</span>
                        </label>
                    ))}
                </div>
            </div>

            <div className="py-5 border-b border-gray-100">
                <h3 className="font-semibold text-sm text-[#1B2B4B] mb-3">Thương hiệu</h3>
                <div className="space-y-2.5">
                    {MOCK_BRANDS.map((brand) => (
                        <label key={brand} className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                            <input type="radio" name="brand" className="accent-red-600 w-4 h-4" />
                            <span>{brand}</span>
                        </label>
                    ))}
                </div>
            </div>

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

            <div className="pt-5">
                <h3 className="font-semibold text-sm text-[#1B2B4B] mb-3">Đánh giá & Kho</h3>
                <div className="space-y-2.5">
                    <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                        <input type="radio" name="rating" className="accent-red-600 w-4 h-4" />
                        <span>Từ 4.8 sao trở lên</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                        <input type="checkbox" defaultChecked className="accent-red-600 w-4 h-4 rounded" />
                        <span>Chỉ hiện sản phẩm còn hàng</span>
                    </label>
                </div>
            </div>
        </aside>
    );
}

export default function ProductsPage() {
    // TODO: Khi nối API Laravel, dùng useState + useEffect gọi productApi.getProducts()
    const products = MOCK_PRODUCTS;
    const totalProducts = 8;

    return (
        <CustomerLayout>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
                <div>
                    <p className="text-xs text-gray-500 mb-1">Trang chủ / Sản phẩm cầu lông</p>
                    <h1 className="text-3xl font-bold text-[#1B2B4B]">Danh sách sản phẩm</h1>
                </div>
                <p className="text-sm text-gray-500">Hiển thị {totalProducts} sản phẩm</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-1">
                    <ProductSidebar />
                </div>

                <div className="lg:col-span-3">
                    <div className="bg-white border border-gray-200 rounded-2xl px-5 py-3 mb-6 flex items-center justify-between">
                        <span className="text-sm text-gray-500">Sắp xếp theo:</span>
                        <select className="border border-gray-200 rounded-xl px-4 py-2 text-sm font-medium text-[#1B2B4B] outline-none bg-white">
                            <option value="best-seller">Bán chạy nhất</option>
                            <option value="price-asc">Giá: Thấp đến cao</option>
                            <option value="price-desc">Giá: Cao đến thấp</option>
                            <option value="newest">Mới nhất</option>
                        </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {products.map((product) => (
                            <ProductCard key={product.id} product={product} />
                        ))}
                    </div>

                    <Pagination currentPage={1} totalPages={2} />
                </div>
            </div>
        </CustomerLayout>
    );
}