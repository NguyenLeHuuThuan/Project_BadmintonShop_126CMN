from contextlib import closing
from datetime import datetime
import glob
import logging
import os
import re
import sqlite3
import threading
import time

import chromadb
from dotenv import load_dotenv
from openai import NotFoundError, OpenAI

load_dotenv()


def _get_env(key: str, default: str = "") -> str:
    """Đọc biến môi trường an toàn: nếu để trống (vd CLOUD_MODEL=) sẽ dùng default."""
    val = (os.getenv(key) or "").strip()
    return val if val else default


# ==========================================
# 1. CẤU HÌNH 2 LÕI (LOCAL FINE-TUNED + CLOUD)
# ==========================================
DB_PATH = "memory.db"
CHROMA_PATH = "./chroma_db"
DOCS_DIR = "docs"

LOCAL_BASE_URL = _get_env("LOCAL_BASE_URL", "http://localhost:11434/v1")
LOCAL_EMBED_MODEL = _get_env("LOCAL_EMBED_MODEL", "bge-m3")
LOCAL_LLM_MODEL = _get_env("LOCAL_LLM_MODEL", "tro-ly-it")
LOCAL_FALLBACK_MODEL = _get_env("LOCAL_FALLBACK_MODEL", "qwen2.5:3b")

CLOUD_BASE_URL = _get_env("CLOUD_BASE_URL", "")
CLOUD_API_KEY = _get_env("CLOUD_API_KEY", "")
CLOUD_MODEL = _get_env("CLOUD_MODEL", "llama-3.3-70b-versatile")
SEND_MEMORY_TO_CLOUD = _get_env("SEND_MEMORY_TO_CLOUD", "false").lower() == "true"

# Đặt timeout rõ ràng cho cả Local và Cloud để tránh treo server
local_client = OpenAI(base_url=LOCAL_BASE_URL, api_key="ollama", timeout=60.0)

_INVALID_KEYS = ("dien_", "your_", "replace_", "example_")
_has_valid_cloud_key = bool(CLOUD_API_KEY) and not CLOUD_API_KEY.lower().startswith(_INVALID_KEYS)

cloud_client = (
    OpenAI(base_url=CLOUD_BASE_URL, api_key=CLOUD_API_KEY, timeout=25.0)
    if CLOUD_API_KEY and CLOUD_BASE_URL
    else None
)

SESSION_STATS = {"LOCAL": 0, "CLOUD": 0, "FALLBACK_TO_LOCAL": 0}
_SESSION_STATS_LOCK = threading.Lock()


def record_session_stat(key: str) -> None:
    with _SESSION_STATS_LOCK:
        SESSION_STATS[key] = SESSION_STATS.get(key, 0) + 1


def get_session_stats() -> dict[str, int]:
    with _SESSION_STATS_LOCK:
        return dict(SESSION_STATS)


# ==========================================
# 2. TRÍ NHỚ DÀI HẠN (SQLITE - WAL + ĐÓNG KẾT NỐI TƯỜNG MINH)
# ==========================================
def connect_memory_db(db_path: str = DB_PATH) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path, timeout=5.0)
    conn.execute("PRAGMA busy_timeout=5000;")
    return conn


def init_memory_db(db_path: str = DB_PATH) -> None:
    with closing(connect_memory_db(db_path)) as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        with conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS memories (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )


def save_memory(key: str, value: str, db_path: str = DB_PATH) -> None:
    clean_k, clean_v = key.strip(), value.strip()
    if not clean_k or not clean_v:
        raise ValueError("Key và Value không được để trống.")
    with closing(connect_memory_db(db_path)) as conn:
        with conn:
            conn.execute(
                "INSERT OR REPLACE INTO memories (key, value, updated_at) VALUES (?, ?, ?)",
                (clean_k, clean_v, datetime.now().isoformat(timespec="seconds")),
            )


def load_memories_text(db_path: str = DB_PATH) -> str:
    with closing(connect_memory_db(db_path)) as conn:
        rows = conn.execute(
            "SELECT key, value, updated_at FROM memories ORDER BY updated_at DESC"
        ).fetchall()
    if not rows:
        return "Chưa có thông tin ghi nhớ nào."
    return "\n".join(f"- {k}: {v} (cập nhật: {t})" for k, v, t in rows)


# ==========================================
# 3. KHO TRI THỨC RAG (100% LOCAL + DỌN CHUNK MỒ CÔI)
# ==========================================
def init_vector_db(chroma_path: str = CHROMA_PATH):
    chroma = chromadb.PersistentClient(path=chroma_path)
    return chroma.get_or_create_collection(
        "knowledge", metadata={"hnsw:space": "cosine"}
    )


def get_embedding(text: str) -> list[float]:
    res = local_client.embeddings.create(model=LOCAL_EMBED_MODEL, input=text)
    return res.data[0].embedding


def chunk_markdown(text: str, max_chars: int = 700, overlap: int = 100) -> list[str]:
    sections = re.split(r"\n(?=#{1,3}\s)", text.strip())
    chunks = []
    for sec in sections:
        sec = sec.strip()
        if not sec:
            continue
        if len(sec) <= max_chars:
            chunks.append(sec)
        else:
            start = 0
            while start < len(sec):
                end = start + max_chars
                piece = sec[start:end].strip()
                if piece:
                    chunks.append(piece)
                if end >= len(sec):
                    break
                start += max_chars - overlap
    return chunks


def index_docs(collection, docs_dir: str = DOCS_DIR) -> dict:
    os.makedirs(docs_dir, exist_ok=True)
    files = sorted(
        glob.glob(os.path.join(docs_dir, "*.md"))
        + glob.glob(os.path.join(docs_dir, "*.txt"))
    )

    valid_ids: set[str] = set()
    total_chunks = 0

    for path in files:
        filename = os.path.basename(path)
        with open(path, "r", encoding="utf-8") as f:
            content = f.read()
        chunks = chunk_markdown(content)
        for idx, chunk in enumerate(chunks):
            doc_id = f"{filename}::chunk_{idx}"
            valid_ids.add(doc_id)
            collection.upsert(
                ids=[doc_id],
                embeddings=[get_embedding(chunk)],
                documents=[chunk],
                metadatas=[{"source": filename}],
            )
            total_chunks += 1

    # Xóa sạch các chunk mồ côi của file đã xóa hoặc bị rút ngắn
    existing_ids = set(collection.get(include=[])["ids"])
    stale_ids = list(existing_ids - valid_ids)
    if stale_ids:
        collection.delete(ids=stale_ids)

    return {
        "files": len(files),
        "chunks": total_chunks,
        "deleted_stale_chunks": len(stale_ids),
    }


def retrieve_context(
    collection, query: str, top_k: int = 3, min_similarity: float = 0.45
):
    if collection.count() == 0:
        return "KHÔNG CÓ TÀI LIỆU LIÊN QUAN.", [], 0.0

    n_results = min(top_k, collection.count())
    results = collection.query(
        query_embeddings=[get_embedding(query)],
        n_results=n_results,
        include=["documents", "metadatas", "distances"],
    )

    selected_blocks, sources = [], []
    best_score = 0.0
    for doc, meta, dist in zip(
        results["documents"][0], results["metadatas"][0], results["distances"][0]
    ):
        score = round(1.0 - dist, 3)
        best_score = max(best_score, score)
        if score >= min_similarity:
            selected_blocks.append(f"[Nguồn: {meta['source']}]\n{doc}")
            sources.append({"source": meta["source"], "score": score})

    if not selected_blocks:
        return "KHÔNG CÓ TÀI LIỆU LIÊN QUAN.", [], best_score
    return "\n\n".join(selected_blocks), sources, best_score


# ==========================================
# 4. BẢO MẬT & BỘ ĐIỀU PHỐI LAI (SHOP CẦU LÔNG)
# ==========================================
PRIVACY_KEYWORDS = [
    "mật khẩu", "password", "api key", "nội bộ", "riêng tư",
    "giá nhập", "giá vốn", "lợi nhuận", "bảng lương",
    "doanh thu", "số tài khoản", "cccd", "cmnd",
]

COMPLEX_KEYWORDS = [
    "so sánh", "phân tích", "tư vấn", "nên chọn", "phù hợp",
    "lối đánh", "cổ tay", "ưu nhược điểm", "khác nhau", "gợi ý",
]

THINK_BLOCK_PATTERN = re.compile(r"<think>.*?</think>", flags=re.DOTALL | re.IGNORECASE)
VN_PHONE_PATTERN = re.compile(
    r"(?<![\d\w])(?:(?:\(\+84\)|\+84)[\s.\-]?(?:\(0\)[\s.\-]?)?|0)[1-9](?:[\s.\-]?\d){8,9}(?!\d)"
)
LEAKED_TAG_PATTERN = re.compile(
    r"\[/?(?:ghi_nho|memory|he_thong|system|thought|internal|note)[^\]]*\]",
    flags=re.IGNORECASE,
)


def mask_sensitive_text(text: str) -> str:
    """Che email, API key, SĐT Việt Nam (+84, 0xxx, có dấu cách/chấm/gạch ngang) trước khi đẩy ra Cloud hoặc ghi log."""
    text = re.sub(r"[\w\.-]+@[\w\.-]+\.\w+", "[EMAIL_AN]", text)
    text = re.sub(r"\b(sk-|gsk_|AIza)[A-Za-z0-9_\-]{16,}\b", "[KEY_AN]", text)
    text = VN_PHONE_PATTERN.sub("[SDT_AN]", text)
    return text


def mask_history(history: list[dict] | None) -> list[dict] | None:
    if not history:
        return None
    sanitized = []
    for msg in history[-6:]:
        role = msg.get("role")
        content = msg.get("content")
        if role in ("user", "assistant") and content:
            sanitized.append({"role": role, "content": mask_sensitive_text(content)})
    return sanitized


def find_privacy_keyword(user_query: str, history: list[dict] | None = None) -> str | None:
    texts = [user_query]
    if history:
        texts.extend(
            msg.get("content", "") for msg in history[-6:] if msg.get("content")
        )
    combined = " ".join(texts).lower()
    for kw in PRIVACY_KEYWORDS:
        if kw in combined:
            return kw
    return None


def clean_model_output(answer: str) -> str:
    """Loại bỏ khối <think>...</think> và thẻ nội bộ bị rò rỉ (vd [ghi_nho]), tuyệt đối giữ nguyên [Nguồn: ...]."""
    if not answer:
        return ""
    cleaned = THINK_BLOCK_PATTERN.sub("", answer)
    cleaned = LEAKED_TAG_PATTERN.sub("", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def decide_route(
    user_query: str,
    sources: list[dict],
    best_score: float,
    mode: str = "auto",
    history: list[dict] | None = None,
) -> tuple[str, str]:
    q_lower = user_query.lower().strip()

    # 1. KHÓA BẢO MẬT LUÔN ĐỨNG ĐẦU (ghi đè cả mode="cloud")
    privacy_hit = find_privacy_keyword(user_query, history)
    if privacy_hit:
        return (
            "LOCAL",
            f"Phát hiện từ khóa nhạy cảm ('{privacy_hit}') -> ép khóa 100% Local",
        )

    # 2. Công tắc mode thủ công (phục vụ demo A/B khi bảo vệ)
    if mode == "local":
        return "LOCAL", "Chế độ ép chạy Local (mode=local)"
    if mode == "cloud":
        if cloud_client:
            return "CLOUD", "Chế độ ép chạy Cloud (mode=cloud)"
        return "LOCAL", "Chưa có CLOUD_API_KEY -> chuyển về Local"

    if not cloud_client:
        return "LOCAL", "Chưa cấu hình Cloud API -> chạy 100% Local"

    # 3. Câu tư vấn chọn vợt / so sánh / phân tích sâu -> đẩy Cloud
    is_complex = len(user_query) > 120 or any(kw in q_lower for kw in COMPLEX_KEYWORDS)
    if is_complex:
        return "CLOUD", "Yêu cầu tư vấn/so sánh phức tạp -> dùng Cloud"

    # 4. Câu FAQ ngắn đã trúng tài liệu RAG rõ ràng -> chạy Local (0đ)
    if sources and best_score >= 0.58:
        return "LOCAL", f"Trúng tài liệu RAG rõ ràng (score={best_score}) -> dùng Local (0đ)"

    # 5. Câu ngoài phạm vi docs/ -> đẩy Cloud
    if not sources:
        return "CLOUD", "Ngoài phạm vi tài liệu docs/ -> dùng Cloud"

    return "LOCAL", "Tác vụ đơn giản -> xử lý tại Local"


# ==========================================
# 5. XÂY DỰNG PROMPT & GỌI MÔ HÌNH + FALLBACK AN TOÀN
# ==========================================
def build_system_prompt(
    context_text: str,
    memories_text: str,
    route: str,
    product_context: str | None = None,
) -> str:
    mem_block = (
        memories_text
        if (route == "LOCAL" or SEND_MEMORY_TO_CLOUD)
        else "Đã ẩn để bảo vệ quyền riêng tư khi gọi Cloud."
    )
    clean_products = (product_context or "").strip()
    product_rule = ""
    product_section = ""
    if clean_products:
        product_rule = (
            "\n5. Khi có mục [SẢN PHẨM HIỆN CÓ TẠI SHOP (DỮ LIỆU MYSQL THỰC TẾ)], "
            "ưu tiên giới thiệu đúng sản phẩm, hãng, thông số, tình trạng còn hàng và mức giá thực tế trong đó; "
            "tuyệt đối không bịa thêm sản phẩm hoặc mức giá ngoài danh sách."
        )
        product_section = (
            f"\n\n[SẢN PHẨM HIỆN CÓ TẠI SHOP (DỮ LIỆU MYSQL THỰC TẾ)]\n{clean_products}"
        )

    return f"""Bạn là trợ lý tư vấn của Shop Cầu Lông, trả lời ngắn gọn, thực tế và thân thiện.
Tuân thủ các quy tắc bắt buộc:
1. Ưu tiên tuyệt đối thông tin trong [TÀI LIỆU TRUY XUẤT] và ghi rõ [Nguồn: tên file] ở cuối câu hoặc cuối đoạn.
2. Nếu [TÀI LIỆU TRUY XUẤT] trống:
   - Với câu hỏi kiến thức cầu lông phổ thông (kỹ thuật đánh, cách chọn vợt chung): dùng kiến thức sẵn có để tư vấn ngắn gọn.
   - Với câu hỏi về doanh thu, giá nhập, tồn kho cụ thể hoặc thông tin nội bộ chưa có trong tài liệu: nói thẳng hệ thống chưa có dữ liệu này, tuyệt đối không bịa số liệu.
3. Trình bày gọn gàng bằng gạch đầu dòng khi so sánh hoặc liệt kê.
4. Tuyệt đối không in ra các thẻ nội bộ như [ghi_nho], [system], [memory] trong câu trả lời.{product_rule}

[TRÍ NHỚ DÀI HẠN]
{mem_block}

[TÀI LIỆU TRUY XUẤT]
{context_text}{product_section}
"""


def call_llm(
    client: OpenAI, model_name: str, system_prompt: str, query: str, history=None
) -> str:
    messages = [{"role": "system", "content": system_prompt}]
    if history:
        for msg in history[-6:]:
            if msg.get("role") in ("user", "assistant") and msg.get("content"):
                messages.append({"role": msg["role"], "content": msg["content"]})
    messages.append({"role": "user", "content": query})

    res = client.chat.completions.create(
        model=model_name,
        temperature=0.2,
        messages=messages,
    )
    return clean_model_output(res.choices[0].message.content or "")


def call_local_llm(system_prompt: str, query: str, history=None) -> tuple[str, str, str | None]:
    """Ưu tiên chạy model fine-tune (tro-ly-it); nếu máy thành viên chưa có thì tự fallback sang LOCAL_FALLBACK_MODEL."""
    try:
        answer = call_llm(local_client, LOCAL_LLM_MODEL, system_prompt, query, history)
        return answer, LOCAL_LLM_MODEL, None
    except NotFoundError:
        if LOCAL_FALLBACK_MODEL and LOCAL_FALLBACK_MODEL != LOCAL_LLM_MODEL:
            answer = call_llm(
                local_client, LOCAL_FALLBACK_MODEL, system_prompt, query, history
            )
            note = (
                f"Máy chưa cài '{LOCAL_LLM_MODEL}' -> tự chuyển sang model dự phòng "
                f"'{LOCAL_FALLBACK_MODEL}'"
            )
            return answer, LOCAL_FALLBACK_MODEL, note
        raise


def ask_hybrid_assistant(
    collection,
    user_query: str,
    history: list[dict] | None = None,
    mode: str = "auto",
    product_context: str | None = None,
) -> dict:
    start_time = time.time()

    context_text, sources, best_score = retrieve_context(collection, user_query)
    memories_text = load_memories_text()

    route, reason = decide_route(
        user_query, sources, best_score, mode=mode, history=history
    )
    actual_route = route
    model_used = LOCAL_LLM_MODEL
    note = None

    if route == "CLOUD" and cloud_client is not None:
        safe_context = mask_sensitive_text(context_text)
        safe_query = mask_sensitive_text(user_query)
        safe_history = mask_history(history)
        safe_product_context = (
            mask_sensitive_text(product_context)
            if product_context and product_context.strip()
            else None
        )
        sys_prompt = build_system_prompt(
            safe_context,
            memories_text,
            route="CLOUD",
            product_context=safe_product_context,
        )
        try:
            answer = call_llm(
                cloud_client, CLOUD_MODEL, sys_prompt, safe_query, safe_history
            )
            model_used = CLOUD_MODEL
            record_session_stat("CLOUD")
        except Exception as e:
            logging.warning(
                "[CLOUD FALLBACK] %s: %s",
                type(e).__name__,
                mask_sensitive_text(str(e)),
            )
            actual_route = "LOCAL"
            sys_local = build_system_prompt(
                context_text,
                memories_text,
                route="LOCAL",
                product_context=product_context,
            )
            answer, model_used, local_note = call_local_llm(
                sys_local, user_query, history
            )
            note = f"Cloud lỗi ({type(e).__name__}) -> tự động Fallback về Local ({model_used})"
            if local_note:
                note = f"{note} | {local_note}"
            record_session_stat("FALLBACK_TO_LOCAL")
    else:
        sys_local = build_system_prompt(
            context_text,
            memories_text,
            route="LOCAL",
            product_context=product_context,
        )
        answer, model_used, local_note = call_local_llm(sys_local, user_query, history)
        if local_note:
            note = f"{reason} | {local_note}"
        record_session_stat("LOCAL")

    return {
        "answer": answer,
        "route": actual_route,
        "model_used": model_used,
        "reason": note or reason,
        "best_rag_score": best_score,
        "sources": sources,
        "latency_s": round(time.time() - start_time, 2),
    }


# ==========================================
# 6. CHẠY TEST TRỰC TIẾP TRÊN TERMINAL
# ==========================================
if __name__ == "__main__":
    init_memory_db()
    kb = init_vector_db()
    stats = index_docs(kb)
    print(
        f"[RAG LOCAL] Đã nạp {stats['files']} file ({stats['chunks']} đoạn, "
        f"đã dọn {stats['deleted_stale_chunks']} đoạn cũ)."
    )
    print(
        f"[HYBRID] Local={LOCAL_LLM_MODEL} (fallback={LOCAL_FALLBACK_MODEL}) | "
        f"Cloud={CLOUD_MODEL if cloud_client else 'CHƯA BẬT (chạy 100% Local)'}"
    )

    while True:
        raw = input("\nBạn: ").strip()
        if not raw or raw.lower() == "exit":
            break
        if raw.startswith("/nho "):
            k, _, v = raw[5:].partition("=")
            if k.strip() and v.strip():
                save_memory(k, v)
                print(f"[MEMORY LOCAL] Đã lưu: {k.strip()} -> {v.strip()}")
            continue

        mode, q = "auto", raw
        if raw.lower().startswith("/local "):
            mode, q = "local", raw[7:].strip()
        elif raw.lower().startswith("/cloud "):
            mode, q = "cloud", raw[7:].strip()

        res = ask_hybrid_assistant(kb, q, mode=mode)
        print(
            f"\n[ROUTE: {res['route']} | Model: {res['model_used']} | "
            f"{res['latency_s']}s | RAG max={res['best_rag_score']}]"
        )
        print(f"[LÝ DO]: {res['reason']}")
        if res["sources"]:
            print(f"[NGUỒN]: {res['sources']}")
        print(f"\nTrợ lý:\n{res['answer']}")