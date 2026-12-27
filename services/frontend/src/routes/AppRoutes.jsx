import { lazy, Suspense } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useSearchParams } from "react-router-dom";
import HomePage from "../pages/customer/HomePage";
import ProductsPage from "../pages/customer/ProductsPage";
import ProductDetailPage from "../pages/customer/ProductDetailPage";
import CartPage from "../pages/customer/CartPage";
import SellerDashboardPage from "../pages/seller/SellerDashboardPage";
import SellerProductsPage from "../pages/seller/SellerProductsPage";
import SellerOrdersPage from "../pages/seller/SellerOrdersPage";
import SellerRevenuePage from "../pages/seller/SellerRevenuePage";
import SellerLayout from "../layouts/Seller/SellerLayout";

import SellerStorePage from "../pages/seller/SellerStorePage";


import AdminAccountsPage from "../pages/admin/AdminAccountsPage";
import AdminProductsPage from "../pages/admin/AdminProductsPage";
import AuthPage from "../pages/auth/AuthPage";
import OAuthSuccessToast from "../pages/auth/OAuthSuccessToast";
import RequireAccount from "./RequireAccount";

const AUTH_PAGES = ["login", "register", "forgot-password", "verify-email", "reset-code", "verify-social", "reset-password"];
const AdminApp = lazy(() => import("../admin/AdminApp"));
const ProfilePage = lazy(() => import("../pages/customer/ProfilePage"));
const AdminForbidden = lazy(() => import("../admin/AdminApp").then(module => ({ default: module.AdminForbidden })));


function SellerModulePlaceholder({ title, owner }) {
    return (
        <SellerLayout breadcrumb={title}>
            <section className="rounded-xl bg-seller-surface border border-seller-outline-variant p-6 flex flex-col gap-3 max-w-2xl">
                <h1 className="font-seller-headline text-[22px] font-bold text-seller-secondary">
                    {title}
                </h1>
                <p className="font-seller-body text-sm text-seller-on-surface-variant">
                    Phân hệ này thuộc phạm vi phụ trách của{" "}
                    <strong className="font-seller-headline font-semibold text-seller-on-surface">
                        {owner}
                    </strong>
                    . Bạn có thể chuyển nhanh tới các màn hình đã hoàn thiện của nhóm bên dưới.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                    <Link
                        to="/seller/dashboard"
                        className="px-4 py-2 rounded-lg bg-seller-primary hover:bg-seller-primary-hover text-white font-seller-headline font-semibold text-xs transition-colors duration-150"
                    >
                        Về Dashboard người bán
                    </Link>
                    <Link
                        to="/seller/products"
                        className="px-4 py-2 rounded-lg border border-seller-outline-variant bg-seller-surface text-seller-on-surface font-seller-headline font-semibold text-xs hover:border-seller-primary transition-colors duration-150"
                    >
                        Quản lý sản phẩm & Tồn kho
                    </Link>
                    <Link
                        to="/seller/orders"
                        className="px-4 py-2 rounded-lg border border-seller-outline-variant bg-seller-surface text-seller-on-surface font-seller-headline font-semibold text-xs hover:border-seller-primary transition-colors duration-150"
                    >
                        Quản lý đơn hàng & Đánh giá
                    </Link>
                </div>
            </section>
        </SellerLayout>
    );
}

function SellerFinanceRoute() {
    const [searchParams] = useSearchParams();
    const view = searchParams.get("view");
    if (!view || view === "revenue") {
        return <SellerRevenuePage />;
    }
    if (view === "notifications") {
        return (
            <SellerModulePlaceholder
                title="Thông báo"
                owner="Thành viên nhóm"
            />
        );
    }
    return (
        <SellerModulePlaceholder
            title="Hồ sơ & Đổi mật khẩu"
            owner="Thành viên nhóm"
        />
    );
}

export default function AppRoutes() {
    return (
        <BrowserRouter>
            <OAuthSuccessToast />
            <Routes>
                <Route element={<RequireAccount roles={["admin"]} editable forbidden={<Suspense><AdminForbidden /></Suspense>} />}>
                    <Route path="/admin/*" element={<Suspense fallback={<p role="status">Đang tải trang quản trị…</p>}><AdminApp /></Suspense>} />
                </Route>
                {AUTH_PAGES.map((mode) => (
                    <Route key={mode} path={`/${mode}`} element={<AuthPage key={mode} mode={mode} />} />
                ))}
                {/* Customer Routes (tích hợp từ develop: Nhật & Thuận) */}
                <Route path="/" element={<HomePage />} />
                <Route path="/home" element={<Navigate to="/" replace />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/products/:id" element={<ProductDetailPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route element={<RequireAccount roles={["customer"]} editable />}>
                    <Route path="/profile/*" element={<Suspense fallback={<p role="status" className="p-6 text-center">Đang tải tài khoản…</p>}><ProfilePage /></Suspense>} />
                </Route>

                {/* Seller Routes (Dashboard của Quân, Sản phẩm/Đơn hàng của Tài và Doanh thu của Nhật) */}
                <Route element={<RequireAccount roles={["seller", "admin"]} />}>
                    <Route path="/seller" element={<Navigate to="/seller/dashboard" replace />} />
                    <Route path="/seller/dashboard" element={<SellerDashboardPage />} />
                    <Route path="/seller/products" element={<SellerProductsPage />} />
                    <Route path="/seller/orders" element={<SellerOrdersPage />} />
                    <Route path="/seller/revenue" element={<SellerRevenuePage />} />
                    <Route
                        path="/seller/store"
                        element={<SellerStorePage/>}
                    />
                    <Route path="/seller/finance" element={<SellerFinanceRoute />} />
                </Route>

                {/* Admin Routes */}
                <Route path="/admin" element={<Navigate to="/admin/customers" replace />} />
                <Route path="/admin/customers" element={<AdminAccountsPage />} />
                <Route path="/admin/products" element={<AdminProductsPage />} />

                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    );
}
