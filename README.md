# Badminton Shop – Dự Án CNM (Thầy Phúc)

Dự án gốc (Base / nhánh `main`) xây dựng website thương mại điện tử bán đồ cầu lông theo cấu trúc tham khảo từ `phucbienvan/cnm-2026-B` (`zTTCM_CNM`). Tài liệu này tổng hợp đầy đủ nghiệp vụ, kiến trúc, cấu trúc thư mục, cơ sở dữ liệu, hướng dẫn chạy (Docker & Local) và quy trình làm việc nhóm trên Git.

---

## 1. Giới thiệu & Mô hình kinh doanh

- **Mô hình kinh doanh**: **Mô hình 1 – Một cửa hàng duy nhất**.
- **Sản phẩm kinh doanh**: Vợt cầu lông, giày cầu lông, quả cầu lông, bao vợt/balo và phụ kiện cầu lông.

### Phân quyền 3 vai trò (`users.role`)

| Vai trò | Phạm vi | Quyền hạn chính |
| --- | --- | --- |
| **`admin`** | Toàn hệ thống | Quản lý người dùng (`customer`, `seller`, `admin`), khóa/mở tài khoản, quản lý danh mục (`categories`), thương hiệu (`brands`), kiểm duyệt đánh giá, thống kê doanh thu/hệ thống. |
| **`seller`** | Cửa hàng duy nhất | Chủ yếu quản lý **sản phẩm** (CRUD sản phẩm, thông số vợt, biến thể `3U/4U-G5` / size giày, tồn kho) và **đơn hàng** (xác nhận đơn, cập nhật trạng thái giao hàng, theo dõi thanh toán). |
| **`customer`** | Khách mua hàng | Đăng ký/đăng nhập, tìm kiếm & lọc sản phẩm, giỏ hàng, đặt hàng, thanh toán **Stripe** hoặc **COD**, theo dõi đơn hàng, đánh giá sản phẩm, dùng **Chatbot trợ lý** tư vấn đồ cầu lông. |

---

## 2. Công nghệ & Kiến trúc hệ thống

| Thành phần | Công nghệ | Thư mục | Cổng mặc định |
| --- | --- | --- | --- |
| **Frontend (FE)** | ReactJS (Vite, TailwindCSS, React Router, Axios) | `services/frontend/` | `http://localhost:5173` |
| **Backend (BE)** | PHP Laravel 13 API (Sanctum, Sail, Socialite, Stripe, Mailtrap) | `services/php/` | `http://localhost:8000` |
| **Chatbot AI** | Python FastAPI | `services/fastapi/` | `http://localhost:8001` |
| **Database** | MySQL 8.4 (file SQL mẫu chung + Laravel Migrations) | `database/badminton_shop.sql` | `localhost:3307` |
| **Cache / Queue** | Redis | `compose.yaml` | `localhost:6380` |

```text
[Trình duyệt / ReactJS (5173)]
        │
        ├── REST API (/api/*) ──────────────────▶ [Laravel API (8000)] ──▶ [MySQL (3306/3307)]
        │                                                 │              └── [Redis (6379/6380)]
        │                                                 ├── Mailtrap SMTP (OTP / Email đơn hàng)
        │                                                 ├── Google & Facebook OAuth (Socialite)
        │                                                 └── Stripe API & Webhook (Thanh toán)
        │
        └── Chatbot (/api/chat hoặc qua BE) ────▶ [FastAPI Chatbot (8001)] ──▶ [MySQL / LLM]
```

---

## 3. Cấu trúc thư mục (Viết code ở đâu?)

```text
.
├── compose.yaml                  # Docker Compose chung: php, frontend, fastapi, mysql, redis
├── .env.example                  # Biến môi trường chung cho Docker Compose (cổng, thông tin DB)
├── AGENTS.md                     # Tóm tắt quy ước repo cho nhóm
├── DATABASE_GUIDE.md             # Hướng dẫn kết nối MySQL Workbench & đồng bộ DB nhóm
├── database/
│   └── badminton_shop.sql        # Mẫu file MySQL chung (schema + dữ liệu mẫu đồ cầu lông)
└── services/
    ├── php/                      # === BACKEND LARAVEL ===
    │   ├── app/
    │   │   ├── Enums/            # Enum dùng chung (UserRole)
    │   │   ├── Http/
    │   │   │   ├── Controllers/Api/  # <-- Viết API Controller (Auth, Product, Order, Payment...)
    │   │   │   ├── Middleware/       # Đã có RoleMiddleware (alias 'role:admin,seller')
    │   │   │   ├── Requests/         # FormRequest validate dữ liệu đầu vào
    │   │   │   └── Resources/        # API Resource chuẩn hóa JSON trả về
    │   │   ├── Mail/             # Class Mailable gửi email qua Mailtrap
    │   │   ├── Models/           # 14 Model Eloquent khớp 1:1 với MySQL schema
    │   │   ├── Services/         # <-- Tầng xử lý nghiệp vụ (OrderService, StripeService...)
    │   │   └── Traits/           # ApiResponse (helper trả JSON chuẩn success/error)
    │   ├── config/               # Đã cấu hình sẵn cors.php, services.php (Google, Facebook, Stripe, FastAPI)
    │   ├── database/
    │   │   ├── migrations/       # Migration đồng bộ 1:1 với database/badminton_shop.sql
    │   │   └── seeders/          # DatabaseSeeder tạo tài khoản & sản phẩm mẫu
    │   ├── docker/               # Sail runtime (8.4/Dockerfile, mysql init) không phụ thuộc vendor/
    │   ├── resources/views/mails/# Template email Blade (Mailtrap)
    │   └── routes/api.php        # Khai báo các endpoint REST API (/api/...)
    │
    ├── frontend/                 # === FRONTEND REACTJS ===
    │   └── src/
    │       ├── api/              # Axios client & hàm gọi API BE/Chatbot
    │       ├── components/       # Component dùng chung (common/, chatbot/)
    │       ├── contexts/         # React Context (AuthContext, CartContext...)
    │       ├── hooks/            # Custom hooks
    │       ├── layouts/          # Layout khách hàng & Layout Admin/Seller
    │       ├── pages/
    │       │   ├── auth/         # Đăng nhập, Đăng ký, Xác thực OTP, Social callback
    │       │   ├── customer/     # Trang chủ, Sản phẩm, Chi tiết, Giỏ hàng, Thanh toán, Đơn hàng
    │       │   ├── seller/       # Quản lý sản phẩm, biến thể, tồn kho & đơn hàng
    │       │   └── admin/        # Quản lý users, seller, danh mục, thương hiệu, thống kê
    │       ├── routes/           # React Router & ProtectedRoute theo role
    │       └── utils/            # Hàm tiện ích (format tiền VND, ngày giờ...)
    │
    └── fastapi/                  # === CHATBOT TRỢ LÝ AI (Hybrid AI RAG + Vision) ===
        ├── api_server.py         # Entrypoint FastAPI (/health, /api/chat, /api/reindex, /api/memories)
        ├── tro_ly_v3.py          # Lõi Hybrid RAG (ChromaDB + Keyword RAG fallback + Ollama/Cloud Vision)
        ├── docs/                 # Tài liệu kiến thức cửa hàng (.md) cho RAG
        ├── requirements.txt      # 5 gói Python đã ghim phiên bản (fastapi, uvicorn, openai, chromadb, python-dotenv)
        ├── Dockerfile            # Image Python 3.13 + /app/data (named volume badminton-ai-data)
        └── .env.example          # Biến môi trường mẫu (CLOUD_API_KEY để trống)
```

---

## 4. Các chức năng bắt buộc & Phân chia module

1. **Auth, Mailtrap & Social Login**: Đăng ký + gửi mã OTP qua **Mailtrap** (`verify-code`, `resend-code`), đăng nhập `username`/`email` + `password` (Sanctum), đăng nhập **Google & Facebook** (`laravel/socialite` + bảng `social_accounts`), quản lý profile.
2. **Admin CRUD**: CRUD `users` (khóa/mở, phân quyền `seller`), CRUD `categories` & `brands`, kiểm duyệt `reviews`, thống kê tổng quan.
3. **Seller (Sản phẩm & Đơn hàng)**: CRUD `products` (thông số vợt JSON), CRUD `product_variants` (`3U/4U-G5`, size giày, tồn kho), xác nhận & cập nhật trạng thái đơn hàng (`pending` → `confirmed` → `shipping` → `delivered` / `cancelled`).
4. **Customer (Mua sắm & Thanh toán Stripe/COD)**: Xem/tìm/lọc sản phẩm, giỏ hàng (`carts`, `cart_items`), đặt hàng (`orders`, `order_items`), thanh toán **Stripe** (`stripe/stripe-php` + Webhook cập nhật `payments`) hoặc **COD**, gửi email xác nhận qua Mailtrap, đánh giá sản phẩm.
5. **Chatbot trợ lý AI**: Widget chat trên ReactJS kết nối `services/fastapi`, lưu hội thoại (`chat_sessions`, `chat_messages`), tư vấn chọn vợt/giày/phụ kiện theo lối đánh và ngân sách dựa trên sản phẩm thực tế của shop.

---

## 5. Cơ sở dữ liệu MySQL dùng chung

Schema chuẩn của cả nhóm nằm tại `database/badminton_shop.sql` và đồng bộ 1:1 với `services/php/database/migrations/`.

| Nhóm | Các bảng | Mục đích |
| --- | --- | --- |
| **Tài khoản & OAuth** | `users`, `social_accounts` | Tài khoản, phân quyền (`admin`/`seller`/`customer`), OTP Mailtrap, liên kết Google/Facebook. |
| **Danh mục cầu lông** | `categories`, `brands`, `products`, `product_variants` | Danh mục, thương hiệu, sản phẩm (có JSON thông số vợt/giày) và biến thể tồn kho. |
| **Giỏ hàng & Đơn hàng** | `carts`, `cart_items`, `orders`, `order_items` | Giỏ hàng, đơn đặt hàng, người xử lý (`handled_by`) và chi tiết dòng sản phẩm. |
| **Thanh toán** | `payments` | Giao dịch **Stripe** (`stripe_session_id`, `stripe_payment_intent_id`, webhook `payload`) và **COD**. |
| **Đánh giá & Chatbot** | `reviews`, `chat_sessions`, `chat_messages` | Đánh giá sản phẩm và lịch sử trò chuyện với Chatbot trợ lý. |

> **Quy tắc sửa & đồng bộ DB**: Xem hướng dẫn chi tiết về quy trình tạo Migration, đồng bộ nhóm sau khi `git pull` và kết nối MySQL Workbench tại **[DATABASE_GUIDE.md](./DATABASE_GUIDE.md)**.

---

## 6. Hướng dẫn chạy dự án

### Bước 0: Clone repo & Tạo các file `.env` (bắt buộc làm 1 lần đầu)

```sh
git clone https://github.com/NguyenLeHuuThuan/Project_BadmintonShop_126CMN.git
cd Project_BadmintonShop_126CMN
```

**Trên Git Bash / macOS / Linux:**
```sh
cp .env.example .env
cp services/php/.env.example services/php/.env
cp services/frontend/.env.example services/frontend/.env
cp services/fastapi/.env.example services/fastapi/.env
```

**Trên Windows PowerShell:**
```powershell
Copy-Item .env.example .env
Copy-Item services/php/.env.example services/php/.env
Copy-Item services/frontend/.env.example services/frontend/.env
Copy-Item services/fastapi/.env.example services/fastapi/.env
```

---

### Cách 1: Chạy toàn bộ bằng Docker Compose (Khuyến nghị)

> Phù hợp cho **mọi máy** — chỉ cần cài **Docker Desktop** (Docker Compose v2), **không cần cài PHP, Composer, NodeJS hay Python trên máy thật**.

```sh
# 1a. Nếu máy ĐÃ CÓ MySQL (MySQL Workbench / XAMPP / Laragon): chỉ chạy 4 service (php, frontend, fastapi, redis)
docker compose up -d --build

# 1b. Nếu máy CHƯA CÓ MySQL: chạy cả 5 service (kèm container mysql ở cổng 3307)
docker compose --profile docker-mysql up -d --build

# 2. Tạo APP_KEY cho Laravel (chỉ chạy 1 lần đầu khi APP_KEY đang trống)
docker compose exec php php artisan key:generate

# 3. Tạo bảng MySQL & nạp dữ liệu mẫu (admin/seller/customer + sản phẩm cầu lông)
docker compose exec php php artisan migrate --seed
```

> **Lưu ý ở lần chạy đầu tiên**:
> - `Dockerfile` của Sail đã nằm sẵn trong `services/php/docker/8.4/`, nên chạy được ngay mà không cần có sẵn thư mục `vendor/`.
> - Nếu chưa có `services/php/vendor/`, container `php` sẽ **tự động chạy `composer install`** trong lần khởi động đầu (đợi khoảng 1–2 phút; có thể theo dõi tiến độ bằng `docker compose logs -f php`).
> - Nếu máy đã có sẵn PHP >= 8.3 & Composer, bạn vẫn có thể chạy `composer --working-dir=services/php install` trước rồi `docker compose up -d --build` như bình thường.

#### Kiểm tra các dịch vụ sau khi khởi chạy
- **Frontend ReactJS**: http://localhost:5173
- **Backend Laravel API**: http://localhost:8000 (Health check: http://localhost:8000/api/health)
- **FastAPI Chatbot Swagger**: http://localhost:8001/docs (Health check: http://localhost:8001/health)
- **MySQL**: `127.0.0.1:3307` (`database: badminton_shop`, `user: sail`, `password: password`)
- **Redis**: `127.0.0.1:6380`

#### Các lệnh Docker thường dùng
```sh
docker compose ps                                # Xem trạng thái các container
docker compose logs -f php frontend fastapi      # Xem log realtime
docker compose exec php php artisan test         # Chạy test Backend
docker compose exec php composer install         # Cài lại gói PHP khi pull composer.lock mới
docker compose exec frontend npm install         # Cài lại gói FE khi pull package-lock.json mới
docker compose up -d --build fastapi             # Rebuild riêng FastAPI khi sửa requirements.txt
docker compose down                              # Dừng toàn bộ stack (vẫn giữ dữ liệu DB)
docker compose down -v                           # Dừng và xóa sạch volume DB để làm lại từ đầu
```

---

### Cách 2: Chạy cục bộ (Local — dành cho máy đã cài PHP >= 8.3, Composer, NodeJS >= 20)

Có thể chạy **chỉ MySQL & Redis bằng Docker**, còn Laravel & ReactJS chạy trực tiếp trên máy thật cho nhanh:

1. **Khởi động MySQL & Redis** (hoặc dùng MySQL sẵn có từ XAMPP/Laragon):
   ```sh
   docker compose up -d mysql redis
   ```
2. **Chỉnh kết nối DB trong `services/php/.env`**:
   - Nếu dùng MySQL từ Docker: đổi `DB_HOST=127.0.0.1` và `DB_PORT=3307` (`DB_USERNAME=sail`, `DB_PASSWORD=password`).
   - Nếu dùng MySQL từ XAMPP/Laragon: đổi `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USERNAME=root`, `DB_PASSWORD=` (tạo trước database `badminton_shop`).
   - Chỉnh `REDIS_HOST=127.0.0.1`, `REDIS_PORT=6380` (nếu dùng Redis Docker).
3. **Chạy Backend Laravel** (Terminal 1):
   ```sh
   cd services/php
   composer install
   php artisan key:generate
   php artisan migrate --seed
   php artisan serve --port=8000
   ```
4. **Chạy Frontend ReactJS** (Terminal 2):
   ```sh
   cd services/frontend
   npm install
   npm run dev
   ```
5. **Chạy FastAPI Chatbot (tùy chọn — ngoài Docker)** (Terminal 3, cần Python >= 3.11):
   ```sh
   cd services/fastapi
   python -m venv .venv
   # Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn api_server:app --reload --port 8001
   ```
   *(Hoặc chạy bằng Docker chỉ với 1 lệnh `docker compose up -d --build`. Chi tiết 3 chế độ Ollama/Groq Cloud/Local xem **[CHATBOT_GUIDE.md](./CHATBOT_GUIDE.md)**.)*

---

### Cách import trực tiếp file MySQL mẫu chung (`database/badminton_shop.sql`)

Nếu không dùng `php artisan migrate --seed`, bạn có thể nạp trực tiếp schema + dữ liệu mẫu từ `database/badminton_shop.sql`:
- **Bằng MySQL CLI**:
  ```sh
  mysql -h 127.0.0.1 -P 3307 -u root -ppassword < database/badminton_shop.sql
  ```
- **Bằng phpMyAdmin / MySQL Workbench / DBeaver**: Mở file `database/badminton_shop.sql` và chạy thực thi (Run SQL Script).
- **Tự động nạp khi tạo container MySQL mới**: Bỏ comment dòng mount `./database/badminton_shop.sql` trong `compose.yaml` (chỉ dùng **1 trong 2** cách: hoặc import SQL, hoặc `php artisan migrate --seed` để tránh lỗi trùng bảng).

---

### Tài khoản mẫu (Mật khẩu chung: `password123`)

| Vai trò | Email | Username |
| --- | --- | --- |
| Admin | `admin@badmintonshop.local` | `admin` |
| Seller | `seller@badmintonshop.local` | `seller` |
| Customer | `customer@badmintonshop.local` | `customer` |

> **Cấu hình dịch vụ bên thứ 3 (khi làm tính năng tương ứng)**: Điền các biến `MAIL_*` (Mailtrap), `GOOGLE_*`, `FACEBOOK_*`, `STRIPE_*` trong `services/php/.env`, `VITE_STRIPE_PUBLIC_KEY` trong `services/frontend/.env`, và `CLOUD_API_KEY` (tùy chọn, Groq) trong `services/fastapi/.env`. Hướng dẫn đầy đủ cho Chatbot xem **[CHATBOT_GUIDE.md](./CHATBOT_GUIDE.md)**.

---

## 7. Quy ước API & Làm việc nhóm trên Git

### Định dạng JSON API thống nhất (dùng sẵn trait `App\Traits\ApiResponse`)

```json
// Thành công
{ "success": true, "message": "Mô tả kết quả", "data": {} }

// Thất bại / Lỗi validate
{ "success": false, "message": "Mô tả lỗi", "errors": {} }
```

### Quy trình Git bắt buộc

1. **Không push trực tiếp** code tính năng lên nhánh `main`.
2. Luôn cập nhật `main` mới nhất trước khi tách nhánh:
   ```sh
   git checkout main
   git pull origin main
   git checkout -b feat/<ten-thanh-vien>-<ten-chuc-nang>
   ```
   Ví dụ: `feat/thuan-auth-social-login`, `feat/nam-stripe-payment`, `feat/linh-seller-products`, `feat/minh-chatbot-rag`.
3. **Không commit** các file/thư mục nhạy cảm hoặc sinh tự động: `.env`, `vendor/`, `node_modules/`, `.venv/`, `dist/`.
4. Khi xong tính năng, mở **Pull Request (PR)** vào `main`, mô tả rõ API/UI đã làm và cách test để thành viên khác review trước khi merge.

## 8. Xác thực tài khoản

Giao diện React mở tại `http://localhost:5173/login`. Các API xác thực nằm dưới `/api/auth` và dùng cookie session Laravel. Trong Docker Compose, đặt cấu hình bên dưới trong `services/php/.env` và giữ cùng hostname `localhost` cho frontend và backend.

```dotenv
APP_URL=http://localhost:8000
FRONTEND_URL=http://localhost:5173

SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_ENCRYPT=true
SESSION_PATH=/
SESSION_DOMAIN=null
SESSION_SECURE_COOKIE=false
SESSION_HTTP_ONLY=true
SESSION_SAME_SITE=lax
SANCTUM_STATEFUL_DOMAINS=localhost:5173
CACHE_STORE=database

MAIL_MAILER=smtp
MAIL_SCHEME=null
MAIL_HOST=sandbox.smtp.mailtrap.io
MAIL_PORT=2525
MAIL_USERNAME=
MAIL_PASSWORD=
MAIL_FROM_ADDRESS="no-reply@badmintonshop.local"
MAIL_FROM_NAME="BadmintonShop"

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:8000/auth/google/callback

FACEBOOK_CLIENT_ID=
FACEBOOK_CLIENT_SECRET=
FACEBOOK_REDIRECT_URI=http://localhost:8000/auth/facebook/callback
```

Lấy tài khoản SMTP trong **Mailtrap → Email Testing → Sandbox → SMTP Settings**. Nếu nhà cung cấp OAuth chưa xác nhận được quyền sở hữu email hiện tại, ứng dụng sẽ gửi một OTP trước khi tạo hoặc liên kết tài khoản. Khi triển khai HTTPS, bật `SESSION_SECURE_COOKIE=true`. Nếu SPA và API dùng hai subdomain, đặt `SESSION_DOMAIN` theo miền cha dùng chung và cập nhật `FRONTEND_URL`, `SANCTUM_STATEFUL_DOMAINS` và CORS tương ứng.

Cấu hình frontend dùng `VITE_API_URL=http://localhost:8000/api`. Sau khi đổi biến môi trường Laravel, chạy `docker compose exec php php artisan config:clear` từ thư mục gốc. Auth sử dụng các bảng hiện có, nên cơ sở dữ liệu đã migrate đầy đủ có thể dùng ngay.

### Cấu hình đăng nhập Google và Facebook

**Google.** Mở dự án trong **Google Cloud Console → Google Auth Platform**. Điền thông tin ứng dụng ở **Branding**, chọn nhóm người dùng trong **Audience** và thêm tài khoản kiểm thử nếu cấu hình yêu cầu. Trong **Clients → Create client**, chọn **Web application**. Thêm `http://localhost:8000/auth/google/callback` vào **Authorized redirect URIs**. Lưu **Client ID** và **Client secret** vào hai biến `GOOGLE_CLIENT_*` trong `services/php/.env`. [Hướng dẫn Google](https://developers.google.com/identity/protocols/oauth2/web-server#creatingcred)

**Facebook.** Trong **Meta for Developers → My Apps → Create App**, chọn trường hợp sử dụng **Authenticate and request data from users with Facebook Login**. Vào **Use cases → Customize → Settings** của Facebook Login, bật **Client OAuth Login** và **Web OAuth Login**. URI local là `http://localhost:8000/auth/facebook/callback`. Dùng **Development mode** và một tài khoản có vai trò trong app. Dashboard có thể báo đã cho phép `http://localhost` trong chế độ này. Nếu hiển thị ô **Valid OAuth Redirect URIs** cho localhost, điền nguyên URI trên. Vào **App settings → Basic** lấy **App ID** và **App Secret** cho hai biến `FACEBOOK_CLIENT_*`. Kiểm tra quyền `email` ở phần **Permissions and features**. [Luồng Facebook Login](https://developers.facebook.com/documentation/facebook-login/guides/advanced/manual-flow), [Chế độ kiểm thử Meta](https://developers.facebook.com/docs/apps/managing-development-cycle)

Lưu `services/php/.env`, chạy `docker compose exec -T php php artisan config:clear`, rồi thử tại `http://localhost:5173/login`. Khi kiểm thử với Mailtrap Sandbox, mở hộp thư sandbox để lấy OTP nếu ứng dụng yêu cầu xác nhận email.
