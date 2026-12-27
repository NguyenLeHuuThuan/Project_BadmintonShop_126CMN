import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { Eye, EyeOff, ImagePlus, Lock } from "lucide-react";
import { submitAuth } from "../../api/authApi";
import { sellerEmailApi } from "../../api/Seller/sellerEmailApi";
import { AccountDialog } from "../../components/common/Customer/AccountUI";
import SellerAvatar from "../../components/common/Seller/SellerAvatar";
import { sellerStoreName } from "../../components/common/Seller/SellerHeader";
import SellerLayout from "../../layouts/Seller/SellerLayout";

const title = "Hồ sơ & Đổi mật khẩu";
const profilePath = "/seller/finance?view=profile";
const imageTypes = ["image/jpeg", "image/png", "image/webp"];
const emptyPasswords = { current_password: "", password: "", password_confirmation: "" };
const passwordFields = [["current_password", "Mật khẩu hiện tại"], ["password", "Mật khẩu mới"], ["password_confirmation", "Xác nhận mật khẩu mới"]];
const statusLabels = { active: "Đang hoạt động", inactive: "Ngừng hoạt động", banned: "Đã khóa" };
const card = "min-w-0 rounded-xl border border-seller-outline-variant bg-seller-surface p-4 sm:p-6";
const input = "w-full min-w-0 rounded-lg border border-seller-outline-variant px-3 py-2.5 text-sm focus:border-seller-primary focus:outline-none aria-invalid:border-seller-error read-only:bg-seller-bg disabled:opacity-60";
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-seller-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-seller-primary-hover disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex items-center justify-center gap-2 rounded-lg border border-seller-outline-variant px-4 py-2.5 text-sm font-semibold hover:border-seller-primary disabled:cursor-not-allowed disabled:opacity-50";

function Field({ label, error, children, ...props }) {
  const id = useId();
  const attributes = { id, className: input, "aria-invalid": Boolean(error), "aria-describedby": error ? id + "-error" : undefined };
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      {children ? children(attributes) : <input {...attributes} {...props} />}
      {error && <p id={id + "-error"} className="text-xs text-seller-error">{error}</p>}
    </div>
  );
}

function PasswordField({ name, label, value, error, onChange }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Field label={label} error={error}>{props =>
      <div className="relative">
        <input {...props} className={props.className + " pr-11"} name={name} type={visible ? "text" : "password"}
          autoComplete={name === "current_password" ? "current-password" : "new-password"} required value={value} onChange={onChange} />
        <button type="button" aria-label={(visible ? "Ẩn " : "Hiện ") + label.toLowerCase()} onClick={() => setVisible(!visible)}
          className="absolute inset-y-1 right-1 grid w-9 place-items-center rounded-lg text-seller-on-surface-variant hover:bg-seller-bg">
          <Icon className="size-4" aria-hidden="true" />
        </button>
      </div>
    }</Field>
  );
}

function SellerEmailDialog({ user, onClose, onVerified }) {
  const navigate = useNavigate();
  const pending = useRef(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState(null);
  const [time, setTime] = useState(() => Date.now());
  const [retryAfter, setRetryAfter] = useState(0);
  const [busy, setBusy] = useState("");
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const seconds = Math.max(0, Math.ceil((Math.max((challenge?.resendAt ?? 0) * 1000, retryAfter) - time) / 1000));
  const expired = Boolean(challenge && challenge.expiresAt * 1000 <= time);

  useEffect(() => {
    if (!challenge) return;
    const interval = setInterval(() => setTime(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [challenge]);

  async function submit(action, request, onSuccess) {
    if (pending.current) return;
    pending.current = true;
    setBusy(action);
    setErrors({});
    setFeedback(null);
    try {
      onSuccess(await request());
    } catch (error) {
      const response = error.response;
      if (response?.status === 401) {
        navigate("/login?intended=" + encodeURIComponent(profilePath), { replace: true });
        return;
      }
      if (action === "resend" && response?.status === 429) {
        const delay = Number(response.headers?.["retry-after"] ?? response.data?.data?.retryAfter);
        if (delay > 0) {
          const now = Date.now();
          setTime(now);
          setRetryAfter(now + delay * 1000);
        }
      }
      const fields = Object.entries(response?.data?.errors ?? {});
      setErrors(Object.fromEntries(fields.map(([field, messages]) => [field, messages[0]])));
      if (!fields.length) setFeedback({ error: true, text: response?.data?.message || "Không thể kết nối. Vui lòng thử lại." });
    } finally {
      pending.current = false;
      setBusy("");
    }
  }

  function receive({ data, message }) {
    setChallenge(data);
    setTime(Date.now());
    setRetryAfter(0);
    setPassword("");
    setCode("");
    setFeedback({ text: message });
  }

  function send(event) {
    event.preventDefault();
    const nextEmail = email.trim().toLowerCase();
    if (nextEmail === user.email.toLowerCase()) {
      setErrors({ email: "Email mới phải khác email đăng nhập hiện tại." });
      return;
    }
    submit("send", () => sellerEmailApi.send(nextEmail, password), receive);
  }

  function restart() {
    setChallenge(null);
    setEmail("");
    setCode("");
    setErrors({});
    setFeedback(null);
  }

  return (
    <AccountDialog title="Đổi email đăng nhập" onClose={onClose} busy={Boolean(busy)}>
      {user.hasPassword === false ? (
        <p className="text-sm text-seller-on-surface-variant">
          Bạn cần có mật khẩu để xác nhận yêu cầu.{" "}
          <Link to="/forgot-password" state={{ intended: profilePath, email: user.email }}
            className="font-semibold text-seller-primary hover:underline">Thiết lập mật khẩu qua email</Link>
        </p>
      ) : (
        <form key={challenge ? "verify" : "send"} className="space-y-4" onSubmit={challenge
          ? event => { event.preventDefault(); submit("verify", () => sellerEmailApi.verify(code), onVerified); }
          : send}>
          <fieldset className="min-w-0 space-y-4" disabled={Boolean(busy)}>
            {challenge ? <>
              <p className="break-words text-sm text-seller-on-surface-variant">
                Nhập mã 6 chữ số đã gửi đến <strong>{challenge.email}</strong>.
              </p>
              <Field label="Mã xác thực" error={errors.code} inputMode="numeric" autoComplete="one-time-code"
                pattern="[0-9]{6}" maxLength={6} required autoFocus value={code}
                onChange={event => setCode(event.target.value.replace(/\D/g, ""))} />
            </> : <>
              <Field label="Email mới" error={errors.email} type="email" autoComplete="email" maxLength={255} required autoFocus
                value={email} onChange={event => setEmail(event.target.value)} />
              <PasswordField name="current_password" label="Mật khẩu hiện tại" value={password} error={errors.current_password}
                onChange={event => setPassword(event.target.value)} />
            </>}
          </fieldset>
          {feedback && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? "text-sm text-seller-error" : "text-sm text-seller-primary"}>
            {feedback.text}
          </p>}
          {expired && <p className="text-sm text-seller-error">Mã đã hết hạn. Vui lòng gửi lại mã.</p>}
          {challenge && <div className="flex flex-wrap gap-3 text-sm font-semibold text-seller-primary">
            <button type="button" disabled={Boolean(busy) || seconds > 0} className="hover:underline disabled:opacity-50"
              onClick={() => submit("resend", sellerEmailApi.resend, receive)}>
              {busy === "resend" ? "Đang gửi…" : seconds ? "Gửi lại mã (" + seconds + " giây)" : "Gửi lại mã"}
            </button>
            <button type="button" disabled={Boolean(busy)} className="hover:underline disabled:opacity-50" onClick={restart}>Đổi lại email</button>
          </div>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={secondary} disabled={Boolean(busy)} onClick={onClose}>Hủy</button>
            <button type="submit" className={primary} disabled={Boolean(busy) || (challenge ? expired || code.length !== 6 : !email.trim() || !password)}>
              {challenge ? (busy === "verify" ? "Đang xác nhận…" : "Xác nhận đổi email") : (busy === "send" ? "Đang gửi…" : "Gửi mã xác thực")}
            </button>
          </div>
        </form>
      )}
    </AccountDialog>
  );
}

function validatePassword(values) {
  const { current_password: current, password, password_confirmation: confirmation } = values;
  const issues = {};
  if (!current) issues.current_password = "Vui lòng nhập mật khẩu hiện tại.";
  if (password.length < 8 || !/\p{Lu}/u.test(password) || !/\p{Ll}/u.test(password) || !/\p{N}/u.test(password)) {
    issues.password = "Dùng ít nhất 8 ký tự, có chữ hoa, chữ thường và chữ số.";
  } else if (new TextEncoder().encode(password).length > 72 || password.includes("\0")) {
    issues.password = "Mật khẩu phải có tối đa 72 byte và không chứa ký tự null.";
  } else if (password === current) {
    issues.password = "Mật khẩu mới phải khác mật khẩu hiện tại.";
  }
  if (!confirmation || confirmation !== password) issues.password_confirmation = "Hai mật khẩu chưa khớp.";
  return issues;
}

export default function SellerProfilePage() {
  const { user, updateUser } = useOutletContext();
  const navigate = useNavigate();
  const fileInput = useRef(null);
  const pending = useRef(false);
  const toastCounter = useRef(0);
  const [draft, setDraft] = useState({});
  const [avatarChange, setAvatarChange] = useState(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwords, setPasswords] = useState(emptyPasswords);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState(null);

  const name = draft.name ?? user.name ?? "";
  const phone = draft.phone ?? user.phone ?? "";
  const fields = { name: name.trim(), phone: phone.trim() || null };
  const contactChanged = fields.name !== (user.name ?? "") || fields.phone !== (user.phone || null);
  const dirty = contactChanged || Boolean(avatarChange);

  const preview = avatarChange?.preview;
  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timeout);
  }, [toast]);

  function notify(message, error = false) {
    setToast({ id: ++toastCounter.current, message, error });
  }

  function clearError(field) {
    setErrors(previous => ({ ...previous, [field]: undefined }));
  }

  function discardProfile() {
    setDraft({});
    setAvatarChange(null);
    setErrors(previous => ({ ...previous, name: undefined, phone: undefined, avatar: undefined }));
  }

  function closePassword() {
    setPasswordOpen(false);
    setPasswords(emptyPasswords);
    setErrors(previous => ({ ...previous, current_password: undefined, password: undefined, password_confirmation: undefined }));
  }

  async function run(action, submit) {
    if (pending.current) return;
    pending.current = true;
    setBusy(action);
    setToast(null);
    let savedContact = false;
    try {
      await submit(() => { savedContact = true; });
    } catch (error) {
      const response = error.response;
      if (response?.status === 401) {
        navigate("/login?intended=" + encodeURIComponent(profilePath), { replace: true });
        return;
      }
      const validation = Object.entries(response?.data?.errors ?? {});
      setErrors(previous => ({
        ...previous, ...Object.fromEntries(validation.map(([field, messages]) => [field, messages[0]])),
      }));
      const message = validation[0]?.[1][0] || response?.data?.message || "Vui lòng thử lại.";
      notify(savedContact ? "Đã lưu thông tin cá nhân. Chưa lưu ảnh đại diện. " + message : message, true);
    } finally {
      pending.current = false;
      setBusy("");
    }
  }

  function saveProfile(event) {
    event.preventDefault();
    if (!dirty) return;
    const issues = {};
    if (contactChanged && (fields.name.length < 2 || fields.name.length > 100)) issues.name = "Họ và tên phải có từ 2 đến 100 ký tự.";
    if (contactChanged && fields.phone && !/^(?:0|\+84)[1-9][0-9]{8}$/.test(fields.phone)) issues.phone = "Nhập số điện thoại Việt Nam bắt đầu bằng 0 hoặc +84.";
    setErrors(previous => ({ ...previous, name: issues.name, phone: issues.phone, avatar: undefined }));
    if (Object.keys(issues).length) {
      notify("Vui lòng kiểm tra thông tin đã nhập.", true);
      return;
    }

    run("profile", async markContactSaved => {
      if (contactChanged) {
        const { data } = await submitAuth("profile", fields);
        updateUser(data);
        setDraft({});
        markContactSaved();
      }
      if (avatarChange) {
        const payload = avatarChange.file ? new FormData() : undefined;
        payload?.append("avatar", avatarChange.file);
        const { data } = await submitAuth("profile/avatar", payload, payload ? "post" : "delete");
        updateUser(data);
        setAvatarChange(null);
      }
      notify("Đã lưu thay đổi hồ sơ.");
    });
  }

  function savePassword(event) {
    event.preventDefault();
    const issues = validatePassword(passwords);
    setErrors(previous => ({
      ...previous, current_password: issues.current_password, password: issues.password, password_confirmation: issues.password_confirmation,
    }));
    if (Object.keys(issues).length) {
      notify("Vui lòng kiểm tra thông tin mật khẩu.", true);
      return;
    }
    run("password", async () => {
      const { message } = await submitAuth("profile/password", passwords);
      closePassword();
      notify(message);
    });
  }

  function selectAvatar(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || pending.current) return;
    if (!imageTypes.includes(file.type) || !file.size || file.size > 2 * 1024 * 1024) {
      notify("Chọn ảnh JPG, PNG hoặc WebP tối đa 2 MB.", true);
      return;
    }
    clearError("avatar");
    setAvatarChange({ file, preview: URL.createObjectURL(file) });
  }

  return (
    <SellerLayout breadcrumb={title} toasts={toast ? [toast] : []}>
      <div className="max-w-6xl space-y-5">
        <h1 className="font-seller-headline text-2xl font-bold text-seller-secondary">{title}</h1>
        <div className="grid items-start gap-4 md:grid-cols-[minmax(12rem,1fr)_minmax(0,2fr)]">
          <section className={card}>
            <h2 className="font-seller-headline text-lg font-bold">Tài khoản người bán</h2>
            <div className="mt-4 grid justify-items-center gap-2 text-center">
              <SellerAvatar user={user} source={avatarChange ? preview ?? null : user.avatar} className="size-20 text-2xl" />
              <p className="max-w-full break-words font-semibold">{user.name}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" className={secondary} disabled={Boolean(busy)} onClick={() => fileInput.current.click()}>
                  <ImagePlus className="size-4" aria-hidden="true" /> Chọn ảnh
                </button>
                {(avatarChange ? avatarChange.file : user.avatar) && <button type="button" className={secondary} disabled={Boolean(busy)}
                  onClick={() => { clearError("avatar"); setAvatarChange(user.avatar ? { file: null } : null); }}>Xóa ảnh</button>}
              </div>
              <input ref={fileInput} type="file" hidden accept={imageTypes.join(",")} onChange={selectAvatar} aria-label="Ảnh đại diện" />
              <p className="text-xs text-seller-on-surface-variant">JPG, PNG hoặc WebP · Tối đa 2 MB</p>
              {avatarChange && <p role="status" className="text-xs text-seller-on-surface-variant">Ảnh sẽ được cập nhật khi lưu.</p>}
              {errors.avatar && <p role="alert" className="text-xs text-seller-error">{errors.avatar}</p>}
            </div>
            <dl className="mt-4 space-y-3 border-t border-seller-outline-variant pt-4 text-sm">
              <div><dt className="text-xs text-seller-on-surface-variant">Vai trò</dt><dd>{user.role === "admin" ? "Quản trị viên" : "Người bán"}</dd></div>
              <div><dt className="text-xs text-seller-on-surface-variant">Trạng thái</dt><dd className="font-semibold">{statusLabels[user.status] ?? "Chưa cập nhật"}</dd></div>
              <div><dt className="text-xs text-seller-on-surface-variant">Cửa hàng</dt><dd>{sellerStoreName}</dd></div>
            </dl>
          </section>

          <div className="min-w-0 space-y-4">
            <section className={card}>
              <h2 className="font-seller-headline text-lg font-bold">Thông tin cá nhân</h2>
              <form onSubmit={saveProfile} noValidate>
                <fieldset className="my-4 grid gap-4 sm:grid-cols-2" disabled={Boolean(busy)}>
                  <Field label="Họ và tên" value={name} required autoComplete="name" maxLength={100} error={errors.name}
                    onChange={event => { setDraft({ ...draft, name: event.target.value }); clearError("name"); }} />
                  <Field label="Số điện thoại" type="tel" value={phone} autoComplete="tel" maxLength={20} error={errors.phone}
                    onChange={event => { setDraft({ ...draft, phone: event.target.value }); clearError("phone"); }} />
                  <div className="sm:col-span-2">
                    <Field label="Email đăng nhập">{props =>
                      <div className="flex items-center gap-3">
                        <input {...props} className={props.className + " flex-1 min-w-0"} type="email" value={user.email} readOnly />
                        {user.role === "seller" && <button type="button"
                          className="shrink-0 whitespace-nowrap text-sm font-semibold text-seller-primary hover:underline"
                          onClick={() => setEmailOpen(true)}>Đổi email</button>}
                      </div>
                    }</Field>
                    <p className="mt-1 text-xs text-seller-on-surface-variant">Email đã xác thực được dùng để đăng nhập.</p>
                  </div>
                </fieldset>
                <div className="flex flex-wrap justify-end gap-2">
                  <button type="button" className={secondary} disabled={!dirty || Boolean(busy)} onClick={discardProfile}>Hủy thay đổi</button>
                  <button type="submit" className={primary} disabled={!dirty || Boolean(busy)}>{busy === "profile" ? "Đang lưu…" : "Lưu thay đổi"}</button>
                </div>
              </form>
            </section>

            <section className={card}>
              <header className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-seller-headline text-lg font-bold">Bảo mật tài khoản</h2>
                {user.hasPassword === false
                  ? <Link to="/forgot-password" state={{ intended: profilePath, email: user.email }} className={secondary}>Thiết lập mật khẩu qua email</Link>
                  : <button type="button" disabled={Boolean(busy)} className={secondary} aria-expanded={passwordOpen} aria-controls={passwordOpen ? "seller-password-form" : undefined}
                    onClick={() => passwordOpen ? closePassword() : setPasswordOpen(true)}><Lock className="size-4" aria-hidden="true" />
                    {passwordOpen ? "Hủy đổi mật khẩu" : "Đổi mật khẩu"}
                  </button>}
              </header>
              {passwordOpen && <form id="seller-password-form" className="mt-4 space-y-4" onSubmit={savePassword} noValidate>
                <fieldset className="grid max-w-lg gap-3" disabled={Boolean(busy)}>
                  {passwordFields.map(([key, label]) => <PasswordField key={key} name={key} label={label} value={passwords[key]} error={errors[key]}
                    onChange={event => { setPasswords({ ...passwords, [key]: event.target.value }); clearError(key); }} />)}
                </fieldset>
                <p className="text-xs text-seller-on-surface-variant">Tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số.</p>
                <div className="flex justify-end"><button type="submit" className={primary} disabled={Boolean(busy)}>
                  {busy === "password" ? "Đang cập nhật…" : "Cập nhật mật khẩu"}
                </button></div>
              </form>}
            </section>
          </div>
        </div>
      </div>
      {emailOpen && <SellerEmailDialog user={user} onClose={() => setEmailOpen(false)} onVerified={({ data, message }) => {
        updateUser(data);
        setEmailOpen(false);
        notify(message);
      }} />}
    </SellerLayout>
  );
}
