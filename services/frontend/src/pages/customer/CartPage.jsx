import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowLeft,
    ChevronRight,
    Info,
    Minus,
    Plus,
    RotateCcw,
    ShoppingBag,
    ShoppingCart,
    Trash2,
} from "lucide-react";
import CustomerLayout from "../../layouts/Customer/CustomerLayout";
import { formatPrice } from "../../utils/formatCurrency";
import { CART_MOCK_ITEMS } from "../../api/Customer/CartMockData";

export default function CartPage() {
    // Dữ liệu demo tách biệt khỏi database thật; hỗ trợ chuyển đổi trạng thái trống để kiểm tra UI
    const [cartItems, setCartItems] = useState(CART_MOCK_ITEMS);

    const getUnitPrice = (item) => {
        if (item.variant && item.variant.price > 0) {
            return item.variant.price;
        }
        return item.product.sale_price ?? item.product.base_price;
    };

    const getMaxStock = (item) => {
        if (item.variant && typeof item.variant.stock_quantity === "number") {
            return item.variant.stock_quantity;
        }
        return item.product.stock_quantity ?? 1;
    };

    const handleUpdateQuantity = (itemId, delta) => {
        setCartItems((prev) =>
            prev.map((item) => {
                if (item.id !== itemId) return item;
                const maxStock = getMaxStock(item);
                const nextQty = Math.min(maxStock, Math.max(1, item.quantity + delta));
                return { ...item, quantity: nextQty };
            })
        );
    };

    const handleRemoveItem = (itemId) => {
        setCartItems((prev) => prev.filter((item) => item.id !== itemId));
    };

    const handleClearCart = () => {
        setCartItems([]);
    };

    const handleRestoreDemo = () => {
        setCartItems(CART_MOCK_ITEMS);
    };

    // Tổng kết đơn hàng chỉ tính từ dữ liệu có cơ sở trong database (cart_items + product_variants/products)
    const totalQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = cartItems.reduce(
        (sum, item) => sum + getUnitPrice(item) * item.quantity,
        0
    );
    const totalAmount = subtotal;

    return (
        <CustomerLayout>
            {/* Breadcrumb đồng bộ với ProductDetailPage & ProductsPage */}
            <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
                <Link to="/" className="hover:text-[#1B2B4B] transition">
                    Trang chủ
                </Link>
                <ChevronRight className="w-4 h-4 text-gray-400" />
                <span className="text-[#1B2B4B] font-medium">Giỏ hàng</span>
            </div>

            {/* Tiêu đề trang + thanh chuyển trạng thái demo */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-[#1B2B4B]">
                        Giỏ hàng của bạn
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        {cartItems.length > 0
                            ? `Hiện có ${totalQuantity} sản phẩm (${cartItems.length} mặt hàng) trong giỏ`
                            : "Chưa có sản phẩm nào trong giỏ hàng"}
                    </p>
                </div>

                {/* Nút chuyển nhanh giữa trạng thái có sản phẩm / giỏ hàng trống cho chế độ DEMO */}
                <div className="flex items-center gap-2">
                    {cartItems.length > 0 ? (
                        <button
                            type="button"
                            onClick={handleClearCart}
                            className="inline-flex items-center gap-1.5 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-medium px-3.5 py-2 rounded-xl transition"
                        >
                            <Trash2 className="w-3.5 h-3.5 text-red-600" />
                            <span>Xem giỏ hàng trống</span>
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={handleRestoreDemo}
                            className="inline-flex items-center gap-1.5 border border-gray-200 bg-white hover:bg-gray-50 text-[#1B2B4B] text-xs font-medium px-3.5 py-2 rounded-xl transition"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Khôi phục dữ liệu mẫu</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Trạng thái giỏ hàng trống */}
            {cartItems.length === 0 ? (
                <section className="bg-white border border-gray-200 rounded-2xl py-16 px-6 text-center max-w-2xl mx-auto">
                    <div className="w-20 h-20 rounded-full bg-gray-100 text-[#1B2B4B] flex items-center justify-center mx-auto mb-6">
                        <ShoppingCart className="w-9 h-9" />
                    </div>
                    <h2 className="text-xl font-bold text-[#1B2B4B] mb-2">
                        Giỏ hàng của bạn đang trống
                    </h2>
                    <p className="text-sm text-gray-500 max-w-md mx-auto mb-8 leading-relaxed">
                        Bạn chưa thêm sản phẩm nào vào giỏ hàng. Hãy khám phá danh mục vợt cầu
                        lông, giày thi đấu, quả cầu và phụ kiện chính hãng tại BadmintonShop.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                        <Link
                            to="/products"
                            className="inline-flex items-center gap-2 bg-[#1B2B4B] hover:bg-[#142038] text-white text-sm font-semibold px-6 py-3 rounded-xl transition"
                        >
                            <ShoppingBag className="w-4 h-4" />
                            <span>Tiếp tục mua sắm</span>
                        </Link>
                    </div>
                </section>
            ) : (
                /* Bố cục 2 cột trên desktop, tự xuống dòng gọn gàng trên tablet/mobile */
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Danh sách sản phẩm trong giỏ */}
                    <section className="lg:col-span-8 space-y-4">
                        {/* Header bảng cho màn hình lớn */}
                        <div className="hidden md:grid md:grid-cols-12 gap-4 bg-white border border-gray-200 rounded-2xl px-6 py-3.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <div className="col-span-6">Sản phẩm</div>
                            <div className="col-span-2 text-right">Đơn giá</div>
                            <div className="col-span-2 text-center">Số lượng</div>
                            <div className="col-span-2 text-right">Thành tiền</div>
                        </div>

                        {cartItems.map((item) => {
                            const unitPrice = getUnitPrice(item);
                            const lineTotal = unitPrice * item.quantity;
                            const maxStock = getMaxStock(item);

                            return (
                                <article
                                    key={item.id}
                                    className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 hover:shadow-sm transition"
                                >
                                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                                        {/* Thông tin sản phẩm */}
                                        <div className="md:col-span-6 flex items-start gap-4">
                                            <Link
                                                to={`/products/${item.product_id}`}
                                                className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden shrink-0"
                                            >
                                                <img
                                                    src={item.product.thumbnail}
                                                    alt={item.product.name}
                                                    className="w-full h-full object-cover hover:scale-105 transition duration-300"
                                                />
                                            </Link>

                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center justify-between gap-2 mb-1">
                                                    <span className="text-xs font-semibold text-gray-500 uppercase">
                                                        {item.product.brand_name}
                                                    </span>
                                                    <span className="text-xs font-medium text-emerald-600">
                                                        Còn {maxStock} sản phẩm
                                                    </span>
                                                </div>

                                                <Link
                                                    to={`/products/${item.product_id}`}
                                                    className="font-bold text-[#1B2B4B] hover:text-red-600 text-sm sm:text-base line-clamp-2 transition"
                                                >
                                                    {item.product.name}
                                                </Link>

                                                {item.variant && (
                                                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                                                        <span className="bg-gray-100 text-gray-700 font-medium px-2.5 py-0.5 rounded-full">
                                                            Phân loại: {item.variant.variant_name}
                                                        </span>
                                                    </div>
                                                )}

                                                <div className="mt-2.5 flex items-center gap-4 text-xs">
                                                    <Link
                                                        to={`/products/${item.product_id}`}
                                                        className="text-[#1B2B4B] hover:text-red-600 font-medium transition"
                                                    >
                                                        Xem chi tiết
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveItem(item.id)}
                                                        className="inline-flex items-center gap-1 text-gray-500 hover:text-red-600 font-medium transition"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                        <span>Xóa</span>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Đơn giá */}
                                        <div className="md:col-span-2 flex md:block items-center justify-between border-t md:border-t-0 border-gray-100 pt-3 md:pt-0 md:text-right">
                                            <span className="text-xs text-gray-500 md:hidden">
                                                Đơn giá
                                            </span>
                                            <div>
                                                <p className="text-sm font-semibold text-[#1B2B4B]">
                                                    {formatPrice(unitPrice)}
                                                </p>
                                                {item.product.sale_price &&
                                                    item.product.base_price > unitPrice && (
                                                        <p className="text-xs text-gray-400 line-through">
                                                            {formatPrice(item.product.base_price)}
                                                        </p>
                                                    )}
                                            </div>
                                        </div>

                                        {/* Số lượng */}
                                        <div className="md:col-span-2 flex items-center justify-between md:justify-center">
                                            <span className="text-xs text-gray-500 md:hidden">
                                                Số lượng
                                            </span>
                                            <div className="inline-flex items-center border border-gray-200 rounded-xl bg-white overflow-hidden">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleUpdateQuantity(item.id, -1)
                                                    }
                                                    disabled={item.quantity <= 1}
                                                    aria-label="Giảm số lượng"
                                                    className="w-8 h-8 flex items-center justify-center text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                                                >
                                                    <Minus className="w-3.5 h-3.5" />
                                                </button>
                                                <span className="w-10 text-center text-sm font-semibold text-[#1B2B4B]">
                                                    {item.quantity}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleUpdateQuantity(item.id, 1)
                                                    }
                                                    disabled={item.quantity >= maxStock}
                                                    aria-label="Tăng số lượng"
                                                    className="w-8 h-8 flex items-center justify-center text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                                                >
                                                    <Plus className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Thành tiền */}
                                        <div className="md:col-span-2 flex md:block items-center justify-between border-t md:border-t-0 border-gray-100 pt-3 md:pt-0 md:text-right">
                                            <span className="text-xs text-gray-500 md:hidden">
                                                Thành tiền
                                            </span>
                                            <p className="text-base font-bold text-red-600">
                                                {formatPrice(lineTotal)}
                                            </p>
                                        </div>
                                    </div>
                                </article>
                            );
                        })}

                        <div className="pt-2">
                            <Link
                                to="/products"
                                className="inline-flex items-center gap-2 text-sm font-semibold text-[#1B2B4B] hover:text-red-600 transition"
                            >
                                <ArrowLeft className="w-4 h-4" />
                                <span>Tiếp tục mua sắm</span>
                            </Link>
                        </div>
                    </section>

                    {/* Khu vực tổng kết đơn hàng */}
                    <aside className="lg:col-span-4 bg-white border border-gray-200 rounded-2xl p-6 lg:sticky lg:top-28">
                        <h2 className="text-lg font-bold text-[#1B2B4B] pb-4 border-b border-gray-100">
                            Tổng kết đơn hàng
                        </h2>

                        <dl className="space-y-3.5 py-5 border-b border-gray-100 text-sm">
                            <div className="flex items-center justify-between text-gray-600">
                                <dt>Tổng số sản phẩm</dt>
                                <dd className="font-semibold text-[#1B2B4B]">
                                    {totalQuantity} sản phẩm
                                </dd>
                            </div>

                            <div className="flex items-center justify-between text-gray-600">
                                <dt>Tạm tính</dt>
                                <dd className="font-semibold text-[#1B2B4B]">
                                    {formatPrice(subtotal)}
                                </dd>
                            </div>
                        </dl>

                        <div className="flex items-baseline justify-between py-5">
                            <span className="text-base font-bold text-[#1B2B4B]">Tổng tiền</span>
                            <span className="text-xl font-bold text-red-600">
                                {formatPrice(totalAmount)}
                            </span>
                        </div>

                        <div className="space-y-3">
                            {/* Không điều hướng vì dự án chưa có trang thanh toán */}
                            <button
                                type="button"
                                disabled
                                className="w-full bg-[#1B2B4B] text-white text-sm font-semibold py-3 rounded-xl opacity-60 cursor-not-allowed"
                            >
                                Tiến hành thanh toán
                            </button>

                            <Link
                                to="/products"
                                className="w-full inline-flex items-center justify-center gap-2 border border-gray-200 bg-white hover:bg-gray-50 text-[#1B2B4B] text-sm font-medium py-3 rounded-xl transition"
                            >
                                Tiếp tục mua sắm
                            </Link>
                        </div>

                        <div className="mt-5 p-3.5 rounded-xl bg-[#F8FAFC] border border-gray-200 flex items-start gap-2.5 text-xs text-gray-600">
                            <Info className="w-4 h-4 text-[#1B2B4B] shrink-0 mt-0.5" />
                            <p className="leading-relaxed">
                                Giao diện giỏ hàng đang sử dụng dữ liệu mẫu (DEMO). Chức năng
                                thanh toán sẽ được kích hoạt khi tích hợp trang thanh toán và API
                                đơn hàng.
                            </p>
                        </div>
                    </aside>
                </div>
            )}
        </CustomerLayout>
    );
}
