import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    AlertCircle,
    ArrowRight,
    Award,
    Backpack,
    ChevronRight,
    Feather,
    Footprints,
    Globe,
    RefreshCw,
    ShieldCheck,
    SlidersHorizontal,
    Sparkles,
    Swords,
    Wrench,
} from "lucide-react";
import CustomerLayout from "../../layouts/Customer/CustomerLayout";
import ProductCard from "../../components/common/Customer/CustomerProductCard";
import Pagination from "../../components/common/Customer/CustomerProductPagination";
import homeApi, { getCategoryFilterKey } from "../../api/Customer/HomeApi";

const CATEGORY_ICONS = {
    "vot-cau-long": Swords,
    "giay-cau-long": Footprints,
    "qua-cau-long": Feather,
    "bao-vot-balo": Backpack,
    "phu-kien-cau-long": Wrench,
};

const ITEMS_PER_PAGE = 4;
const FEATURED_LIMIT = 4;

export default function HomePage() {
    const [summary, setSummary] = useState({
        categoriesCount: 0,
        brandsCount: 0,
        productsCount: 0,
    });
    const [categories, setCategories] = useState([]);
    const [brands, setBrands] = useState([]);
    const [featuredProducts, setFeaturedProducts] = useState([]);
    const [paginatedProducts, setPaginatedProducts] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalProducts, setTotalProducts] = useState(0);

    const [loading, setLoading] = useState(true);
    const [productsLoading, setProductsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [productsError, setProductsError] = useState(null);
    const [retryPage, setRetryPage] = useState(1);

    const loadHomeOverview = useCallback(async () => {
        setLoading(true);
        setError(null);
        setProductsError(null);

        try {
            const data = await homeApi.getHomeOverview({
                featuredLimit: FEATURED_LIMIT,
                perPage: ITEMS_PER_PAGE,
            });

            setSummary(data.summary);
            setCategories(data.categories);
            setBrands(data.brands);
            setFeaturedProducts(data.featuredProducts);
            setPaginatedProducts(data.products.items);
            setCurrentPage(data.products.pagination.currentPage);
            setTotalPages(data.products.pagination.lastPage);
            setTotalProducts(data.products.pagination.total);
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                    err?.message ||
                    "Không thể kết nối máy chủ để tải dữ liệu trang chủ."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadHomeOverview();
    }, [loadHomeOverview]);

    const handlePageChange = async (page, force = false) => {
        if (page < 1 || page > totalPages || (!force && page === currentPage)) return;

        setProductsLoading(true);
        setProductsError(null);
        setRetryPage(page);

        try {
            const data = await homeApi.getActiveProducts({
                page,
                perPage: ITEMS_PER_PAGE,
            });
            setPaginatedProducts(data.items);
            setCurrentPage(data.pagination.currentPage);
            setTotalPages(data.pagination.lastPage);
            setTotalProducts(data.pagination.total);
        } catch (err) {
            setProductsError(
                err?.response?.data?.message ||
                    err?.message ||
                    "Không thể tải trang sản phẩm tiếp theo."
            );
        } finally {
            setProductsLoading(false);
        }
    };

    return (
        <CustomerLayout>
            <div className="space-y-12">
                {/* 1. Banner / Hero Section (nội dung giới thiệu tĩnh; 3 chỉ số lấy từ MySQL) */}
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
                                            {loading ? "—" : summary.categoriesCount}
                                        </p>
                                        <p className="text-xs text-gray-300">Danh mục</p>
                                    </div>
                                    <div className="bg-white/10 rounded-xl p-3">
                                        <p className="text-lg font-bold text-white">
                                            {loading ? "—" : summary.brandsCount}
                                        </p>
                                        <p className="text-xs text-gray-300">Thương hiệu</p>
                                    </div>
                                    <div className="bg-white/10 rounded-xl p-3">
                                        <p className="text-lg font-bold text-white">
                                            {loading ? "—" : summary.productsCount}
                                        </p>
                                        <p className="text-xs text-gray-300">Sản phẩm</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Thông báo lỗi tổng nếu API không kết nối được */}
                {error && !loading && (
                    <section className="bg-white border border-red-200 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                            <div>
                                <h2 className="font-bold text-[#1B2B4B] text-base">
                                    Không thể tải dữ liệu trang chủ
                                </h2>
                                <p className="text-sm text-gray-600 mt-0.5">{error}</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={loadHomeOverview}
                            className="inline-flex items-center gap-2 bg-[#1B2B4B] hover:bg-[#142038] text-white text-sm font-medium px-4 py-2 rounded-xl transition shrink-0"
                        >
                            <RefreshCw className="w-4 h-4" />
                            <span>Thử lại</span>
                        </button>
                    </section>
                )}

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

                    {loading ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                            {Array.from({ length: 5 }).map((_, index) => (
                                <div
                                    key={index}
                                    className="bg-white border border-gray-200 rounded-2xl p-5 h-44 animate-pulse"
                                >
                                    <div className="w-11 h-11 rounded-xl bg-gray-200 mb-4" />
                                    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
                                    <div className="h-3 bg-gray-100 rounded w-full mb-1.5" />
                                    <div className="h-3 bg-gray-100 rounded w-2/3" />
                                </div>
                            ))}
                        </div>
                    ) : categories.length === 0 ? (
                        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
                            Hiện chưa có danh mục sản phẩm nào đang hoạt động.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                            {categories.map((category) => {
                                const IconComponent =
                                    CATEGORY_ICONS[category.slug] || Sparkles;
                                return (
                                    <Link
                                        key={category.id}
                                        to={`/products?category=${getCategoryFilterKey(category.slug)}`}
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
                    )}
                </section>

                {/* 3. Sản phẩm nổi bật (dựa trên cột `products.is_featured = 1` trong DB) */}
                {(loading || featuredProducts.length > 0) && (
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

                        {loading ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                {Array.from({ length: FEATURED_LIMIT }).map((_, index) => (
                                    <div
                                        key={index}
                                        className="bg-white border border-gray-200 rounded-2xl overflow-hidden animate-pulse"
                                    >
                                        <div className="h-48 bg-gray-200" />
                                        <div className="p-4 space-y-3">
                                            <div className="h-3 bg-gray-200 rounded w-1/3" />
                                            <div className="h-4 bg-gray-200 rounded w-5/6" />
                                            <div className="h-4 bg-gray-200 rounded w-1/2" />
                                            <div className="h-10 bg-gray-200 rounded-xl" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                {featuredProducts.map((product) => (
                                    <ProductCard key={product.id} product={product} />
                                ))}
                            </div>
                        )}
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

                    {loading ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {Array.from({ length: 4 }).map((_, index) => (
                                <div
                                    key={index}
                                    className="border border-gray-200 rounded-2xl p-5 bg-[#F8FAFC] h-36 animate-pulse"
                                >
                                    <div className="h-5 bg-gray-200 rounded w-1/2 mb-3" />
                                    <div className="h-3 bg-gray-200 rounded w-full mb-1.5" />
                                    <div className="h-3 bg-gray-200 rounded w-3/4" />
                                </div>
                            ))}
                        </div>
                    ) : brands.length === 0 ? (
                        <div className="text-center py-6 text-sm text-gray-500">
                            Hiện chưa có thương hiệu nào đang hiển thị.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {brands.map((brand) => (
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
                    )}
                </section>

                {/* 5. Sản phẩm đang bán (bảng `products` với status = 'active' + phân trang) */}
                <section>
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                        <div>
                            <h2 className="text-2xl font-bold text-[#1B2B4B]">
                                Tất cả sản phẩm đang bán
                            </h2>
                            <p className="text-sm text-gray-500 mt-1">
                                {loading
                                    ? "Đang tải danh sách sản phẩm..."
                                    : `Hiển thị ${paginatedProducts.length} / ${totalProducts} sản phẩm đang có sẵn tại cửa hàng`}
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

                    {productsError && (
                        <div className="mb-4 bg-white border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-sm text-red-600">
                            <span>{productsError}</span>
                            <button
                                type="button"
                                onClick={() => handlePageChange(retryPage, true)}
                                className="text-xs font-semibold text-[#1B2B4B] hover:underline shrink-0"
                            >
                                Thử lại
                            </button>
                        </div>
                    )}

                    {loading || productsLoading ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {Array.from({ length: ITEMS_PER_PAGE }).map((_, index) => (
                                <div
                                    key={index}
                                    className="bg-white border border-gray-200 rounded-2xl overflow-hidden animate-pulse"
                                >
                                    <div className="h-48 bg-gray-200" />
                                    <div className="p-4 space-y-3">
                                        <div className="h-3 bg-gray-200 rounded w-1/3" />
                                        <div className="h-4 bg-gray-200 rounded w-5/6" />
                                        <div className="h-4 bg-gray-200 rounded w-1/2" />
                                        <div className="h-10 bg-gray-200 rounded-xl" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : paginatedProducts.length === 0 ? (
                        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-sm text-gray-500">
                            Hiện chưa có sản phẩm nào đang mở bán.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {paginatedProducts.map((product) => (
                                <ProductCard key={product.id} product={product} />
                            ))}
                        </div>
                    )}

                    {!loading && totalPages > 1 && (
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
