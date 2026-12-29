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

## 3. Cách chạy Chatbot KHÔNG cần cài Ollama trên máy

Tùy nhu cầu của từng thành viên, có **3 cách** chạy mà **máy bạn không cần cài Ollama (tiết kiệm 3–4 GB model)**:

### Cách A — Chỉ code/test Web (không bấm vào Chatbot)
Bạn **không cần cài Ollama và cũng không cần bật `AI_RAG`**. Chỉ cần bật các dịch vụ Web bằng Docker:
```powershell
docker compose up -d php frontend redis
```
Toàn bộ tính năng đăng nhập, sản phẩm, giỏ hàng, thanh toán, dashboard Seller/Admin đều chạy bình thường.

---

### Cách B — Dùng chung Ollama từ máy thành viên khác (chạy ngay với code `AI_RAG` hiện tại)
Chỉ cần **1 người** trong nhóm (ví dụ bạn làm AI) bật Ollama trên máy của bạn ấy (mở biến môi trường `OLLAMA_HOST=0.0.0.0` và chia sẻ qua IP mạng LAN hoặc `ngrok` / `cloudflared`). Máy bạn (hoặc máy nhóm trưởng) **không cần cài Ollama**, chỉ làm như sau:

1. **Cài nhanh môi trường Python cho `AI_RAG`** (không dùng `setup_ai.bat` vì file đó đòi `ollama`):
   ```powershell
   cd AI_RAG
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```
2. **Cấu hình file `AI_RAG/.env`:** Copy từ `AI_RAG/.env.example`, giữ `CLOUD_API_KEY` (Groq) và đổi `LOCAL_BASE_URL` sang địa chỉ Ollama của máy thành viên đang chia sẻ:
   ```dotenv
   # Ví dụ qua mạng LAN hoặc link ngrok của máy có Ollama:
   LOCAL_BASE_URL=http://192.168.1.10:11434/v1
   # Hoặc: LOCAL_BASE_URL=https://xxxx.ngrok-free.app/v1

   CLOUD_BASE_URL=https://api.groq.com/openai/v1
   CLOUD_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxx
   ```
3. **Chạy server Chatbot (cổng `8001`):**
   Nhấp đúp [`AI_RAG/start_ai.bat`](./AI_RAG/start_ai.bat) (hoặc chạy lệnh):
   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn api_server:app --reload --port 8001
   ```
4. **Kiểm tra:** Mở `http://localhost:8001/health` thấy `"status": "ok"` và `"cloud_model": "openai/gpt-oss-120b"` là xong.

---

### Cách C — Chạy độc lập chỉ bằng Docker + `CLOUD_API_KEY` Groq (không cần máy nào bật Ollama)
> **Lưu ý hiện trạng code gốc:** Trong [`AI_RAG/tro_ly_v3.py`](./AI_RAG/tro_ly_v3.py), bước tìm kiếm vector từ `docs/` (`bge-m3`) hiện vẫn gọi sang Ollama, nên nếu không có máy nào mở Ollama (kể cả qua Cách B) thì chatbot sẽ báo `503`.

Để chạy **100% không phụ thuộc Ollama ở bất kỳ máy nào** (chỉ cần **Docker + Internet + `CLOUD_API_KEY` Groq**, rất tiện khi mang máy nhóm trưởng đi bảo vệ đồ án):
- Cần triển khai bước chuẩn hóa ở **Mục 6**: gộp `AI_RAG/` vào `services/fastapi/` và bổ sung **nhánh Fallback Cloud RAG** trong `tro_ly_v3.py` (khi Ollama offline, tự đọc & lọc từ khóa trực tiếp trên `docs/` rồi gửi sang Groq bằng `CLOUD_API_KEY`).
- Sau khi hoàn thành bước này, mọi thành viên chỉ cần điền `CLOUD_API_KEY` vào `.env` và chạy duy nhất:
  ```powershell
  docker compose up -d
  ```

---

## 4. Cách tránh đụng cổng `8001` khi chạy chung với Docker

Hiện tại trong [`compose.yaml`](./compose.yaml), container `fastapi` rỗng mặc định cũng map cổng `8001`. Nếu bạn chạy `AI_RAG/start_ai.bat` ở cổng `8001` trên Windows thì tắt container `fastapi` của Docker đi:

1. Tắt container `fastapi` để nhường cổng `8001`:
   ```powershell
   docker compose stop fastapi
   ```
2. Trong `services/php/.env`, trỏ Laravel từ Docker ra cổng `8001` trên máy Windows:
   ```dotenv
   FASTAPI_URL=http://host.docker.internal:8001
   ```
   *(Nếu chạy Laravel ngoài Docker bằng `php artisan serve`, dùng `FASTAPI_URL=http://127.0.0.1:8001`.)*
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
