import { useEffect, useRef, useState } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { readAuthSession } from "../api/authApi";

export default function RequireAccount({ roles, forbidden, editable = false }) {
    const { pathname, search, hash } = useLocation();
    const intended = pathname + search + hash;
    const [session, setSession] = useState();
    const [failed, setFailed] = useState(false);
    const revision = useRef(0);

    function updateUser(profile) {
        revision.current++;
        setSession(current => {
            if (current?.user?.id !== profile.id) return current;
            const { name, phone, avatar } = profile;
            return { ...current, user: { ...current.user, name, phone, avatar } };
        });
    }

    useEffect(() => {
        let current = true;
        let latest = 0;
        async function verify() {
            const sequence = ++latest;
            const expectedRevision = revision.current;
            try {
                const result = await readAuthSession();
                if (current && sequence === latest) {
                    setSession(previous => result.user && revision.current !== expectedRevision
                        && previous?.user?.id === result.user.id
                        ? { ...result, user: { ...result.user, name: previous.user.name, phone: previous.user.phone, avatar: previous.user.avatar } }
                        : result);
                    setFailed(false);
                }
            } catch {
                if (current && sequence === latest) setFailed(true);
            }
        }
        verify();
        window.addEventListener("focus", verify);
        window.addEventListener("pageshow", verify);
        return () => {
            current = false;
            window.removeEventListener("focus", verify);
            window.removeEventListener("pageshow", verify);
        };
    }, [intended]);

    if (failed) {
        return (
            <main className="min-h-screen grid place-content-center gap-3 text-center">
                <p role="alert">Không thể kiểm tra phiên đăng nhập.</p>
                <button type="button" onClick={() => window.location.reload()} className="underline">Thử lại</button>
            </main>
        );
    }
    if (!session) return <p role="status" className="p-6 text-center">Đang kiểm tra phiên đăng nhập…</p>;
    if (!session.user) return <Navigate to={`/login?intended=${encodeURIComponent(intended)}`} replace />;
    if (roles && !roles.includes(session.user.role)) {
        if (forbidden) return forbidden;
        return (
            <main className="min-h-screen grid place-content-center gap-3 text-center">
                <p role="alert">Tài khoản của bạn không có quyền truy cập trang này.</p>
                <Link to="/" className="underline">Về trang chủ</Link>
            </main>
        );
    }
    return <Outlet context={editable ? { user: session.user, updateUser } : session.user} />;
}
