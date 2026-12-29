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
import productApi from "../../api/Customer/ProductApi";
import { cartApi, emitCartUpdated } from "../../api/Customer/accountApi";
import { formatPrice as formatVND } from "../../utils/formatCurrency";

/**
 * Trang chi tiết sản phẩm cho khách hàng: tải dữ liệu thật theo ID từ API Laravel.
 */
export default function ProductDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();

    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedImage, setSelectedImage] = useState(0);
    const [selectedVariant, setSelectedVariant] = useState(null);
    const [quantity, setQuantity] = useState(1);
    const [adding, setAdding] = useState(false);
    const [cartNotice, setCartNotice] = useState("");

    // Cuộn lên đầu trang và gọi API lấy chi tiết sản phẩm khi id trên URL thay đổi
    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
        const controller = new AbortController();
        setLoading(true);
        setError("");
        setSelectedImage(0);
        setQuantity(1);
        setCartNotice("");

        productApi
            .getProductDetail(id, controller.signal)
            .then((data) => {
                if (controller.signal.aborted) return;
                setProduct(data);
                const firstVariant = data?.variants?.[0] || null;
                setSelectedVariant(firstVariant);
            })
            .catch((err) => {
                if (err?.name === "CanceledError" || controller.signal.aborted) return;
                setError(
                    err?.response?.status === 404
                        ? "Sản phẩm không tồn tại hoặc đã ngừng kinh doanh."
                        : "Không thể tải thông tin sản phẩm. Vui lòng thử lại."
                );
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [id]);

    // Giảm số lượng mua (tối thiểu là 1)
    const handleDecrease = () => {
        setQuantity((prev) => (prev > 1 ? prev - 1 : 1));
    };

    // Tăng số lượng mua (không vượt quá tồn kho hiện tại)
    const handleIncrease = () => {
        const maxStock = selectedVariant?.stock_quantity ?? product?.stock_quantity ?? 99;
        setQuantity((prev) => (prev < maxStock ? prev + 1 : prev));
    };

    // Thêm sản phẩm (kèm biến thể nếu có) vào giỏ hàng
    const handleAddToCart = async (redirectToCart = false) => {
        if (!product || adding) return;
        setAdding(true);
        setCartNotice("");
        try {
            const response = await cartApi.add(product.id, quantity, selectedVariant?.id || null);
            if (typeof response?.summary?.total_quantity === "number") {
                emitCartUpdated(response.summary.total_quantity);
            }
            if (redirectToCart) {
                navigate("/cart");
                return;
            }
            setCartNotice("Đã thêm sản phẩm vào giỏ hàng.");
        } catch (err) {
            if (err?.response?.status === 401) {
                navigate("/login", { state: { from: location.pathname } });
                return;
            }
            setCartNotice("Không thể thêm vào giỏ hàng. Vui lòng thử lại.");
        } finally {
            setAdding(false);
        }
    };

    if (loading) {
        return (
            <CustomerLayout>
                <div className="bg-white border border-gray-200 rounded-2xl p-8 animate-pulse h-96" />
            </CustomerLayout>
        );
    }

    if (error || !product) {
        return (
            <CustomerLayout>
                <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
                    <p className="text-base font-semibold text-[#1B2B4B] mb-2">
                        {error || "Không tìm thấy sản phẩm."}
                    </p>
                    <Link
                        to="/products"
                        className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-[#1B2B4B] text-white text-sm font-medium"
                    >
                        Quay lại danh sách sản phẩm
                    </Link>
                </div>
            </CustomerLayout>
        );
    }

    const displayPrice = selectedVariant?.price ?? product.price;
    const displayInStock = selectedVariant
        ? selectedVariant.stock_quantity > 0
        : product.in_stock;

    return (
        <CustomerLayout>
            {/* Breadcrumb */}
            <nav className="text-sm text-gray-500 mb-6 flex items-center gap-2 flex-wrap">
                <Link to="/" className="hover:text-[#1B2B4B]">
                    Trang chủ
                </Link>
                <span>/</span>
                <Link
                    to={product.category?.slug ? `/products?category=${product.category.slug}` : "/products"}
                    className="hover:text-[#1B2B4B]"
                >
                    {product.category?.name || "Sản phẩm"}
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
                                src={product.images?.[selectedImage] || product.images?.[0]}
                                alt={product.name}
                                className="w-full h-full object-cover"
                            />
                        </div>

                        {product.images?.length > 1 && (
                            <div className="grid grid-cols-4 gap-3">
                                {product.images.map((img, index) => (
                                    <button
                                        key={index}
                                        type="button"
                                        onClick={() => setSelectedImage(index)}
                                        className={`aspect-square rounded-xl overflow-hidden border-2 transition ${
                                            selectedImage === index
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
                        )}
                    </div>

                    {/* Cột phải: Chi tiết & Chọn biến thể */}
                    <div className="flex flex-col">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="px-3 py-1 bg-slate-100 text-[#1B2B4B] text-xs font-semibold rounded-full uppercase">
                                {product.brand}
                            </span>
                            <span
                                className={`px-3 py-1 text-xs font-semibold rounded-full ${
                                    displayInStock
                                        ? "bg-green-100 text-green-700"
                                        : "bg-gray-100 text-gray-500"
                                }`}
                            >
                                {displayInStock ? "Còn hàng" : "Hết hàng"}
                            </span>
                        </div>

                        <h1 className="text-2xl lg:text-3xl font-bold text-[#1B2B4B] mb-2">
                            {product.name}
                        </h1>

                        {/* Đánh giá */}
                        <div className="flex items-center gap-2 mb-6">
                            <div className="flex items-center text-amber-500">
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <Star
                                        key={i}
                                        className={`w-4 h-4 ${
                                            i < Math.round(product.rating || 0)
                                                ? "fill-amber-500 text-amber-500"
                                                : "text-gray-300"
                                        }`}
                                    />
                                ))}
                            </div>
                            <span className="text-sm font-semibold text-[#1B2B4B]">
                                {product.rating || 0}
                            </span>
                            <span className="text-sm text-gray-500">
                                ({product.review_count || 0} đánh giá)
                            </span>
                        </div>

                        {/* Giá */}
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 mb-6 flex items-center flex-wrap gap-3">
                            <span className="text-3xl font-bold text-red-600">
                                {formatVND(displayPrice)}
                            </span>
                            {product.original_price && (
                                <span className="text-base text-gray-400 line-through">
                                    {formatVND(product.original_price)}
                                </span>
                            )}
                            {product.discount_percent > 0 && (
                                <span className="px-2.5 py-0.5 bg-red-600 text-white text-xs font-bold rounded-full">
                                    -{product.discount_percent}%
                                </span>
                            )}
                        </div>

                        {/* Chọn Biến thể (trọng lượng / size / màu sắc) */}
                        {product.variants?.length > 0 && (
                            <div className="mb-5">
                                <p className="text-sm font-medium text-[#1B2B4B] mb-2.5">
                                    Phân loại sản phẩm:
                                </p>
                                <div className="flex flex-wrap gap-2.5">
                                    {product.variants.map((variant) => (
                                        <button
                                            key={variant.id}
                                            type="button"
                                            onClick={() => setSelectedVariant(variant)}
                                            className={`px-4 py-2 rounded-lg text-sm font-medium border transition ${
                                                selectedVariant?.id === variant.id
                                                    ? "border-red-600 text-red-600 bg-red-50/40"
                                                    : "border-gray-200 text-[#1B2B4B] hover:border-gray-300"
                                            }`}
                                        >
                                            {variant.name}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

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

                        {cartNotice && (
                            <p className="text-sm font-medium text-emerald-700 mb-3">
                                {cartNotice}
                            </p>
                        )}

                        {/* Nút hành động */}
                        <div className="flex items-center gap-3 mb-6">
                            <button
                                type="button"
                                disabled={adding || !displayInStock}
                                onClick={() => handleAddToCart(false)}
                                className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition"
                            >
                                <ShoppingCart className="w-5 h-5" />
                                {adding ? "Đang thêm..." : "Thêm vào giỏ hàng"}
                            </button>
                            {/* <button
                                type="button"
                                disabled={adding || !displayInStock}
                                onClick={() => handleAddToCart(true)}
                                className="flex-1 bg-[#1B2B4B] hover:bg-[#142038] disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl transition"
                            >
                                Mua ngay
                            </button> */}
                            {/* KAN-49 - Mua sản phẩm */}
                            <button
                                type="button"
                                disabled={!product.inStock}
                                onClick={() => {
                                    navigate("/checkout", {
                                        state: {
                                            source: "product",
                                            items: [
                                                {
                                                    id: product.id,
                                                    name: product.name,
                                                    price: Number(product.price),
                                                    image: product.images[selectedImage],
                                                    variant: `${selectedWeight} - ${selectedColor}`,
                                                    quantity: quantity,
                                                },
                                            ],
                                        },
                                    });
                                }}
                                className="flex-1 bg-[#1B2B4B] hover:bg-[#142038] text-white font-semibold py-3 px-4 rounded-xl transition disabled:opacity-50"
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
                <div className="lg:col-span-2 bg-white border border-gray-200 rounded-2xl p-6">
                    <h2 className="text-xl font-bold text-[#1B2B4B] mb-4">
                        Mô tả chi tiết
                    </h2>
                    <div className="space-y-3 text-sm text-gray-700 leading-relaxed">
                        {product.description?.map((paragraph, index) => (
                            <p key={index}>{paragraph}</p>
                        ))}
                    </div>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-6">
                    <h2 className="text-xl font-bold text-[#1B2B4B] mb-4">
                        Thông số kỹ thuật
                    </h2>
                    {product.specs?.length > 0 ? (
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
                    ) : (
                        <p className="text-sm text-gray-500">Chưa có thông số kỹ thuật.</p>
                    )}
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
                            {product.rating || 0}/5 sao dựa trên {product.review_count || 0} nhận xét đã mua hàng
                        </p>
                    </div>
                </div>

                {product.reviews?.length > 0 ? (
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
                ) : (
                    <p className="text-sm text-gray-500">
                        Chưa có đánh giá nào cho sản phẩm này.
                    </p>
                )}
            </section>

            {/* Khối Sản phẩm liên quan */}
            {product.related_products?.length > 0 && (
                <section className="mb-4">
                    <h2 className="text-xl font-bold text-[#1B2B4B] mb-4">
                        Sản phẩm liên quan
                    </h2>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        {product.related_products.map((item) => (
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
            )}
        </CustomerLayout>
    );
}
