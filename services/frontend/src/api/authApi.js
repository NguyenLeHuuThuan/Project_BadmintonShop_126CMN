import axios from "axios";

const apiUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000/api").replace(/\/+$/, "");
const http = axios.create({
    baseURL: apiUrl,
    headers: { Accept: "application/json" },
    withCredentials: true,
    withXSRFToken: true,
});

export async function readAuthSession() {
    try {
        const { data } = await http.get("/auth/session", { withXSRFToken: false });
        return data.data;
    } catch (error) {
        if (error.response?.status === 401) return { user: null };
        throw error;
    }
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
        return data;
    } catch (error) {
        if (error.response?.status !== 419) throw error;
        await csrf();
        const { data } = await submit();
        return data;
    }
}

export async function logoutAccount() {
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
