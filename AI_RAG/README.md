# Badminton Shop Hybrid AI RAG Chatbot

Hệ thống Chatbot tư vấn cho **Shop Cầu Lông** (API `v1.1.0`) sử dụng kiến trúc **Hybrid AI RAG**: tra cứu tài liệu 100% Local bằng `bge-m3` + `ChromaDB` (0đ), lưu trí nhớ dài hạn bằng `SQLite` (chế độ `WAL`), định tuyến thông minh giữa **Local LLM (Ollama)** và **Cloud LLM (chuẩn OpenAI Chat Completions)**, kèm cổng khóa bảo mật và tự động Fallback.

---

## Phần 1: Tổng quan & Cách hiểu hệ thống

### Tại sao không gọi thẳng Cloud API thuần mà cần Hybrid AI RAG?

Nếu chỉ gọi thẳng Cloud API (ChatGPT / Groq / Gemini), chatbot sẽ gặp 4 vấn đề lớn: **dễ bịa chính sách shop** (vì model không biết giá căng cước, số ngày bảo hành của riêng cửa hàng), **nguy cơ lộ dữ liệu nội bộ** (doanh thu, giá nhập, bảng lương, SĐT khách), **tốn chi phí/token lặp lại** cho những câu FAQ đơn giản và **tê liệt hoàn toàn** nếu mất mạng hoặc hết quota API.

**Hybrid AI RAG** giải quyết triệt để bằng cách kết hợp 3 lớp:
1. **RAG Local (0đ):** Tìm đúng đoạn kiến thức trong `docs/` ngay trên máy trước khi hỏi AI để trả lời sát chính sách và sản phẩm thực tế của shop (trả về mảng `sources` trong JSON response để debug/kiểm thử, còn văn bản hiển thị cho khách được làm sạch tự nhiên không lộ thẻ kỹ thuật).
2. **Cổng khóa bảo mật ưu tiên tuyệt đối:** Mọi câu hỏi hoặc lịch sử trò chuyện chứa từ khóa nhạy cảm (`doanh thu`, `giá nhập`, `nội bộ`...) bị khóa cứng tại **Local**, không bao giờ đẩy lên Cloud.
3. **Định tuyến lai & Tự động Fallback:** Câu FAQ ngắn có nguồn rõ ràng xử lý ở Local (0đ); câu tư vấn sâu đẩy sang Cloud (nếu bật) để văn phong mượt hơn; nếu Cloud lỗi/timeout hoặc máy chưa cài model tự train, hệ thống tự chuyển sang model dự phòng mà không sập API.

### Sơ đồ luồng xử lý

```text
Khách nhắn trên Web
        │
        ▼
  POST /api/chat  (api_server.py - cổng 8001)
        │
        ├──► [Tùy chọn nếu có ảnh] Vision 2 bước: CLOUD_VISION_MODEL (qwen/qwen3.8-27b)
        │                          → trích xuất từ khóa ghép vào RAG Local
        │                          → nếu thiếu CLOUD_API_KEY / mode=local / lỗi: fallback thân thiện (không 500)
        │
        ├──► Local RAG: bge-m3 + ChromaDB (./chroma_db, top_k=3, min_similarity=0.45)
        └──► SQLite Memory: đọc ghi nhớ dài hạn (memory.db, chế độ WAL, timeout=5.0s)
        │
        ▼
  Cổng khóa bảo mật: quét PRIVACY_KEYWORDS trên câu hỏi + 6 tin gần nhất (history[-6:])
        │
        ├──[TRÙNG từ khóa nhạy cảm (ghi đè cả mode="cloud")]──► Ép chạy LOCAL
        │
        ▼ [AN TOÀN]
  Bộ định tuyến decide_route (mode: auto | local | cloud)
        │
        ├──[LOCAL: mode=local, chưa bật Cloud, hoặc FAQ score >= 0.58]─────────┐
        │                                                                      ▼
        └──[CLOUD: mode=cloud, tư vấn sâu, có Vision hoặc ngoài docs/]   Gọi Local LLM
                │                                                        (tro-ly-it)
                ▼                                                              │
          Ẩn memory (mặc định SEND_MEMORY_TO_CLOUD=false)        ┌──[NotFoundError]──┐
          Che PII: mask_sensitive_text + mask_history            │                   ▼
          (Email, API Key, SĐT VN cả +84/dấu cách/chấm/gạch)     │      Fallback sang Local dự phòng
                │                                                │      (LOCAL_FALLBACK_MODEL=qwen2.5:3b)
                ▼                                                │                   │
          Gọi Cloud LLM chính (CLOUD_MODEL, max_tokens=550)      └───────────────────┤
                ├──[Lỗi Cloud chính]──► Cloud phụ (CLOUD_FALLBACK_MODEL)             │
                ├──[Lỗi cả 2 Cloud / Timeout]──► logging.warning (che PII) ──────────┘
                │                                 & tăng FALLBACK_TO_LOCAL
                ▼ [Thành công]
        clean_model_output() — xóa <think>...</think>, thẻ nội bộ ([ghi_nho]...),
                               thẻ [Nguồn: ...], câu mở đầu máy móc & ký tự Markdown thô
                │
                ▼
        Trả JSON Response: answer, route, model_used, reason, best_rag_score, sources, latency_s (+ vision_analysis nếu có)
```

### So sánh 2 lựa chọn chạy Local trên máy thành viên

| Tiêu chí | Phương án 1 — Model tự train `tro-ly-it` | Phương án 2 — Model Fallback `qwen2.5:3b` |
| :--- | :--- | :--- |
| **Nguồn tải** | [`trantai25092005/tro-ly-it`](https://ollama.com/trantai25092005/tro-ly-it) trên Ollama Registry | `qwen2.5:3b` (model công khai trên Ollama) |
| **Cách chọn trong `setup_ai.bat`** | Nhấn phím **`1`** (tự `pull` và tạo bí danh `tro-ly-it`) | Nhấn phím **`2`** (bỏ qua model tự train, tải `qwen2.5:3b`) |
| **Cơ chế trong code** | Khớp trực tiếp `LOCAL_LLM_MODEL=tro-ly-it` | `call_local_llm()` tự bắt `NotFoundError` và chuyển sang `LOCAL_FALLBACK_MODEL=qwen2.5:3b` |
| **Chất lượng & văn phong** | Đúng văn phong đã fine-tune QLoRA cho dự án | Model nền đa dụng, đủ dùng để test luồng RAG & API |
| **Phù hợp với ai?** | Thành viên kiểm thử AI, tinh chỉnh prompt hoặc chạy **demo chính thức** | Thành viên **Frontend/Backend** muốn dựng nhanh API ghép khung chat mà không cần sửa dòng code Python nào |

### Vai trò các file và thư mục chính

| File / Thư mục | Vai trò |
| :--- | :--- |
| `docs/` | Kho tài liệu tri thức nguồn (`.md`, `.txt`) cho RAG. Hiện có 2 file: `cam_nang_chon_vot.md` (6 chunk) và `chinh_sach_shop.md` (6 chunk). |
| `tro_ly_v3.py` | Lõi Hybrid AI RAG: ChromaDB (tự dọn chunk mồ côi), SQLite Memory (`WAL`, `busy_timeout=5000`), khóa bảo mật, ẩn danh PII, định tuyến, gọi LLM + Fallback, thread-safe `SESSION_STATS` và chế độ chạy thử CLI. |
| `api_server.py` | FastAPI server `v1.1.0`: mở REST API cổng `8001` (tách biệt với Laravel API cổng `8000`), validate Pydantic (`422`), bắt `APIConnectionError`/`NotFoundError` (`503`), cấu hình `CORS_ORIGINS`. |
| `setup_ai.bat` | Script cài đặt tự động 1 chạm trên Windows (tạo `.venv`, cài thư viện, tạo `.env`, tải `bge-m3`, chọn nhánh model `[1]` hoặc `[2]`). |
| `start_ai.bat` | Script bật nhanh Uvicorn API Server tại `http://localhost:8001` (tự ưu tiên `.venv\Scripts\python.exe`). |
| `.env.example` | File mẫu gồm đủ 13 biến môi trường thực tế (an toàn để commit lên Git, `CLOUD_API_KEY=` để trống). |
| `requirements.txt` | 5 thư viện Python trực tiếp đã ghim phiên bản chuẩn (`fastapi==0.168.5`, `uvicorn==0.58.0`, `openai==3.76.1`, `chromadb==1.5.9`, `python-dotenv==1.2.4`). |
| `.gitignore` | Chặn commit `.env`, `.venv/`, `__pycache__/`, `*.pyc`, `chroma_db/`, `memory.db*`, `*.gguf`. |
| `.env`, `.venv/`, `chroma_db/`, `memory.db` | Các file/thư mục tự tạo trên máy từng thành viên — **không commit lên Git**. |

---

## Phần 2: Cách làm — Cài đặt & Khởi chạy nhanh cho thành viên mới (Windows)

### Yêu cầu tối thiểu

- **Hệ điều hành:** Windows 10/11.
- **Python:** Khuyến nghị **Python 3.11 – 3.13** (dự án đã kiểm thử thực tế trên `Python 3.13.0`; cần tích chọn *Add python.exe to PATH* khi cài).
- **Ollama:** Tải và cài từ [https://ollama.com/download](https://ollama.com/download), đảm bảo ứng dụng Ollama đang chạy nền tại cổng `11434`.

### Cách 1 — Cài tự động 1 chạm bằng `setup_ai.bat` (Khuyên dùng)

**Bước 1: Clone repo và chuyển sang nhánh làm việc (`develop`)**

```powershell
git clone <URL_REPO_CUA_NHOM>
cd <TEN_THU_MUC_REPO>
git checkout develop
cd AI_RAG
```

**Bước 2: Nhấp đúp file `AI_RAG\setup_ai.bat`** *(hoặc vào thư mục `AI_RAG/` rồi chạy `setup_ai.bat`)*

Script sẽ tự động làm lần lượt 4 việc:
- `[1/4]` Tạo `.venv` và cài đúng `requirements.txt`.
- `[2/4]` Copy `.env.example` thành `.env` (nếu chưa có).
- `[3/4]` Tải model nhúng vector bắt buộc `bge-m3`.
- `[4/4]` Hiện menu chọn model LLM cục bộ:
  - Nhấn **`1`** — Tải model tự train [`trantai25092005/tro-ly-it`](https://ollama.com/trantai25092005/tro-ly-it) và tự tạo bí danh `tro-ly-it` (khuyên dùng). Nếu quá trình tải lỗi, script tự động chuyển sang tải `qwen2.5:3b`.
  - Nhấn **`2`** — Bỏ qua model tự train và tải model dự phòng Fallback `qwen2.5:3b`.

**Bước 3: *(Tùy chọn)* Cấu hình Cloud API trong `.env`**

- **Nếu chỉ chạy 100% Local (không có API key):** Không bắt buộc điền key — `.env.example` đã để trống sẵn `CLOUD_API_KEY=`, nên server tự chạy 100% Local đầy đủ chức năng chat chữ (tính năng gửi ảnh trả phản hồi hướng dẫn thân thiện, không lỗi `500`).
- **Nếu muốn bật nhánh Cloud & Vision:** Mở `.env`, điền `CLOUD_BASE_URL`, `CLOUD_API_KEY` (API key thật của bạn — **tuyệt đối không gửi lên Git**), và tùy chỉnh các biến `CLOUD_MODEL`, `CLOUD_FALLBACK_MODEL`, `CLOUD_VISION_MODEL`, `CLOUD_MAX_TOKENS` nếu cần.

Chi tiết toàn bộ **13 biến môi trường** thực tế trong `.env.example`:

| Biến môi trường | Mặc định trong code | Ghi chú |
| :--- | :--- | :--- |
| `LOCAL_BASE_URL` | `http://localhost:11434/v1` | Endpoint OpenAI-compatible của Ollama Local |
| `LOCAL_EMBED_MODEL` | `bge-m3` | Model embedding bắt buộc cho RAG Local |
| `LOCAL_LLM_MODEL` | `tro-ly-it` | Model Local ưu tiên (bí danh model tự train) |
| `LOCAL_FALLBACK_MODEL` | `qwen2.5:3b` | Model Local dự phòng khi thiếu `LOCAL_LLM_MODEL` |
| `CLOUD_BASE_URL` | *(rỗng)* | `.env.example` đặt mẫu Groq: `https://api.groq.com/openai/v1` |
| `CLOUD_API_KEY` | *(rỗng)* | `.env.example` để trống sẵn — điền API key thật nếu muốn bật Cloud & Vision |
| `CLOUD_MODEL` | `openai/gpt-oss-120b` | Model Cloud chính cho câu hỏi văn bản phức tạp |
| `CLOUD_FALLBACK_MODEL` | `openai/gpt-oss-20b` | Model Cloud dự phòng khi `CLOUD_MODEL` lỗi (trước khi fallback về Local) |
| `CLOUD_VISION_MODEL` | `qwen/qwen3.8-27b` | Model Cloud đa phương thức dùng cho nhận diện ảnh (dùng chung `CLOUD_BASE_URL`/`CLOUD_API_KEY`) |
| `CLOUD_MAX_TOKENS` | `550` | Giới hạn token đầu ra tối đa khi gọi Cloud LLM (tối thiểu `100`) |
| `LOCAL_VISION_MODEL` | *(rỗng)* | Biến chừa sẵn cho mở rộng Vision Local về sau (để trống để không tải model nặng) |
| `SEND_MEMORY_TO_CLOUD` | `false` | `false`: ẩn dữ liệu `memory.db` khi gửi Cloud; `true`: gửi kèm |
| `CORS_ORIGINS` | `http://localhost:3000,http://localhost:5173,http://127.0.0.1:5500,http://localhost:5200` | Danh sách origin Frontend được phép gọi API (không chứa `*` sẽ tự bật `allow_credentials=True`) |

**Bước 4: Khởi chạy server & kiểm tra**

Nhấp đúp **`AI_RAG\start_ai.bat`** → chờ terminal hiện:
`[STARTUP] Đã nạp 2 file (12 đoạn, dọn 0 đoạn cũ).`

Sau đó mở trình duyệt vào:
- **Swagger UI (test nhanh toàn bộ API):** `http://localhost:8001/docs` → bấm thử **`GET /health`** (xác nhận `status: "ok"`, `indexed_chunks: 12`), sau đó test **`POST /api/chat`** trực tiếp trên giao diện Swagger UI.

### Cách 2 — Cài thủ công bằng PowerShell (nếu không dùng file `.bat`)

```powershell
# 0. Đi vào thư mục con AI_RAG từ gốc repo
cd AI_RAG

# 1. Tạo môi trường ảo và cài 5 thư viện trực tiếp đã ghim phiên bản
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# 2. Tạo file cấu hình .env từ mẫu
Copy-Item .env.example .env

# 3. Tải model nhúng vector bắt buộc
ollama pull bge-m3

# 4. Chọn 1 trong 2 model LLM cục bộ:
# --- Phương án 1 (Model tự train) ---
ollama pull trantai25092005/tro-ly-it
ollama cp trantai25092005/tro-ly-it tro-ly-it
# --- HOẶC Phương án 2 (Model Fallback) ---
# ollama pull qwen2.5:3b

# 5. Khởi chạy API Server (cổng 8001 — tách biệt với Laravel Backend cổng 8000)
.\.venv\Scripts\python.exe -m uvicorn api_server:app --reload --port 8001
```

*(Muốn test hội thoại trực tiếp trên terminal mà không bật web API, chạy: `.\.venv\Scripts\python.exe tro_ly_v3.py`.)*

### Cách chuyển đổi qua lại giữa `tro-ly-it` và Fallback sau khi đã cài

Chỉ cần đảm bảo model muốn dùng đã được tải trong `ollama list`, mở file `.env` và sửa **đúng 1 dòng**, sau đó tắt hẳn cửa sổ `start_ai.bat` rồi bật lại:

```env
# Dùng model tự train (sau khi đã pull + cp về 'tro-ly-it'):
LOCAL_LLM_MODEL=tro-ly-it

# Hoặc chạy thẳng model Fallback (không tốn 1 lượt báo 404 trước khi chuyển):
LOCAL_LLM_MODEL=qwen2.5:3b
```

---

## Phần 3: Cách tiếp cận & Tùy chỉnh RAG

### Thêm, sửa hoặc xóa kiến thức mới cho Shop Cầu Lông

1. Đặt file `.md` (UTF-8, khuyên dùng tiêu đề `#`, `##`, `###`, mỗi mục gọn dưới `700` ký tự để `chunk_markdown()` cắt không đứt bảng) hoặc `.txt` trực tiếp vào thư mục `docs/`.
2. Nạp lại chỉ mục vector ngay (không cần restart server):
   - Qua Swagger UI: mở `http://localhost:8001/docs` → **`POST /api/reindex`** → **Execute**.
   - Hoặc bằng PowerShell:
     ```powershell
     Invoke-RestMethod -Method Post -Uri "http://localhost:8001/api/reindex"
     ```
3. Hàm `index_docs()` **tự động đối chiếu và xóa sạch các chunk cũ mồ côi** khi bạn xóa, đổi tên hoặc rút ngắn file (`deleted_stale_chunks` trong kết quả JSON), nên không cần xóa tay thư mục `chroma_db/`.

### 3 chế độ `mode` & quy tắc bảo mật bắt buộc

| `mode` | Hành vi định tuyến (`decide_route`) |
| :--- | :--- |
| `auto` *(mặc định)* | Câu tư vấn/so sánh/phân tích sâu (> 120 ký tự hoặc chứa `COMPLEX_KEYWORDS`) hoặc nằm ngoài `docs/` → **Cloud** (nếu đã cấu hình). Câu FAQ ngắn khớp RAG rõ ràng (`best_score >= 0.58`) → **Local (0đ)**. |
| `local` | Ép chạy 100% tại **Local** (Ollama). |
| `cloud` | Ép chạy **Cloud** (nếu đã cấu hình `CLOUD_BASE_URL` + `CLOUD_API_KEY`). **Ngoại lệ:** vẫn bị khóa về **Local** nếu phát hiện từ khóa nhạy cảm. |

- **Khóa bảo mật luôn ưu tiên số 1:** Danh sách `PRIVACY_KEYWORDS` gồm `mật khẩu`, `password`, `api key`, `nội bộ`, `riêng tư`, `giá nhập`, `giá vốn`, `lợi nhuận`, `bảng lương`, `doanh thu`, `số tài khoản`, `cccd`, `cmnd`. Hệ thống quét cả **câu hỏi hiện tại lẫn 6 tin gần nhất trong `history`**; chỉ cần khớp 1 từ là ép khóa cứng về `LOCAL`.
- **Che PII trước khi gọi Cloud & ghi log:** `mask_sensitive_text()` và `mask_history()` che Email (`[EMAIL_AN]`), API key `sk-` / `gsk_` / `AIza` (`[KEY_AN]`) và SĐT Việt Nam (`0xxx`, `+84`, `(+84)`, kể cả có dấu cách/chấm/gạch ngang → `[SDT_AN]`).

---

## Phần 4: Tài liệu tích hợp API cho thành viên Frontend/Backend

Base URL mặc định khi chạy local: **`http://localhost:8001`** *(tách biệt với Laravel Backend API ở cổng `8000` để chạy song song không xung đột cổng)*.

### Danh sách toàn bộ endpoint thực tế (`api_server.py`)

| Method | Endpoint | Chức năng | Mã lỗi cần xử lý |
| :---: | :--- | :--- | :--- |
| `GET` | `/health` | Kiểm tra trạng thái server, `local_model`, `local_fallback_model`, `embed_model`, `cloud_model`, `cloud_fallback_model`, `cloud_vision_model`, `cloud_max_tokens`, `indexed_chunks` và `session_stats` | — |
| `POST` | `/api/chat` | Gửi câu hỏi văn bản và/hoặc ảnh sản phẩm tới trợ lý Hybrid AI RAG | `422` (rỗng cả chữ lẫn ảnh, sai MIME hoặc ảnh > 3.5MB), `503` (Ollama tắt/thiếu model), `500` |
| `POST` | `/api/reindex` | Quét lại `docs/`, cập nhật ChromaDB và trả `deleted_stale_chunks` | `503` (Ollama tắt/thiếu `bge-m3`) |
| `GET` | `/api/memories` | Liệt kê toàn bộ trí nhớ dài hạn trong `memory.db` (mới nhất trước) | — |
| `POST` | `/api/memories` | Thêm mới hoặc ghi đè 1 mục ghi nhớ `{ key, value }` | `422` (`key`/`value` rỗng hoặc toàn khoảng trắng) |
| `DELETE` | `/api/memories/{key}` | Xóa 1 mục ghi nhớ theo `key` | `422` (`key` rỗng), `404` (không tìm thấy) |

### Mẫu JSON Request / Response chuẩn của `POST /api/chat`

**Request:**
```json
{
  "message": "Mình mới chơi cầu lông, cổ tay yếu thì nên chọn vợt và căng cước thế nào?",
  "history": [
    { "role": "user", "content": "Chào shop, mình muốn hỏi chọn vợt cho người mới." },
    { "role": "assistant", "content": "Chào bạn! Bạn thường đánh đơn hay đánh đôi?" }
  ],
  "mode": "auto",
  "product_context": "- [ID: 1] Vợt cầu lông Yonex Astrox 100ZZ Kurenai | Giá: 4.450.000 VNĐ | Còn hàng (18)",
  "image_base64": null,
  "image_mime_type": null
}
```

**Response (`200 OK`):**
```json
{
  "answer": "Với người mới chơi và cổ tay yếu, bạn nên chọn:\n- Trọng lượng 4U (80–84g) hoặc 5U (75–79g) để dễ xoay trở và đỡ mỏi tay.",
  "route": "CLOUD",
  "model_used": "openai/gpt-oss-120b",
  "reason": "Yêu cầu tư vấn/so sánh phức tạp -> dùng Cloud",
  "best_rag_score": 0.784,
  "sources": [
    { "source": "cam_nang_chon_vot.md", "score": 0.784 }
  ],
  "latency_s": 1.66
}
```

| Trường | Kiểu | Giải thích |
| :--- | :--- | :--- |
| `message` *(req)* | `string` | Câu hỏi hiện tại của khách (có thể để trống nếu gửi kèm `image_base64`). |
| `history` *(req)* | `array` | Danh sách `{ role: "user" \| "assistant", content: string }` **trước** câu hỏi hiện tại (tránh bị lặp). Backend lấy tối đa 6 tin gần nhất (`history[-6:]`). |
| `mode` *(req)* | `string` | `"auto"` (mặc định), `"local"` hoặc `"cloud"`. |
| `product_context` *(opt)* | `string \| null` | Danh sách sản phẩm thực tế từ MySQL do Laravel gửi sang (tối đa `6000` ký tự). |
| `image_base64` *(opt)* | `string \| null` | Data URI (`data:image/...;base64,...`) hoặc chuỗi base64 thuần (`jpeg`/`png`/`webp`, tối đa `3.5MB`). Nếu chưa có `CLOUD_API_KEY`, chọn `local` hoặc Vision lỗi, server trả phản hồi hướng dẫn thân thiện (không lỗi `500`). |
| `image_mime_type` *(opt)* | `string \| null` | Bắt buộc nếu `image_base64` là chuỗi base64 thuần (`image/jpeg`, `image/png`, `image/webp`). |
| `answer` *(res)* | `string` | Câu trả lời tự nhiên đã xóa `<think>...</think>`, thẻ nội bộ, `[Nguồn: ...]` và ký tự Markdown thô. |
| `route` *(res)* | `string` | Luồng thực tế đã xử lý: `"LOCAL"` hoặc `"CLOUD"`. |
| `model_used` *(res)* | `string` | Tên model thực tế đã sinh câu trả lời (vd: `tro-ly-it`, `qwen2.5:3b`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b` hoặc `qwen/qwen3.8-27b`). |
| `reason` *(res)* | `string` | Lý do định tuyến / khóa bảo mật / ghi chú Fallback. |
| `best_rag_score` *(res)* | `number` | Điểm Cosine Similarity cao nhất (`0.0` nếu kho rỗng). |
| `sources` *(res)* | `array` | Các chunk đạt `min_similarity >= 0.45`, mỗi phần tử gồm `{ source, score }` (giữ lại trong JSON để debug/kiểm thử; ẩn trên UI khách). |
| `vision_analysis` *(res, opt)* | `object` | Thông tin nhận diện ảnh (`product_type`, `brand`, `model_name`, `appearance`, `condition`, `summary`, `search_keywords`) — chỉ xuất hiện khi Vision xử lý thành công. |
| `latency_s` *(res)* | `number` | Tổng thời gian xử lý (giây). |

### Code JavaScript `fetch` mẫu (dán trực tiếp vào bong bóng chat Web)

```javascript
const API_BASE = "http://localhost:8001";

async function sendChatToAI(userMessage, history = [], mode = "auto") {
  const response = await fetch(`${API_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: userMessage,
      history, // Truyền lịch sử TRƯỚC câu hỏi hiện tại
      mode,    // "auto" | "local" | "cloud"
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.detail || `Lỗi HTTP ${response.status}`);
  }
  return await response.json();
}

// Ví dụ gắn vào khung chat
const chatHistory = [];

async function onUserSend(text) {
  const data = await sendChatToAI(text, chatHistory, "auto");
  console.log(data.answer);
  console.log(`[${data.route} | ${data.model_used} | ${data.latency_s}s]`, data.sources);

  // Chỉ lưu vào history sau khi gọi API thành công
  chatHistory.push({ role: "user", content: text });
  chatHistory.push({ role: "assistant", content: data.answer });
  return data;
}
```

### Lưu ý cấu hình `CORS_ORIGINS`

Mặc định server cho phép 4 cổng dev phổ biến: `http://localhost:3000`, `http://localhost:5173`, `http://127.0.0.1:5500`, `http://localhost:5200`. Nếu Frontend của bạn chạy ở cổng/domain khác (vd `http://localhost:4200`), thêm origin đó vào dòng `CORS_ORIGINS` trong `.env` (phân tách bằng dấu phẩy) rồi tắt mở lại `start_ai.bat`.

---

## Phần 5: Quy ước Git nhóm

- **Tuyệt đối không commit** các file/thư mục cục bộ và nhạy cảm: `.env`, `.venv/`, `chroma_db/`, `memory.db` (cùng các file tạm SQLite WAL nếu có như `memory.db-wal`, `memory.db-shm`).
- Mọi thay đổi đều tách **nhánh tính năng** từ `develop` và mở **Pull Request (PR) vào `develop`** để review — **không push hoặc merge trực tiếp vào `main`**.

---

## Phần 6: Xử lý lỗi thường gặp (Troubleshooting)

| Lỗi | Nguyên nhân | Cách sửa |
| :--- | :--- | :--- |
| **HTTP `503`** (*"Không kết nối được Ollama Local (cổng 11434)"*) | Quên bật ứng dụng Ollama hoặc `ollama serve` chưa lắng nghe ở cổng `11434`. | Mở ứng dụng **Ollama** (hoặc chạy `ollama serve`), kiểm tra bằng `ollama list`. Nếu FastAPI đã bật từ trước, gọi lại `POST /api/reindex`. |
| **Thiếu `bge-m3` hoặc lỗi tải `trantai25092005/tro-ly-it`** (HTTP `503` / `pull` thất bại) | Máy mới chưa tải `bge-m3`, mạng gián đoạn khi pull model tự train hoặc chưa tạo bí danh `tro-ly-it`. | Chạy `ollama pull bge-m3`. Nếu không tải được `trantai25092005/tro-ly-it`, chuyển sang Fallback bằng `ollama pull qwen2.5:3b` (hoặc chọn phím `2` trong `setup_ai.bat`); có thể đặt `LOCAL_LLM_MODEL=qwen2.5:3b` trong `.env` rồi bật lại server. |
| **Sửa `.env` nhưng server chưa nhận key / cấu hình mới** | `load_dotenv()` và `CORS_ORIGINS` chỉ nạp 1 lần khi tiến trình Python khởi động; `--reload` của Uvicorn không theo dõi file `.env`. | Nhấn `Ctrl + C` tắt hẳn cửa sổ `start_ai.bat` (hoặc Uvicorn), sau đó nhấp đúp mở lại `start_ai.bat`. |
| **PowerShell chặn `Activate.ps1`** (`ExecutionPolicy`) | Chính sách bảo mật mặc định của Windows PowerShell chặn chạy script kích hoạt môi trường ảo. | Chạy `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` rồi gọi lại `.\.venv\Scripts\Activate.ps1`, hoặc gọi trực tiếp `.\.venv\Scripts\python.exe` (hoặc dùng `setup_ai.bat` / `start_ai.bat`). |
| **Bị chặn CORS khi Frontend gọi sang cổng `8001`** | Origin Frontend chưa có trong `CORS_ORIGINS` (vd cổng khác 4 cổng mặc định). | Thêm đúng origin (vd `http://localhost:4200`) vào `CORS_ORIGINS` trong `.env` rồi tắt mở lại `start_ai.bat`. Để kiểm thử nhanh API, dùng trực tiếp Swagger UI tại `http://localhost:8001/docs`. |
| **Bị Fallback âm thầm từ Cloud về Local** (trả `200` nhưng `route: "LOCAL"`) | Sai hoặc nhập nhầm placeholder ở `CLOUD_API_KEY`, sai `CLOUD_BASE_URL` / `CLOUD_MODEL`, hết quota hoặc timeout `25.0s` (hoặc câu hỏi/lịch sử dính từ khóa nhạy cảm). | Đọc trường `reason` trong JSON response và xem log `[CLOUD FALLBACK]` trên cửa sổ terminal `start_ai.bat`. Kiểm tra lại 3 biến Cloud trong `.env`, gọi `GET /health` kiểm tra `cloud_model`, sau đó tắt mở lại `start_ai.bat`. |
