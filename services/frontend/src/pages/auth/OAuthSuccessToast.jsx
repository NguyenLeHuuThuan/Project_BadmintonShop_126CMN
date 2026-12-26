import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AuthToast } from "./AuthLayout";

export default function OAuthSuccessToast() {
    const { pathname, search, hash, state } = useLocation();
    const navigate = useNavigate();
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const query = new URLSearchParams(search);
        if (!query.has("oauth_status")) return;

        if (query.get("oauth_status") === "success") setVisible(true);
        query.delete("oauth_status");
        navigate({ pathname, search: query.toString(), hash }, { replace: true, state });
    }, [pathname, search, hash, state, navigate]);

    useEffect(() => {
        if (!visible) return;
        const timer = window.setTimeout(() => setVisible(false), 6000);
        return () => window.clearTimeout(timer);
    }, [visible]);

    return visible && <AuthToast toast={{ kind: "success", text: "Đăng nhập thành công" }} onDismiss={() => setVisible(false)} />;
}
