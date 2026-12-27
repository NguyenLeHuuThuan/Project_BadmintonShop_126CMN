import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
    Star,
    ShoppingCart,
    Heart,
    Truck,
    RefreshCw,
    Minus,
    Plus,
} from "lucide-react";

import CustomerLayout from "../../layouts/Customer/CustomerLayout";
import { MOCK_PRODUCT_DETAIL } from "../../api/Customer/ProductApi";
import { cartApi, emitCartUpdated } from "../../api/Customer/accountApi";

import { formatPrice as formatVND } from "../../utils/formatCurrency";



export default function ProductDetailPage() {
    const { id } = useParams(); // lấy id từ URL / products/:id
    const navigate = useNavigate();
    const location = useLocation();
    const [addingToCart, setAddingToCart] = useState(false);
    const [addedToCart, setAddedToCart] = useState(false);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    }, [id]);

    const product = MOCK_PRODUCT_DETAIL;

    const [selectedImage, setSelectedImage] = useState(0);
    const [selectedWeight, setSelectedWeight] = useState(product.weights[0]);
    const [selectedColor, setSelectedColor] = useState(product.colors[0]);
    const [quantity, setQuantity] = useState(1);



    const handleDecrease = () => {
        setQuantity((prev) => (prev > 1 ? prev - 1 : 1));
    };

    const handleIncrease = () => {
        setQuantity((prev) => prev + 1);
    };

    return (
        <CustomerLayout>
            {/* Breadcrumb */}
            <nav className="text-sm text-gray-500 mb-6 flex items-center gap-2">
                <Link to="/" className="hover:text-[#1B2B4B]">
                    Trang chủ
                </Link>
                <span>/</span>
                <Link to="/products" className="hover:text-[#1B2B4B]">
                    Vợt cầu lông
                </Link>
                <span>/</span>
                <span className="text-[#1B2B4B] font-medium">{product.name}</span>
            </nav>

            {/* Khối chính: Ảnh & Thông tin mua hàng */}
            <section className="bg-white border border-gray-200 rounded-2xl p-6 mb-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Cột trái: Gallery ảnh */}
                    <div>
                        <div className="aspect-square bg-gray-100 rounded-xl overflow-hidden border border-gray-200 mb-4">
                            <img
                                src={product.images[selectedImage]}
                                alt={product.name}
                                className="w-full h-full object-cover"
                            />
                        </div>

                        <div className="grid grid-cols-4 gap-3">
                            {product.images.map((img, index) => (
                                <button
                                    key={index}
                                    type="button"
                                    onClick={() => setSelectedImage(index)}
                                    className={`aspect-square rounded-xl overflow-hidden border-2 transition ${selectedImage === index
                                        ? "border-red-600"
                                        : "border-gray-200 hover:border-gray-300"
                                        }`}
                                >
                                    <img
                                        src={img}
                                        alt={`${product.name} ${index + 1}`}
                                        className="w-full h-full object-cover"
                                    />
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Cột phải: Chi tiết & Chọn biến thể */}
                    <div className="flex flex-col">
                        {/* Badges */}
                        <div className="flex items-center gap-2 mb-3">
                            <span className="px-3 py-1 bg-slate-100 text-[#1B2B4B] text-xs font-semibold rounded-full">
                                {product.brand}
                            </span>
                            {product.inStock && (
                                <span className="px-3 py-1 bg-green-100 text-green-700 text-xs font-semibold rounded-full">
                                    Còn hàng
                                </span>
                            )}
                        </div>

                        {/* Tên sản phẩm */}
                        <h1 className="text-2xl lg:text-3xl font-bold text-[#1B2B4B] mb-2">
                            {product.name}
                        </h1>

                        {/* Đánh giá */}
                        <div className="flex items-center gap-2 mb-6">
                            <div className="flex items-center text-amber-500">
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <Star key={i} className="w-4 h-4 fill-amber-500" />
                                ))}
                            </div>
                            <span className="text-sm font-semibold text-[#1B2B4B]">
                                {product.rating}
                            </span>
                            <span className="text-sm text-gray-500">
                                ({product.reviewCount} đánh giá)
                            </span>
                        </div>

                        {/* Giá */}
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 mb-6 flex items-center flex-wrap gap-3">
                            <span className="text-3xl font-bold text-red-600">
                                {formatVND(product.price)}
                            </span>
                            <span className="text-base text-gray-400 line-through">
                                {formatVND(product.originalPrice)}
                            </span>
                            <span className="px-2.5 py-0.5 bg-red-600 text-white text-xs font-bold rounded-full">
                                -{product.discount}%
                            </span>
                        </div>

                        {/* Chọn Trọng lượng & Chu vi cán */}
                        <div className="mb-5">
                            <p className="text-sm font-medium text-[#1B2B4B] mb-2.5">
                                Trọng lượng & Chu vi cán:
                            </p>
                            <div className="flex flex-wrap gap-2.5">
                                {product.weights.map((weight) => (
                                    <button
                                        key={weight}
                                        type="button"
                                        onClick={() => setSelectedWeight(weight)}
                                        className={`px-4 py-2 rounded-lg text-sm font-medium border transition ${selectedWeight === weight
                                            ? "border-red-600 text-red-600 bg-red-50/40"
                                            : "border-gray-200 text-[#1B2B4B] hover:border-gray-300"
                                            }`}
                                    >
                                        {weight}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Chọn Màu sắc */}
                        <div className="mb-5">
                            <p className="text-sm font-medium text-[#1B2B4B] mb-2.5">
                                Màu sắc:
                            </p>
                            <div className="flex flex-wrap gap-2.5">
                                {product.colors.map((color) => (
                                    <button
                                        key={color}
                                        type="button"
                                        onClick={() => setSelectedColor(color)}
                                        className={`px-4 py-2 rounded-lg text-sm font-medium border transition ${selectedColor === color
                                            ? "border-red-600 text-red-600 bg-red-50/40"
                                            : "border-gray-200 text-[#1B2B4B] hover:border-gray-300"
                                            }`}
                                    >
                                        {color}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Số lượng */}
                        <div className="flex items-center gap-4 mb-6">
                            <span className="text-sm font-medium text-[#1B2B4B]">
                                Số lượng:
                            </span>
                            <div className="flex items-center border border-gray-200 rounded-lg">
                                <button
                                    type="button"
                                    onClick={handleDecrease}
                                    className="p-2.5 text-gray-600 hover:bg-gray-50 rounded-l-lg"
                                >
                                    <Minus className="w-4 h-4" />
                                </button>
                                <span className="px-4 text-sm font-semibold text-[#1B2B4B] min-w-[40px] text-center">
                                    {quantity}
                                </span>
                                <button
                                    type="button"
                                    onClick={handleIncrease}
                                    className="p-2.5 text-gray-600 hover:bg-gray-50 rounded-r-lg"
                                >
                                    <Plus className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Nút hành động */}
                        <div className="flex items-center gap-3 mb-6">
                            <button
                                type="button"
                                disabled={addingToCart}
                                onClick={async () => {
                                    if (addingToCart) return;
                                    setAddingToCart(true);
                                    try {
                                        const targetProductId = Number(id) || product.id;
                                        const response = await cartApi.add(targetProductId, quantity);
                                        if (typeof response?.summary?.total_quantity === "number") {
                                            emitCartUpdated(response.summary.total_quantity);
                                        }
                                        setAddedToCart(true);
                                        setTimeout(() => setAddedToCart(false), 1800);
                                    } catch (error) {
                                        if (error?.response?.status === 401) {
                                            navigate("/login", { state: { from: location.pathname } });
                                        }
                                    } finally {
                                        setAddingToCart(false);
                                    }
                                }}
                                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <ShoppingCart className="w-5 h-5" />
                                {addingToCart ? "Đang thêm..." : addedToCart ? "Đã thêm vào giỏ" : "Thêm vào giỏ hàng"}
                            </button>
                            <button
                                type="button"
                                className="flex-1 bg-[#1B2B4B] hover:bg-[#142038] text-white font-semibold py-3 px-4 rounded-xl transition"
                            >
                                Mua ngay
                            </button>
                            <button
                                type="button"
                                aria-label="Yêu thích"
                                className="p-3 border border-gray-200 rounded-xl text-gray-600 hover:text-red-600 hover:border-red-200 transition"
                            >
                                <Heart className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Chính sách */}
                        <div className="border-t border-gray-100 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="flex items-start gap-3">
                                <Truck className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-sm font-semibold text-[#1B2B4B]">
                                        Miễn phí vận chuyển
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        Đơn từ 1.000.000 VNĐ toàn quốc
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <RefreshCw className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-sm font-semibold text-[#1B2B4B]">
                                        Đổi trả trong 7 ngày
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        Bảo hành chính hãng 3 tháng
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Khối Mô tả chi tiết & Thông số kỹ thuật */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                {/* Mô tả chi tiết */}
                <div className="lg:col-span-2 bg-white border border-gray-200 rounded-2xl p-6">
                    <h2 className="text-xl font-bold text-[#1B2B4B] mb-4">
                        Mô tả chi tiết
                    </h2>
                    <div className="space-y-3 text-sm text-gray-700 leading-relaxed">
                        {product.description.map((paragraph, index) => (
                            <p key={index}>{paragraph}</p>
                        ))}
                    </div>
                </div>

                {/* Thông số kỹ thuật */}
                <div className="bg-white border border-gray-200 rounded-2xl p-6">
                    <h2 className="text-xl font-bold text-[#1B2B4B] mb-4">
                        Thông số kỹ thuật
                    </h2>
                    <div className="divide-y divide-gray-100">
                        {product.specs.map((spec, index) => (
                            <div
                                key={index}
                                className="py-3 flex items-center justify-between text-sm gap-4"
                            >
                                <span className="text-gray-500">{spec.label}</span>
                                <span className="font-medium text-[#1B2B4B] text-right">
                                    {spec.value}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Khối Đánh giá của khách hàng */}
            <section className="bg-white border border-gray-200 rounded-2xl p-6 mb-6">
                <div className="flex items-start justify-between gap-4 mb-5">
                    <div>
                        <h2 className="text-xl font-bold text-[#1B2B4B]">
                            Đánh giá của khách hàng
                        </h2>
                        <p className="text-sm text-gray-500 mt-1">
                            {product.rating}/5 sao dựa trên {product.reviewCount} nhận xét đã mua hàng
                        </p>
                    </div>
                    <button
                        type="button"
                        className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-[#1B2B4B] hover:bg-gray-50 transition"
                    >
                        Viết đánh giá
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {product.reviews.map((review) => (
                        <div
                            key={review.id}
                            className="bg-slate-50 border border-slate-100 rounded-xl p-4"
                        >
                            <div className="flex items-center justify-between mb-1">
                                <h3 className="font-semibold text-sm text-[#1B2B4B]">
                                    {review.author}
                                </h3>
                                <span className="text-xs text-gray-500">{review.date}</span>
                            </div>
                            <div className="flex items-center text-amber-500 mb-2">
                                {Array.from({ length: review.rating }).map((_, i) => (
                                    <Star key={i} className="w-3.5 h-3.5 fill-amber-500" />
                                ))}
                            </div>
                            <p className="text-sm text-gray-700 leading-relaxed">
                                {review.content}
                            </p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Khối Sản phẩm liên quan */}
            <section className="mb-4">
                <h2 className="text-xl font-bold text-[#1B2B4B] mb-4">
                    Sản phẩm liên quan
                </h2>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {product.relatedProducts.map((item) => (
                        <Link
                            key={item.id}
                            to={`/products/${item.id}`}
                            className="bg-white border border-gray-200 rounded-2xl overflow-hidden hover:shadow-md transition group"
                        >
                            <div className="aspect-square bg-gray-100 overflow-hidden">
                                <img
                                    src={item.image}
                                    alt={item.name}
                                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                />
                            </div>
                            <div className="p-4">
                                <h3 className="text-sm font-semibold text-[#1B2B4B] mb-1 truncate">
                                    {item.name}
                                </h3>
                                <p className="text-sm font-bold text-red-600">
                                    {formatVND(item.price)}
                                </p>
                            </div>
                        </Link>
                    ))}
                </div>
            </section>
        </CustomerLayout>
    );
}