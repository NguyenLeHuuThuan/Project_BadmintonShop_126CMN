import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, X } from "lucide-react";
import CustomerLayout from "../../layouts/Customer/CustomerLayout";
import ProductCard from "../../components/common/Customer/CustomerProductCard";
import Pagination from "../../components/common/Customer/CustomerProductPagination";
import productApi, { MOCK_CATEGORIES, MOCK_BRANDS } from "../../api/Customer/ProductApi";

// Ánh xạ alias danh mục ngắn trên Header về slug trong DB để đồng bộ nút radio đang chọn
const CATEGORY_ALIAS_TO_SLUG = {
    racket: "vot-cau-long",
    shoes: "giay-cau-long",
    shuttlecock: "qua-cau-long",
    bag: "bao-vot-balo",
    accessory: "phu-kien-cau-long",
};

/**
 * Hiển thị sidebar bộ lọc sản phẩm (danh mục, thương hiệu, khoảng giá, đánh giá và tình trạng kho).
 */
function ProductSidebar({
    categories,
    brands,
    filters,
    onFilterChange,
    onReset,
}) {
    const normalizedCategory = CATEGORY_ALIAS_TO_SLUG[filters.category] || filters.category || "all";

    return (
        <aside className="bg-white border border-gray-200 rounded-2xl p-6 h-fit">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <h2 className="font-bold text-[#1B2B4B] text-base">Bộ lọc sản phẩm</h2>
                <button
                    type="button"
                    onClick={onReset}
                    className="text-xs font-medium text-red-600 hover:underline"
                >
                    Đặt lại
                </button>
            </div>

            {/* Lọc theo danh mục */}
            <div className="py-5 border-b border-gray-100">
                <h3 className="font-semibold text-sm text-[#1B2B4B] mb-3">Danh mục</h3>
                <div className="space-y-2.5">
                    <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                        <input
                            type="radio"
                            name="category"
                            checked={normalizedCategory === "all"}
                            onChange={() => onFilterChange("category", "all")}
                            className="accent-red-600 w-4 h-4"
                        />
                        <span>Tất cả sản phẩm</span>
                    </label>
                    {categories
                        .filter((cat) => cat.slug !== "all")
                        .map((cat) => {
                            const value = cat.slug || String(cat.id);
                            return (
                                <label key={cat.id} className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                                    <input
                                        type="radio"
                                        name="category"
                                        checked={normalizedCategory === value}
                                        onChange={() => onFilterChange("category", value)}
                                        className="accent-red-600 w-4 h-4"
                                    />
                                    <span>{cat.name || cat.label}</span>
                                </label>
                            );
                        })}
                </div>
            </div>

            {/* Lọc theo thương hiệu */}
            <div className="py-5 border-b border-gray-100">
                <h3 className="font-semibold text-sm text-[#1B2B4B] mb-3">Thương hiệu</h3>
                <div className="space-y-2.5">
                    <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                        <input
                            type="radio"
                            name="brand"
                            checked={!filters.brand || filters.brand === "all"}
                            onChange={() => onFilterChange("brand", "all")}
                            className="accent-red-600 w-4 h-4"
                        />
                        <span>Tất cả thương hiệu</span>
                    </label>
                    {brands.map((brand) => {
                        const value = brand.slug || brand.name;
                        const label = brand.name || brand;
                        return (
                            <label key={brand.id || label} className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                                <input
                                    type="radio"
                                    name="brand"
                                    checked={filters.brand?.toLowerCase() === String(value).toLowerCase()}
                                    onChange={() => onFilterChange("brand", value)}
                                    className="accent-red-600 w-4 h-4"
                                />
                                <span>{label}</span>
                            </label>
                        );
                    })}
                </div>
            </div>

            {/* Lọc theo khoảng giá */}
            <div className="py-5 border-b border-gray-100">
                <h3 className="font-semibold text-sm text-[#1B2B4B] mb-3">Khoảng giá</h3>
                <select
                    value={filters.price_range}
                    onChange={(e) => onFilterChange("price_range", e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-700 outline-none bg-white"
                >
                    <option value="all">Tất cả mức giá</option>
                    <option value="under-500">Dưới 500.000 VNĐ</option>
                    <option value="500-2000">500.000 - 2.000.000 VNĐ</option>
                    <option value="2000-4000">2.000.000 - 4.000.000 VNĐ</option>
                    <option value="over-4000">Trên 4.000.000 VNĐ</option>
                </select>
            </div>

            {/* Lọc theo đánh giá & tồn kho */}
            <div className="pt-5">
                <h3 className="font-semibold text-sm text-[#1B2B4B] mb-3">Đánh giá & Kho</h3>
                <div className="space-y-2.5">
                    <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                        <input
                            type="radio"
                            name="rating"
                            checked={filters.min_rating === "0"}
                            onChange={() => onFilterChange("min_rating", "0")}
                            className="accent-red-600 w-4 h-4"
                        />
                        <span>Tất cả đánh giá</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                        <input
                            type="radio"
                            name="rating"
                            checked={filters.min_rating === "4"}
                            onChange={() => onFilterChange("min_rating", "4")}
                            className="accent-red-600 w-4 h-4"
                        />
                        <span>Từ 4.0 sao trở lên</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                        <input
                            type="radio"
                            name="rating"
                            checked={filters.min_rating === "4.8"}
                            onChange={() => onFilterChange("min_rating", "4.8")}
                            className="accent-red-600 w-4 h-4"
                        />
                        <span>Từ 4.8 sao trở lên</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer pt-1">
                        <input
                            type="checkbox"
                            checked={filters.in_stock}
                            onChange={(e) => onFilterChange("in_stock", e.target.checked)}
                            className="accent-red-600 w-4 h-4 rounded"
                        />
                        <span>Chỉ hiện sản phẩm còn hàng</span>
                    </label>
                </div>
            </div>
        </aside>
    );
}

/**
 * Trang danh sách sản phẩm cho khách hàng: kết nối API Laravel để lọc, tìm kiếm, sắp xếp và phân trang.
 */
export default function ProductsPage() {
    const [searchParams, setSearchParams] = useSearchParams();

    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState(MOCK_CATEGORIES);
    const [brands, setBrands] = useState(MOCK_BRANDS);
    const [pagination, setPagination] = useState({ total: 0, current_page: 1, last_page: 1 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Đọc bộ lọc hiện tại trực tiếp từ URL query string
    const filters = useMemo(() => ({
        category: searchParams.get("category") || "all",
        brand: searchParams.get("brand") || "all",
        price_range: searchParams.get("price_range") || "all",
        min_rating: searchParams.get("min_rating") || "0",
        in_stock: searchParams.get("in_stock") === "1",
        sort: searchParams.get("sort") || "best-seller",
        search: searchParams.get("search") || "",
        page: Math.max(1, Number(searchParams.get("page") || 1)),
    }), [searchParams]);

    // Tải danh sách sản phẩm từ API mỗi khi bộ lọc hoặc trang thay đổi
    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError("");

        const params = {
            category: filters.category !== "all" ? filters.category : undefined,
            brand: filters.brand !== "all" ? filters.brand : undefined,
            price_range: filters.price_range !== "all" ? filters.price_range : undefined,
            min_rating: Number(filters.min_rating) > 0 ? filters.min_rating : undefined,
            in_stock: filters.in_stock ? 1 : undefined,
            sort: filters.sort,
            search: filters.search || undefined,
            page: filters.page,
            per_page: 9,
        };

        productApi
            .getProducts(params, controller.signal)
            .then((data) => {
                if (!data || controller.signal.aborted) return;
                setProducts(data.items || []);
                setPagination(data.pagination || { total: 0, current_page: 1, last_page: 1 });
                if (data.filters?.categories?.length) {
                    setCategories(data.filters.categories);
                }
                if (data.filters?.brands?.length) {
                    setBrands(data.filters.brands);
                }
            })
            .catch((err) => {
                if (err?.name === "CanceledError" || controller.signal.aborted) return;
                setError("Không thể tải danh sách sản phẩm. Vui lòng thử lại.");
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [filters]);

    // Cập nhật một tham số lọc trên URL và đưa trang về 1
    const handleFilterChange = (key, value) => {
        const next = new URLSearchParams(searchParams);
        const isDefault =
            value === "" ||
            value === "all" ||
            value === false ||
            value === "0";

        if (isDefault) {
            next.delete(key);
        } else if (typeof value === "boolean") {
            next.set(key, "1");
        } else {
            next.set(key, String(value));
        }
        next.delete("page");
        setSearchParams(next);
    };

    // Đặt lại toàn bộ bộ lọc về mặc định
    const handleResetFilters = () => {
        setSearchParams(new URLSearchParams());
    };

    // Chuyển trang phân trang
    const handlePageChange = (nextPage) => {
        const next = new URLSearchParams(searchParams);
        if (nextPage <= 1) {
            next.delete("page");
        } else {
            next.set("page", String(nextPage));
        }
        setSearchParams(next);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    return (
        <CustomerLayout>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
                <div>
                    <p className="text-xs text-gray-500 mb-1">Trang chủ / Sản phẩm cầu lông</p>
                    <h1 className="text-3xl font-bold text-[#1B2B4B]">Danh sách sản phẩm</h1>
                </div>
                <p className="text-sm text-gray-500">
                    Hiển thị {products.length} / {pagination.total} sản phẩm
                </p>
            </div>

            {filters.search && (
                <div className="mb-4 flex items-center gap-2 text-sm text-gray-700">
                    <Search className="w-4 h-4 text-gray-400" />
                    <span>
                        Kết quả tìm kiếm cho: <strong className="text-[#1B2B4B]">"{filters.search}"</strong>
                    </span>
                    <button
                        type="button"
                        onClick={() => handleFilterChange("search", "")}
                        className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline ml-2"
                    >
                        <X className="w-3.5 h-3.5" />
                        Xóa tìm kiếm
                    </button>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-1">
                    <ProductSidebar
                        categories={categories}
                        brands={brands}
                        filters={filters}
                        onFilterChange={handleFilterChange}
                        onReset={handleResetFilters}
                    />
                </div>

                <div className="lg:col-span-3">
                    <div className="bg-white border border-gray-200 rounded-2xl px-5 py-3 mb-6 flex items-center justify-between">
                        <span className="text-sm text-gray-500">Sắp xếp theo:</span>
                        <select
                            value={filters.sort}
                            onChange={(e) => handleFilterChange("sort", e.target.value)}
                            className="border border-gray-200 rounded-xl px-4 py-2 text-sm font-medium text-[#1B2B4B] outline-none bg-white"
                        >
                            <option value="best-seller">Nổi bật & Bán chạy</option>
                            <option value="price-asc">Giá: Thấp đến cao</option>
                            <option value="price-desc">Giá: Cao đến thấp</option>
                            <option value="newest">Mới nhất</option>
                            <option value="rating">Đánh giá cao nhất</option>
                        </select>
                    </div>

                    {loading ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {Array.from({ length: 6 }).map((_, index) => (
                                <div
                                    key={index}
                                    className="bg-white border border-gray-200 rounded-2xl h-80 animate-pulse"
                                />
                            ))}
                        </div>
                    ) : error ? (
                        <div className="bg-white border border-red-200 rounded-2xl p-8 text-center">
                            <p className="text-sm text-red-600 mb-3">{error}</p>
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="px-4 py-2 rounded-xl bg-[#1B2B4B] text-white text-sm font-medium"
                            >
                                Tải lại danh sách
                            </button>
                        </div>
                    ) : products.length === 0 ? (
                        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
                            <p className="text-base font-semibold text-[#1B2B4B] mb-1">
                                Không tìm thấy sản phẩm phù hợp
                            </p>
                            <p className="text-sm text-gray-500 mb-4">
                                Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm khác.
                            </p>
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition"
                            >
                                Xóa toàn bộ bộ lọc
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                {products.map((product) => (
                                    <ProductCard key={product.id} product={product} />
                                ))}
                            </div>

                            {pagination.last_page > 1 && (
                                <Pagination
                                    currentPage={pagination.current_page}
                                    totalPages={pagination.last_page}
                                    onPageChange={handlePageChange}
                                />
                            )}
                        </>
                    )}
                </div>
            </div>
        </CustomerLayout>
    );
}
