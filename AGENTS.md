# Repository Layout - Badminton Shop (CNM)

## Business Model
**Mô hình 1 – Một cửa hàng duy nhất**:
- `admin`: Quản lý toàn hệ thống (users, seller, danh mục, thương hiệu, sản phẩm, đơn hàng, báo cáo).
- `seller`: Quản lý cửa hàng duy nhất (chủ yếu quản lý sản phẩm, tồn kho, biến thể và xử lý đơn hàng).
- `customer`: Khách hàng (duyệt/tìm kiếm sản phẩm, giỏ hàng, đặt hàng, thanh toán Stripe/COD, đánh giá, sử dụng chatbot trợ lý).

## Directory Structure
- `compose.yaml`: Docker Compose chung (PHP Laravel, ReactJS Frontend, FastAPI Chatbot, MySQL 8.4, Redis). Chạy các lệnh Docker Compose từ thư mục gốc.
- `database/badminton_shop.sql`: File mẫu MySQL dùng chung (schema + dữ liệu mẫu đồ cầu lông), đồng bộ 1:1 với Laravel Migrations & Seeders.
- `services/php`: Backend API Laravel (PHP >= 8.3, Sanctum, Mailtrap, Social Login Google/Facebook, Stripe). Chạy PHP, Composer, Artisan, PHPUnit tại thư mục này.
- `services/frontend`: Frontend SPA ReactJS (Vite + React Router + Axios + TailwindCSS). Chạy `npm` tại thư mục này.
- `services/fastapi`: Microservice Python FastAPI cho tính năng Chatbot trợ lý AI tư vấn sản phẩm cầu lông.

## Team Git Conventions
- Nhánh gốc: `main` (chỉ merge qua Pull Request đã review & pass test).
- Nhánh tính năng: `feat/<ten-thanh-vien>-<ten-chuc-nang>` (ví dụ: `feat/thuan-auth-social-login`, `feat/nam-stripe-payment`).
- API response chuẩn: `{ "success": true|false, "message": "...", "data": ... }`.
