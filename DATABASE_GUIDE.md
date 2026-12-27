# Hướng Dẫn Sử Dụng & Đồng Bộ Database (MySQL)

Tài liệu này hướng dẫn cách sử dụng, kết nối **MySQL Workbench** và quy trình **đồng bộ thay đổi Database** cho toàn bộ thành viên trong nhóm.

---

## 1. Nguyên tắc chung

- Schema chuẩn của cả nhóm nằm tại [`database/badminton_shop.sql`](./database/badminton_shop.sql) và đồng bộ 1:1 với thư mục [`services/php/database/migrations/`](./services/php/database/migrations/).
- Tuyệt đối **không chỉ sửa tay bằng chuột trong MySQL Workbench** (vì chỉ có máy bạn thay đổi, các thành viên khác `git pull` sẽ không nhận được và code sẽ bị lỗi thiếu bảng/cột).

---

## 2. Quy trình khi có thành viên thêm/sửa bảng hoặc cột

### A. Dành cho người chỉnh sửa DB

1. **Tạo file Laravel Migration mới** (để Git lưu lại lịch sử thay đổi DB dưới dạng code):
   ```sh
   docker compose exec php php artisan make:migration add_ten_cot_to_ten_bang_table
   ```
   *(Nếu chạy PHP trực tiếp trên máy không qua Docker thì bỏ `docker compose exec php` và chạy trong `services/php/`).*
2. Mở file vừa tạo trong `services/php/database/migrations/`, viết code thêm bảng/cột (và hàm `down()` để rollback nếu cần).
3. Chạy migration để áp dụng lên DB trên máy mình:
   ```sh
   docker compose exec php php artisan migrate
   ```
4. **Cập nhật đồng bộ file `database/badminton_shop.sql`** (và `services/php/database/seeders/DatabaseSeeder.php` nếu có thêm dữ liệu mẫu mới).
5. **Ghi chú rõ trong Pull Request (PR)** và nhắn nhóm:
   > *"PR này có thay đổi DB (thêm bảng/cột ...), mọi người `git pull` xong nhớ chạy `php artisan migrate`."*

### B. Dành cho các thành viên khác sau khi `git pull`

- Chạy lệnh sau để Laravel tự cập nhật **chỉ các file migration mới** mà **không làm mất dữ liệu đang có**:
  ```sh
  docker compose exec php php artisan migrate
  ```
- Nếu cần xóa hết bảng cũ và tạo lại toàn bộ từ đầu kèm dữ liệu mẫu:
  ```sh
  docker compose exec php php artisan migrate:fresh --seed
  ```

---

## 3. Hai cách chạy MySQL của dự án

### Cách 1: Dùng MySQL đã cài sẵn trên máy (MySQL Workbench / XAMPP / Laragon – cổng `3306`)

1. Mở MySQL Workbench, chạy file `database/badminton_shop.sql` để tạo schema `badminton_shop` (hoặc tạo schema trống `badminton_shop` rồi chạy `artisan migrate --seed`).
2. Cấp quyền cho container Docker (`php`, `fastapi`) kết nối được vào MySQL cổng `3306` trên máy thật:
   ```sql
   CREATE USER IF NOT EXISTS 'sail'@'localhost' IDENTIFIED BY 'password';
   GRANT ALL PRIVILEGES ON badminton_shop.* TO 'sail'@'localhost';

   CREATE USER IF NOT EXISTS 'sail'@'%' IDENTIFIED BY 'password';
   GRANT ALL PRIVILEGES ON badminton_shop.* TO 'sail'@'%';

   FLUSH PRIVILEGES;
   ```
3. Trong `services/php/.env` và `services/fastapi/.env`, đặt:
   ```env
   DB_HOST=host.docker.internal
   DB_PORT=3306
   DB_DATABASE=badminton_shop
   DB_USERNAME=sail
   DB_PASSWORD=password
   ```
4. Chạy Docker chỉ gồm 4 service (`php`, `frontend`, `fastapi`, `redis`):
   ```sh
   docker compose up -d
   ```

### Cách 2: Dùng MySQL của Docker (khi máy chưa cài MySQL – cổng `3307`)

1. Trong `services/php/.env` và `services/fastapi/.env`, giữ mặc định `DB_HOST=mysql`, `DB_PORT=3306`.
2. Khởi động cả 5 service kèm MySQL Docker:
   ```sh
   docker compose --profile docker-mysql up -d --build
   docker compose exec php php artisan migrate --seed
   ```
3. Nếu muốn xem dữ liệu bằng MySQL Workbench, tạo Connection mới trỏ về:
   - **Hostname**: `127.0.0.1` | **Port**: `3307`
   - **Username**: `sail` | **Password**: `password` | **Default Schema**: `badminton_shop`

---

## 4. Kiểm tra kết nối & Xử lý lỗi nhanh

- **Kiểm tra Laravel đã nối được DB chưa**:
  - Mở `http://localhost:8000/api/health` → thấy `"database": "connected"` là thành công.
  - Hoặc chạy: `docker compose exec php php artisan migrate:status`
- **Gặp `ERROR Migration table not found.`**:
  - Nghĩa là Laravel **đã kết nối thành công** vào MySQL, nhưng do bạn nạp DB bằng file `.sql` nên chưa có bảng ghi chú `migrations`.
  - Nếu muốn dùng `artisan migrate` về sau, chạy 1 lần: `docker compose exec php php artisan migrate:fresh --seed`.
- **Gặp `Access denied for user 'sail'@'localhost'` khi nối vào cổng `3306`**:
  - Chạy lại đoạn SQL tạo user `'sail'@'localhost'` và `'sail'@'%'` ở Mục 3 (Cách 1) rồi chạy `docker compose exec php php artisan config:clear`.
