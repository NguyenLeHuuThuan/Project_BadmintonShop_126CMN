import base64
from contextlib import asynccontextmanager, closing
import os
import re
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from openai import APIConnectionError, NotFoundError
from pydantic import BaseModel, Field, field_validator, model_validator

from tro_ly_v3 import (
    CLOUD_FALLBACK_MODEL,
    CLOUD_MAX_TOKENS,
    CLOUD_MODEL,
    CLOUD_VISION_MODEL,
    DATA_DIR,
    DB_PATH,
    DOCS_DIR,
    LOCAL_EMBED_MODEL,
    LOCAL_FALLBACK_MODEL,
    LOCAL_LLM_MODEL,
    ask_hybrid_assistant,
    cloud_client,
    connect_memory_db,
    get_session_stats,
    index_docs,
    init_memory_db,
    init_vector_db,
    save_memory,
)

ALLOWED_IMAGE_MIMES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_BYTES = int(3.5 * 1024 * 1024)
DATA_URI_PATTERN = re.compile(
    r"^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$",
    flags=re.IGNORECASE,
)

kb_collection = None

# Đọc danh sách domain Frontend từ .env; mặc định mở các cổng dev phổ biến
_raw_origins = (
    os.getenv("CORS_ORIGINS")
    or "http://localhost:3000,http://localhost:5173,http://127.0.0.1:5500,http://localhost:5200"
)
ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]
ALLOW_CREDENTIALS = "*" not in ALLOWED_ORIGINS


@asynccontextmanager
async def lifespan(app: FastAPI):
    global kb_collection
    init_memory_db()
    try:
        kb_collection = init_vector_db()
        stats = index_docs(kb_collection)
        print(
            f"[STARTUP] Đã nạp {stats['files']} file ({stats['chunks']} đoạn, "
            f"dọn {stats['deleted_stale_chunks']} đoạn cũ)."
        )
    except APIConnectionError:
        print(
            "[CẢNH BÁO] Chưa kết nối được Ollama. FastAPI vẫn khởi chạy và sẽ dùng "
            "Keyword RAG Fallback (+ Cloud nếu có CLOUD_API_KEY). Bật Ollama rồi gọi POST /api/reindex."
        )
    except NotFoundError:
        print(
            f"[CẢNH BÁO] Thiếu model embedding '{LOCAL_EMBED_MODEL}'. "
            f"Sẽ tạm dùng Keyword RAG Fallback. Chạy lệnh: ollama pull {LOCAL_EMBED_MODEL}"
        )
    except Exception as e:
        print(f"[CẢNH BÁO] Không khởi tạo được ChromaDB ({type(e).__name__}: {e}). Sẽ dùng Keyword RAG Fallback.")
    yield


app = FastAPI(
    title="Badminton Shop Hybrid AI RAG API",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=ALLOW_CREDENTIALS,
    allow_methods=["*"],
    allow_headers=["*"],
)


class HistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str

    @field_validator("content")
    @classmethod
    def validate_content(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Nội dung tin nhắn trong history không được để trống.")
        return cleaned


class ChatRequest(BaseModel):
    message: str = Field(
        default="",
        description="Câu hỏi của khách hàng (có thể bỏ trống nếu gửi kèm hình ảnh)",
    )
    history: list[HistoryMessage] = Field(
        default_factory=list,
        description="Lịch sử hội thoại gần nhất để AI hiểu ngữ cảnh",
    )
    mode: Literal["auto", "local", "cloud"] = Field(
        default="auto",
        description="auto: tự định tuyến | local: ép Local | cloud: ép Cloud (trừ câu nhạy cảm)",
    )
    product_context: str | None = Field(
        default=None,
        max_length=6000,
        description="Danh sách sản phẩm thực tế từ MySQL do Laravel gửi sang (tùy chọn)",
    )
    image_base64: str | None = Field(
        default=None,
        description="Chuỗi data URI (data:image/...;base64,...) hoặc base64 thuần của ảnh (tối đa 3.5MB)",
    )
    image_mime_type: str | None = Field(
        default=None,
        description="MIME ảnh nếu image_base64 là chuỗi base64 thuần (image/jpeg, image/png, image/webp)",
    )

    @model_validator(mode="after")
    def validate_message_or_image(self):
        self.message = (self.message or "").strip()
        raw_image = (self.image_base64 or "").strip()
        raw_mime = (self.image_mime_type or "").strip().lower()

        if not self.message and not raw_image:
            raise ValueError("Vui lòng nhập câu hỏi hoặc đính kèm hình ảnh sản phẩm.")

        if not raw_image:
            self.image_base64 = None
            self.image_mime_type = None
            return self

        if raw_image.lower().startswith("data:"):
            match = DATA_URI_PATTERN.match(raw_image)
            if not match:
                raise ValueError(
                    "Định dạng ảnh không hợp lệ. Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP."
                )
            mime = match.group(1).lower()
            b64_body = re.sub(r"\s+", "", match.group(2))
        else:
            if raw_mime not in ALLOWED_IMAGE_MIMES:
                raise ValueError(
                    "Thiếu hoặc sai định dạng ảnh (chỉ hỗ trợ image/jpeg, image/png, image/webp)."
                )
            mime = raw_mime
            b64_body = re.sub(r"\s+", "", raw_image)

        try:
            decoded = base64.b64decode(b64_body, validate=True)
        except Exception:
            raise ValueError("Dữ liệu ảnh base64 không hợp lệ.")

        if len(decoded) == 0:
            raise ValueError("Dữ liệu ảnh trống.")
        if len(decoded) > MAX_IMAGE_BYTES:
            raise ValueError("Dung lượng ảnh vượt quá giới hạn 3.5MB. Vui lòng chọn ảnh nhẹ hơn.")

        self.image_mime_type = mime
        self.image_base64 = f"data:{mime};base64,{b64_body}"
        return self


class MemoryRequest(BaseModel):
    key: str = Field(..., min_length=1)
    value: str = Field(..., min_length=1)

    @field_validator("key", "value")
    @classmethod
    def validate_not_blank(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Key và Value không được để trống hoặc chỉ chứa khoảng trắng.")
        return cleaned


@app.get("/health")
def health_check():
    try:
        indexed_chunks = kb_collection.count() if kb_collection else 0
    except Exception:
        indexed_chunks = 0
    return {
        "status": "ok",
        "local_model": LOCAL_LLM_MODEL,
        "local_fallback_model": LOCAL_FALLBACK_MODEL,
        "embed_model": LOCAL_EMBED_MODEL,
        "cloud_model": CLOUD_MODEL if cloud_client else None,
        "cloud_fallback_model": CLOUD_FALLBACK_MODEL if cloud_client else None,
        "cloud_vision_model": CLOUD_VISION_MODEL if cloud_client else None,
        "cloud_max_tokens": CLOUD_MAX_TOKENS,
        "data_dir": DATA_DIR,
        "docs_dir": DOCS_DIR,
        "indexed_chunks": indexed_chunks,
        "session_stats": get_session_stats(),
    }


@app.post("/api/chat")
def chat_endpoint(req: ChatRequest):
    history_dicts = [m.model_dump() for m in req.history]
    try:
        return ask_hybrid_assistant(
            collection=kb_collection,
            user_query=req.message,
            history=history_dicts,
            mode=req.mode,
            product_context=req.product_context,
            image_data_url=req.image_base64,
        )
    except APIConnectionError:
        raise HTTPException(
            status_code=503,
            detail="Không kết nối được Ollama Local (cổng 11434). Hãy kiểm tra Ollama đang chạy.",
        )
    except NotFoundError as e:
        raise HTTPException(
            status_code=503,
            detail=(
                f"Thiếu model trên Ollama ({e}). Hãy chạy 'ollama pull {LOCAL_EMBED_MODEL}' "
                f"và đảm bảo có '{LOCAL_LLM_MODEL}' hoặc '{LOCAL_FALLBACK_MODEL}'."
            ),
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi xử lý AI: {str(e)}")


@app.post("/api/reindex")
def reindex_endpoint():
    if kb_collection is None:
        raise HTTPException(status_code=503, detail="Kho tri thức RAG chưa sẵn sàng.")
    try:
        stats = index_docs(kb_collection)
        return {"status": "reindexed", **stats}
    except APIConnectionError:
        raise HTTPException(
            status_code=503,
            detail="Không kết nối được Ollama để gọi mô hình embedding.",
        )
    except NotFoundError:
        raise HTTPException(
            status_code=503,
            detail=f"Thiếu model embedding '{LOCAL_EMBED_MODEL}'. Chạy lệnh: ollama pull {LOCAL_EMBED_MODEL}",
        )


@app.get("/api/memories")
def list_memories():
    with closing(connect_memory_db(DB_PATH)) as conn:
        rows = conn.execute(
            "SELECT key, value, updated_at FROM memories ORDER BY updated_at DESC"
        ).fetchall()
    return {
        "memories": [{"key": k, "value": v, "updated_at": t} for k, v, t in rows]
    }


@app.post("/api/memories")
def upsert_memory(req: MemoryRequest):
    save_memory(req.key, req.value)
    return {"status": "saved", "key": req.key, "value": req.value}


@app.delete("/api/memories/{key}")
def delete_memory(key: str):
    clean_key = key.strip()
    if not clean_key:
        raise HTTPException(status_code=422, detail="Key không được để trống.")
    with closing(connect_memory_db(DB_PATH)) as conn:
        with conn:
            cur = conn.execute("DELETE FROM memories WHERE key = ?", (clean_key,))
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy khóa '{clean_key}'.")
    return {"status": "deleted", "key": clean_key}