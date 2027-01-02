import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronRight, ShoppingCart } from "lucide-react";

import CustomerLayout from "../../layouts/Customer/CustomerLayout";
import CheckoutForm from "../../components/common/Customer/CheckoutForm";



// KAN-49 - Dữ liệu mock kiểm thử giao diện mua hàng
const MOCK_CHECKOUT_ITEMS = [
    {
        id: 1,
        name: "Vợt Yonex Astrox 100ZZ",
        price: 3990000,
        image: "",
        variant: "4U G5 - Đỏ Navy",
        quantity: 1,
    },
    {
        id: 2,
        name: "Quấn cán & Cước Yonex",
        price: 150000,
        image: "",
        variant: "Màu trắng",
        quantity: 2,
    },
];

export default function CheckoutPage() {
    const location = useLocation();

    const isDemo =
        import.meta.env.DEV &&
        new URLSearchParams(location.search).get("demo") === "1";

    const sourceItems = isDemo
        ? MOCK_CHECKOUT_ITEMS
        : location.state?.items;

    const items = Array.isArray(sourceItems)
        ? sourceItems.filter(
            (item) =>
                item &&
                typeof item.name === "string" &&
                Number.isFinite(item.price) &&
                item.price > 0 &&
                Number.isInteger(item.quantity) &&
                item.quantity > 0
        )
        : [];

    const backTo =
        location.state?.source === "product"
            ? "/products"
            : "/cart";

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    }, []);

    return (
        <CustomerLayout cartQuantity={location.state?.cartQuantity}>

            {/* Breadcrumb */}
            <nav className="flex flex-wrap items-center gap-2 text-sm text-gray-500 mb-6">

                <Link
                    to="/"
                    className="hover:text-[#1B2B4B]"
                >
                    Trang chủ
                </Link>

                <ChevronRight className="w-4 h-4" />

                <Link
                    to={backTo}
                    className="hover:text-[#1B2B4B]"
                >
                    {backTo === "/cart" ? "Giỏ hàng" : "Sản phẩm"}
                </Link>

                <ChevronRight className="w-4 h-4" />

                <span className="font-medium text-[#1B2B4B]">
                    Đặt hàng
                </span>

            </nav>

            {/* Tiêu đề */}
            <div className="mb-8">

                <h1 className="text-2xl sm:text-3xl font-bold text-[#1B2B4B]">
                    Xác nhận đơn hàng
                </h1>

                <p className="text-sm text-gray-500 mt-2">
                    Kiểm tra sản phẩm và thông tin nhận hàng trước khi đặt hàng.
                </p>

            </div>

            {items.length > 0 ? (
                <CheckoutForm
                    key={location.key}
                    items={items}
                    backTo={backTo}
                />
            ) : (
                <section className="max-w-xl mx-auto bg-white border border-gray-200 rounded-2xl p-12 text-center">

                    <ShoppingCart className="w-14 h-14 mx-auto text-gray-400 mb-5" />

                    <h2 className="text-xl font-bold text-[#1B2B4B]">
                        Chưa có sản phẩm đặt mua
                    </h2>

                    <p className="text-sm text-gray-500 mt-3">
                        Vui lòng chọn sản phẩm hoặc quay lại giỏ hàng.
                    </p>

                    <Link
                        to="/products"
                        className="inline-block bg-[#1B2B4B] text-white font-semibold px-6 py-3 rounded-xl mt-6"
                    >
                        Tiếp tục mua sắm
                    </Link>

                </section>
            )}

        </CustomerLayout>
    );
}