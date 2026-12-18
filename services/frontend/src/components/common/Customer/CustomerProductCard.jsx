import React from "react";
import { Heart, Star, ShoppingCart } from "lucide-react";
import { formatPrice } from "../../../utils/formatCurrency";
import { Link } from "react-router";

export default function ProductCard({ product }) {
    return (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden flex flex-col hover:shadow-md transition">
            <div className="relative bg-gray-100 aspect-square overflow-hidden">
                <Link to={`/products/${product.id}`}>
                    <img
                        src={product.image}
                        alt={product.name}
                        className="w-full h-48 object-cover hover:scale-105 transition duration-300"
                    />
                </Link>


                {product.discount_percent > 0 && (
                    <span className="absolute top-3 left-3 bg-red-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                        -{product.discount_percent}%
                    </span>
                )}

                <button
                    type="button"
                    className="absolute top-3 right-3 w-8 h-8 bg-white rounded-full shadow flex items-center justify-center hover:scale-105 transition"
                >
                    <Heart
                        className={`w-4 h-4 ${product.is_favorite ? "fill-red-600 text-red-600" : "text-gray-500"
                            }`}
                    />
                </button>
            </div>

            <div className="p-4 flex-1 flex flex-col">
                <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-gray-500 uppercase">
                        {product.brand}
                    </span>
                    <span className="font-medium text-emerald-600">
                        {product.in_stock ? "Còn hàng" : "Hết hàng"}
                    </span>
                </div>

                <h3 className="font-bold text-[#1B2B4B] text-sm line-clamp-1 mb-1.5">
                    {product.name}
                </h3>

                <div className="flex items-center gap-1 text-xs mb-3">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span className="font-semibold text-gray-800">{product.rating}</span>
                    <span className="text-gray-400">({product.review_count})</span>
                </div>

                <div className="flex items-baseline gap-2 mb-4 mt-auto">
                    <span className="text-base font-bold text-red-600">
                        {formatPrice(product.price)}
                    </span>
                    {product.original_price && (
                        <span className="text-xs text-gray-400 line-through">
                            {formatPrice(product.original_price)}
                        </span>
                    )}
                </div>

                <button
                    type="button"
                    className="w-full bg-[#1B2B4B] hover:bg-[#142038] text-white text-sm font-medium py-2.5 rounded-xl flex items-center justify-center gap-2 transition"
                >
                    <ShoppingCart className="w-4 h-4" />
                    <span>Thêm vào giỏ</span>
                </button>
            </div>
        </div>
    );
}