import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { readAuthSession, socialAuthUrl, submitAuth } from "../../api/authApi";
import AuthLayout, { AuthAlert, AuthIcon } from "./AuthLayout";

const OTP = {
    "verify-email": { key: "verification", submit: "registration/verify", resend: "registration/resend" },
    "reset-code": { key: "recovery", submit: "password/verify", resend: "password/email" },
    "verify-social": { key: "social", submit: "social/verify", resend: "social/resend" },
};

const OAUTH_MESSAGES = {
    state: "Phiên đăng nhập đã hết hạn. Vui lòng bắt đầu lại.",
    unavailable: "Phương thức đăng nhập này chưa được cấu hình.",
    email: "Tài khoản mạng xã hội không cung cấp email. Vui lòng cấp quyền email hoặc đăng ký bằng email.",
    account: "Tài khoản liên kết hiện không thể đăng nhập.",
    banned: "Tài khoản của bạn đã bị khóa.",
    inactive: "Tài khoản của bạn đang ngừng hoạt động.",
    server: "Không thể hoàn tất đăng nhập. Vui lòng thử lại.",
};

const COPY = {
    login: ["Đăng nhập", "Chào mừng bạn trở lại BadmintonShop."],
    register: ["Tạo tài khoản", "Nhập thông tin để tạo tài khoản BadmintonShop."],
    "forgot-password": ["Quên mật khẩu", "Nhập email để nhận mã đặt lại mật khẩu."],
    "verify-email": ["Xác thực email", "Nhập 6 chữ số trong email xác thực của bạn."],
    "reset-code": ["Xác thực mã đặt lại mật khẩu", "Nếu email thuộc tài khoản đủ điều kiện, bạn sẽ nhận được mã 6 chữ số."],
    "verify-social": ["Xác nhận email đăng nhập", "Nhập mã 6 chữ số gửi đến email để tiếp tục."],
    "reset-password": ["Đặt lại mật khẩu", "Chọn mật khẩu mới để đăng nhập vào tài khoản."],
};

const primaryButton = "w-full min-h-11 rounded-lg px-4 py-2.5 bg-auth-primary text-white hover:bg-auth-primary-hover disabled:opacity-60 disabled:cursor-not-allowed font-auth-headline font-bold text-sm transition-colors";
const textLink = "text-auth-primary font-auth-headline font-semibold hover:underline underline-offset-4 disabled:no-underline disabled:opacity-65";
const credentialError = "Email/tên đăng nhập hoặc mật khẩu không chính xác.";

function Field({ name, label, type = "text", value, onChange, error, hint, suppressAutofill, hideErrorText, ...attributes }) {
    const [visible, setVisible] = useState(false);
    const [hasFocused, setHasFocused] = useState(false);
    const password = type === "password";
    const otp = name === "code";
    const enableEntry = suppressAutofill ? () => setHasFocused(true) : undefined;

    return (
        <div>
            <label htmlFor={name} className="mb-1.5 block font-auth-headline text-sm font-semibold">{label}</label>
            <div className="relative">
                <input
                    {...attributes}
                    id={name}
                    name={name}
                    required
                    type={password && visible ? "text" : type}
                    value={value ?? ""}
                    onChange={onChange}
                    readOnly={suppressAutofill && !hasFocused}
                    onPointerDown={enableEntry}
                    onFocus={enableEntry}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? (hideErrorText ? "auth-banner" : name + "-error") : hint ? name + "-hint" : undefined}
                    className={`w-full min-h-11 rounded-lg border bg-white px-3.5 py-2.5 text-sm placeholder:text-auth-muted focus-visible:outline-2 focus-visible:outline-auth-primary focus-visible:outline-offset-1
                        ${error ? "border-auth-inline-error" : "border-auth-border"}
                        ${password ? "pr-12" : ""}
                        ${otp ? "text-center font-auth-mono text-xl tracking-[0.4em]" : ""}`}
                />
                {password && (
                    <button type="button" aria-label={`${visible ? "Ẩn" : "Hiện"} ${label.toLowerCase().replace(" *", "")}`}
                        aria-pressed={visible} onClick={() => setVisible(!visible)}
                        className="absolute inset-y-0 right-0 w-11 grid place-items-center rounded-r-lg text-auth-muted hover:text-auth-secondary">
                        <AuthIcon className="text-[21px]">{visible ? "visibility_off" : "visibility"}</AuthIcon>
                    </button>
                )}
            </div>
            {error && !hideErrorText && <p id={name + "-error"} className="mt-1 text-xs text-auth-inline-error">{error}</p>}
            {!error && hint && <p id={name + "-hint"} className="mt-1 text-xs text-auth-muted">{hint}</p>}
        </div>
    );
}

function timeLabel(seconds) {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function SocialButtons({ intended, disabled }) {
    const pending = useRef(false);
    const [provider, setProvider] = useState(null);

    useEffect(() => {
        const restore = (event) => {
            if (event.persisted) {
                pending.current = false;
                setProvider(null);
            }
        };
        window.addEventListener("pageshow", restore);
        return () => window.removeEventListener("pageshow", restore);
    }, []);

    const start = (nextProvider) => {
        if (pending.current || disabled) return;
        pending.current = true;
        setProvider(nextProvider);
        window.location.assign(socialAuthUrl(nextProvider, intended));
    };

    const buttonClass = "flex justify-center items-center gap-2 min-h-11 rounded-lg border border-auth-border hover:bg-auth-background font-auth-headline text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60";

    return (
        <>
            <div className="flex items-center gap-3 font-auth-headline text-xs text-auth-muted">
                <span aria-hidden="true" className="h-px flex-1 bg-auth-border" />
                Hoặc đăng nhập với
                <span aria-hidden="true" className="h-px flex-1 bg-auth-border" />
            </div>
            <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => start("google")} disabled={disabled || Boolean(provider)}
                    aria-busy={provider === "google"} className={buttonClass}>
                    <span aria-hidden="true" className="text-lg font-bold text-[#4285F4]">G</span>
                    {provider === "google" ? "Đang chuyển…" : "Google"}
                </button>
                <button type="button" onClick={() => start("facebook")} disabled={disabled || Boolean(provider)}
                    aria-busy={provider === "facebook"} className={buttonClass}>
                    <span aria-hidden="true" className="size-4 text-center rounded-full bg-[#1877F2] leading-4 text-white font-bold">f</span>
                    {provider === "facebook" ? "Đang chuyển…" : "Facebook"}
                </button>
            </div>
        </>
    );
}

export default function AuthPage({ mode }) {
    const location = useLocation();
    const navigate = useNavigate();
    const params = new URLSearchParams(location.search);
    const intended = params.get("intended") || location.state?.intended;
    const signedOut = mode === "login" && location.state?.signedOut === true;
    const mailFailed = mode === "verify-social" && params.get("mail") === "retry";
    const notice = location.state?.notice;
    const otp = OTP[mode];
    const sessionKey = otp?.key ?? (mode === "reset-password" ? "reset" : null);
    const [fields, setFields] = useState(() => ({
        identifier: mode === "login" && !signedOut ? location.state?.email ?? "" : "",
        email: mode === "forgot-password" ? location.state?.email ?? "" : "",
    }));
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(null);
    const submitting = useRef(false);
    const [verificationRequired, setVerificationRequired] = useState(false);
    const [challenge, setChallenge] = useState(location.state?.challenge);
    const [checking, setChecking] = useState(Boolean(sessionKey && !location.state?.challenge));
    const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
    const [banner, setBanner] = useState(() => mailFailed
        ? { kind: "warning", text: "Chưa gửi được email. Vui lòng gửi lại mã sau." } : notice);
    const [toast, setToast] = useState(banner);

    useEffect(() => {
        if (mode !== "login") return;
        const query = new URLSearchParams(location.search);
        const error = query.get("error") ?? query.get("oauth");
        if (!error) return;

        const provider = { google: "Google", facebook: "Facebook" }[query.get("provider")];
        const name = typeof provider === "string" ? provider : "mạng xã hội";
        const text = error === "cancelled" ? `Bạn đã hủy đăng nhập bằng ${name}.`
            : error === "failed" ? `Không thể kết nối tới ${name}. Vui lòng thử lại.`
            : Object.hasOwn(OAUTH_MESSAGES, error) ? OAUTH_MESSAGES[error] : OAUTH_MESSAGES.server;
        const feedback = { kind: "warning", text };
        setBanner(feedback);
        setToast(feedback);
        for (const key of ["error", "oauth", "provider"]) query.delete(key);
        navigate({ pathname: location.pathname, search: query.toString(), hash: location.hash },
            { replace: true, state: location.state });
    }, [location.pathname, location.search, location.hash, location.state, mode, navigate]);

    useEffect(() => {
        const previousTitle = document.title;
        document.title = COPY[mode][0] + " | BadmintonShop";
        return () => { document.title = previousTitle; };
    }, [mode]);

    useEffect(() => {
        if (!sessionKey || location.state?.challenge) return;
        let active = true;
        readAuthSession().then((session) => {
            if (active) setChallenge(session[sessionKey]);
        }).catch(() => {
            if (active) setBanner({ kind: "error", text: "Không thể tải phiên xác thực. Vui lòng tải lại trang." });
        }).finally(() => {
            if (active) setChecking(false);
        });
        return () => { active = false; };
    }, [sessionKey, location.state?.challenge]);

    useEffect(() => {
        if (!otp) return;
        const timer = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
        return () => window.clearInterval(timer);
    }, [otp]);

    useEffect(() => {
        if (!toast) return;
        const timeout = window.setTimeout(() => setToast(null), 6000);
        return () => window.clearTimeout(timeout);
    }, [toast]);

    const notify = (kind, text) => {
        setBanner({ kind, text });
        setToast({ kind, text });
    };

    const change = ({ target }) => {
        const { name, value, checked, type } = target;
        const next = name === "code" ? value.replace(/\D/g, "").slice(0, 6) : type === "checkbox" ? checked : value;
        setFields((previous) => ({ ...previous, [name]: next }));
        setErrors((previous) => ({ ...previous, [name]: null, ...(name === "password_confirmation" ? { password: null } : {}) }));
        if (name === "identifier" || name === "password") setVerificationRequired(false);
    };

    const field = (name, label, attributes) => (
        <Field name={name} label={label} value={fields[name]} onChange={change} error={errors[name]?.[0]} {...attributes} />
    );

    const passwordFields = (label) => (
        <>
            {field("password", label + " *", { type: "password", autoComplete: "new-password",
                hint: "Tối thiểu 8 ký tự, có chữ hoa, chữ thường và số." })}
            {field("password_confirmation", "Xác nhận " + label.toLowerCase() + " *", { type: "password", autoComplete: "new-password" })}
        </>
    );

    const perform = async (kind, path, data, onSuccess) => {
        if (submitting.current) return;
        submitting.current = true;
        setBusy(kind);
        setErrors({});
        setBanner(null);
        try {
            onSuccess(await submitAuth(path, data));
        } catch (error) {
            const response = error.response?.data;
            const retry = response?.data?.retryAfter;
            if (retry) setChallenge((current) => ({ ...current, resendAt: Math.floor(Date.now() / 1000) + retry }));
            setErrors(response?.errors ?? {});
            if (kind === "submit") setVerificationRequired(Boolean(response?.data?.verificationRequired));
            notify(response?.data?.verificationRequired || retry ? "warning" : "error",
                response?.message ?? "Không thể kết nối. Vui lòng thử lại.");
        } finally {
            submitting.current = false;
            setBusy(null);
        }
    };

    const openChallenge = (path, result) => navigate(path, {
        replace: true,
        state: { intended, challenge: result.data, notice: { kind: result.data.deliveryFailed ? "warning" : "success", text: result.message } },
    });

    const loginSuccess = (result) => navigate("/login", {
        replace: true,
        state: { intended, email: result.data.email, notice: { kind: "success", text: result.message } },
    });

    const submit = (event) => {
        event.preventDefault();

        switch (mode) {
        case "login":
            perform("submit", "login", { ...fields, intended }, (result) => navigate(result.data.redirect, { replace: true }));
            break;
        case "register":
            perform("submit", "register", { ...fields, terms: Boolean(fields.terms) }, (result) => openChallenge("/verify-email", result));
            break;
        case "forgot-password":
            perform("submit", "password/email", { email: fields.email }, (result) => openChallenge("/reset-code", result));
            break;
        case "reset-password":
            perform("submit", "password/reset", fields, loginSuccess);
            break;
        default:
            perform("submit", otp.submit, { code: fields.code }, (result) => {
                if (mode === "reset-code") openChallenge("/reset-password", result);
                else if (mode === "verify-social") navigate(result.data.redirect, { replace: true });
                else loginSuccess(result);
            });
        }
    };

    const resend = () => perform("resend", otp.resend, { email: challenge?.email }, (result) => {
        setFields((previous) => ({ ...previous, code: "" }));
        setChallenge(result.data);
        notify(result.data.deliveryFailed ? "warning" : "success", result.message);
    });

    const remaining = Math.max(0, (challenge?.expiresAt ?? 0) - now);
    const cooldown = Math.max(0, (challenge?.resendAt ?? 0) - now);
    const missingChallenge = sessionKey && !challenge?.email;
    const back = mode === "reset-code" || mode === "reset-password" ? "/forgot-password" : "/login";
    const loginLink = intended ? `/login?intended=${encodeURIComponent(intended)}` : "/login";

    return (
        <AuthLayout toast={toast} onDismiss={() => setToast(null)}>
            {(mode === "login" || mode === "register") && (
                <nav aria-label="Xác thực" className="grid grid-cols-2 gap-1 bg-auth-background rounded-lg p-1 font-auth-headline text-sm font-semibold">
                    {[["login", "Đăng nhập"], ["register", "Đăng ký"]].map(([tab, label]) => (
                        <Link key={tab} to={tab === "login" ? loginLink : "/register"} state={{ intended }}
                            aria-current={mode === tab ? "page" : undefined}
                            className={`rounded-md px-2 py-2 text-center ${mode === tab ? "bg-white text-auth-primary shadow-sm" : "text-auth-muted hover:text-auth-secondary"}`}>
                            {label}
                        </Link>
                    ))}
                </nav>
            )}
            <div>
                <h1 className="font-auth-headline font-bold tracking-tight text-[26px] leading-tight">{COPY[mode][0]}</h1>
                <p className="mt-2 text-sm leading-relaxed text-auth-muted">{COPY[mode][1]}</p>
                {otp && challenge?.email && <p className="mt-1 break-all text-sm font-semibold font-auth-headline">{challenge.email}</p>}
            </div>
            {banner && <div id="auth-banner"><AuthAlert kind={banner.kind}>{banner.text}</AuthAlert></div>}
            {checking ? (
                <p role="status" className="text-sm text-auth-muted">Đang tải phiên xác thực…</p>
            ) : missingChallenge ? (
                <Link to={back === "/login" ? loginLink : back} className={textLink + " text-sm"}>
                    {back === "/login" ? "Quay lại đăng nhập" : "Yêu cầu mã mới"}
                </Link>
            ) : (
                <form onSubmit={submit} autoComplete={signedOut ? "off" : undefined} noValidate aria-busy={Boolean(busy)} className="flex flex-col gap-4">
                    <fieldset disabled={Boolean(busy)} className="min-w-0 flex flex-col gap-4">
                        {mode === "login" && (
                            <>
                                {field("identifier", "Email hoặc tên đăng nhập", { suppressAutofill: signedOut,
                                    hideErrorText: errors.identifier?.[0] === credentialError && banner?.text === credentialError,
                                    autoComplete: signedOut ? "off" : "username", placeholder: "Nhập email hoặc tên đăng nhập" })}
                                {field("password", "Mật khẩu", { suppressAutofill: signedOut, type: "password",
                                    autoComplete: signedOut ? "off" : "current-password", placeholder: "Nhập mật khẩu" })}
                                <div className="flex flex-wrap justify-between items-center gap-2 text-sm">
                                    <label className="flex items-center gap-2">
                                        <input type="checkbox" name="remember" checked={Boolean(fields.remember)} onChange={change} className="size-4 accent-auth-primary" />
                                        Ghi nhớ đăng nhập
                                    </label>
                                    <Link to="/forgot-password" state={{ intended }} className={textLink}>Quên mật khẩu?</Link>
                                </div>
                            </>
                        )}
                        {mode === "register" && (
                            <>
                                {field("name", "Họ và tên *", { autoComplete: "name" })}
                                {field("email", "Email *", { type: "email", autoComplete: "email" })}
                                {field("phone", "Số điện thoại *", { type: "tel", autoComplete: "tel", placeholder: "Ví dụ 0901234567" })}
                                {field("username", "Tên đăng nhập *", { autoComplete: "username", autoCapitalize: "none" })}
                                {passwordFields("Mật khẩu")}
                                <div>
                                    <label className="flex items-start gap-2 text-sm">
                                        <input type="checkbox" name="terms" required checked={Boolean(fields.terms)} onChange={change}
                                            aria-invalid={Boolean(errors.terms)} aria-describedby={errors.terms ? "terms-error" : undefined}
                                            className="mt-0.5 size-4 shrink-0 accent-auth-primary" />
                                        <span>Tôi đồng ý với <strong className="font-auth-headline">Điều khoản sử dụng</strong>.</span>
                                    </label>
                                    {errors.terms && <p id="terms-error" className="mt-1 text-xs text-auth-inline-error">{errors.terms[0]}</p>}
                                </div>
                            </>
                        )}
                        {mode === "forgot-password" && field("email", "Email", { type: "email", autoComplete: "email", placeholder: "email@example.com" })}
                        {mode === "reset-password" && passwordFields("Mật khẩu mới")}
                        {otp && (
                            <>
                                {field("code", "Mã OTP", { autoComplete: "one-time-code", inputMode: "numeric", placeholder: "000000" })}
                                <div className="text-sm flex items-center justify-between gap-3">
                                    <span className="text-auth-muted">{remaining > 0
                                        ? <>Hết hạn sau <span className="font-auth-mono tabular-nums">{timeLabel(remaining)}</span></>
                                        : challenge.expiresAt ? "Mã đã hết hạn" : "Hãy yêu cầu gửi mã"}</span>
                                    <button type="button" onClick={resend} disabled={cooldown > 0 || Boolean(busy)} className={textLink}>
                                        {busy === "resend" ? "Đang gửi…" : cooldown ? `Gửi lại mã (${cooldown}s)` : "Gửi lại mã"}
                                    </button>
                                </div>
                            </>
                        )}
                    </fieldset>
                    <button type="submit" disabled={Boolean(busy) || (otp && remaining === 0)} className={primaryButton}>
                        {busy === "submit" ? "Đang xử lý…" : otp ? "Xác thực mã" : {
                            login: "Đăng nhập",
                            register: "Đăng ký",
                            "forgot-password": "Gửi mã OTP",
                            "reset-password": "Đặt mật khẩu mới",
                        }[mode]}
                    </button>
                    {verificationRequired && (
                        <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
                            <button type="button" disabled={Boolean(busy)} className={textLink}
                                onClick={() => perform("resend", "registration/resend", {}, (result) => openChallenge("/verify-email", result))}>
                                {busy === "resend" ? "Đang gửi…" : "Gửi lại mã xác thực email"}
                            </button>
                            <Link to="/verify-email" state={{ intended }} className={textLink}>Nhập mã đã nhận</Link>
                        </div>
                    )}
                </form>
            )}
            {mode === "login" && <SocialButtons intended={intended} disabled={Boolean(busy)} />}
            {mode !== "login" && mode !== "register" && (
                <Link to={loginLink} className={textLink + " inline-flex items-center gap-1.5 self-center text-sm"}>
                    <AuthIcon className="text-base">arrow_back</AuthIcon> Quay lại đăng nhập
                </Link>
            )}
        </AuthLayout>
    );
}
