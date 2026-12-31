import axios from "axios";

const apiUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000/api").replace(/\/+$/, "");

const http = axios.create({
    baseURL: apiUrl,
    headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
    },
    withCredentials: true,
    withXSRFToken: true,
});

function hasXsrfCookie() {
    if (typeof document === "undefined") return false;
    return document.cookie.split("; ").some((cookie) => cookie.startsWith("XSRF-TOKEN="));
}

async function fetchCsrfCookie(signal) {
    await http.get(apiUrl.replace(/\/api$/, "") + "/sanctum/csrf-cookie", {
        signal,
        withXSRFToken: false,
    });
}

async function mutateWithCsrf(requestFn, signal) {
    if (!hasXsrfCookie()) {
        await fetchCsrfCookie(signal);
    }

    try {
        const { data } = await requestFn();
        return data;
    } catch (error) {
        if (error.response?.status !== 419 || signal?.aborted) throw error;
        await fetchCsrfCookie(signal);
        const { data } = await requestFn();
        return data;
    }
}

export const chatApi = {
    health: async (signal) => {
        const { data } = await http.get("/chat/health", { signal, withXSRFToken: false });
        return data.data;
    },

    listSessions: async (signal) => {
        const { data } = await http.get("/chat/sessions", { signal, withXSRFToken: false });
        return data.data || [];
    },

    getMessages: async (sessionToken, signal) => {
        const { data } = await http.get(`/chat/sessions/${encodeURIComponent(sessionToken)}/messages`, {
            signal,
            withXSRFToken: false,
        });
        return data.data;
    },

    sendMessage: async ({
        message = "",
        sessionToken = null,
        mode = "auto",
        imageBase64 = null,
        imageMimeType = null,
        signal,
    }) => {
        const payload = { message, mode };
        if (sessionToken) {
            payload.session_token = sessionToken;
        }
        if (imageBase64) {
            payload.image_base64 = imageBase64;
            if (imageMimeType) {
                payload.image_mime_type = imageMimeType;
            }
        }
        const res = await mutateWithCsrf(
            () => http.post("/chat/messages", payload, { signal }),
            signal
        );
        return res.data;
    },

    deleteSession: async (sessionToken, signal) => {
        const res = await mutateWithCsrf(
            () => http.delete(`/chat/sessions/${encodeURIComponent(sessionToken)}`, { signal }),
            signal
        );
        return res;
    },
};
