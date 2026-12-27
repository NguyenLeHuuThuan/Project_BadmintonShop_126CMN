# Quản trị BadmintonShop

Mở `/admin/orders` hoặc `/admin?view=orders`. Dùng trang `/login` chung với tài khoản quản trị đã xác thực email. Bộ dữ liệu gồm 40 đơn mẫu của một cửa hàng. Thay đổi được giữ khi chuyển giữa các view trong SPA và được đặt lại khi tải lại trang.

| Tệp | Phụ trách |
| --- | --- |
| `AdminApp.jsx` | Layout chung, sidebar, drawer mobile, trang khung và màn hình 403 |
| `navigation.js` | Nhóm menu, khai báo view và kiểm tra đường dẫn quay lại |
| `Orders.jsx` | KPI, tìm kiếm, lọc, chọn nhiều đơn, phân trang và xuất CSV |
| `OrderDetails.jsx` | Địa chỉ giao, sản phẩm, tiền hàng, chuyển trạng thái, lịch sử và in phiếu |
| `orderRepository.js`, `mockOrderRepository.js`, `orderModel.js` | Điểm nối nguồn dữ liệu, repository mô phỏng và quy tắc trạng thái đơn |
| `components.jsx`, `format.js`, `admin.css` | Tiêu đề, KPI, bộ lọc, bảng, badge, xác nhận, toast, định dạng, bố cục responsive và bản in |

## Phiên quản trị

`POST /api/auth/login` tạo session chung cho ba vai trò. `RequireAccount` đọc vai trò từ `GET /api/auth/session` khi chuyển trang hoặc khi cửa sổ được kích hoạt lại. Khách chưa có phiên được chuyển đến `/login?intended=…`. Laravel kiểm tra đường dẫn nội bộ và chỉ trả đích quản trị cho vai trò Admin. Admin đăng nhập trực tiếp vào `/admin/dashboard`. Phiên khách hàng hoặc người bán đang mở đường dẫn Admin thấy màn hình 403 trong layout xác thực chung. Đăng xuất dùng `POST /api/auth/logout` và quay về `/login`.

## Kiểm tra giao diện

- Desktop: Mở 15 mục trong sidebar, kiểm tra breadcrumb, tiêu đề, trạng thái menu, KPI, chiều cao ô lọc và căn lề của các cột.
- Mobile: Mở drawer, đổi phân hệ, cuộn bảng và kiểm tra cả phần chi tiết đơn. Chỉ vùng bảng cuộn ngang, header vẫn cố định khi cuộn dọc.
- Xác thực: Mở link Admin khi chưa đăng nhập, đăng nhập Admin và kiểm tra đường dẫn quay lại. Thử lại với phiên người bán hoặc khách hàng để kiểm tra 403. Sau đăng xuất, thử mở lại URL Admin.

## Ánh xạ dữ liệu khi nối API

| View model | Nguồn dữ liệu |
| --- | --- |
| `customer_id`, `customer` | `orders.user_id` liên kết `users.id` |
| `shipping_address_json` | Snapshot từ `shipping_name`, `shipping_phone`, `shipping_address` của đơn |
| `status` | `orders.order_status` chuyển sang chữ hoa, riêng `delivered` tương ứng `COMPLETED` |
| `payment_status`, `payment` | Trạng thái thanh toán từ đơn, phương thức và mã giao dịch từ `payments` theo `order_id` |
| `items` | `order_items` theo `order_id`. Tên biến thể từ `variant_name`, thành tiền từ `line_total`, SKU qua tham chiếu biến thể |
| `subtotal`, `shipping_fee`, `discount_amount`, `total_amount` | Các cột cùng tên trong `orders`, đơn vị VND |
| `store_id`, `coupon_id`, `carrier`, `tracking_code`, `history` | Tham chiếu hoặc dữ liệu mô phỏng cho màn hình quản trị |

Repository mô phỏng thêm `PACKING`, `RETURN_REQUESTED`, `REFUNDED` cho vòng đời đơn. Mỗi lần đổi trạng thái ghi nguồn, đích, lý do, ID quản trị viên và thời điểm. Thao tác hàng loạt kiểm tra tất cả đơn trước khi cập nhật. KPI doanh thu cộng tổng tiền của các đơn đang ở trạng thái thanh toán `PAID`. Khi nối API thật, các endpoint quản trị cần kiểm tra quyền phía Laravel và lưu giao dịch cập nhật cùng lịch sử.
