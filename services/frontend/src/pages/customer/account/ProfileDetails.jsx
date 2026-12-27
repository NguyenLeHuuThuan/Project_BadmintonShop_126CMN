import { useState } from "react";
import { profileApi } from "../../../api/Customer/accountApi";
import { AccountDialog, Field, PanelHeading, primaryButton, secondaryButton } from "../../../components/common/Customer/AccountUI";
import { useAccountAction } from "./useAccountData";

function EmailDialog({ email, close, updateUser, notify }) {
    const [target, setTarget] = useState("");
    const [sent, setSent] = useState("");
    const [codes, setCodes] = useState({ current_code: "", new_code: "" });
    const { busy, errors, failure, run } = useAccountAction(notify);
    const send = () => run(() => profileApi.sendEmailCodes(target.trim()), ({ data }) => {
        setSent(data.email);
        setCodes({ current_code: "", new_code: "" });
    });
    return <AccountDialog title="Đổi email đăng nhập" onClose={close} busy={busy}>
        {sent ? <form className="space-y-4" onSubmit={event => {
            event.preventDefault();
            run(() => profileApi.verifyEmail(codes), ({ data }) => { updateUser(data); close(); });
        }}>
            <p className="break-words text-sm text-gray-600">Nhập mã đã gửi đến {email} và {sent} để xác nhận đổi email.</p>
            {[["current_code", "Mã gửi tới email hiện tại"], ["new_code", "Mã gửi tới email mới"]].map(([key, label]) =>
                <Field key={key} label={label} error={errors[key]} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
                    value={codes[key]} disabled={busy} onChange={event => setCodes({ ...codes, [key]: event.target.value })} />)}
            {failure && <p role="alert" className="text-sm text-red-700">{failure}</p>}
            <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={send} disabled={busy} className={secondaryButton}>Gửi lại mã</button>
                <button type="submit" disabled={busy} className={primaryButton}>Xác nhận email</button>
            </div>
        </form> : <form className="space-y-4" onSubmit={event => { event.preventDefault(); send(); }}>
            <p className="text-sm text-gray-600">Bạn cần xác minh cả email hiện tại và email mới.</p>
            <Field label="Email mới" error={errors.email} type="email" autoComplete="email" required maxLength={255}
                value={target} disabled={busy} onChange={event => setTarget(event.target.value)} />
            {failure && <p role="alert" className="text-sm text-red-700">{failure}</p>}
            <div className="flex justify-end"><button type="submit" disabled={busy || target.trim().toLowerCase() === email.toLowerCase()}
                className={primaryButton}>{busy ? "Đang gửi…" : "Gửi mã xác thực"}</button></div>
        </form>}
    </AccountDialog>;
}

export default function ProfileDetails({ user, updateUser, notify }) {
    const [draft, setDraft] = useState({});
    const [editingEmail, setEditingEmail] = useState(false);
    const { busy, errors, setErrors, run } = useAccountAction(notify);
    const name = draft.name ?? user.name ?? "";
    const phone = draft.phone ?? user.phone ?? "";
    const birthday = draft.birthday ?? user.birthday ?? "";
    const gender = draft.gender ?? user.gender ?? "";
    const fields = { name: name.trim(), phone: phone.trim() || null, birthday: birthday || null, gender: gender || null };
    const changed = Object.entries(fields).some(([key, value]) => value !== (user[key] ?? null));
    const change = key => event => {
        setDraft(current => ({ ...current, [key]: event.target.value }));
        setErrors(current => ({ ...current, [key]: undefined }));
    };

    function save(event) {
        event.preventDefault();
        if (!changed) return;
        const issues = {};
        if (fields.name.length < 2) issues.name = "Họ và tên phải có ít nhất 2 ký tự.";
        if (fields.phone && !/^(?:0|\+84)[1-9][0-9]{8}$/.test(fields.phone)) issues.phone = "Nhập số điện thoại Việt Nam bắt đầu bằng 0 hoặc +84.";
        if (Object.keys(issues).length) { setErrors(issues); return; }
        run(() => profileApi.update(fields), ({ data }) => { updateUser(data); setDraft({}); });
    }

    return <>
        <PanelHeading title="Hồ sơ cá nhân" />
        <form onSubmit={save}>
            <fieldset disabled={busy} className="mb-5 grid gap-5 md:grid-cols-2">
                <Field label="Họ và tên" value={name} onChange={change("name")} error={errors.name} autoComplete="name" required maxLength={100} />
                <Field label="Email">{props =>
                    <div className="flex items-center gap-3">
                        <input {...props} className={props.className + " flex-1 min-w-0"} type="email" value={user.email} readOnly />
                        <button type="button" onClick={() => setEditingEmail(true)} className="shrink-0 whitespace-nowrap text-xs font-semibold text-red-700 hover:underline">Đổi email</button>
                    </div>
                }</Field>
                <Field label="Số điện thoại" type="tel" autoComplete="tel" value={phone} onChange={change("phone")} error={errors.phone} />
                <Field label="Ngày sinh" type="date" autoComplete="bday" value={birthday} onChange={change("birthday")} error={errors.birthday}
                    max={new Date().toLocaleDateString("sv-SE")} />
            </fieldset>
            <fieldset disabled={busy} className="mb-6">
                <legend className="mb-2 text-xs font-semibold">Giới tính</legend>
                <div className="flex flex-wrap gap-5">
                    {[["male", "Nam"], ["female", "Nữ"], ["other", "Khác"]].map(([value, label]) =>
                        <label key={value} className="flex items-center gap-2 text-sm">
                            <input type="radio" name="gender" value={value} checked={gender === value} onChange={change("gender")} className="accent-red-600" />
                            {label}
                        </label>)}
                </div>
                {errors.gender && <p className="mt-1 text-xs text-red-700">{errors.gender}</p>}
            </fieldset>
            <div className="flex flex-wrap gap-3">
                <button type="submit" className={primaryButton} disabled={!changed || busy}>{busy ? "Đang lưu…" : "Cập nhật thông tin"}</button>
            </div>
        </form>
        {editingEmail && <EmailDialog email={user.email} close={() => setEditingEmail(false)} updateUser={updateUser} notify={notify} />}
    </>;
}
