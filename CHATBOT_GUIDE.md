# Hướng Dẫn Cấu Hình & Chạy Chatbot AI (Hybrid AI RAG + Groq Cloud)

Tài liệu này hướng dẫn toàn bộ thành viên trong nhóm cách lấy **`CLOUD_API_KEY` (Groq)**, thiết lập **Ollama Local**, tránh đụng cổng **`8001`** với Docker và cách cập nhật kiến thức cho Chatbot của dự án.

---

## 1. Luồng hoạt động giữa Web, Laravel và AI Chatbot

```text
[Frontend ReactJS (5173)]
        │  (/api/chat/*)
        ▼
[Backend Laravel (8000)] ── Đọc sản phẩm/tồn kho/giá thật từ MySQL (ChatProductCatalogService)
        │  (gọi qua FASTAPI_URL trong services/php/.env)
        ▼
[AI Chatbot FastAPI (8001)]
        ├── Tìm kiến thức cửa hàng trong docs/ (bge-m3 + ChromaDB trên Ollama Local)
        ├── Câu nhạy cảm / FAQ ngắn ──▶ Model Local trên Ollama (`tro-ly-it` hoặc `qwen2.5:3b`)
        └── Câu tư vấn sâu / Đọc ảnh (Vision) ──▶ Cloud API Groq (dùng CLOUD_API_KEY)
```

> **Lưu ý:**
> - Toàn bộ dữ liệu sản phẩm thật (tên, giá, hãng, thông số, tồn kho) do **Laravel tự lấy từ MySQL** rồi gửi kèm sang Chatbot qua `product_context`.
> - Phần kiến thức cẩm nang chọn vợt và chính sách shop nằm trong thư mục [`AI_RAG/docs/`](./AI_RAG/docs/).
> - Hiện tại trong repo đang có khung [`services/fastapi/`](./services/fastapi/) (của Docker) và [`AI_RAG/`](./AI_RAG/) (module AI chạy thực tế trên cổng `8001`). Xem mục **4** bên dưới để tránh trùng cổng `8001`.

---

## 2. Cách lấy `CLOUD_API_KEY` miễn phí trên Groq (đúng chuẩn dự án)

Trong [`AI_RAG/.env.example`](./AI_RAG/.env.example), dự án đã cấu hình sẵn địa chỉ Cloud là **Groq** (`https://api.groq.com/openai/v1`) cùng 3 model được Groq hỗ trợ:
- `CLOUD_MODEL=openai/gpt-oss-120b`
- `CLOUD_FALLBACK_MODEL=openai/gpt-oss-20b`
- `CLOUD_VISION_MODEL=qwen/qwen3.8-27b`

Vì mọi kết nối đã được code sẵn trong [`AI_RAG/tro_ly_v3.py`](./AI_RAG/tro_ly_v3.py), bạn **không cần khai báo tên dự án, localhost hay database gì trên Groq**. Chỉ cần làm đúng 3 bước:

1. Truy cập: https://console.groq.com/keys
2. Đăng nhập bằng tài khoản **Google** hoặc **GitHub** (miễn phí, không cần thẻ ngân hàng).
3. Bấm **Create API Key** → đặt tên gợi nhớ (ví dụ `badminton-shop`) → **Submit** → copy chuỗi key bắt đầu bằng `gsk_...`.

### Dán key vào đâu?
1. Tạo file `AI_RAG/.env` từ file mẫu [`AI_RAG/.env.example`](./AI_RAG/.env.example) (hoặc chạy `AI_RAG/setup_ai.bat` để tự tạo):
   ```powershell
   Copy-Item AI_RAG\.env.example AI_RAG\.env
   ```
2. Mở file `AI_RAG/.env` và dán key vào dòng `CLOUD_API_KEY`:
   ```dotenv
   CLOUD_BASE_URL=https://api.groq.com/openai/v1
   CLOUD_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxx
   ```
3. **Quan trọng:** File `.env` đã nằm trong `.gitignore`. **Tuyệt đối không** dán key thật vào `.env.example` hay commit lên GitHub (GitHub/Groq sẽ tự động khóa key ngay nếu phát hiện key bị đẩy lên repo). Khi đi báo cáo, gửi riêng key qua tin nhắn cho nhóm trưởng dán vào file `.env` trên máy trình chiếu.

---

## 3. Cách chạy Chatbot AI hiện tại (`AI_RAG`)

### Bước 1: Cài đặt Ollama & môi trường Python (chỉ làm 1 lần đầu)
1. Cài **Python 3.11 – 3.13** (nhớ tick *Add python.exe to PATH*) và **Ollama** ([ollama.com/download](https://ollama.com/download)).
2. Đảm bảo Ollama đang chạy nền.
3. Mở thư mục `AI_RAG/` và chạy file [`AI_RAG/setup_ai.bat`](./AI_RAG/setup_ai.bat):
   - Tự tạo `.venv`, cài thư viện trong `requirements.txt`, tạo `.env`.
   - Tự tải model embedding bắt buộc `bge-m3`.
   - Chọn phím **`1`** để tải model tự train `trantai25092005/tro-ly-it` (tạo bí danh `tro-ly-it`), hoặc phím **`2`** nếu muốn tải nhanh model dự phòng `qwen2.5:3b`.

### Bước 2: Khởi động server Chatbot (cổng `8001`)
Chạy file [`AI_RAG/start_ai.bat`](./AI_RAG/start_ai.bat) (API chạy tại `http://localhost:8001`, tài liệu Swagger test tại `http://localhost:8001/docs`).

### Bước 3: Kiểm tra kết nối
- Mở `http://localhost:8001/health`:
  - `status`: `"ok"`
  - `indexed_chunks`: `12` (hoặc tổng số đoạn đã nạp từ `AI_RAG/docs/`)
  - `cloud_model`: nếu hiển thị `"openai/gpt-oss-120b"` (không phải `null`) nghĩa là `CLOUD_API_KEY` đã nhận thành công.

---

## 4. Cách tránh đụng cổng `8001` khi chạy chung với Docker

Hiện tại trong [`compose.yaml`](./compose.yaml), container `fastapi` (khung rỗng mặc định) **cũng map cổng `8001`** (`127.0.0.1:8001:8000`). Nếu chạy cả Docker và `AI_RAG\start_ai.bat` cùng lúc sẽ bị xung đột cổng `8001`.

### Cách xử lý khi dùng `AI_RAG\start_ai.bat` + Docker PHP/Frontend/Redis:
1. Tắt container `fastapi` rỗng của Docker để nhường cổng `8001`:
   ```powershell
   docker compose stop fastapi
   ```
   *(Nếu muốn bật lại phần Web không kèm container `fastapi`, dùng lệnh: `docker compose up -d php frontend redis`.)*
2. Trong `services/php/.env`, đặt đúng địa chỉ gọi từ Docker PHP sang `AI_RAG` đang chạy trên Windows:
   ```dotenv
   FASTAPI_URL=http://host.docker.internal:8001
   ```
   *(Nếu chạy Laravel trực tiếp ngoài Docker bằng `php artisan serve`, đổi thành `FASTAPI_URL=http://127.0.0.1:8001`.)*
3. Xóa cache config Laravel nếu vừa sửa `.env`:
   ```powershell
   docker compose exec php php artisan config:clear
   ```

---

## 5. Cách dạy thêm kiến thức cho Chatbot (Cả nhóm đều làm được)

Không cần train lại model QLoRA (`tro-ly-it`) mỗi khi cửa hàng có thông tin mới:
- **Thêm kiến thức / chính sách shop:** Thêm hoặc sửa file `.md` (UTF-8) trong [`AI_RAG/docs/`](./AI_RAG/docs/) (hiện có `cam_nang_chon_vot.md` và `chinh_sach_shop.md`), sau đó gọi:
  ```powershell
  Invoke-RestMethod -Method Post -Uri "http://localhost:8001/api/reindex"
  ```
  (hoặc tắt mở lại `start_ai.bat`).
- **Thêm sản phẩm mới:** Admin/Seller thêm sản phẩm trong database MySQL, Laravel sẽ tự truyền danh sách sản phẩm thực tế mới nhất sang cho Chatbot ở mỗi lượt hỏi.

---

## 6. Ghi chú hướng chuẩn hóa toàn bộ vào Docker (khi nhóm chốt triển khai)

Hiện tại `tro_ly_v3.py` vẫn gọi model `bge-m3` trên Ollama để tạo vector tìm `docs/`, nên máy chạy Chatbot cần mở Ollama (kể cả khi đã có `CLOUD_API_KEY`). Để thống nhất chạy 1 lệnh `docker compose up -d` cho cả nhóm và hỗ trợ máy nhóm trưởng **không cài Ollama vẫn demo được khi báo cáo**, bước chuẩn hóa tiếp theo sẽ gồm:
1. Dời toàn bộ code từ `AI_RAG/` vào đúng thư mục `services/fastapi/`.
2. Cập nhật `services/fastapi/Dockerfile`, `requirements.txt` và `compose.yaml` (nối `php -> http://fastapi:8000`, nối `fastapi -> http://host.docker.internal:11434/v1` cho máy có Ollama).
3. Bổ sung **nhánh Fallback Cloud RAG** trong `tro_ly_v3.py`: khi không kết nối được Ollama, tự động đọc và lọc từ khóa trực tiếp trên `docs/` rồi gửi sang Groq qua `CLOUD_API_KEY` (vẫn khóa các từ khóa nhạy cảm không đẩy ra Cloud).
