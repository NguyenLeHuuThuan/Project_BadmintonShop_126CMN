import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { passwordApi } from "../../../api/Customer/accountApi";
import { Field, PanelHeading, primaryButton, secondaryButton } from "../../../components/common/Customer/AccountUI";
import { useAccountAction } from "./useAccountData";

const fields = [["current_password", "Mật khẩu hiện tại"], ["password", "Mật khẩu mới"], ["password_confirmation", "Xác nhận mật khẩu mới"]];
const empty = { current_password: "", password: "", password_confirmation: "" };

export default function PasswordPanel({ user, notify }) {
    const [values, setValues] = useState(empty);
    const [visible, setVisible] = useState({});
    const { busy, errors, setErrors, run } = useAccountAction(notify);
    const valid = values.password.length >= 8 && /\p{Lu}/u.test(values.password) && /\p{Ll}/u.test(values.password)
        && /\p{N}/u.test(values.password) && new TextEncoder().encode(values.password).length <= 72 && !values.password.includes("\0");
    const score = !values.password ? 0 : !valid ? 1 : values.password.length < 12 ? 2 : 3;

    function reset() {
        setValues(empty); setVisible({}); setErrors({});
    }

    function save(event) {
        event.preventDefault();
        const issues = {};
        if (!values.current_password) issues.current_password = "Vui lòng nhập mật khẩu hiện tại.";
        if (!valid) issues.password = "Dùng ít nhất 8 ký tự, tối đa 72 byte, có chữ hoa, chữ thường và chữ số.";
        else if (values.current_password === values.password) issues.password = "Mật khẩu mới phải khác mật khẩu hiện tại.";
        if (!values.password_confirmation || values.password !== values.password_confirmation) issues.password_confirmation = "Hai mật khẩu chưa khớp.";
        if (Object.keys(issues).length) { setErrors(issues); return; }
        run(() => passwordApi.update(values), reset);
    }

    return <>
        <PanelHeading title="Đổi mật khẩu" />
        {user.hasPassword === false ? <p className="text-sm text-gray-600">
            Tài khoản chưa có mật khẩu. <Link to="/forgot-password" state={{ intended: "/profile/password", email: user.email }} className="font-semibold text-red-700 hover:underline">Thiết lập qua email</Link>
        </p> : <form className="max-w-lg space-y-5" onSubmit={save} noValidate>
            <fieldset disabled={busy} className="space-y-4">
                {fields.map(([key, label]) => <Field key={key} label={label} error={errors[key]}>{props =>
                    <div className="relative">
                        <input {...props} className={props.className + " pr-12"} required name={key} type={visible[key] ? "text" : "password"}
                            autoComplete={key === "current_password" ? "current-password" : "new-password"} value={values[key]} onChange={event => {
                                setValues({ ...values, [key]: event.target.value });
                                setErrors({ ...errors, [key]: undefined });
                            }} />
                        <button type="button" className="absolute inset-y-1 right-1 grid w-10 place-items-center rounded-lg text-gray-600 hover:bg-gray-100"
                            aria-label={(visible[key] ? "Ẩn " : "Hiện ") + label.toLowerCase()} onClick={() => setVisible({ ...visible, [key]: !visible[key] })}>
                            {visible[key] ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                    </div>
                }</Field>)}
            </fieldset>
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-gray-600">
                <p className="font-semibold">Mức độ mạnh: {["Chưa nhập", "Yếu", "Khá", "Mạnh"][score]}</p>
                <meter min={0} max={3} value={score} aria-label="Mức độ mạnh mật khẩu" className="my-1 w-full" />
                <ul className="list-disc space-y-1 pl-4">
                    <li>Tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số.</li>
                    <li>Mật khẩu mới khác mật khẩu hiện tại.</li>
                    <li>Hai ô mật khẩu mới nhập giống nhau.</li>
                </ul>
            </div>
            <div className="flex flex-wrap gap-3">
                <button type="submit" className={primaryButton} disabled={busy}>{busy ? "Đang cập nhật…" : "Cập nhật mật khẩu"}</button>
                <button type="button" className={secondaryButton} disabled={busy} onClick={reset}>Hủy</button>
            </div>
        </form>}
    </>;
}
