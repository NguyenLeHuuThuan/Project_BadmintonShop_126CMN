import axios from "axios";

const apiUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000/api").replace(/\/+$/, "");
const SESSION_CACHE_KEY = "badminton_auth_session_v1";
let memorySession = null;
let inFlightSession = null;

const http = axios.create({
    baseURL: apiUrl,
    headers: { Accept: "application/json" },
    withCredentials: true,
    withXSRFToken: true,
});

function writeSessionCache(session) {
    memorySession = session?.user ? session : null;
    try {
        if (memorySession) {
            window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(memorySession));
        } else {
            window.sessionStorage.removeItem(SESSION_CACHE_KEY);
        }
    } catch {
        // Ignore storage errors (private mode / quota).
    }
}

export function peekAuthSession() {
    if (memorySession?.user) return memorySession;
    try {
        const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
        if (!raw) return undefined;
        const parsed = JSON.parse(raw);
        if (parsed?.user?.id) {
            memorySession = parsed;
            return parsed;
        }
    } catch {
        // Ignore malformed storage entries.
    }
    return undefined;
}

export function updateCachedAuthUser(user) {
    if (!user?.id) return;
    writeSessionCache({ user });
}

export function clearAuthSessionCache() {
    memorySession = null;
    inFlightSession = null;
    try {
        window.sessionStorage.removeItem(SESSION_CACHE_KEY);
    } catch {
        // Ignore storage errors.
    }
}

export async function readAuthSession({ force = false } = {}) {
    if (!force && inFlightSession) {
        return inFlightSession;
    }

    const request = http.get("/auth/session", { withXSRFToken: false })
        .then(({ data }) => {
            writeSessionCache(data.data);
            return data.data;
        })
        .catch((error) => {
            if (error.response?.status === 401) {
                clearAuthSessionCache();
                return { user: null };
            }
            throw error;
        })
        .finally(() => {
            if (inFlightSession === request) {
                inFlightSession = null;
            }
        });

    if (!force) {
        inFlightSession = request;
    }

    return request;
}

export async function readAccount(path, params, signal) {
    const { data } = await http.get("/auth/" + path, { params, signal, withXSRFToken: false });
    return data.data;
}

export async function submitAuth(path, fields, method = "post") {
    const csrf = () => http.get(apiUrl.replace(/\/api$/, "") + "/sanctum/csrf-cookie", { withXSRFToken: false });
    const submit = () => http.request({ method, url: "/auth/" + path, data: fields });

    if (!document.cookie.split("; ").some((cookie) => cookie.startsWith("XSRF-TOKEN="))) {
        await csrf();
    }

    try {
        const { data } = await submit();
        clearAuthSessionCache();
        return data;
    } catch (error) {
        if (error.response?.status !== 419) throw error;
        await csrf();
        const { data } = await submit();
        clearAuthSessionCache();
        return data;
    }
}

export async function logoutAccount() {
    clearAuthSessionCache();
    try {
        await submitAuth("logout");
    } catch (error) {
        if (error.response?.status !== 401) throw error;
    }
    localStorage.removeItem("auth_token");
}

export function socialAuthUrl(provider, intended) {
    const url = new URL(apiUrl.replace(/\/api$/, "") + "/auth/" + provider + "/redirect", window.location.origin);
    if (intended) url.searchParams.set("intended", intended);
    return url.href;
}
