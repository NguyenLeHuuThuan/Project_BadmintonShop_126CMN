import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    ChevronRight,
    Minus,
    Plus,
    ShoppingBag,
    ShoppingCart,
    Trash2,
} from "lucide-react";
import CustomerLayout from "../../layouts/Customer/CustomerLayout";
import { formatPrice } from "../../utils/formatCurrency";
import { cartApi, emitCartUpdated } from "../../api/Customer/accountApi";
import { readAuthSession } from "../../api/authApi";
import { LoadState } from "../../components/common/Customer/AccountUI";
import { AuthToast } from "../auth/AuthLayout";

export default function CartPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const [cartItems, setCartItems] = useState([]);
    const [selectedIds, setSelectedIds] = useState([]);
    const [account, setAccount] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [attempt, setAttempt] = useState(0);
    const pending = useRef(false);
    const [busy, setBusy] = useState(false);
    const [toast, setToast] = useState(() => location.state?.notice ? { kind: "success", text: location.state.notice } : null);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 5000);
        return () => clearTimeout(timer);
    }, [toast]);

    useEffect(() => {
        const controller = new AbortController();
        async function load() {
            try {
                const { user } = await readAuthSession();
                if (controller.signal.aborted) return;
                setAccount(user);
                const items = user?.role === "customer" ? await cartApi.list(controller.signal) : [];
                if (controller.signal.aborted) return;
                setCartItems(items);
                setSelectedIds(items.map(item => item.id));
                emitCartUpdated(items.reduce((sum, item) => sum + item.quantity, 0));
            } catch (error) {
                if (!controller.signal.aborted) setError(error.response?.data?.message || "Không thể tải giỏ hàng.");
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }
        load();
        return () => controller.abort();
    }, [attempt]);

    async function editCart(request) {
        if (pending.current || account?.role !== "customer") return;
        pending.current = true;
        setBusy(true);
        try {
            const response = await request();
            const nextItems = Array.isArray(response?.data) ? response.data : [];
            setCartItems(nextItems);
            setSelectedIds((prev) => {
                const validIds = new Set(nextItems.map((entry) => entry.id));
                return prev.filter((id) => validIds.has(id));
            });
            const nextTotalQty =
                typeof response?.summary?.total_quantity === "number"
                    ? response.summary.total_quantity
                    : nextItems.reduce((sum, item) => sum + item.quantity, 0);
            emitCartUpdated(nextTotalQty);
        } catch (error) {
            setToast({ kind: "error", text: error.response?.data?.message || "Không thể cập nhật giỏ hàng." });
        } finally {
            pending.current = false;
            setBusy(false);
        }
    }

    const getUnitPrice = (item) => {
        if (typeof item.unit_price === "number") {
            return item.unit_price;
        }
        if (item.variant && item.variant.price > 0) {
            return Number(item.variant.price);
        }
        return Number(item.product.sale_price ?? item.product.base_price ?? 0);
    };

    const getLineTotal = (item) => {
        if (typeof item.line_total === "number") {
            return item.line_total;
        }
        return getUnitPrice(item) * item.quantity;
    };

    const getMaxStock = (item) => {
        if (typeof item.max_stock === "number") {
            return item.max_stock;
        }
        if (item.variant && typeof item.variant.stock_quantity === "number") {
            return item.variant.stock_quantity;
        }
        return item.product.stock_quantity ?? 0;
    };

    const allSelected =
        cartItems.length > 0 && selectedIds.length === cartItems.length;

    const handleToggleAll = () => {
        if (allSelected) {
            setSelectedIds([]);
        } else {
            setSelectedIds(cartItems.map((item) => item.id));
        }
    };

    const handleToggleItem = (itemId) => {
        setSelectedIds((prev) =>
            prev.includes(itemId)
                ? prev.filter((id) => id !== itemId)
                : [...prev, itemId]
        );
    };

    const handleUpdateQuantity = (itemId, delta) => {
        const item = cartItems.find(entry => entry.id === itemId);
        if (!item) return;
        const maxStock = getMaxStock(item);
        const quantity = Math.min(maxStock, Math.max(1, item.quantity + delta));
        if (quantity < 1 || quantity === item.quantity) return;
        editCart(() => cartApi.update(itemId, quantity));
    };

    const handleRemoveItem = (itemId) => {
        editCart(() => cartApi.remove(itemId));
    };

    const selectedItems = cartItems.filter((item) => selectedIds.includes(item.id));
    const totalQuantityInCart = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    const selectedQuantity = selectedItems.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = selectedItems.reduce(
        (sum, item) => sum + getLineTotal(item),
        0
    );
    const totalAmount = subtotal;

    return (
        <CustomerLayout account={account} cartQuantity={totalQuantityInCart}>
            {/* Breadcrumb đồng bộ với ProductDetailPage & ProductsPage */}
            <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
                <Link to="/" className="hover:text-[#1B2B4B] transition">
                    Trang chủ
                </Link>
                <ChevronRight className="w-4 h-4 text-gray-400" />
                <span className="text-[#1B2B4B] font-medium">Giỏ hàng</span>
            </div>

            {/* Tiêu đề trang */}
            <div className="mb-8">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#1B2B4B]">
                    Giỏ hàng của bạn
                </h1>
                <p className="text-sm text-gray-500 mt-1">
                    {loading ? "Đang tải giỏ hàng…" : error ? "Chưa tải được giỏ hàng" : cartItems.length > 0
                        ? `Hiện có ${totalQuantityInCart} sản phẩm (${cartItems.length} mặt hàng) trong giỏ`
                        : "Chưa có sản phẩm nào trong giỏ hàng"}
                </p>
            </div>

            {/* Trạng thái giỏ hàng trống */}
            {loading || error ? <LoadState error={error} retry={() => { setError(""); setLoading(true); setAttempt(value => value + 1); }} /> : cartItems.length === 0 ? (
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
                /* Cả danh sách sản phẩm và tổng kết đơn hàng cuộn đồng bộ theo trang */
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Danh sách sản phẩm trong giỏ */}
                    <section className="lg:col-span-8 space-y-4">
                        {/* Thanh chọn tất cả & tiêu đề cột */}
                        <div className="bg-white border border-gray-200 rounded-2xl px-4 sm:px-6 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 lg:gap-4 items-center">
                            <div className="md:col-span-5 flex items-center gap-3">
                                <input
                                    id="select-all-cart"
                                    type="checkbox"
                                    checked={allSelected}
                                    onChange={handleToggleAll}
                                    className="w-4 h-4 rounded accent-red-600 cursor-pointer shrink-0"
                                />
                                <label
                                    htmlFor="select-all-cart"
                                    className="text-xs font-semibold uppercase tracking-wide text-gray-600 cursor-pointer select-none"
                                >
                                    Chọn tất cả ({cartItems.length} sản phẩm)
                                </label>
                            </div>
                            <div className="hidden md:block md:col-span-2 text-right text-xs font-semibold uppercase tracking-wide text-gray-500 whitespace-nowrap">
                                Đơn giá
                            </div>
                            <div className="hidden md:block md:col-span-2 text-center text-xs font-semibold uppercase tracking-wide text-gray-500 whitespace-nowrap">
                                Số lượng
                            </div>
                            <div className="hidden md:block md:col-span-3 text-right text-xs font-semibold uppercase tracking-wide text-gray-500 whitespace-nowrap">
                                Thành tiền
                            </div>
                        </div>

                        {cartItems.map((item) => {
                            const unitPrice = getUnitPrice(item);
                            const lineTotal = getLineTotal(item);
                            const maxStock = getMaxStock(item);
                            const isSelected = selectedIds.includes(item.id);

                            return (
                                <article
                                    key={item.id}
                                    className={`bg-white border rounded-2xl p-4 sm:p-5 transition ${
                                        isSelected
                                            ? "border-[#1B2B4B]/40 shadow-xs"
                                            : "border-gray-200"
                                    }`}
                                >
                                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 lg:gap-4 items-center">
                                        {/* Checkbox căn giữa + Thông tin sản phẩm */}
                                        <div className="md:col-span-5 flex items-center gap-3 sm:gap-4 min-w-0">
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => handleToggleItem(item.id)}
                                                aria-label={`Chọn ${item.product.name}`}
                                                className="w-4 h-4 rounded accent-red-600 cursor-pointer shrink-0"
                                            />

                                            <Link
                                                to={`/products/${item.product_id}`}
                                                className="w-20 h-20 sm:w-22 sm:h-22 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden shrink-0"
                                            >
                                                    <img
                                                    src={item.product.thumbnail || undefined}
                                                    alt={item.product.name}
                                                    className="w-full h-full object-cover hover:scale-105 transition duration-300"
                                                />
                                            </Link>

                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                                                    <span className="text-xs font-semibold text-gray-500 uppercase">
                                                        {item.product.brand?.name ?? item.product.brand_name}
                                                    </span>
                                                    <span className="text-xs font-medium text-emerald-600 whitespace-nowrap">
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
                                                        disabled={busy}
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
                                                <p className="text-xs xl:text-sm font-semibold text-[#1B2B4B] whitespace-nowrap tabular-nums">
                                                    {formatPrice(unitPrice)}
                                                </p>
                                                {item.product.sale_price &&
                                                    item.product.base_price > unitPrice && (
                                                        <p className="text-[11px] text-gray-400 line-through whitespace-nowrap tabular-nums">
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
                                                    disabled={busy || item.quantity <= 1}
                                                    aria-label="Giảm số lượng"
                                                    className="w-8 h-8 flex items-center justify-center text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                                                >
                                                    <Minus className="w-3.5 h-3.5" />
                                                </button>
                                                <span className="w-9 text-center text-sm font-semibold text-[#1B2B4B] tabular-nums">
                                                    {item.quantity}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleUpdateQuantity(item.id, 1)
                                                    }
                                                    disabled={busy || item.quantity >= maxStock}
                                                    aria-label="Tăng số lượng"
                                                    className="w-8 h-8 flex items-center justify-center text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                                                >
                                                    <Plus className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Thành tiền (không xuống dòng VNĐ, vừa gọn trong khung) */}
                                        <div className="md:col-span-3 flex md:block items-center justify-between border-t md:border-t-0 border-gray-100 pt-3 md:pt-0 md:text-right">
                                            <span className="text-xs text-gray-500 md:hidden">
                                                Thành tiền
                                            </span>
                                            <p className="text-sm xl:text-base font-bold text-red-600 whitespace-nowrap tabular-nums">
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

                    {/* Khu vực tổng kết đơn hàng (cuộn đồng bộ cùng giao diện) */}
                    <aside className="lg:col-span-4 bg-white border border-gray-200 rounded-2xl p-6">
                        <h2 className="text-lg font-bold text-[#1B2B4B] pb-4 border-b border-gray-100">
                            Tổng kết đơn hàng
                        </h2>

                        <dl className="space-y-3.5 py-5 border-b border-gray-100 text-sm">
                            <div className="flex items-center justify-between text-gray-600">
                                <dt>Sản phẩm đã chọn</dt>
                                <dd className="font-semibold text-[#1B2B4B]">
                                    {selectedQuantity} sản phẩm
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

                        {/* <button
                            type="button"
                            disabled={selectedItems.length === 0}
                            className="w-full bg-[#1B2B4B] hover:bg-[#142038] text-white text-sm font-semibold py-3 rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Tiến hành thanh toán ({selectedQuantity})
                        </button> */}
                        {/* KAN-49 - Thanh toán sản phẩm đã chọn */}
                        <button
                            type="button"
                            disabled={selectedItems.length === 0 || busy}
                            onClick={() => {
                                navigate("/checkout", {
                                    state: {
                                        source: "cart",
                                        cartQuantity: totalQuantityInCart,
                                        items: selectedItems.map((item) => ({
                                            id: item.id,
                                            name: item.product.name,
                                            price: getUnitPrice(item),
                                            image: item.product.thumbnail,
                                            variant: item.variant?.variant_name || "",
                                            quantity: item.quantity,
                                        })),
                                    },
                                });
                            }}
                            className="w-full bg-[#1B2B4B] hover:bg-[#142038] text-white text-sm font-semibold py-3 rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Tiến hành thanh toán ({selectedQuantity})
                        </button>
                    </aside>
                </div>
            )}
            <AuthToast id="customer-cart-toast" toast={toast} onDismiss={() => setToast(null)} />
        </CustomerLayout>
    );
}
