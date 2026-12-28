from contextlib import asynccontextmanager, closing
import os
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from openai import APIConnectionError, NotFoundError
from pydantic import BaseModel, Field, field_validator

from tro_ly_v3 import (
    CLOUD_MODEL,
    DB_PATH,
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
    kb_collection = init_vector_db()
    try:
        stats = index_docs(kb_collection)
        print(
            f"[STARTUP] Đã nạp {stats['files']} file ({stats['chunks']} đoạn, "
            f"dọn {stats['deleted_stale_chunks']} đoạn cũ)."
        )
    except APIConnectionError:
        print("[CẢNH BÁO] Chưa kết nối được Ollama. Hãy bật Ollama rồi gọi POST /api/reindex.")
    except NotFoundError:
        print(
            f"[CẢNH BÁO] Thiếu model embedding '{LOCAL_EMBED_MODEL}'. "
            f"Chạy lệnh: ollama pull {LOCAL_EMBED_MODEL}"
        )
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
    message: str = Field(..., min_length=1, description="Câu hỏi của khách hàng")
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
        max_length=4000,
        description="Danh sách sản phẩm thực tế từ MySQL do Laravel gửi sang (tùy chọn)",
    )

    @field_validator("message")
    @classmethod
    def validate_message(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Câu hỏi không được chỉ chứa khoảng trắng.")
        return cleaned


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
    return {
        "status": "ok",
        "local_model": LOCAL_LLM_MODEL,
        "local_fallback_model": LOCAL_FALLBACK_MODEL,
        "embed_model": LOCAL_EMBED_MODEL,
        "cloud_model": CLOUD_MODEL if cloud_client else None,
        "indexed_chunks": kb_collection.count() if kb_collection else 0,
        "session_stats": get_session_stats(),
    }


@app.post("/api/chat")
def chat_endpoint(req: ChatRequest):
    if kb_collection is None:
        raise HTTPException(status_code=503, detail="Kho tri thức RAG chưa sẵn sàng.")

    history_dicts = [m.model_dump() for m in req.history]
    try:
        return ask_hybrid_assistant(
            collection=kb_collection,
            user_query=req.message,
            history=history_dicts,
            mode=req.mode,
            product_context=req.product_context,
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