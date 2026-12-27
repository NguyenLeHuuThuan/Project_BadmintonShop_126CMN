export const groups = [
    ["Tổng quan", [["dashboard", "Tổng quan", "dashboard", "Chỉ số"]]],
    ["Tài khoản", [
        ["customers", "Khách hàng", "group", "Khách hàng"], ["sellers", "Người bán", "storefront", "Người bán"],
        ["approve-sellers", "Duyệt đăng ký", "how_to_reg", "Hồ sơ đăng ký"],
    ]],
    ["Kinh doanh", [
        ["stores", "Cửa hàng", "store", "Cửa hàng"], ["products", "Sản phẩm", "inventory_2", "Sản phẩm"],
        ["categories", "Danh mục & Thương hiệu", "category", "Danh mục"],
        ["orders", "Quản lý đơn hàng", "receipt_long", "Đơn hàng"], ["payments", "Thanh toán", "payments", "Giao dịch"],
    ]],
    ["Nội dung & Hệ thống", [
        ["reviews", "Đánh giá & Banner", "reviews", "Đánh giá"], ["coupons", "Mã giảm giá", "sell", "Mã giảm giá"],
        ["chatbot", "Chatbot & FAQ", "forum", "Câu hỏi"], ["reports", "Thống kê & Nhật ký", "monitoring", "Báo cáo"],
        ["settings", "Cấu hình", "settings", "Thiết lập"], ["profile", "Hồ sơ quản trị", "account_circle", "Thông tin"],
    ]],
];
export const views = Object.fromEntries(groups.flatMap(([, entries]) => entries.map(entry => [entry[0], entry])));
export function adminDestination(path) {
    if (typeof path === "string" && path.startsWith("/admin")) {
        const url = new URL(path, window.location.origin);
        if (url.origin === window.location.origin && (url.pathname === "/admin" || url.pathname === "/admin/")) {
            const view = url.searchParams.get("view");
            if (Object.hasOwn(views, view)) {
                url.searchParams.delete("view");
                return "/admin/" + view + url.search + url.hash;
            }
        }
        const pathname = url.pathname.replace(/\/$/, "");
        if (url.origin === window.location.origin && pathname.startsWith("/admin/") && Object.hasOwn(views, pathname.slice(7))) {
            return pathname + url.search + url.hash;
        }
    }
    return "/admin/orders";
}
