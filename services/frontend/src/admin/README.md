# Quản trị BadmintonShop

Mở `/admin/orders` hoặc `/admin?view=orders`. Dùng trang `/login` chung với tài khoản quản trị đã xác thực email. Màn hình quản lý đơn hàng kết nối trực tiếp với Laravel API `/api/admin/orders`.

| Tệp | Phụ trách |
| --- | --- |
| `AdminApp.jsx` | Layout chung, sidebar, drawer mobile, trang khung và màn hình 403 |
| `navigation.js` | Nhóm menu, khai báo view và kiểm tra đường dẫn quay lại |
| `Orders.jsx` | KPI từ database, tìm kiếm có debounce, lọc server-side, cập nhật hàng loạt, phân trang và xuất CSV |
| `OrderDetails.jsx` | Chi tiết đơn hàng từ API, thông tin giao hàng, sản phẩm, tiền hàng, chuyển trạng thái có kiểm tra luồng và in phiếu |
| `orderRepository.js`, `orderModel.js`, `../api/Admin/adminOrderApi.js` | Tầng gọi API thật (`/api/admin/orders`), chuẩn hóa lỗi, xuất CSV và quy tắc trạng thái đơn khớp Laravel |
| `components.jsx`, `format.js`, `admin.css` | Tiêu đề, KPI, bộ lọc, bảng, badge, xác nhận, toast, định dạng, bố cục responsive và bản in |

## Phiên quản trị

`POST /api/auth/login` tạo session chung cho ba vai trò. `RequireAccount` đọc vai trò từ `GET /api/auth/session` khi chuyển trang hoặc khi cửa sổ được kích hoạt lại. Khách chưa có phiên được chuyển đến `/login?intended=…`. Laravel kiểm tra đường dẫn nội bộ và chỉ trả đích quản trị cho vai trò Admin. Admin đăng nhập trực tiếp vào `/admin/dashboard`. Phiên khách hàng hoặc người bán đang mở đường dẫn Admin thấy màn hình 403 trong layout xác thực chung. Đăng xuất dùng `POST /api/auth/logout` và quay về `/login`.

## Ánh xạ dữ liệu từ Laravel API

| View model / API field | Nguồn dữ liệu |
| --- | --- |
| `customer` | `orders.user_id` liên kết `users.id` |
| `handler` | `orders.handled_by` liên kết `users.id` |
| `shipping` | Snapshot `shipping_name`, `shipping_phone`, `shipping_address` của đơn |
| `order_status` | Enum DB: `pending`, `confirmed`, `shipping`, `delivered`, `cancelled` |
| `payment_status`, `payment` | Trạng thái thanh toán từ `orders`, phương thức và mã giao dịch từ `payments` |
| `items` | `order_items` kèm `sku` và `variant_name` từ biến thể/sản phẩm |
| `subtotal`, `shipping_fee`, `discount_amount`, `total_amount` | Các cột cùng tên trong `orders`, đơn vị VND |
| `tracking_code`, `delivered_at`, `cancelled_at`, `cancellation_reason` | Các cột trạng thái và theo dõi vận đơn của bảng `orders` |
| `allowed_next_statuses` | Danh sách trạng thái kế tiếp hợp lệ do `AdminOrderService` tính toán |
