import base64
from contextlib import asynccontextmanager
import hmac
import logging
import os
import re
import threading
from typing import Literal

from fastapi import Depends, FastAPI, Header, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from openai import APIConnectionError, NotFoundError
from pydantic import BaseModel, Field, field_validator, model_validator
from starlette.exceptions import HTTPException as StarletteHTTPException

from tro_ly_v3 import (
    ALLOWED_MEMORY_KEYS,
    CLOUD_FALLBACK_MODEL,
    CLOUD_MAX_TOKENS,
    CLOUD_MODEL,
    CLOUD_VISION_MODEL,
    LOCAL_EMBED_MODEL,
    LOCAL_FALLBACK_MODEL,
    LOCAL_LLM_MODEL,
    MAX_MEMORY_VALUE_CHARS,
    ask_hybrid_assistant,
    cloud_client,
    delete_memory_for_user,
    index_docs,
    init_memory_db,
    init_vector_db,
    is_valid_chat_uid,
    list_memories_for_user,
    mask_sensitive_text,
    save_memory,
)

ALLOWED_IMAGE_MIMES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_BYTES = int(2.5 * 1024 * 1024)  # 2.5MB
MAX_MESSAGE_CHARS = 2000
MAX_HISTORY_MESSAGES = 6
MAX_HISTORY_CONTENT_CHARS = 800
DATA_URI_PATTERN = re.compile(
    r"^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$",
    flags=re.IGNORECASE,
)
UNSAFE_IMAGE_HEADER_PATTERN = re.compile(
    rb"^\s*(?:<svg|<!doctype|<html|<script|<\?xml|<\?php)",
    flags=re.IGNORECASE,
)

KB_LOCK = threading.RLock()
REINDEX_LOCK = threading.Lock()

# Đọc danh sách domain Frontend từ .env; mặc định mở các cổng dev phổ biến
_raw_origins = (
    os.getenv("CORS_ORIGINS")
    or "http://localhost:3000,http://localhost:5173,http://127.0.0.1:5500,http://localhost:5200"
)
ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip()]
ALLOW_CREDENTIALS = "*" not in ALLOWED_ORIGINS


class ApiError(Exception):
    def __init__(self, status_code: int, reply: str, error_code: str):
        super().__init__(error_code)
        self.status_code = status_code
        self.reply = reply
        self.error_code = error_code


def _error_response(status_code: int, reply: str, error_code: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "ok": False,
            "reply": reply,
            "error_code": error_code,
        },
    )


def _check_internal_secret(provided: str | None) -> tuple[bool, str]:
    expected = (os.getenv("CHATBOT_INTERNAL_SECRET") or "").strip()
    if not expected:
        return False, "INTERNAL_SECRET_NOT_CONFIGURED"
    if not provided or not hmac.compare_digest(provided.strip(), expected):
        return False, "FORBIDDEN_INTERNAL_SECRET"
    return True, ""


def verify_internal_secret(
    x_internal_secret: str | None = Header(default=None, alias="X-Internal-Secret"),
) -> None:
    valid, error_code = _check_internal_secret(x_internal_secret)
    if valid:
        return
    if error_code == "INTERNAL_SECRET_NOT_CONFIGURED":
        raise ApiError(
            status_code=503,
            reply="Dịch vụ AI chưa được cấu hình khóa bảo mật nội bộ.",
            error_code=error_code,
        )
    raise ApiError(
        status_code=403,
        reply="Yêu cầu không có quyền truy cập dịch vụ AI nội bộ.",
        error_code=error_code,
    )


def require_valid_chat_uid(
    x_chat_uid: str | None = Header(default=None, alias="X-Chat-Uid"),
) -> str:
    clean_uid = (x_chat_uid or "").strip()
    if not is_valid_chat_uid(clean_uid):
        raise ApiError(
            status_code=400,
            reply="Thiếu hoặc sai định dạng mã định danh phiên chat.",
            error_code="INVALID_CHAT_UID",
        )
    return clean_uid


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.kb_collection = None
    init_memory_db()
    try:
        with KB_LOCK:
            collection = init_vector_db()
            stats = index_docs(collection)
            app.state.kb_collection = collection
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
        print(
            f"[CẢNH BÁO] Không khởi tạo được ChromaDB ({type(e).__name__}). "
            "Sẽ dùng Keyword RAG Fallback."
        )
    yield


app = FastAPI(
    title="Badminton Shop Hybrid AI RAG API",
    version="1.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=ALLOW_CREDENTIALS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError):
    return _error_response(exc.status_code, exc.reply, exc.error_code)


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    status_map = {
        401: ("Yêu cầu chưa được xác thực.", "UNAUTHORIZED"),
        403: ("Bạn không có quyền truy cập tài nguyên này.", "FORBIDDEN"),
        404: ("Không tìm thấy tài nguyên yêu cầu.", "NOT_FOUND"),
        405: ("Phương thức yêu cầu không được hỗ trợ.", "METHOD_NOT_ALLOWED"),
        409: ("Yêu cầu xung đột với tác vụ đang chạy.", "CONFLICT"),
        429: ("Hệ thống đang nhận quá nhiều yêu cầu. Vui lòng thử lại sau.", "RATE_LIMITED"),
    }
    reply, error_code = status_map.get(
        exc.status_code,
        ("Dịch vụ AI tạm thời không thể xử lý yêu cầu.", f"HTTP_{exc.status_code}"),
    )
    return _error_response(exc.status_code, reply, error_code)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    first_msg = "Dữ liệu gửi lên không hợp lệ."
    errors = exc.errors()
    if errors:
        raw_msg = str(errors[0].get("msg") or "").strip()
        if raw_msg.startswith("Value error, "):
            raw_msg = raw_msg[len("Value error, "):].strip()
        if raw_msg:
            first_msg = raw_msg[:180]
    return _error_response(422, first_msg, "VALIDATION_ERROR")


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logging.warning(
        "[UNHANDLED API ERROR] %s %s -> %s: %s",
        request.method,
        request.url.path,
        type(exc).__name__,
        mask_sensitive_text(str(exc)),
    )
    return _error_response(
        500,
        "Trợ lý tạm thời gặp sự cố xử lý. Vui lòng thử lại sau ít phút nhé.",
        "INTERNAL_ERROR",
    )


class HistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=1200)

    @field_validator("content")
    @classmethod
    def validate_content(cls, v: str) -> str:
        cleaned = (v or "").replace("\0", "").strip()
        if not cleaned:
            raise ValueError("Nội dung tin nhắn trong history không được để trống.")
        return cleaned[:MAX_HISTORY_CONTENT_CHARS]


class ChatRequest(BaseModel):
    message: str = Field(
        default="",
        max_length=MAX_MESSAGE_CHARS,
        description="Câu hỏi của khách hàng (có thể bỏ trống nếu gửi kèm hình ảnh)",
    )
    history: list[HistoryMessage] = Field(
        default_factory=list,
        max_length=12,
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
        max_length=3_800_000,
        description="Chuỗi data URI (data:image/...;base64,...) hoặc base64 thuần của ảnh (tối đa 2.5MB)",
    )
    image_mime_type: str | None = Field(
        default=None,
        max_length=32,
        description="MIME ảnh nếu image_base64 là chuỗi base64 thuần (image/jpeg, image/png, image/webp)",
    )

    @model_validator(mode="after")
    def validate_message_or_image(self):
        self.message = (self.message or "").replace("\0", "").strip()
        if len(self.history) > MAX_HISTORY_MESSAGES:
            self.history = self.history[-MAX_HISTORY_MESSAGES:]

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
            raise ValueError("Dung lượng ảnh vượt quá giới hạn 2.5MB. Vui lòng chọn ảnh nhẹ hơn.")
        if UNSAFE_IMAGE_HEADER_PATTERN.match(decoded[:64]):
            raise ValueError("Nội dung tệp ảnh không an toàn hoặc không hợp lệ.")

        self.image_mime_type = mime
        self.image_base64 = f"data:{mime};base64,{b64_body}"
        return self


class MemoryRequest(BaseModel):
    key: str = Field(..., min_length=1, max_length=50)
    value: str = Field(..., min_length=1, max_length=MAX_MEMORY_VALUE_CHARS)

    @field_validator("key")
    @classmethod
    def validate_key(cls, v: str) -> str:
        cleaned = (v or "").strip().lower()
        if cleaned not in ALLOWED_MEMORY_KEYS:
            raise ValueError(
                "Khóa ghi nhớ không nằm trong danh sách cho phép."
            )
        return cleaned

    @field_validator("value")
    @classmethod
    def validate_value(cls, v: str) -> str:
        cleaned = (v or "").replace("\0", "").strip()
        if not cleaned:
            raise ValueError("Giá trị ghi nhớ không được để trống.")
        return cleaned


@app.get("/health")
def health_check(
    request: Request,
    x_internal_secret: str | None = Header(default=None, alias="X-Internal-Secret"),
):
    is_internal, _ = _check_internal_secret(x_internal_secret)
    if not is_internal:
        return {"ok": True, "status": "ok"}

    kb_collection = getattr(request.app.state, "kb_collection", None)
    try:
        with KB_LOCK:
            indexed_chunks = kb_collection.count() if kb_collection else 0
    except Exception:
        indexed_chunks = 0

    return {
        "ok": True,
        "status": "ok",
        "local_model": LOCAL_LLM_MODEL,
        "local_fallback_model": LOCAL_FALLBACK_MODEL,
        "embed_model": LOCAL_EMBED_MODEL,
        "cloud_model": CLOUD_MODEL if cloud_client else None,
        "cloud_fallback_model": CLOUD_FALLBACK_MODEL if cloud_client else None,
        "cloud_vision_model": CLOUD_VISION_MODEL if cloud_client else None,
        "cloud_max_tokens": CLOUD_MAX_TOKENS,
        "indexed_chunks": indexed_chunks,
    }


@app.post("/api/chat", dependencies=[Depends(verify_internal_secret)])
def chat_endpoint(
    request: Request,
    req: ChatRequest,
    x_chat_uid: str | None = Header(default=None, alias="X-Chat-Uid"),
):
    kb_collection = getattr(request.app.state, "kb_collection", None)
    clean_uid = (x_chat_uid or "").strip() if x_chat_uid else None
    safe_chat_uid = clean_uid if is_valid_chat_uid(clean_uid) else None
    history_dicts = [m.model_dump() for m in req.history]

    try:
        result = ask_hybrid_assistant(
            collection=kb_collection,
            user_query=req.message,
            history=history_dicts,
            mode=req.mode,
            product_context=req.product_context,
            image_data_url=req.image_base64,
            chat_uid=safe_chat_uid,
            kb_lock=KB_LOCK,
        )
        return {
            "ok": True,
            "reply": result["answer"],
            "error_code": None,
            **result,
        }
    except APIConnectionError:
        raise ApiError(
            status_code=503,
            reply="Trợ lý nội bộ tạm thời chưa sẵn sàng. Bạn vui lòng thử lại sau ít giây nhé.",
            error_code="OLLAMA_UNAVAILABLE",
        )
    except NotFoundError:
        raise ApiError(
            status_code=503,
            reply="Dịch vụ AI hiện thiếu mô hình xử lý cần thiết. Vui lòng thử lại sau.",
            error_code="MODEL_NOT_FOUND",
        )
    except Exception as e:
        logging.warning("[CHAT ERROR] %s: %s", type(e).__name__, mask_sensitive_text(str(e)))
        raise ApiError(
            status_code=500,
            reply="Trợ lý tạm thời gặp sự cố xử lý. Vui lòng thử lại sau ít phút nhé.",
            error_code="CHAT_INTERNAL_ERROR",
        )


@app.post("/api/reindex", dependencies=[Depends(verify_internal_secret)])
def reindex_endpoint(request: Request):
    kb_collection = getattr(request.app.state, "kb_collection", None)
    if kb_collection is None:
        raise ApiError(
            status_code=503,
            reply="Kho tri thức RAG chưa sẵn sàng.",
            error_code="RAG_NOT_READY",
        )
    if not REINDEX_LOCK.acquire(blocking=False):
        raise ApiError(
            status_code=409,
            reply="Đang có tiến trình cập nhật kho tri thức khác chạy. Vui lòng thử lại sau.",
            error_code="REINDEX_IN_PROGRESS",
        )
    try:
        with KB_LOCK:
            stats = index_docs(kb_collection)
        return {"ok": True, "status": "reindexed", **stats}
    except APIConnectionError:
        raise ApiError(
            status_code=503,
            reply="Không kết nối được Ollama để gọi mô hình embedding.",
            error_code="OLLAMA_UNAVAILABLE",
        )
    except NotFoundError:
        raise ApiError(
            status_code=503,
            reply="Thiếu mô hình embedding cần thiết cho RAG.",
            error_code="MODEL_NOT_FOUND",
        )
    finally:
        REINDEX_LOCK.release()


@app.get("/api/memories", dependencies=[Depends(verify_internal_secret)])
def list_memories(chat_uid: str = Depends(require_valid_chat_uid)):
    return {
        "ok": True,
        "memories": list_memories_for_user(chat_uid),
    }


@app.post("/api/memories", dependencies=[Depends(verify_internal_secret)])
def upsert_memory(
    req: MemoryRequest,
    chat_uid: str = Depends(require_valid_chat_uid),
):
    try:
        clean_k, clean_v = save_memory(chat_uid, req.key, req.value)
    except ValueError as err:
        raise ApiError(
            status_code=422,
            reply=str(err),
            error_code="INVALID_MEMORY_KEY_OR_VALUE",
        )
    return {"ok": True, "status": "saved", "key": clean_k, "value": clean_v}


@app.delete("/api/memories/{key}", dependencies=[Depends(verify_internal_secret)])
def delete_memory(
    key: str,
    chat_uid: str = Depends(require_valid_chat_uid),
):
    try:
        deleted = delete_memory_for_user(chat_uid, key)
    except ValueError as err:
        raise ApiError(
            status_code=422,
            reply=str(err),
            error_code="INVALID_MEMORY_KEY_OR_VALUE",
        )
    if not deleted:
        raise ApiError(
            status_code=404,
            reply="Không tìm thấy mục ghi nhớ cần xóa.",
            error_code="MEMORY_NOT_FOUND",
        )
    return {"ok": True, "status": "deleted", "key": key.strip().lower()}
