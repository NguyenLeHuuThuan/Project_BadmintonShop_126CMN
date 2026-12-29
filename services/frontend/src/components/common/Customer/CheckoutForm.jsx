import { useState } from "react";
import { Link } from "react-router-dom";
import {
    MapPin,
    Truck,
    Wallet,
    Package,
    CheckCircle,
    ShoppingBag,
} from "lucide-react";

import {
    SHIPPING_OPTIONS,
    PAYMENT_OPTIONS,
    checkoutApi,
} from "../../../api/Customer/checkoutApi";

import { formatPrice } from "../../../utils/formatCurrency";

const cardClass =
    "bg-white border border-gray-200 rounded-2xl p-5 sm:p-6";

const inputClass =
    "w-full border border-gray-300 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#1B2B4B] focus:ring-1 focus:ring-[#1B2B4B]";

function SectionTitle({ icon: Icon, children }) {
    return (
        <h2 className="flex items-center gap-2 text-lg font-bold text-[#1B2B4B] mb-5">
            <Icon className="w-5 h-5 text-red-600" />
            {children}
        </h2>
    );
}

export default function CheckoutForm({
    items,
    backTo = "/cart",
}) {
    const [receiver, setReceiver] = useState({
        fullName: "",
        phone: "",
        email: "",
        city: "",
        address: "",
        note: "",
    });

    const [shipping, setShipping] = useState("standard");
    const [payment, setPayment] = useState("cod");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [order, setOrder] = useState(null);

    const shippingFee =
        SHIPPING_OPTIONS.find((item) => item.id === shipping)?.fee ?? 0;

    const subtotal = items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    const totalQuantity = items.reduce(
        (sum, item) => sum + item.quantity,
        0
    );

    const total = subtotal + shippingFee;

    const updateReceiver = (event) => {
        const { name, value } = event.target;

        setReceiver((prev) => ({
            ...prev,
            [name]: value,
        }));

        setError("");
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (submitting || items.length === 0) return;

        if (
            !receiver.fullName.trim() ||
            !receiver.phone.trim() ||
            !receiver.city.trim() ||
            !receiver.address.trim()
        ) {
            setError("Vui lòng nhập đầy đủ thông tin nhận hàng.");
            return;
        }

        if (!/^0\d{9}$/.test(receiver.phone.trim())) {
            setError("Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0.");
            return;
        }

        setSubmitting(true);
        setError("");

        try {
            const response = await checkoutApi.createOrder();

            if (!response.success) {
                throw new Error("Không thể đặt hàng.");
            }

            setOrder(response.data);

            window.scrollTo({
                top: 0,
                behavior: "smooth",
            });
        } catch {
            setError("Đặt hàng thử thất bại. Vui lòng thử lại.");
        } finally {
            setSubmitting(false);
        }
    };

    if (order) {
        return (
            <section className="max-w-2xl mx-auto bg-white border border-gray-200 rounded-2xl p-8 sm:p-12 text-center">

                <div className="w-24 h-24 mx-auto mb-6 bg-green-50 rounded-full flex items-center justify-center">
                    <CheckCircle className="w-14 h-14 text-green-600" />
                </div>

                <h1 className="text-2xl sm:text-3xl font-bold text-[#1B2B4B] mb-3">
                    Đặt hàng thành công!
                </h1>

                <p className="text-sm text-gray-500 mb-6">
                    Cảm ơn bạn đã lựa chọn BadmintonShop.
                    Đây là đơn hàng mô phỏng để kiểm thử giao diện.
                </p>

                <div className="bg-slate-50 rounded-xl p-5 space-y-4 text-sm text-left">

                    <div className="flex flex-wrap justify-between gap-2">
                        <span className="text-gray-500">
                            Mã đơn hàng
                        </span>

                        <strong className="text-[#1B2B4B]">
                            {order.orderCode}
                        </strong>
                    </div>

                    <div className="flex justify-between">
                        <span className="text-gray-500">
                            Người nhận
                        </span>

                        <strong>{receiver.fullName}</strong>
                    </div>

                    <div className="flex justify-between">
                        <span className="text-gray-500">
                            Số sản phẩm
                        </span>

                        <strong>{totalQuantity}</strong>
                    </div>

                    <div className="flex justify-between border-t border-gray-200 pt-4">
                        <strong>Tổng thanh toán</strong>

                        <strong className="text-red-600">
                            {formatPrice(total)}
                        </strong>
                    </div>

                </div>

                <Link
                    to="/products"
                    className="inline-flex items-center justify-center gap-2 bg-[#1B2B4B] hover:bg-[#142038] text-white font-semibold px-6 py-3 rounded-xl mt-6 transition"
                >
                    <ShoppingBag className="w-5 h-5" />
                    Tiếp tục mua sắm
                </Link>

            </section>
        );
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >

            {/* CỘT TRÁI */}
            <div className="lg:col-span-8 space-y-6">

                {/* Thông tin nhận hàng */}
                <section className={cardClass}>

                    <SectionTitle icon={MapPin}>
                        Thông tin nhận hàng
                    </SectionTitle>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                        <label className="space-y-2">
                            <span className="text-sm font-medium text-[#1B2B4B]">
                                Họ và tên *
                            </span>

                            <input
                                name="fullName"
                                value={receiver.fullName}
                                onChange={updateReceiver}
                                placeholder="Nhập họ và tên"
                                required
                                className={inputClass}
                            />
                        </label>

                        <label className="space-y-2">
                            <span className="text-sm font-medium text-[#1B2B4B]">
                                Số điện thoại *
                            </span>

                            <input
                                type="tel"
                                name="phone"
                                value={receiver.phone}
                                onChange={updateReceiver}
                                placeholder="Nhập số điện thoại"
                                required
                                className={inputClass}
                            />
                        </label>

                        <label className="space-y-2">
                            <span className="text-sm font-medium text-[#1B2B4B]">
                                Email
                            </span>

                            <input
                                type="email"
                                name="email"
                                value={receiver.email}
                                onChange={updateReceiver}
                                placeholder="Nhập email"
                                className={inputClass}
                            />
                        </label>

                        <label className="space-y-2">
                            <span className="text-sm font-medium text-[#1B2B4B]">
                                Tỉnh / Thành phố *
                            </span>

                            <input
                                name="city"
                                value={receiver.city}
                                onChange={updateReceiver}
                                placeholder="Nhập tỉnh / thành phố"
                                required
                                className={inputClass}
                            />
                        </label>

                        <label className="sm:col-span-2 space-y-2">
                            <span className="text-sm font-medium text-[#1B2B4B]">
                                Địa chỉ cụ thể *
                            </span>

                            <input
                                name="address"
                                value={receiver.address}
                                onChange={updateReceiver}
                                placeholder="Số nhà, đường, phường / xã..."
                                required
                                className={inputClass}
                            />
                        </label>

                        <label className="sm:col-span-2 space-y-2">
                            <span className="text-sm font-medium text-[#1B2B4B]">
                                Ghi chú đơn hàng
                            </span>

                            <textarea
                                name="note"
                                rows={3}
                                value={receiver.note}
                                onChange={updateReceiver}
                                placeholder="Ghi chú thêm cho cửa hàng..."
                                className={inputClass}
                            />
                        </label>

                    </div>
                </section>

                {/* Sản phẩm đặt mua */}
                <section className={cardClass}>

                    <SectionTitle icon={Package}>
                        Sản phẩm đặt mua
                    </SectionTitle>

                    <div className="divide-y divide-gray-100">

                        {items.map((item, index) => (
                            <div
                                key={`${item.id}-${index}`}
                                className="flex flex-wrap sm:flex-nowrap items-center gap-4 py-4"
                            >

                                <div className="w-20 h-20 shrink-0 bg-slate-100 rounded-xl overflow-hidden flex items-center justify-center">

                                    {item.image ? (
                                        <img
                                            src={item.image}
                                            alt={item.name}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <Package className="w-8 h-8 text-gray-400" />
                                    )}

                                </div>

                                <div className="flex-1 min-w-0">

                                    <p className="font-semibold text-sm text-[#1B2B4B]">
                                        {item.name}
                                    </p>

                                    {item.variant && (
                                        <p className="text-xs text-gray-500 mt-1">
                                            Phân loại: {item.variant}
                                        </p>
                                    )}

                                    <p className="text-xs text-gray-500 mt-1">
                                        Số lượng: {item.quantity}
                                    </p>

                                </div>

                                <p className="font-bold text-sm text-red-600 whitespace-nowrap">
                                    {formatPrice(item.price * item.quantity)}
                                </p>

                            </div>
                        ))}

                    </div>

                </section>

                {/* Phương thức vận chuyển */}
                <section className={cardClass}>

                    <SectionTitle icon={Truck}>
                        Phương thức vận chuyển
                    </SectionTitle>

                    <div className="space-y-3">

                        {SHIPPING_OPTIONS.map((option) => (
                            <label
                                key={option.id}
                                className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition ${
                                    shipping === option.id
                                        ? "border-red-500 bg-red-50"
                                        : "border-gray-200 hover:bg-slate-50"
                                }`}
                            >

                                <input
                                    type="radio"
                                    name="shipping"
                                    value={option.id}
                                    checked={shipping === option.id}
                                    onChange={() => setShipping(option.id)}
                                    className="accent-red-600"
                                />

                                <div className="flex-1">

                                    <p className="font-semibold text-sm text-[#1B2B4B]">
                                        {option.name}
                                    </p>

                                    <p className="text-xs text-gray-500 mt-1">
                                        {option.description}
                                    </p>

                                </div>

                                <span className="font-semibold text-sm">
                                    {formatPrice(option.fee)}
                                </span>

                            </label>
                        ))}

                    </div>

                </section>

                {/* Phương thức thanh toán */}
                <section className={cardClass}>

                    <SectionTitle icon={Wallet}>
                        Phương thức thanh toán
                    </SectionTitle>

                    <div className="space-y-3">

                        {PAYMENT_OPTIONS.map((option) => (
                            <label
                                key={option.id}
                                className={`flex items-center gap-3 p-4 border rounded-xl cursor-pointer transition ${
                                    payment === option.id
                                        ? "border-red-500 bg-red-50"
                                        : "border-gray-200 hover:bg-slate-50"
                                }`}
                            >

                                <input
                                    type="radio"
                                    name="payment"
                                    value={option.id}
                                    checked={payment === option.id}
                                    onChange={() => setPayment(option.id)}
                                    className="accent-red-600"
                                />

                                <div>
                                    <p className="font-semibold text-sm text-[#1B2B4B]">
                                        {option.name}
                                    </p>

                                    <p className="text-xs text-gray-500 mt-1">
                                        {option.description}
                                    </p>
                                </div>

                            </label>
                        ))}

                    </div>

                </section>

            </div>

            {/* CỘT PHẢI - Tổng kết đơn hàng */}
            <aside className={`lg:col-span-4 ${cardClass} lg:sticky lg:top-6`}>

                <h2 className="text-lg font-bold text-[#1B2B4B] pb-4 border-b border-gray-100">
                    Tổng kết đơn hàng
                </h2>

                <div className="space-y-4 py-5 text-sm">

                    <div className="flex justify-between text-gray-600">
                        <span>Số lượng sản phẩm</span>
                        <strong>{totalQuantity}</strong>
                    </div>

                    <div className="flex justify-between text-gray-600">
                        <span>Tạm tính</span>
                        <strong>{formatPrice(subtotal)}</strong>
                    </div>

                    <div className="flex justify-between text-gray-600">
                        <span>Phí vận chuyển</span>
                        <strong>{formatPrice(shippingFee)}</strong>
                    </div>

                </div>

                <div className="flex flex-wrap justify-between items-center gap-2 border-y border-gray-100 py-5">

                    <span className="font-bold text-[#1B2B4B]">
                        Tổng thanh toán
                    </span>

                    <strong className="text-xl text-red-600">
                        {formatPrice(total)}
                    </strong>

                </div>

                {error && (
                    <p
                        role="alert"
                        className="bg-red-50 text-red-600 rounded-lg p-3 text-sm mt-4"
                    >
                        {error}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 rounded-xl mt-5 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {submitting ? "Đang xử lý..." : "Đặt hàng"}
                </button>

                <p className="text-xs text-gray-500 text-center mt-3">
                    Chế độ mô phỏng, không phát sinh thanh toán thật.
                </p>

                <Link
                    to={backTo}
                    className="block text-center text-sm text-[#1B2B4B] font-medium mt-4 hover:text-red-600"
                >
                    Quay lại
                </Link>

            </aside>

        </form>
    );
}