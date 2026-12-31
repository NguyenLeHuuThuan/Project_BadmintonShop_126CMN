import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
    AlertCircle,
    Bot,
    Check,
    ChevronDown,
    History,
    ImagePlus,
    Loader2,
    Lock,
    MessageSquare,
    Package,
    Plus,
    RefreshCw,
    Send,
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
    {
        value: "auto",
        label: "Tự động",
        description: "Tự cân bằng tốc độ và độ chi tiết",
    },
    {
        value: "local",
        label: "Nhanh (Nội bộ)",
        description: "Phản hồi nhanh, không đọc ảnh trực tiếp",
    },
    {
        value: "cloud",
        label: "Chuyên sâu",
        description: "Tư vấn chi tiết & hỗ trợ đọc hình ảnh",
    },
];

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = Math.floor(2.5 * 1024 * 1024);
const MAX_CANVAS_EDGE = 1200;

function isRequestCanceled(err) {
    return (
        err?.code === "ERR_CANCELED" ||
        err?.name === "CanceledError" ||
        err?.name === "AbortError"
    );
}

function safeInternalPath(url, fallback) {
    if (typeof url !== "string") return fallback;
    const trimmed = url.trim();
    if (
        trimmed.startsWith("/") &&
        !trimmed.startsWith("//") &&
        !trimmed.includes("\\")
    ) {
        return trimmed;
    }
    return fallback;
}

function safeImageUrl(src) {
    if (typeof src !== "string") return null;
    const trimmed = src.trim();
    if (!trimmed) return null;
    if (
        /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)
    ) {
        return trimmed;
    }
    if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\")) {
        return trimmed;
    }
    if (/^https?:\/\//i.test(trimmed)) {
        return trimmed;
    }
    return null;
}

function estimateDataUrlBytes(dataUrl) {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return 0;
    const base64 = dataUrl.slice(commaIdx + 1);
    const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
    return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function loadImageElement(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Không thể đọc nội dung hình ảnh."));
        img.src = src;
    });
}

async function compressImageFile(file) {
    if (!file || !ALLOWED_IMAGE_TYPES.includes(file.type)) {
        throw new Error("Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.");
    }

    const rawDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Không thể đọc tệp ảnh bạn chọn."));
        reader.readAsDataURL(file);
    });

    const img = await loadImageElement(rawDataUrl);
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (!width || !height) {
        throw new Error("Hình ảnh không hợp lệ. Vui lòng chọn ảnh khác.");
    }

    const maxSide = Math.max(width, height);
    if (maxSide > MAX_CANVAS_EDGE) {
        const scale = MAX_CANVAS_EDGE / maxSide;
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
        throw new Error("Trình duyệt không hỗ trợ xử lý ảnh. Vui lòng thử ảnh khác.");
    }

    // Tô nền trắng để ảnh PNG/WebP có nền trong suốt không bị đen khi chuyển sang JPEG
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.8;
    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    let byteSize = estimateDataUrlBytes(dataUrl);

    while (byteSize > MAX_IMAGE_BYTES && quality > 0.45) {
        quality = Number((quality - 0.1).toFixed(2));
        dataUrl = canvas.toDataURL("image/jpeg", quality);
        byteSize = estimateDataUrlBytes(dataUrl);
    }

    if (byteSize > MAX_IMAGE_BYTES) {
        throw new Error("Ảnh quá lớn dù đã nén. Vui lòng chọn ảnh khác dưới 2.5MB.");
    }

    return {
        dataUrl,
        mimeType: "image/jpeg",
        sizeKb: Math.max(1, Math.round(byteSize / 1024)),
        name: file.name || "anh-san-pham.jpg",
    };
}

function sanitizeDisplayText(raw) {
    if (!raw) return "";
    return String(raw)
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .replace(/\[\/?(?:ghi_nho|memory|he_thong|system|thought|internal|note)[^\]]*\]/gi, "")
        .replace(/\s*[\[\(]\s*ngu[oồ]n\s*:[^\]\)]*[\]\)]/gi, "")
        .replace(/^\s{0,3}#{1,6}\s*/gm, "")
        .replace(/\*{3}([^*\n]+?)\*{3}/g, "**$1**")
        .replace(/__([^_\n]+?)__/g, "**$1**")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function renderInlineBold(text, keyPrefix) {
    const parts = [];
    const regex = /\*\*([^*\n]+?)\*\*/g;
    let lastIndex = 0;
    let match;
    let idx = 0;

    while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIndex) {
            const plain = text.slice(lastIndex, match.index).replace(/\*/g, "");
            if (plain) parts.push(plain);
        }
        parts.push(
            <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-[#1B2B4B]">
                {match[1].replace(/\*/g, "")}
            </strong>
        );
        lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
        const tail = text.slice(lastIndex).replace(/\*/g, "");
        if (tail) parts.push(tail);
    }

    return parts;
}

function FormattedAssistantMessage({ text }) {
    const cleaned = sanitizeDisplayText(text);
    if (!cleaned) return null;

    const lines = cleaned.split("\n");
    const blocks = [];
    let currentList = [];

    const flushList = (keyIdx) => {
        if (currentList.length === 0) return;
        blocks.push(
            <ul key={`ul-${keyIdx}`} className="space-y-1.5 pl-4 list-disc marker:text-red-500">
                {currentList.map((item, i) => (
                    <li key={`li-${keyIdx}-${i}`} className="leading-relaxed">
                        {renderInlineBold(item, `li-${keyIdx}-${i}`)}
                    </li>
                ))}
            </ul>
        );
        currentList = [];
    };

    lines.forEach((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
            flushList(idx);
            return;
        }
        const bulletMatch = line.match(/^(?:[-•*]|\*(?:\s+\*)?)\s+(.*)$/);
        if (bulletMatch) {
            currentList.push(bulletMatch[1].trim());
            return;
        }
        flushList(idx);
        blocks.push(
            <p key={`p-${idx}`} className="leading-relaxed break-words">
                {renderInlineBold(line, `p-${idx}`)}
            </p>
        );
    });
    flushList(lines.length);

    return <div className="space-y-2">{blocks}</div>;
}

function ProductSuggestionCard({ product }) {
    const [imgFailed, setImgFailed] = useState(false);
    const effectivePrice = product.effective_price ?? product.sale_price ?? product.base_price;
    const hasDiscount =
        product.sale_price !== null &&
        product.sale_price !== undefined &&
        Number(product.sale_price) < Number(product.base_price);
    const safeUrl = safeInternalPath(product.url, `/products/${encodeURIComponent(String(product.id ?? ""))}`);
    const safeThumb = safeImageUrl(product.thumbnail);

    return (
        <Link
            to={safeUrl}
            className="flex items-center gap-2.5 rounded-lg border border-gray-200 bg-white p-2 hover:border-[#1B2B4B] hover:shadow-sm transition"
        >
            <div className="w-12 h-12 rounded-md bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                {safeThumb && !imgFailed ? (
                    <img
                        src={safeThumb}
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

export default function ChatbotWidget({ account }) {
    const location = useLocation();
    const [open, setOpen] = useState(false);
    const [sessionUser, setSessionUser] = useState(null);
    const [authChecked, setAuthChecked] = useState(account !== undefined);
    const [sessions, setSessions] = useState([]);
    const [activeSessionToken, setActiveSessionToken] = useState(null);
    const [messages, setMessages] = useState([]);
    const [mode, setMode] = useState("auto");
    const [modeMenuOpen, setModeMenuOpen] = useState(false);
    const [input, setInput] = useState("");
    const [attachedImage, setAttachedImage] = useState(null);
    const [compressingImage, setCompressingImage] = useState(false);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [sending, setSending] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [showSessions, setShowSessions] = useState(false);
    const [errorState, setErrorState] = useState(null);
    const [lastFailedPayload, setLastFailedPayload] = useState(null);
    const [initializedForUser, setInitializedForUser] = useState(null);

    const messagesEndRef = useRef(null);
    const textareaRef = useRef(null);
    const fileInputRef = useRef(null);
    const modePopoverRef = useRef(null);
    const sendingRef = useRef(false);
    const sendControllerRef = useRef(null);
    const historyControllerRef = useRef(null);
    const deleteControllerRef = useRef(null);
    const user = account === undefined ? sessionUser : account;
    const currentUserId = user?.id ?? null;
    const prevUserIdRef = useRef(currentUserId);
    const activeModeOption = MODE_OPTIONS.find((opt) => opt.value === mode) || MODE_OPTIONS[0];

    const abortActiveRequests = useCallback(() => {
        if (sendControllerRef.current) {
            sendControllerRef.current.abort();
            sendControllerRef.current = null;
        }
        if (historyControllerRef.current) {
            historyControllerRef.current.abort();
            historyControllerRef.current = null;
        }
        if (deleteControllerRef.current) {
            deleteControllerRef.current.abort();
            deleteControllerRef.current = null;
        }
    }, []);

    const resetConversationState = useCallback(() => {
        abortActiveRequests();
        sendingRef.current = false;
        setSending(false);
        setDeleting(false);
        setLoadingHistory(false);
        setSessions([]);
        setActiveSessionToken(null);
        setMessages([]);
        setInput("");
        setShowSessions(false);
        setErrorState(null);
        setLastFailedPayload(null);
        setAttachedImage(null);
        setCompressingImage(false);
        setModeMenuOpen(false);
        setInitializedForUser(null);
    }, [abortActiveRequests]);

    useEffect(() => {
        return () => {
            abortActiveRequests();
        };
    }, [abortActiveRequests]);

    useEffect(() => {
        if (account !== undefined) {
            setAuthChecked(true);
            return;
        }
        let active = true;
        const syncSession = (force = false) => {
            readAuthSession({ force })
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
        };
        syncSession(open);
        const onFocusOrShow = () => syncSession(true);
        window.addEventListener("focus", onFocusOrShow);
        window.addEventListener("pageshow", onFocusOrShow);
        return () => {
            active = false;
            window.removeEventListener("focus", onFocusOrShow);
            window.removeEventListener("pageshow", onFocusOrShow);
        };
    }, [account, location.pathname, open]);

    useEffect(() => {
        if (prevUserIdRef.current !== currentUserId) {
            prevUserIdRef.current = currentUserId;
            resetConversationState();
        }
    }, [currentUserId, resetConversationState]);

    useEffect(() => {
        if (open) {
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages, sending, open]);

    useEffect(() => {
        if (!modeMenuOpen) return;
        const handleClickOutside = (event) => {
            if (modePopoverRef.current && !modePopoverRef.current.contains(event.target)) {
                setModeMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [modeMenuOpen]);

    useEffect(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = "auto";
        el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
    }, [input, open]);

    const handleUnauthorized = useCallback(() => {
        setSessionUser(null);
        setAuthChecked(true);
        resetConversationState();
        setErrorState({
            type: "auth",
            message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục trò chuyện.",
        });
    }, [resetConversationState]);

    const handleForbidden = useCallback((serverMsg) => {
        abortActiveRequests();
        sendingRef.current = false;
        setSending(false);
        setLoadingHistory(false);
        setErrorState({
            type: "auth",
            message:
                serverMsg ||
                "Tài khoản chưa được xác minh email hoặc đang bị khóa, không thể sử dụng trợ lý AI.",
        });
    }, [abortActiveRequests]);

    const loadSessionMessages = useCallback(
        async (token) => {
            if (historyControllerRef.current) {
                historyControllerRef.current.abort();
            }
            const controller = new AbortController();
            historyControllerRef.current = controller;
            const requestUserId = currentUserId;

            setLoadingHistory(true);
            setErrorState(null);
            try {
                const data = await chatApi.getMessages(token, controller.signal);
                if (controller.signal.aborted || prevUserIdRef.current !== requestUserId) {
                    return;
                }
                setActiveSessionToken(data.session?.session_token || token);
                setMessages(data.messages || []);
                setShowSessions(false);
            } catch (err) {
                if (isRequestCanceled(err) || prevUserIdRef.current !== requestUserId) {
                    return;
                }
                if (err.response?.status === 401) {
                    handleUnauthorized();
                    return;
                }
                if (err.response?.status === 403) {
                    handleForbidden(err.response?.data?.message);
                    return;
                }
                setErrorState({
                    type: "error",
                    message: err.response?.data?.message || "Không thể tải lịch sử trò chuyện.",
                });
            } finally {
                if (historyControllerRef.current === controller) {
                    historyControllerRef.current = null;
                    setLoadingHistory(false);
                }
            }
        },
        [currentUserId, handleUnauthorized, handleForbidden]
    );

    const bootstrapSessions = useCallback(async () => {
        if (!currentUserId) return;
        if (historyControllerRef.current) {
            historyControllerRef.current.abort();
        }
        const controller = new AbortController();
        historyControllerRef.current = controller;
        const requestUserId = currentUserId;

        setLoadingHistory(true);
        setErrorState(null);
        try {
            const list = await chatApi.listSessions(controller.signal);
            if (controller.signal.aborted || prevUserIdRef.current !== requestUserId) {
                return;
            }
            setSessions(list);
            setInitializedForUser(requestUserId);
            if (list.length > 0) {
                const latest = list[0];
                const data = await chatApi.getMessages(latest.session_token, controller.signal);
                if (controller.signal.aborted || prevUserIdRef.current !== requestUserId) {
                    return;
                }
                setActiveSessionToken(data.session?.session_token || latest.session_token);
                setMessages(data.messages || []);
            } else {
                setActiveSessionToken(null);
                setMessages([]);
            }
        } catch (err) {
            if (isRequestCanceled(err) || prevUserIdRef.current !== requestUserId) {
                return;
            }
            if (err.response?.status === 401) {
                handleUnauthorized();
                return;
            }
            if (err.response?.status === 403) {
                handleForbidden(err.response?.data?.message);
                return;
            }
            setErrorState({
                type: "error",
                message: err.response?.data?.message || "Không thể tải danh sách hội thoại.",
            });
        } finally {
            if (historyControllerRef.current === controller) {
                historyControllerRef.current = null;
                setLoadingHistory(false);
            }
        }
    }, [currentUserId, handleUnauthorized, handleForbidden]);

    useEffect(() => {
        if (open && user?.id && initializedForUser !== user.id) {
            bootstrapSessions();
        }
    }, [open, user?.id, initializedForUser, bootstrapSessions]);

    const handleNewSession = () => {
        abortActiveRequests();
        sendingRef.current = false;
        setSending(false);
        setLoadingHistory(false);
        setActiveSessionToken(null);
        setMessages([]);
        setInput("");
        setShowSessions(false);
        setErrorState(null);
        setLastFailedPayload(null);
        setAttachedImage(null);
        setModeMenuOpen(false);
    };

    const handleDeleteCurrentSession = async () => {
        if (!activeSessionToken || deleting || sendingRef.current) return;
        if (deleteControllerRef.current) {
            deleteControllerRef.current.abort();
        }
        const controller = new AbortController();
        deleteControllerRef.current = controller;
        const requestUserId = currentUserId;
        const targetToken = activeSessionToken;

        setDeleting(true);
        setErrorState(null);
        try {
            await chatApi.deleteSession(targetToken, controller.signal);
            if (controller.signal.aborted || prevUserIdRef.current !== requestUserId) {
                return;
            }
            const remaining = sessions.filter((s) => s.session_token !== targetToken);
            setSessions(remaining);
            setActiveSessionToken(null);
            setMessages([]);
            setShowSessions(false);
        } catch (err) {
            if (isRequestCanceled(err) || prevUserIdRef.current !== requestUserId) {
                return;
            }
            if (err.response?.status === 401) {
                handleUnauthorized();
                return;
            }
            if (err.response?.status === 403) {
                handleForbidden(err.response?.data?.message);
                return;
            }
            setErrorState({
                type: "error",
                message: err.response?.data?.message || "Không thể xóa phiên trò chuyện.",
            });
        } finally {
            if (deleteControllerRef.current === controller) {
                deleteControllerRef.current = null;
                setDeleting(false);
            }
        }
    };

    const handleSelectImage = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;

        setErrorState(null);
        setCompressingImage(true);
        try {
            const compressed = await compressImageFile(file);
            setAttachedImage(compressed);
        } catch (err) {
            setErrorState({
                type: "warning",
                message: err?.message || "Không thể xử lý hình ảnh. Vui lòng chọn ảnh khác.",
            });
        } finally {
            setCompressingImage(false);
        }
    };

    const submitMessage = async (rawText = "", imageOverride = undefined) => {
        const text = String(rawText || "").trim();
        const imageToSend = imageOverride !== undefined ? imageOverride : attachedImage;

        if ((!text && !imageToSend) || sendingRef.current || sending || compressingImage || !user?.id) return;

        if (sendControllerRef.current) {
            sendControllerRef.current.abort();
        }
        const controller = new AbortController();
        sendControllerRef.current = controller;
        const requestUserId = user.id;
        sendingRef.current = true;

        setSending(true);
        setErrorState(null);
        setLastFailedPayload(null);
        setModeMenuOpen(false);
        setInput("");
        if (imageOverride === undefined) {
            setAttachedImage(null);
        }

        const tempId = `temp-${Date.now()}`;
        const optimisticUserMessage = {
            id: tempId,
            sender: "user",
            message: text || "Đã gửi hình ảnh sản phẩm",
            metadata: imageToSend
                ? {
                      has_image: true,
                      is_image_only: !text,
                      image_mime_type: imageToSend.mimeType,
                      image_data_url: imageToSend.dataUrl,
                  }
                : null,
            localImagePreview: imageToSend?.dataUrl || null,
            pending: true,
        };
        setMessages((prev) => [...prev, optimisticUserMessage]);

        try {
            const data = await chatApi.sendMessage({
                message: text,
                sessionToken: activeSessionToken,
                mode,
                imageBase64: imageToSend?.dataUrl || null,
                imageMimeType: imageToSend?.mimeType || null,
                signal: controller.signal,
            });

            if (controller.signal.aborted || prevUserIdRef.current !== requestUserId) {
                return;
            }

            const savedSession = data.session;
            const savedUserMessage = {
                ...data.user_message,
                localImagePreview: imageToSend?.dataUrl || null,
            };

            setActiveSessionToken(savedSession.session_token);
            setMessages((prev) => [
                ...prev.filter((m) => m.id !== tempId),
                savedUserMessage,
                data.assistant_message,
            ]);
            setSessions((prev) => {
                const filtered = prev.filter((s) => s.session_token !== savedSession.session_token);
                return [savedSession, ...filtered];
            });
        } catch (err) {
            if (isRequestCanceled(err) || prevUserIdRef.current !== requestUserId) {
                return;
            }
            setMessages((prev) => prev.filter((m) => m.id !== tempId));
            const status = err.response?.status;
            const serverMsg = err.response?.data?.message;

            if (status === 401) {
                handleUnauthorized();
                return;
            }
            if (status === 403) {
                handleForbidden(serverMsg);
                return;
            }
            if (status === 429) {
                setInput(text);
                if (imageToSend) setAttachedImage(imageToSend);
                setErrorState({
                    type: "warning",
                    message: serverMsg || "Bạn gửi tin nhắn quá nhanh. Vui lòng thử lại sau ít giây.",
                });
                return;
            }
            if (status === 503) {
                setLastFailedPayload({ text, image: imageToSend });
                setErrorState({
                    type: "offline",
                    message:
                        serverMsg ||
                        "Trợ lý tạm thời chưa phản hồi được. Vui lòng thử lại sau ít phút.",
                });
                return;
            }

            setInput(text);
            if (imageToSend) setAttachedImage(imageToSend);
            setErrorState({
                type: "error",
                message: serverMsg || "Gửi tin nhắn thất bại. Vui lòng thử lại.",
            });
        } finally {
            if (sendControllerRef.current === controller) {
                sendControllerRef.current = null;
                sendingRef.current = false;
                setSending(false);
            }
        }
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        submitMessage(input);
    };

    const handleComposerKeyDown = (event) => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submitMessage(input);
        }
    };

    const canSend = !sending && !compressingImage && !showSessions && (Boolean(input.trim()) || Boolean(attachedImage));

    return (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
            {open && (
                <section
                    aria-label="Trợ lý BadmintonShop"
                    className="w-[390px] max-w-[calc(100vw-1.5rem)] h-[560px] max-h-[calc(100vh-6rem)] rounded-2xl bg-white border border-gray-200 shadow-2xl flex flex-col overflow-hidden"
                >
                    {/* Header */}
                    <header className="bg-[#1B2B4B] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-full bg-red-600 flex items-center justify-center shrink-0">
                                <Bot className="w-4.5 h-4.5 text-white" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-sm font-bold leading-snug whitespace-nowrap">
                                    Trợ lý BadmintonShop
                                </h2>
                                <p className="text-[11px] text-slate-300 leading-tight truncate">
                                    Tư vấn vợt, giày &amp; hỗ trợ mua sắm
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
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
                                            disabled={deleting || sending}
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
                                    Đăng nhập để trò chuyện
                                </h3>
                                <p className="text-xs text-gray-600 leading-relaxed">
                                    Đăng nhập tài khoản để được tư vấn nhanh chóng, tìm sản phẩm
                                    bằng hình ảnh và lưu lại lịch sử trò chuyện của riêng bạn.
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
                                <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50">
                                    {loadingHistory ? (
                                        <div className="h-full flex items-center justify-center text-gray-500 text-xs gap-2">
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            Đang tải lịch sử...
                                        </div>
                                    ) : messages.length === 0 ? (
                                        <div className="space-y-3 py-2">
                                            <div className="rounded-xl bg-white border border-gray-200 p-3.5 text-xs text-gray-700 leading-relaxed shadow-xs">
                                                Xin chào <strong>{user.name}</strong>! Mình có thể tư
                                                vấn chọn vợt, giày, phụ kiện đang có tại cửa hàng,
                                                giải đáp chính sách hoặc tìm sản phẩm từ ảnh bạn
                                                gửi.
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
                                                            onClick={() => submitMessage(prompt, null)}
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
                                            const userImageSrc = safeImageUrl(
                                                msg.localImagePreview || msg.metadata?.image_data_url || null
                                            );
                                            const showUserText = !(
                                                isUser &&
                                                msg.metadata?.is_image_only &&
                                                userImageSrc
                                            );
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
                                                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] ${
                                                            isUser
                                                                ? "bg-[#1B2B4B] text-white rounded-br-sm"
                                                                : "bg-white border border-gray-200 text-gray-800 rounded-bl-sm shadow-sm"
                                                        }`}
                                                    >
                                                        {isUser && userImageSrc && (
                                                            <img
                                                                src={userImageSrc}
                                                                alt="Hình ảnh bạn đã gửi"
                                                                className={`max-h-48 w-auto max-w-full rounded-xl object-cover ${
                                                                    showUserText ? "mb-2" : ""
                                                                }`}
                                                            />
                                                        )}
                                                        {isUser && !userImageSrc && msg.metadata?.has_image && (
                                                            <div className="mb-1.5 inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-0.5 text-[11px] text-slate-100">
                                                                <ImagePlus className="w-3 h-3" />
                                                                Hình ảnh đính kèm
                                                            </div>
                                                        )}
                                                        {isUser ? (
                                                            showUserText && (
                                                                <p className="whitespace-pre-line break-words leading-relaxed">
                                                                    {msg.message}
                                                                </p>
                                                            )
                                                        ) : (
                                                            <FormattedAssistantMessage text={msg.message} />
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
                                            <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-gray-500 flex items-center gap-2 shadow-sm">
                                                <Loader2 className="w-3.5 h-3.5 animate-spin text-red-600" />
                                                Đang chuẩn bị tư vấn cho bạn...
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
                                            {errorState.type === "offline" && lastFailedPayload && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        submitMessage(
                                                            lastFailedPayload.text,
                                                            lastFailedPayload.image
                                                        )
                                                    }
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

                            {/* Thanh soạn tin nhắn hiện đại */}
                            <form
                                onSubmit={handleSubmit}
                                className="p-2.5 bg-white border-t border-gray-200 shrink-0"
                            >
                                <div className="rounded-2xl border border-gray-200 bg-slate-50 px-2.5 py-2 focus-within:border-[#1B2B4B] focus-within:bg-white transition">
                                    {/* Thumbnail xem trước ảnh */}
                                    {(attachedImage || compressingImage) && (
                                        <div className="mb-2 flex items-center gap-2">
                                            {compressingImage ? (
                                                <div className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-gray-200 px-2.5 py-1.5 text-[11px] text-gray-500">
                                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-red-600" />
                                                    Đang nén ảnh...
                                                </div>
                                            ) : (
                                                <div className="relative inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-1.5 pr-7 shadow-xs">
                                                    <img
                                                        src={attachedImage.dataUrl}
                                                        alt="Ảnh đính kèm"
                                                        className="w-11 h-11 rounded-lg object-cover"
                                                    />
                                                    <div className="max-w-[170px] text-[10px] leading-tight">
                                                        <p className="font-semibold text-[#1B2B4B] truncate">
                                                            {attachedImage.name}
                                                        </p>
                                                        <p className="text-gray-400 mt-0.5">
                                                            {attachedImage.sizeKb} KB · Sẵn sàng gửi
                                                        </p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        aria-label="Gỡ ảnh đính kèm"
                                                        onClick={() => setAttachedImage(null)}
                                                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#1B2B4B] hover:bg-red-600 text-white flex items-center justify-center shadow transition"
                                                    >
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <textarea
                                        ref={textareaRef}
                                        rows={1}
                                        value={input}
                                        onChange={(e) => setInput(e.target.value)}
                                        onKeyDown={handleComposerKeyDown}
                                        disabled={sending || showSessions}
                                        maxLength={2000}
                                        placeholder="Nhắn câu hỏi hoặc gửi ảnh sản phẩm..."
                                        className="w-full resize-none bg-transparent text-[13px] text-gray-800 placeholder:text-gray-400 outline-none leading-relaxed min-h-[36px] max-h-[112px] disabled:opacity-60"
                                    />

                                    <div className="mt-1.5 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                onChange={handleSelectImage}
                                                className="hidden"
                                            />
                                            <button
                                                type="button"
                                                title="Đính kèm ảnh sản phẩm (JPG, PNG, WebP)"
                                                aria-label="Đính kèm ảnh sản phẩm"
                                                disabled={sending || compressingImage || showSessions}
                                                onClick={() => fileInputRef.current?.click()}
                                                className="inline-flex items-center justify-center w-8 h-8 rounded-full text-gray-600 hover:bg-gray-200/80 hover:text-[#1B2B4B] transition disabled:opacity-50"
                                            >
                                                <ImagePlus className="w-4 h-4" />
                                            </button>

                                            {/* Dropdown / Popover chọn chế độ */}
                                            <div ref={modePopoverRef} className="relative">
                                                <button
                                                    type="button"
                                                    aria-haspopup="listbox"
                                                    aria-expanded={modeMenuOpen}
                                                    disabled={sending || showSessions}
                                                    onClick={() => setModeMenuOpen((v) => !v)}
                                                    className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-700 hover:border-[#1B2B4B] transition disabled:opacity-50 whitespace-nowrap"
                                                >
                                                    <span>{activeModeOption.label}</span>
                                                    <ChevronDown className="w-3 h-3 text-gray-400" />
                                                </button>

                                                {modeMenuOpen && (
                                                    <div
                                                        role="listbox"
                                                        aria-label="Chọn kiểu tư vấn"
                                                        className="absolute bottom-full left-0 mb-2 w-56 rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl z-20"
                                                    >
                                                        {MODE_OPTIONS.map((opt) => {
                                                            const selected = opt.value === mode;
                                                            return (
                                                                <button
                                                                    key={opt.value}
                                                                    type="button"
                                                                    role="option"
                                                                    aria-selected={selected}
                                                                    onClick={() => {
                                                                        setMode(opt.value);
                                                                        setModeMenuOpen(false);
                                                                    }}
                                                                    className={`w-full text-left rounded-lg px-2.5 py-2 flex items-start justify-between gap-2 transition ${
                                                                        selected
                                                                            ? "bg-[#1B2B4B]/5 text-[#1B2B4B]"
                                                                            : "hover:bg-gray-50 text-gray-700"
                                                                    }`}
                                                                >
                                                                    <div>
                                                                        <p className="text-xs font-semibold">
                                                                            {opt.label}
                                                                        </p>
                                                                        <p className="text-[10px] text-gray-500 mt-0.5 leading-snug">
                                                                            {opt.description}
                                                                        </p>
                                                                    </div>
                                                                    {selected && (
                                                                        <Check className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                                                                    )}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={!canSend}
                                            aria-label="Gửi tin nhắn"
                                            className="w-9 h-9 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shrink-0 transition disabled:opacity-45"
                                        >
                                            {sending ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <Send className="w-4 h-4" />
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </>
                    )}
                </section>
            )}

            {/* Nút nổi duy nhất — không bị đè chữ */}
            {open ? (
                <button
                    type="button"
                    aria-label="Đóng hỗ trợ trực tuyến"
                    onClick={() => setOpen(false)}
                    className="w-12 h-12 rounded-full bg-[#1B2B4B] hover:bg-[#142038] text-white shadow-xl flex items-center justify-center transition-transform hover:scale-105"
                >
                    <X className="w-5 h-5" />
                </button>
            ) : (
                <button
                    type="button"
                    aria-label="Mở hỗ trợ trực tuyến"
                    onClick={() => setOpen(true)}
                    className="bg-red-600 hover:bg-red-700 text-white px-4 sm:px-5 py-3 rounded-full shadow-xl inline-flex items-center gap-2.5 text-sm font-semibold whitespace-nowrap transition-transform hover:scale-[1.02]"
                >
                    <MessageSquare className="w-4 h-4 shrink-0" />
                    <span>Hỗ trợ trực tuyến</span>
                </button>
            )}
        </div>
    );
}
