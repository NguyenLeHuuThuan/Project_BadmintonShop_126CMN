# Hướng Dẫn Cấu Hình & Chạy Chatbot AI (Hybrid AI RAG trong Docker)

Toàn bộ mã nguồn Chatbot AI đã được gom gọn về một dịch vụ duy nhất **`services/fastapi/`** và chạy chung Docker Compose với Laravel (`php`), ReactJS (`frontend`) và Redis (`redis`).

---

## 1. Luồng hoạt động giữa Web, Laravel và FastAPI Chatbot

```text
[Frontend ReactJS (5173)]
        │  (/api/chat/* — yêu cầu đăng nhập + chống spam 15 tin/phút)
        ▼
[Backend Laravel (8000)] ── Đọc sản phẩm/tồn kho/giá thật từ MySQL (ChatProductCatalogService)
        │  (trong Docker gọi nội bộ: http://fastapi:8000)
        ▼
[FastAPI Chatbot — services/fastapi/ (container: 8000 | host: 8001)]
        ├── Có Ollama + bge-m3: Vector RAG (ChromaDB) + SQLite Memory (volume /app/data)
        ├── Không có Ollama: Keyword RAG fallback đọc trực tiếp services/fastapi/docs/*.md
        ├── Câu nhạy cảm / FAQ ngắn ──▶ Model Local trên Ollama (`tro-ly-it` hoặc `qwen2.5:3b`)
        └── Câu tư vấn sâu / Đọc ảnh (Vision) / Ollama offline ──▶ Cloud API Groq (nếu có CLOUD_API_KEY)
```

---

## 2. Chạy nhanh bằng 1 lệnh Docker Compose

```powershell
# 1. (Tùy chọn) Tạo file cấu hình Chatbot — thiếu file Docker vẫn chạy bình thường
Copy-Item services\fastapi\.env.example services\fastapi\.env

# 2. Khởi chạy toàn bộ stack (thêm --profile docker-mysql nếu máy chưa có MySQL)
docker compose up -d --build
```

- **Frontend:** http://localhost:5173
- **Laravel API:** http://localhost:8000/api/health
- **FastAPI Chatbot Swagger:** http://localhost:8001/docs (Health check: http://localhost:8001/health)
- **Kết nối Laravel → FastAPI:** đặt `FASTAPI_URL=http://fastapi:8000` trong `services/php/.env` khi chạy Docker (đã là mặc định).

> **Lưu ý dữ liệu Docker:** `memory.db` (SQLite WAL) và `chroma_db/` được lưu trong named volume `badminton-ai-data` gắn vào `/app/data`, tránh lỗi Windows bind-mount tạo nhầm thư mục `memory.db`.

---

## 3. Ba chế độ hoạt động (không ép máy nào cũng phải cài đủ)

| Chế độ | Cần chuẩn bị | Hành vi thực tế |
|---|---|---|
| **1. Đủ Ollama + `CLOUD_API_KEY`** | Cài Ollama (`bge-m3`, `tro-ly-it` hoặc `qwen2.5:3b`) trên máy thật + điền `CLOUD_API_KEY` Groq vào `services/fastapi/.env` | Đầy đủ Vector RAG Local + Vision đọc ảnh + Cloud fallback 2 tầng (`openai/gpt-oss-120b` → `openai/gpt-oss-20b` → Local). |
| **2. Chỉ `CLOUD_API_KEY` (không cần cài Ollama)** | Chỉ điền `CLOUD_API_KEY` Groq vào `services/fastapi/.env` | Container vẫn khởi động bình thường; tự chuyển sang **Keyword RAG fallback** trên `docs/` + trả lời qua Groq (kể cả Vision đọc ảnh). Câu hỏi dính `PRIVACY_KEYWORDS` vẫn không đẩy lên Cloud. |
| **3. Chỉ Local (không cần API Key)** | Giữ trống `CLOUD_API_KEY=` (mặc định trong `.env.example`) + bật Ollama trên máy thật | Chat chữ chạy 100% Local bằng `tro-ly-it` / `qwen2.5:3b`; tính năng gửi ảnh trả phản hồi hướng dẫn thân thiện (không lỗi `500`). |

*(Nếu máy không có cả Ollama lẫn `CLOUD_API_KEY`, server vẫn khởi động và trả thông báo hướng dẫn thân thiện thay vì sập lỗi `500`.)*

---

## 4. Lấy `CLOUD_API_KEY` miễn phí trên Groq (tùy chọn)

1. Truy cập https://console.groq.com/keys và đăng nhập Google / GitHub.
2. Bấm **Create API Key** → đặt tên (vd `badminton-shop`) → copy key bắt đầu bằng `gsk_...`.
3. Dán vào dòng `CLOUD_API_KEY=` trong `services/fastapi/.env` (**tuyệt đối không** dán vào `.env.example` hay commit lên GitHub), sau đó khởi động lại container:
   ```powershell
   docker compose up -d --force-recreate fastapi
   ```

---

## 5. Cập nhật kiến thức cửa hàng (`docs/`)

- Thêm hoặc sửa file `.md` (UTF-8) trong [`services/fastapi/docs/`](./services/fastapi/docs/) (`cam_nang_chon_vot.md`, `chinh_sach_shop.md`).
- Vì `./services/fastapi/docs` đã được mount trực tiếp vào container, chỉ cần nạp lại chỉ mục (không cần build lại image):
  ```powershell
  Invoke-RestMethod -Method Post -Uri "http://localhost:8001/api/reindex"
  ```
- Với sản phẩm bán thật (tên, hãng, giá, tồn kho), Admin/Seller thêm trực tiếp trong MySQL — Laravel tự đính kèm ngữ cảnh sản phẩm thật ở mỗi lượt chat.

---

---

## 6. Cài model Ollama (nếu muốn chạy chế độ Local / Nhanh)

Trên máy thật (Windows/macOS), cài [Ollama](https://ollama.com) rồi chạy:

```powershell
# Bắt buộc cho Vector RAG Local
ollama pull bge-m3

# Model trả lời Local (dự phòng nhẹ cho mọi máy trong nhóm)
ollama pull qwen2.5:3b
```

*(Nếu máy đã có model tự train `tro-ly-it`, hệ thống tự ưu tiên dùng `tro-ly-it`; chưa có sẽ tự fallback sang `qwen2.5:3b`. Lần đầu chạy Local trên CPU có thể mất ~50–80s để nạp model, các câu sau ~20–30s; timeout đã cấu hình sẵn `LOCAL_TIMEOUT=120s` và `FASTAPI_TIMEOUT=150s`.)*

---

## 7. Danh sách API chính của `services/fastapi` (Swagger: http://localhost:8001/docs)

| Method & Endpoint | Chức năng |
|---|---|
| `GET /health` | Kiểm tra trạng thái service, model đang nạp và số đoạn `indexed_chunks` |
| `POST /api/chat` | Gửi tin nhắn (`message`, `mode`: `auto` \| `local` \| `cloud`, tùy chọn `product_context`, `image_base64`) |
| `POST /api/reindex` | Nạp lại chỉ mục ChromaDB sau khi chỉnh sửa file trong `services/fastapi/docs/` |
| `GET / POST /api/memories` | Xem / lưu ghi nhớ dài hạn trong SQLite (`/app/data/memory.db`) |

---

## 8. Chạy `services/fastapi/` ngoài Docker (tùy chọn)

Nếu muốn test trực tiếp không qua Docker:
1. Đổi `LOCAL_BASE_URL=http://localhost:11434/v1` trong `services/fastapi/.env` và `FASTAPI_URL=http://127.0.0.1:8001` trong `services/php/.env`.
2. Chạy `services/fastapi/setup_ai.bat` (1 lần đầu) → `services/fastapi/start_ai.bat` (mở cổng `8001`).
