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

http.interceptors.request.use((config) => {
    const token = localStorage.getItem("auth_token");
    if (token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

function hasXsrfCookie() {
    if (typeof document === "undefined") return false;
    return document.cookie.split("; ").some((cookie) => cookie.startsWith("XSRF-TOKEN="));
}

async function fetchCsrfCookie() {
    await http.get(apiUrl.replace(/\/api$/, "") + "/sanctum/csrf-cookie", {
        withXSRFToken: false,
    });
}

async function mutateWithCsrf(requestFn) {
    if (!hasXsrfCookie()) {
        await fetchCsrfCookie();
    }

    try {
        const { data } = await requestFn();
        return data;
    } catch (error) {
        if (error.response?.status !== 419) throw error;
        await fetchCsrfCookie();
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
        const res = await mutateWithCsrf(() => http.post("/chat/messages", payload));
        return res.data;
    },

    deleteSession: async (sessionToken) => {
        const res = await mutateWithCsrf(() =>
            http.delete(`/chat/sessions/${encodeURIComponent(sessionToken)}`)
        );
        return res;
    },
};
