import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { submitAuth } from "../api/authApi";
import { AccountAvatar, ConfirmModal, Icon, PageHeader, StatusBadge, Toast } from "./components";
import { formatDateTime } from "./format";

const avatarLimit = 2 * 1024 * 1024;
const avatarTypes = ["image/jpeg", "image/png", "image/webp"];
const emptyPasswords = { current_password: "", password: "", password_confirmation: "" };
const meetsPasswordRules = password => password.length >= 8 && /\p{Lu}/u.test(password)
    && /\p{Ll}/u.test(password) && /\p{N}/u.test(password);
const passwordLabels = {
    current_password: "Mật khẩu hiện tại",
    password: "Mật khẩu mới",
    password_confirmation: "Xác nhận mật khẩu mới",
};

function PasswordField({ field, value, onChange, error }) {
    const [visible, setVisible] = useState(false);
    return <label>
        {passwordLabels[field]}
        <span className="ad-password-input">
            <input name={field} type={visible ? "text" : "password"} value={value} onChange={onChange}
                autoComplete={field === "current_password" ? "current-password" : "new-password"} required
                aria-invalid={Boolean(error)} aria-describedby={error ? field + "-error" : undefined} />
            <button type="button" className="icon-btn" aria-label={(visible ? "Ẩn " : "Hiện ") + passwordLabels[field].toLowerCase()}
                onClick={() => setVisible(!visible)}><Icon>{visible ? "visibility_off" : "visibility"}</Icon></button>
        </span>
        {error && <span id={field + "-error"} className="ad-field-error">{error}</span>}
    </label>;
}

function validatePassword({ current_password, password, password_confirmation }) {
    const errors = {};
    if (!current_password) errors.current_password = "Vui lòng nhập mật khẩu hiện tại.";
    if (!meetsPasswordRules(password)) {
        errors.password = "Dùng ít nhất 8 ký tự, gồm chữ hoa, chữ thường và chữ số.";
    } else if (new TextEncoder().encode(password).length > 72 || password.includes("\0")) {
        errors.password = "Mật khẩu phải có tối đa 72 byte và không chứa ký tự null.";
    } else if (password === current_password) {
        errors.password = "Mật khẩu mới phải khác mật khẩu hiện tại.";
    }
    if (!password_confirmation || password !== password_confirmation) errors.password_confirmation = "Hai mật khẩu chưa khớp.";
    return errors;
}

export default function AdminProfile({ user, onUpdate }) {
    const navigate = useNavigate();
    const input = useRef(null);
    const pending = useRef(false);
    const [draft, setDraft] = useState({});
    const [passwords, setPasswords] = useState(emptyPasswords);
    const [passwordOpen, setPasswordOpen] = useState(false);
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const [avatarChange, setAvatarChange] = useState(null);
    const [confirm, setConfirm] = useState(false);
    const [notice, setNotice] = useState(null);

    useEffect(() => {
        if (!notice) return;
        const timeout = setTimeout(() => setNotice(null), 5000);
        return () => clearTimeout(timeout);
    }, [notice]);

    const preview = avatarChange?.preview;
    useEffect(() => {
        if (preview) return () => URL.revokeObjectURL(preview);
    }, [preview]);

    const name = draft.name ?? user.name ?? "";
    const phone = draft.phone ?? user.phone ?? "";
    const contactChanged = name.trim() !== (user.name ?? "") || phone.trim() !== (user.phone ?? "");
    const passwordEntered = Object.values(passwords).some(Boolean);
    const dirty = contactChanged || Boolean(avatarChange) || passwordEntered;
    const score = !passwords.password ? 0 : !meetsPasswordRules(passwords.password) ? 1 : passwords.password.length >= 12 ? 3 : 2;

    function clearError(field) {
        setErrors(current => ({ ...current, [field]: undefined }));
    }

    function closePassword() {
        setPasswordOpen(false);
        setPasswords(emptyPasswords);
        setErrors(current => ({
            ...current, current_password: undefined, password: undefined, password_confirmation: undefined,
        }));
    }

    function discardChanges() {
        setDraft({});
        setAvatarChange(null);
        closePassword();
        setErrors({});
        setNotice(null);
    }

    async function saveChanges(event) {
        event.preventDefault();
        if (!dirty || pending.current) return;
        const fields = { name: name.trim(), phone: phone.trim() || null };
        const changePassword = passwordOpen || passwordEntered;
        const issues = changePassword ? validatePassword(passwords) : {};
        if (contactChanged) {
            if (fields.name.length < 2 || fields.name.length > 100) issues.name = "Họ và tên phải có từ 2 đến 100 ký tự.";
            if (fields.phone && !/^(?:0|\+84)[1-9][0-9]{8}$/.test(fields.phone)) issues.phone = "Nhập số điện thoại Việt Nam, bắt đầu bằng 0 hoặc +84.";
        }
        setErrors(issues);
        if (Object.keys(issues).length) {
            setNotice({ error: true, text: "Vui lòng kiểm tra thông tin đã nhập." });
            return;
        }

        const changes = [];
        if (contactChanged) changes.push({
            label: "thông tin cá nhân", path: "profile", data: fields, done: () => setDraft({}),
        });
        if (avatarChange) {
            const data = avatarChange.file ? new FormData() : undefined;
            data?.append("avatar", avatarChange.file);
            changes.push({
                label: "ảnh đại diện", path: "profile/avatar", data, method: data ? "post" : "delete",
                done: () => setAvatarChange(null),
            });
        }
        if (changePassword) changes.push({
            label: "mật khẩu", path: "profile/password", data: passwords, done: closePassword,
        });

        pending.current = true;
        setBusy(true);
        setNotice(null);
        const saved = [];
        const failed = [];
        const serverErrors = {};
        try {
            for (const { label, path, data, method, done } of changes) {
                try {
                    const result = await submitAuth(path, data, method);
                    onUpdate(result.data);
                    done();
                    saved.push(label);
                } catch (error) {
                    const response = error.response;
                    if (response?.status === 401) {
                        const text = saved.length ? `Đã lưu ${saved.join(", ")}. Vui lòng đăng nhập lại để tiếp tục.`
                            : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
                        navigate("/login?intended=%2Fadmin%2Fprofile", { replace: true, state: { notice: { kind: "warning", text } } });
                        return;
                    }
                    const fieldErrors = Object.entries(response?.data?.errors ?? {});
                    for (const [field, messages] of fieldErrors) serverErrors[field] = messages[0];
                    const message = fieldErrors[0]?.[1][0] || response?.data?.message || "Vui lòng thử lại.";
                    failed.push(`Chưa lưu ${label}. ${message}`);
                }
            }
            setErrors(serverErrors);
            const summary = saved.length ? `Đã lưu ${saved.join(", ")}.` : "";
            setNotice({ error: Boolean(failed.length), text: [summary, ...failed].filter(Boolean).join(" ") });
        } finally {
            pending.current = false;
            setBusy(false);
        }
    }

    function selectAvatar(event) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file || pending.current) return;
        if (!avatarTypes.includes(file.type) || !file.size || file.size > avatarLimit) {
            setNotice({ error: true, text: "Chọn ảnh JPG, PNG hoặc WebP có dung lượng tối đa 2 MB." });
            return;
        }
        clearError("avatar");
        setAvatarChange({ file, preview: URL.createObjectURL(file) });
    }

    return <>
        <PageHeader title="Hồ sơ quản trị" description="Cập nhật thông tin cá nhân và bảo mật tài khoản." />
        <div className="ad-profile-grid">
            <section className="ad-card ad-profile-card">
                <h2>Tổng quan tài khoản</h2>
                <div className="ad-profile-identity">
                    <AccountAvatar user={user} source={avatarChange ? preview ?? null : user.avatar} />
                    <h3>{user.name}</h3>
                    <div className="ad-profile-badges">
                        <span className="ad-badge blue">Quản trị viên</span>
                        {user.status && <StatusBadge value={user.status} label={{ active: "Đang hoạt động", inactive: "Ngừng hoạt động", banned: "Đã khóa" }[user.status]} />}
                    </div>
                </div>
                <input hidden ref={input} type="file" accept={avatarTypes.join(",")} aria-label="Chọn ảnh đại diện" onChange={selectAvatar} />
                <div className="ad-profile-badges">
                    <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => input.current.click()}>
                        Tải ảnh mới
                    </button>
                    {(avatarChange ? avatarChange.file : user.avatar) && <button type="button" className="text-link" disabled={busy} onClick={() => setConfirm(true)}>Xóa ảnh</button>}
                </div>
                <p className="ad-profile-hint">JPG, PNG hoặc WebP · Tối đa 2 MB</p>
                {avatarChange && <p className="ad-profile-hint" role="status">
                    {avatarChange.file ? "Ảnh mới sẽ được tải lên khi lưu." : "Ảnh đại diện sẽ được xóa khi lưu."}
                </p>}
                {errors.avatar && <p className="ad-field-error">{errors.avatar}</p>}
                <dl className="ad-profile-meta">
                    <div><dt>Email</dt><dd>{user.email}</dd></div>
                    <div><dt>Số điện thoại</dt><dd>{user.phone || "Chưa cập nhật"}</dd></div>
                    {user.created_at && <div><dt>Ngày tạo tài khoản</dt><dd>{formatDateTime(user.created_at)}</dd></div>}
                </dl>
            </section>
            <form className="ad-profile-forms" onSubmit={saveChanges} noValidate>
                <section className="ad-card ad-profile-card">
                    <h2>Thông tin cá nhân</h2>
                    <fieldset disabled={Boolean(busy)} className="ad-profile-fields">
                        <label>Họ và tên<input required maxLength={100} autoComplete="name" value={name}
                            onChange={e => { setDraft({ ...draft, name: e.target.value }); clearError("name"); }}
                            aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "profile-name-error" : undefined} />
                            {errors.name && <span id="profile-name-error" className="ad-field-error">{errors.name}</span>}
                        </label>
                        <label>Số điện thoại<input type="tel" autoComplete="tel" maxLength={20} value={phone}
                            onChange={e => { setDraft({ ...draft, phone: e.target.value }); clearError("phone"); }}
                            aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "profile-phone-error" : undefined} />
                            {errors.phone && <span id="profile-phone-error" className="ad-field-error">{errors.phone}</span>}
                        </label>
                        <label>Email đăng nhập<input type="email" value={user.email} readOnly />
                            <span className="ad-profile-hint">Email đã xác thực được dùng để đăng nhập.</span>
                        </label>
                    </fieldset>
                    <div className="ad-actions">
                        {user.hasPassword === false ? <Link className="text-link" to="/forgot-password"
                            state={{ intended: "/admin/profile", email: user.email }}>Thiết lập mật khẩu qua email</Link>
                            : <button type="button" className="btn" aria-expanded={passwordOpen}
                                aria-controls={passwordOpen ? "admin-profile-security" : undefined} disabled={busy}
                                onClick={() => passwordOpen ? closePassword() : setPasswordOpen(true)}>
                                {passwordOpen ? "Hủy đổi mật khẩu" : "Đổi mật khẩu"}
                            </button>}
                    </div>
                </section>
                {passwordOpen && <section className="ad-card ad-profile-card" id="admin-profile-security">
                    <h2>Đổi mật khẩu &amp; Bảo mật</h2>
                    <fieldset disabled={Boolean(busy)} className="ad-profile-fields">
                        {Object.keys(passwordLabels).map(field => <PasswordField key={field} field={field} value={passwords[field]}
                            onChange={e => { setPasswords({ ...passwords, [field]: e.target.value }); clearError(field); }} error={errors[field]} />)}
                        <div className="ad-strength">
                            <span>Mức độ mạnh: {["Chưa nhập", "Yếu", "Khá", "Mạnh"][score]}</span>
                            <meter min={0} max={3} value={score} aria-label="Mức độ mạnh của mật khẩu mới" />
                        </div>
                    </fieldset>
                </section>}
                <div className="ad-actions">
                    <button type="button" className="btn" disabled={busy || (!dirty && !passwordOpen)} onClick={discardChanges}>Hủy thay đổi</button>
                    <button type="submit" className="btn primary" disabled={busy || !dirty}>{busy ? "Đang lưu…" : "Lưu thay đổi"}</button>
                </div>
            </form>
        </div>
        {confirm && <ConfirmModal title="Xóa ảnh đại diện?" onClose={() => setConfirm(false)}
            onConfirm={() => { setConfirm(false); clearError("avatar"); setAvatarChange(user.avatar ? { file: null } : null); }}
            confirmLabel="Xóa ảnh" danger>Thay đổi ảnh đại diện sẽ được áp dụng khi bạn nhấn Lưu thay đổi.</ConfirmModal>}
        {notice && <Toast error={notice.error}>{notice.text}</Toast>}
    </>;
}
