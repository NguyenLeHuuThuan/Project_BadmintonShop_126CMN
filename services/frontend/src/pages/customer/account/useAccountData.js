import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

export const fieldErrors = error => Object.fromEntries(Object.entries(error.response?.data?.errors ?? {}).map(([field, messages]) => [field, messages[0]]));
export const errorText = error => error.response?.data?.message || "Không thể kết nối. Vui lòng thử lại.";

export function useAccountQuery(load, params) {
    const key = JSON.stringify(params ?? null);
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState({});
    useEffect(() => {
        const controller = new AbortController();
        load(JSON.parse(key), controller.signal).then(data => {
            if (!controller.signal.aborted) setResult({ key, attempt, data });
        }).catch(error => {
            if (!controller.signal.aborted) setResult({ key, attempt, error: errorText(error) });
        });
        return () => controller.abort();
    }, [load, key, attempt]);

    return {
        ...(result.key === key && result.attempt === attempt ? result : {}),
        reload: () => setAttempt(value => value + 1),
        replace: data => setResult({ key, attempt, data }),
    };
}

export function useAccountAction(notify) {
    const pending = useRef(false);
    const navigate = useNavigate();
    const location = useLocation();
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState({});
    const [failure, setFailure] = useState("");

    async function run(request, done) {
        if (pending.current) return;
        pending.current = true;
        setBusy(true);
        setErrors({});
        setFailure("");
        try {
            const response = await request();
            done?.(response);
            notify(response.message);
        } catch (error) {
            if (error.response?.status === 401) {
                navigate("/login?intended=" + encodeURIComponent(location.pathname + location.search), { replace: true });
                return;
            }
            setErrors(fieldErrors(error));
            setFailure(errorText(error));
            notify(errorText(error), "error");
        } finally {
            setBusy(false);
            pending.current = false;
        }
    }

    return { busy, errors, setErrors, failure, run };
}
