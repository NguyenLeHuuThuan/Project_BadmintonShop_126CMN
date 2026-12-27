import React from "react";
import { MessageSquare } from "lucide-react";

export default function Footer() {
    return (
        <footer className="bg-[#1B2B4B] text-white mt-16 relative">
            <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
                <div>
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-8 h-8 bg-red-600 rounded-lg flex items-center justify-center font-bold">
                            B
                        </div>
                        <span className="text-lg font-bold">BadmintonShop</span>
                    </div>
                    <p className="text-sm text-gray-300 leading-relaxed">
                        Hệ thống bán lẻ dụng cụ cầu lông chính hãng dành cho người chơi phong
                        trào và chuyên nghiệp.
                    </p>
                </div>

                <div>
                    <h4 className="font-semibold mb-4">Thông tin liên hệ</h4>
                    <ul className="space-y-2 text-sm text-gray-300">
                        <li>268 Lý Thường Kiệt, Quận 10, TP. HCM</li>
                        <li>Hotline: 1900 6868 (8:00 - 21:00)</li>
                        <li>Email: hotro@badmintonshop.vn</li>
                    </ul>
                </div>

                <div>
                    <h4 className="font-semibold mb-4">Chính sách hỗ trợ</h4>
                    <ul className="space-y-2 text-sm text-gray-300">
                        <li><a href="#" className="hover:text-white">Chính sách vận chuyển</a></li>
                        <li><a href="#" className="hover:text-white">Chính sách đổi trả</a></li>
                        <li><a href="#" className="hover:text-white">Chính sách bảo hành</a></li>
                        <li><a href="#" className="hover:text-white">Câu hỏi thường gặp</a></li>
                    </ul>
                </div>

                <div>
                    <h4 className="font-semibold mb-4">Kết nối với chúng tôi</h4>
                    <div className="flex items-center gap-2">
                        {["Facebook", "YouTube", "Instagram"].map((social) => (
                            <a
                                key={social}
                                href="#"
                                className="border border-gray-500 rounded-lg px-3 py-1.5 text-xs hover:bg-white/10 transition"
                            >
                                {social}
                            </a>
                        ))}
                    </div>
                </div>
            </div>

            <button
                type="button"
                className="fixed bottom-6 right-6 bg-red-600 hover:bg-red-700 text-white px-5 py-3 rounded-full shadow-lg flex items-center gap-2 text-sm font-medium z-50 transition"
            >
                <MessageSquare className="w-4 h-4" />
                Hỗ trợ trực tuyến
            </button>
        </footer>
    );
}