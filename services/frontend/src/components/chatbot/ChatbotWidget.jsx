import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
    AlertCircle,
    Bot,
    History,
    Loader2,
    Lock,
    MessageCircle,
    Package,
    Plus,
    RefreshCw,
    Send,
    Sparkles,
    Trash2,
    X,
} from "lucide-react";
import { readAuthSession } from "../../api/authApi";
import { chatApi } from "../../api/Customer/chatApi";
import { formatPrice } from "../../utils/formatCurrency";

const QUICK_PROMPTS = [
    "Tư vấn vợt tấn công Yonex dưới 4.5 triệu",
    "Gợi ý giày cầu lông êm chân",
    "Vợt công thủ toàn diện dễ đánh",
    "Chính sách bảo hành vợt của shop",
];

const MODE_OPTIONS = [
    { value: "auto", label: "Auto" },
    { value: "local", label: "Local" },
    { value: "cloud", label: "Cloud" },
];

function ProductSuggestionCard({ product }) {
    const [imgFailed, setImgFailed] = useState(false);
    const effectivePrice = product.effective_price ?? product.sale_price ?? product.base_price;
    const hasDiscount =
        product.sale_price !== null &&
        product.sale_price !== undefined &&
        Number(product.sale_price) < Number(product.base_price);

    return (
        <Link
            to={product.url || `/products/${product.id}`}
            className="flex items-center gap-2.5 rounded-lg border border-gray-200 bg-white p-2 hover:border-[#1B2B4B] hover:shadow-sm transition"
        >
            <div className="w-12 h-12 rounded-md bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                {product.thumbnail && !imgFailed ? (
                    <img
                        src={product.thumbnail}
                        alt={product.name}
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <Package className="w-5 h-5 text-gray-400" />
                )}
            </div>
            <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#1B2B4B] line-clamp-1">
                    {product.name}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5 text-[11px]">
                    <span className="font-bold text-red-600">{formatPrice(effectivePrice)}</span>
                    {hasDiscount && (
                        <span className="text-gray-400 line-through">
                            {formatPrice(product.base_price)}
                        </span>
                    )}
                </div>
                <div className="flex items-center justify-between gap-2 mt-0.5 text-[10px] text-gray-500">
                    <span className="truncate">{product.brand || product.category || "Chính hãng"}</span>
                    <span
                        className={`shrink-0 font-medium ${
                            product.stock_quantity > 0 ? "text-emerald-600" : "text-gray-400"
                        }`}
                    >
                        {product.stock_quantity > 0
                            ? `Còn ${product.stock_quantity}`
                            : "Hết hàng"}
                    </span>
                </div>
            </div>
        </Link>
    );
}

function AssistantMeta({ metadata }) {
    if (!metadata) return null;
    const sources = Array.isArray(metadata.sources) ? metadata.sources : [];
    const uniqueSources = [...new Set(sources.map((s) => s?.source).filter(Boolean))];
    const route = metadata.route;

    if (!route && !metadata.model_used && uniqueSources.length === 0) {
        return null;
    }

    return (
        <div className="mt-1.5 pt-1.5 border-t border-gray-100 flex flex-wrap items-center gap-1.5 text-[10px] text-gray-500">
            {route && (
                <span
                    className={`px-1.5 py-0.5 rounded font-semibold uppercase tracking-wide ${
                        route === "CLOUD"
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    }`}
                >
                    {route}
                </span>
            )}
            {metadata.model_used && <span className="truncate max-w-[140px]">{metadata.model_used}</span>}
            {typeof metadata.latency_s === "number" && <span>· {metadata.latency_s}s</span>}
            {uniqueSources.length > 0 && (
                <span className="w-full text-[10px] text-gray-400">
                    Nguồn: {uniqueSources.join(", ")}
                </span>
            )}
        </div>
    );
}

export default function ChatbotWidget({ account }) {
    const location = useLocation();
    const [open, setOpen] = useState(false);
    const [sessionUser, setSessionUser] = useState(null);
    const [authChecked, setAuthChecked] = useState(account !== undefined);
    const [sessions, setSessions] = useState([]);
    const [activeSessionToken, setActiveSessionToken] = useState(null);
    const [messages, setMessages] = useState([]);
    const [mode, setMode] = useState("auto");
    const [input, setInput] = useState("");
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [sending, setSending] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [showSessions, setShowSessions] = useState(false);
    const [errorState, setErrorState] = useState(null);
    const [lastFailedMessage, setLastFailedMessage] = useState(null);
    const [initializedForUser, setInitializedForUser] = useState(null);

    const messagesEndRef = useRef(null);
    const user = account === undefined ? sessionUser : account;

    useEffect(() => {
        if (account !== undefined) {
            setAuthChecked(true);
            return;
        }
        let active = true;
        readAuthSession()
            .then((session) => {
                if (!active) return;
                setSessionUser(session.user || null);
                setAuthChecked(true);
            })
            .catch(() => {
                if (!active) return;
                setSessionUser(null);
                setAuthChecked(true);
            });
        return () => {
            active = false;
        };
    }, [account, location.pathname]);

    useEffect(() => {
        if (!user?.id) {
            setSessions([]);
            setActiveSessionToken(null);
            setMessages([]);
            setShowSessions(false);
            setErrorState(null);
            setInitializedForUser(null);
        }
    }, [user?.id]);

    useEffect(() => {
        if (open) {
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages, sending, open]);

    const handleUnauthorized = useCallback(() => {
        setSessionUser(null);
        setAuthChecked(true);
        setSessions([]);
        setActiveSessionToken(null);
        setMessages([]);
        setInitializedForUser(null);
        setErrorState({
            type: "auth",
            message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục trò chuyện.",
        });
    }, []);

    const loadSessionMessages = useCallback(
        async (token) => {
            setLoadingHistory(true);
            setErrorState(null);
            try {
                const data = await chatApi.getMessages(token);
                setActiveSessionToken(data.session?.session_token || token);
                setMessages(data.messages || []);
                setShowSessions(false);
            } catch (err) {
                if (err.response?.status === 401) {
                    handleUnauthorized();
                    return;
                }
                setErrorState({
                    type: "error",
                    message: err.response?.data?.message || "Không thể tải lịch sử trò chuyện.",
                });
            } finally {
                setLoadingHistory(false);
            }
        },
        [handleUnauthorized]
    );

    const bootstrapSessions = useCallback(async () => {
        if (!user?.id) return;
        setLoadingHistory(true);
        setErrorState(null);
        try {
            const list = await chatApi.listSessions();
            setSessions(list);
            setInitializedForUser(user.id);
            if (list.length > 0) {
                const latest = list[0];
                const data = await chatApi.getMessages(latest.session_token);
                setActiveSessionToken(data.session?.session_token || latest.session_token);
                setMessages(data.messages || []);
            } else {
                setActiveSessionToken(null);
                setMessages([]);
            }
        } catch (err) {
            if (err.response?.status === 401) {
                handleUnauthorized();
                return;
            }
            setErrorState({
                type: "error",
                message: err.response?.data?.message || "Không thể tải danh sách hội thoại.",
            });
        } finally {
            setLoadingHistory(false);
        }
    }, [user?.id, handleUnauthorized]);

    useEffect(() => {
        if (open && user?.id && initializedForUser !== user.id) {
            bootstrapSessions();
        }
    }, [open, user?.id, initializedForUser, bootstrapSessions]);

    const handleNewSession = () => {
        setActiveSessionToken(null);
        setMessages([]);
        setShowSessions(false);
        setErrorState(null);
        setLastFailedMessage(null);
    };

    const handleDeleteCurrentSession = async () => {
        if (!activeSessionToken || deleting) return;
        setDeleting(true);
        setErrorState(null);
        try {
            await chatApi.deleteSession(activeSessionToken);
            const remaining = sessions.filter((s) => s.session_token !== activeSessionToken);
            setSessions(remaining);
            setActiveSessionToken(null);
            setMessages([]);
            setShowSessions(false);
        } catch (err) {
            if (err.response?.status === 401) {
                handleUnauthorized();
                return;
            }
            setErrorState({
                type: "error",
                message: err.response?.data?.message || "Không thể xóa phiên trò chuyện.",
            });
        } finally {
            setDeleting(false);
        }
    };

    const submitMessage = async (rawText) => {
        const text = rawText.trim();
        if (!text || sending || !user?.id) return;

        setSending(true);
        setErrorState(null);
        setLastFailedMessage(null);
        setInput("");

        const tempId = `temp-${Date.now()}`;
        const optimisticUserMessage = {
            id: tempId,
            sender: "user",
            message: text,
            metadata: null,
            pending: true,
        };
        setMessages((prev) => [...prev, optimisticUserMessage]);

        try {
            const data = await chatApi.sendMessage({
                message: text,
                sessionToken: activeSessionToken,
                mode,
            });

            const savedSession = data.session;
            setActiveSessionToken(savedSession.session_token);
            setMessages((prev) => [
                ...prev.filter((m) => m.id !== tempId),
                data.user_message,
                data.assistant_message,
            ]);
            setSessions((prev) => {
                const filtered = prev.filter((s) => s.session_token !== savedSession.session_token);
                return [savedSession, ...filtered];
            });
        } catch (err) {
            setMessages((prev) => prev.filter((m) => m.id !== tempId));
            const status = err.response?.status;
            const serverMsg = err.response?.data?.message;

            if (status === 401) {
                handleUnauthorized();
                return;
            }
            if (status === 429) {
                setInput(text);
                setErrorState({
                    type: "warning",
                    message: serverMsg || "Bạn gửi tin nhắn quá nhanh. Vui lòng thử lại sau ít giây.",
                });
                return;
            }
            if (status === 503) {
                setLastFailedMessage(text);
                setErrorState({
                    type: "offline",
                    message:
                        serverMsg ||
                        "Trợ lý AI_RAG hiện chưa bật hoặc Ollama đang tắt. Vui lòng kiểm tra rồi thử lại.",
                });
                return;
            }

            setInput(text);
            setErrorState({
                type: "error",
                message: serverMsg || "Gửi tin nhắn thất bại. Vui lòng thử lại.",
            });
        } finally {
            setSending(false);
        }
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        submitMessage(input);
    };

    return (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
            {open && (
                <section
                    aria-label="Trợ lý tư vấn cầu lông AI"
                    className="w-[360px] max-w-[calc(100vw-2rem)] h-[540px] max-h-[calc(100vh-6.5rem)] rounded-2xl bg-white border border-gray-200 shadow-2xl flex flex-col overflow-hidden"
                >
                    {/* Header */}
                    <header className="bg-[#1B2B4B] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-red-600 flex items-center justify-center shrink-0">
                                <Bot className="w-4 h-4 text-white" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-sm font-bold leading-tight truncate">
                                    Trợ lý BadmintonShop AI
                                </h2>
                                <p className="text-[11px] text-slate-300 truncate">
                                    Hybrid RAG · Gợi ý sản phẩm thật
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                            {user && (
                                <>
                                    <button
                                        type="button"
                                        title="Lịch sử hội thoại"
                                        onClick={() => setShowSessions((v) => !v)}
                                        className="p-1.5 rounded-lg hover:bg-white/15 transition"
                                    >
                                        <History className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        title="Hội thoại mới"
                                        onClick={handleNewSession}
                                        className="p-1.5 rounded-lg hover:bg-white/15 transition"
                                    >
                                        <Plus className="w-4 h-4" />
                                    </button>
                                    {activeSessionToken && (
                                        <button
                                            type="button"
                                            title="Xóa hội thoại hiện tại"
                                            disabled={deleting}
                                            onClick={handleDeleteCurrentSession}
                                            className="p-1.5 rounded-lg hover:bg-red-500/80 transition disabled:opacity-50"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </>
                            )}
                            <button
                                type="button"
                                aria-label="Đóng khung chat"
                                onClick={() => setOpen(false)}
                                className="p-1.5 rounded-lg hover:bg-white/15 transition"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </header>

                    {/* Chưa đăng nhập */}
                    {!authChecked ? (
                        <div className="flex-1 flex items-center justify-center text-gray-500 text-sm gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Đang kiểm tra tài khoản...
                        </div>
                    ) : !user ? (
                        <div className="flex-1 p-6 flex flex-col items-center justify-center text-center bg-slate-50 gap-4">
                            <div className="w-12 h-12 rounded-full bg-[#1B2B4B]/10 flex items-center justify-center text-[#1B2B4B]">
                                <Lock className="w-6 h-6" />
                            </div>
                            <div className="space-y-1.5">
                                <h3 className="text-base font-bold text-[#1B2B4B]">
                                    Đăng nhập để dùng Trợ lý AI
                                </h3>
                                <p className="text-xs text-gray-600 leading-relaxed">
                                    Tính năng tư vấn AI chỉ dành cho thành viên đã đăng nhập nhằm bảo
                                    vệ hệ thống khỏi spam và lưu lại lịch sử tư vấn của riêng bạn.
                                </p>
                            </div>
                            <div className="w-full flex flex-col gap-2 pt-1">
                                <Link
                                    to="/login"
                                    onClick={() => setOpen(false)}
                                    className="w-full py-2.5 px-4 rounded-xl bg-[#1B2B4B] hover:bg-[#142038] text-white text-sm font-semibold transition"
                                >
                                    Đăng nhập ngay
                                </Link>
                                <Link
                                    to="/register"
                                    onClick={() => setOpen(false)}
                                    className="w-full py-2.5 px-4 rounded-xl border border-gray-300 bg-white hover:border-[#1B2B4B] text-[#1B2B4B] text-sm font-semibold transition"
                                >
                                    Đăng ký tài khoản
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Thanh chọn mode */}
                            <div className="px-3 py-2 bg-slate-50 border-b border-gray-200 flex items-center justify-between gap-2 shrink-0">
                                <span className="text-[11px] text-gray-500 flex items-center gap-1">
                                    <Sparkles className="w-3.5 h-3.5 text-red-600" />
                                    Chế độ AI:
                                </span>
                                <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5">
                                    {MODE_OPTIONS.map((opt) => (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => setMode(opt.value)}
                                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition ${
                                                mode === opt.value
                                                    ? "bg-[#1B2B4B] text-white"
                                                    : "text-gray-600 hover:bg-gray-100"
                                            }`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Danh sách phiên cũ */}
                            {showSessions ? (
                                <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-slate-50">
                                    <div className="flex items-center justify-between px-1">
                                        <p className="text-xs font-semibold text-[#1B2B4B]">
                                            Lịch sử trò chuyện ({sessions.length})
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => setShowSessions(false)}
                                            className="text-xs text-red-600 hover:underline"
                                        >
                                            Quay lại
                                        </button>
                                    </div>
                                    {sessions.length === 0 ? (
                                        <p className="text-xs text-gray-500 text-center py-8">
                                            Bạn chưa có phiên trò chuyện nào.
                                        </p>
                                    ) : (
                                        sessions.map((s) => (
                                            <button
                                                key={s.session_token}
                                                type="button"
                                                onClick={() => loadSessionMessages(s.session_token)}
                                                className={`w-full text-left rounded-xl border p-3 transition ${
                                                    s.session_token === activeSessionToken
                                                        ? "border-[#1B2B4B] bg-white shadow-sm"
                                                        : "border-gray-200 bg-white hover:border-gray-300"
                                                }`}
                                            >
                                                <p className="text-xs font-semibold text-[#1B2B4B] line-clamp-1">
                                                    {s.title || "Tư vấn đồ cầu lông"}
                                                </p>
                                                <p className="text-[10px] text-gray-400 mt-1">
                                                    {s.messages_count ?? 0} tin nhắn
                                                </p>
                                            </button>
                                        ))
                                    )}
                                </div>
                            ) : (
                                /* Nội dung tin nhắn */
                                <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-slate-50">
                                    {loadingHistory ? (
                                        <div className="h-full flex items-center justify-center text-gray-500 text-xs gap-2">
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            Đang tải lịch sử...
                                        </div>
                                    ) : messages.length === 0 ? (
                                        <div className="space-y-3 py-2">
                                            <div className="rounded-xl bg-white border border-gray-200 p-3 text-xs text-gray-700 leading-relaxed">
                                                Xin chào <strong>{user.name}</strong>! Mình có thể tư
                                                vấn chọn vợt, giày, phụ kiện từ kho hàng thực tế của
                                                BadmintonShop và giải đáp chính sách cửa hàng.
                                            </div>
                                            <div className="space-y-1.5">
                                                <p className="text-[11px] font-semibold text-gray-500 px-1">
                                                    Gợi ý nhanh
                                                </p>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {QUICK_PROMPTS.map((prompt) => (
                                                        <button
                                                            key={prompt}
                                                            type="button"
                                                            onClick={() => submitMessage(prompt)}
                                                            className="text-left text-[11px] px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-[#1B2B4B] hover:border-red-500 hover:text-red-600 transition"
                                                        >
                                                            {prompt}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        messages.map((msg) => {
                                            const isUser = msg.sender === "user";
                                            const recommended = Array.isArray(
                                                msg.metadata?.recommended_products
                                            )
                                                ? msg.metadata.recommended_products
                                                : [];

                                            return (
                                                <div
                                                    key={msg.id}
                                                    className={`flex flex-col ${
                                                        isUser ? "items-end" : "items-start"
                                                    }`}
                                                >
                                                    <div
                                                        className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                                                            isUser
                                                                ? "bg-[#1B2B4B] text-white rounded-br-sm"
                                                                : "bg-white border border-gray-200 text-gray-800 rounded-bl-sm shadow-sm"
                                                        }`}
                                                    >
                                                        <p className="whitespace-pre-line break-words">
                                                            {msg.message}
                                                        </p>
                                                        {!isUser && (
                                                            <AssistantMeta metadata={msg.metadata} />
                                                        )}
                                                    </div>

                                                    {!isUser && recommended.length > 0 && (
                                                        <div className="w-[88%] mt-1.5 space-y-1.5">
                                                            <p className="text-[10px] font-semibold text-gray-500 px-1">
                                                                Sản phẩm gợi ý tại shop:
                                                            </p>
                                                            {recommended.map((product) => (
                                                                <ProductSuggestionCard
                                                                    key={product.id}
                                                                    product={product}
                                                                />
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })
                                    )}

                                    {sending && (
                                        <div className="flex items-start">
                                            <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-3 py-2 text-xs text-gray-500 flex items-center gap-2 shadow-sm">
                                                <Loader2 className="w-3.5 h-3.5 animate-spin text-red-600" />
                                                Đang tra cứu sản phẩm & soạn tư vấn...
                                            </div>
                                        </div>
                                    )}

                                    {errorState && (
                                        <div
                                            role="alert"
                                            className={`rounded-xl border p-2.5 text-xs flex flex-col gap-2 ${
                                                errorState.type === "warning"
                                                    ? "bg-amber-50 border-amber-200 text-amber-800"
                                                    : "bg-red-50 border-red-200 text-red-700"
                                            }`}
                                        >
                                            <div className="flex items-start gap-1.5">
                                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                                <span className="leading-snug">{errorState.message}</span>
                                            </div>
                                            {errorState.type === "offline" && lastFailedMessage && (
                                                <button
                                                    type="button"
                                                    onClick={() => submitMessage(lastFailedMessage)}
                                                    className="self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-red-300 text-red-700 font-semibold text-[11px] hover:bg-red-100 transition"
                                                >
                                                    <RefreshCw className="w-3 h-3" />
                                                    Thử lại
                                                </button>
                                            )}
                                        </div>
                                    )}

                                    <div ref={messagesEndRef} />
                                </div>
                            )}

                            {/* Ô nhập tin nhắn */}
                            <form
                                onSubmit={handleSubmit}
                                className="p-2.5 bg-white border-t border-gray-200 flex items-center gap-2 shrink-0"
                            >
                                <input
                                    type="text"
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    disabled={sending || showSessions}
                                    maxLength={2000}
                                    placeholder="Hỏi về vợt, giày, giá, bảo hành..."
                                    className="flex-1 rounded-xl border border-gray-200 bg-slate-50 px-3 py-2 text-xs text-gray-800 outline-none focus:border-[#1B2B4B] focus:bg-white disabled:opacity-60"
                                />
                                <button
                                    type="submit"
                                    disabled={sending || showSessions || !input.trim()}
                                    aria-label="Gửi tin nhắn"
                                    className="w-9 h-9 rounded-xl bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shrink-0 transition disabled:opacity-50"
                                >
                                    {sending ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <Send className="w-4 h-4" />
                                    )}
                                </button>
                            </form>
                        </>
                    )}
                </section>
            )}

            {/* Nút nổi */}
            <button
                type="button"
                aria-label={open ? "Đóng trợ lý AI" : "Mở trợ lý AI"}
                onClick={() => setOpen((v) => !v)}
                className="w-14 h-14 rounded-full bg-[#1B2B4B] hover:bg-[#142038] text-white shadow-xl border-2 border-red-600 flex items-center justify-center transition-transform hover:scale-105"
            >
                {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
            </button>
        </div>
    );
}
