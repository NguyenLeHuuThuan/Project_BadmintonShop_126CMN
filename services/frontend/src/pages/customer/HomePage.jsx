import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowRight,
    Award,
    Backpack,
    ChevronRight,
    Feather,
    Footprints,
    Globe,
    ShieldCheck,
    SlidersHorizontal,
    Sparkles,
    Swords,
    Wrench,
} from "lucide-react";
import CustomerLayout from "../../layouts/Customer/CustomerLayout";
import ProductCard from "../../components/common/Customer/CustomerProductCard";
import Pagination from "../../components/common/Customer/CustomerProductPagination";
import {
    HOME_MOCK_BRANDS,
    HOME_MOCK_CATEGORIES,
    HOME_MOCK_PRODUCTS,
} from "../../api/Customer/HomeMockData";

const CATEGORY_ICONS = {
    "vot-cau-long": Swords,
    "giay-cau-long": Footprints,
    "qua-cau-long": Feather,
    "bao-vot-balo": Backpack,
    "phu-kien-cau-long": Wrench,
};

const ITEMS_PER_PAGE = 4;

export default function HomePage() {
    const [currentPage, setCurrentPage] = useState(1);

    // Chỉ hiển thị danh mục, thương hiệu và sản phẩm đang active (dựa trên cột `is_active` và `status` trong DB)
    const activeCategories = HOME_MOCK_CATEGORIES.filter((c) => c.is_active === 1);
    const activeBrands = HOME_MOCK_BRANDS.filter((b) => b.is_active === 1);
    const activeProducts = HOME_MOCK_PRODUCTS.filter((p) => p.status === "active");
    const featuredProducts = activeProducts.filter((p) => p.is_featured === 1);

    const totalPages = Math.max(1, Math.ceil(activeProducts.length / ITEMS_PER_PAGE));
    const paginatedProducts = activeProducts.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    const handlePageChange = (page) => {
        if (page >= 1 && page <= totalPages) {
            setCurrentPage(page);
        }
    };

    return (
        <CustomerLayout>
            <div className="space-y-12">
                {/* 1. Banner / Hero Section (nội dung giới thiệu tĩnh vì DB không có bảng banners) */}
                <section className="relative overflow-hidden rounded-2xl bg-[#1B2B4B] text-white border border-gray-200">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center p-6 sm:p-10 lg:p-12">
                        <div className="lg:col-span-7 space-y-5">
                            <span className="inline-flex items-center gap-2 bg-white/10 text-white text-xs font-semibold px-3.5 py-1.5 rounded-full border border-white/15">
                                <ShieldCheck className="w-4 h-4 text-red-400" />
                                Cửa hàng dụng cụ cầu lông chính hãng
                            </span>

                            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight tracking-tight">
                                Nâng tầm trận đấu cùng{" "}
                                <span className="text-red-500">BadmintonShop</span>
                            </h1>

                            <p className="text-sm sm:text-base text-gray-300 leading-relaxed max-w-2xl">
                                Hệ thống cung cấp vợt cầu lông, giày thi đấu, quả cầu lông, bao vợt
                                và phụ kiện chính hãng từ Yonex, Victor, Li-Ning, Mizuno dành cho
                                người chơi phong trào và chuyên nghiệp.
                            </p>

                            <div className="flex flex-wrap items-center gap-3 pt-2">
                                <Link
                                    to="/products"
                                    className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-6 py-3 rounded-xl transition"
                                >
                                    <span>Khám phá sản phẩm</span>
                                    <ArrowRight className="w-4 h-4" />
                                </Link>

                                <Link
                                    to="/products?category=racket"
                                    className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/15 text-white text-sm font-medium px-6 py-3 rounded-xl border border-white/20 transition"
                                >
                                    <SlidersHorizontal className="w-4 h-4" />
                                    <span>Xem dòng vợt cầu lông</span>
                                </Link>
                            </div>
                        </div>

                        <div className="lg:col-span-5">
                            <div className="relative bg-white/5 border border-white/15 rounded-2xl p-4 sm:p-5">
                                <img
                                    src="https://placehold.co/640x440/0f172a/f8fafc?text=BadmintonShop+Pro+Gear"
                                    alt="Dụng cụ cầu lông chính hãng BadmintonShop"
                                    className="w-full h-56 sm:h-64 object-cover rounded-xl"
                                />
                                <div className="grid grid-cols-3 gap-3 mt-4 text-center">
                                    <div className="bg-white/10 rounded-xl p-3">
                                        <p className="text-lg font-bold text-white">
                                            {activeCategories.length}
                                        </p>
                                        <p className="text-xs text-gray-300">Danh mục</p>
                                    </div>
                                    <div className="bg-white/10 rounded-xl p-3">
                                        <p className="text-lg font-bold text-white">
                                            {activeBrands.length}
                                        </p>
                                        <p className="text-xs text-gray-300">Thương hiệu</p>
                                    </div>
                                    <div className="bg-white/10 rounded-xl p-3">
                                        <p className="text-lg font-bold text-white">
                                            {activeProducts.length}
                                        </p>
                                        <p className="text-xs text-gray-300">Sản phẩm mẫu</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 2. Danh mục sản phẩm (bảng `categories`) */}
                <section>
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                        <div>
                            <h2 className="text-2xl font-bold text-[#1B2B4B]">
                                Danh mục sản phẩm
                            </h2>
                            <p className="text-sm text-gray-500 mt-1">
                                Chọn nhanh theo nhóm dụng cụ cầu lông bạn đang tìm kiếm
                            </p>
                        </div>
                        <Link
                            to="/products"
                            className="inline-flex items-center gap-1 text-sm font-semibold text-red-600 hover:text-red-700 transition"
                        >
                            <span>Xem tất cả</span>
                            <ChevronRight className="w-4 h-4" />
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        {activeCategories.map((category) => {
                            const IconComponent = CATEGORY_ICONS[category.slug] || Sparkles;
                            return (
                                <Link
                                    key={category.id}
                                    to={`/products?category=${category.filter_key}`}
                                    className="group bg-white border border-gray-200 rounded-2xl p-5 flex flex-col justify-between hover:border-[#1B2B4B] hover:shadow-md transition"
                                >
                                    <div>
                                        <div className="w-11 h-11 rounded-xl bg-gray-100 group-hover:bg-[#1B2B4B] text-[#1B2B4B] group-hover:text-white flex items-center justify-center mb-4 transition">
                                            <IconComponent className="w-5 h-5" />
                                        </div>
                                        <h3 className="font-bold text-[#1B2B4B] text-base mb-1.5 group-hover:text-red-600 transition">
                                            {category.name}
                                        </h3>
                                        <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">
                                            {category.description}
                                        </p>
                                    </div>

                                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs font-semibold text-[#1B2B4B]">
                                        <span>Xem sản phẩm</span>
                                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition" />
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                </section>

                {/* 3. Sản phẩm nổi bật (dựa trên cột `products.is_featured = 1` trong DB) */}
                {featuredProducts.length > 0 && (
                    <section>
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                            <div>
                                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-red-600 mb-1">
                                    <Award className="w-4 h-4" />
                                    <span>Sản phẩm nổi bật</span>
                                </div>
                                <h2 className="text-2xl font-bold text-[#1B2B4B]">
                                    Lựa chọn hàng đầu tại BadmintonShop
                                </h2>
                            </div>

                            <Link
                                to="/products"
                                className="inline-flex items-center gap-1 text-sm font-semibold text-red-600 hover:text-red-700 transition"
                            >
                                <span>Xem tất cả sản phẩm</span>
                                <ChevronRight className="w-4 h-4" />
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {featuredProducts.slice(0, 4).map((product) => (
                                <ProductCard key={product.id} product={product} />
                            ))}
                        </div>
                    </section>
                )}

                {/* 4. Thương hiệu chính hãng (bảng `brands`: name, country, description) */}
                <section className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                        <div>
                            <h2 className="text-2xl font-bold text-[#1B2B4B]">
                                Thương hiệu chính hãng
                            </h2>
                            <p className="text-sm text-gray-500 mt-1">
                                Các thương hiệu cầu lông uy tín đang phân phối tại cửa hàng
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {activeBrands.map((brand) => (
                            <Link
                                key={brand.id}
                                to={`/products?brand=${brand.slug}`}
                                className="group border border-gray-200 rounded-2xl p-5 bg-[#F8FAFC] hover:bg-white hover:border-[#1B2B4B] hover:shadow-sm transition flex flex-col justify-between"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        <span className="text-lg font-bold text-[#1B2B4B] group-hover:text-red-600 transition">
                                            {brand.name}
                                        </span>
                                        {brand.country && (
                                            <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-600 bg-white border border-gray-200 px-2.5 py-1 rounded-full">
                                                <Globe className="w-3 h-3 text-gray-400" />
                                                {brand.country}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-gray-600 leading-relaxed">
                                        {brand.description}
                                    </p>
                                </div>

                                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1B2B4B] group-hover:text-red-600 transition">
                                    Khám phá {brand.name}
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </span>
                            </Link>
                        ))}
                    </div>
                </section>

                {/* 5. Sản phẩm đang bán (bảng `products` với status = 'active' + phân trang) */}
                <section>
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                        <div>
                            <h2 className="text-2xl font-bold text-[#1B2B4B]">
                                Tất cả sản phẩm đang bán
                            </h2>
                            <p className="text-sm text-gray-500 mt-1">
                                Hiển thị {paginatedProducts.length} / {activeProducts.length} sản phẩm
                                đang có sẵn tại cửa hàng
                            </p>
                        </div>

                        <Link
                            to="/products"
                            className="inline-flex items-center justify-center gap-2 border border-gray-200 bg-white hover:bg-gray-50 text-[#1B2B4B] text-sm font-medium px-4 py-2 rounded-xl transition"
                        >
                            <span>Mở bộ lọc nâng cao</span>
                            <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        {paginatedProducts.map((product) => (
                            <ProductCard key={product.id} product={product} />
                        ))}
                    </div>

                    {totalPages > 1 && (
                        <Pagination
                            currentPage={currentPage}
                            totalPages={totalPages}
                            onPageChange={handlePageChange}
                        />
                    )}
                </section>
            </div>
        </CustomerLayout>
    );
}
