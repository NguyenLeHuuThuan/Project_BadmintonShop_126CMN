import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import ProductsPage from "../pages/customer/ProductsPage";
import SellerProductsPage from "../pages/seller/SellerProductsPage";
import SellerOrdersPage from "../pages/seller/SellerOrdersPage";
import SellerLayout from "../layouts/Seller/SellerLayout";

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
          . Bạn có thể chuyển nhanh tới các màn hình đã hoàn thiện của Tài bên dưới.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            to="/seller/products"
            className="px-4 py-2 rounded-lg bg-seller-primary hover:bg-seller-primary-hover text-white font-seller-headline font-semibold text-xs transition-colors duration-150"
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

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/products" replace />} />
        <Route path="/products" element={<ProductsPage />} />

        <Route path="/seller" element={<Navigate to="/seller/products" replace />} />
        <Route path="/seller/products" element={<SellerProductsPage />} />
        <Route path="/seller/orders" element={<SellerOrdersPage />} />
        <Route
          path="/seller/dashboard"
          element={
            <SellerModulePlaceholder
              title="Dashboard người bán"
              owner="Quân"
            />
          }
        />
        <Route
          path="/seller/store"
          element={
            <SellerModulePlaceholder
              title="Thông tin cửa hàng"
              owner="Thuận"
            />
          }
        />
        <Route
          path="/seller/finance"
          element={
            <SellerModulePlaceholder
              title="Doanh thu, Thông báo & Tài khoản"
              owner="Thành viên nhóm"
            />
          }
        />

        <Route path="*" element={<Navigate to="/products" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
