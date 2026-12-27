import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({ currentPage = 1, totalPages = 2, onPageChange }) {
    const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

    const handleSelect = (page) => {
        if (onPageChange && page >= 1 && page <= totalPages && page !== currentPage) {
            onPageChange(page);
        }
    };

    return (
        <div className="flex items-center justify-center gap-2 mt-10">
            <button
                type="button"
                onClick={() => handleSelect(currentPage - 1)}
                disabled={currentPage <= 1}
                aria-label="Trang trước"
                className="w-9 h-9 rounded-lg border border-gray-200 bg-white flex items-center justify-center text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
                <ChevronLeft className="w-4 h-4" />
            </button>

            {pages.map((page) => (
                <button
                    key={page}
                    type="button"
                    onClick={() => handleSelect(page)}
                    aria-current={page === currentPage ? "page" : undefined}
                    className={`w-9 h-9 rounded-lg text-sm font-medium border transition ${page === currentPage
                            ? "bg-[#1B2B4B] text-white border-[#1B2B4B]"
                            : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                        }`}
                >
                    {page}
                </button>
            ))}

            <button
                type="button"
                onClick={() => handleSelect(currentPage + 1)}
                disabled={currentPage >= totalPages}
                aria-label="Trang sau"
                className="w-9 h-9 rounded-lg border border-gray-200 bg-white flex items-center justify-center text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
                <ChevronRight className="w-4 h-4" />
            </button>
        </div>
    );
}