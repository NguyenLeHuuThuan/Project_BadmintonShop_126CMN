import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ProductsPage from "../pages/customer/ProductsPage";
import ProductDetailPage from "../pages/customer/ProductDetailPage";

export default function AppRoutes() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Navigate to="/products" replace />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/products/:id" element={<ProductDetailPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="*" element={<Navigate to="/products" replace />} />
            </Routes>
        </BrowserRouter>
    );
}