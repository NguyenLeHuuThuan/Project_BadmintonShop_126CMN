import { useEffect, useRef, useState } from "react";

export function Icon({ children }) {
    return <span className="material-symbols-outlined ai" aria-hidden="true">{children}</span>;
}

export function PageHeader({ title, description, action }) {
    return <header className="ad-heading">
        <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
        {action}
    </header>;
}

export function KpiGrid({ label, children }) {
    return <section className="ad-kpis" aria-label={label}>{children}</section>;
}

export function KpiCard({ icon, tone = "blue", label, value, onClick, active }) {
    const content = <>
        <span className={"kpi-icon " + tone}><Icon>{icon}</Icon></span>
        <span>{label}</span><strong>{value}</strong>
    </>;
    if (!onClick) return <div className="kpi">{content}</div>;
    return <button type="button" className={"kpi" + (active ? " chosen" : "")} aria-pressed={active} onClick={onClick}>{content}</button>;
}

export function FilterBar({ title, onReset, children }) {
    return <section className="ad-card ad-filter">
        <div className="card-title">
            <h2><Icon>filter_list</Icon>{title}</h2>
            <button type="button" className="text-link" onClick={onReset}><Icon>restart_alt</Icon>Đặt lại</button>
        </div>
        <div className="filter-grid">{children}</div>
    </section>;
}

export function DataTable({ label, columns, className = "", children }) {
    return <div className="ad-scroll" tabIndex={0} role="region" aria-label={label}>
        <table className={className} aria-label={label}>
            <thead><tr>{columns.map((column, index) => <th key={index} scope="col">{column}</th>)}</tr></thead>
            <tbody>{children}</tbody>
        </table>
    </div>;
}

export function Dialog({ title, onClose, variant, children }) {
    const ref = useRef(null);
    useEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);
    function closeOnBackdrop(event) {
        if (event.target !== event.currentTarget) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        const { clientX: x, clientY: y } = event;
        if (x < left || x > right || y < top || y > bottom) onClose();
    }
    return <dialog ref={ref} aria-label={title} className={variant ? "ad-dialog ad-" + variant : "ad-dialog"}
        onCancel={event => { event.preventDefault(); onClose(); }} onClick={closeOnBackdrop}>
        <header className="ad-dialog-head">
            <h2>{title}</h2><button type="button" className="icon-btn no-print" aria-label="Đóng" onClick={onClose}><Icon>close</Icon></button>
        </header>
        {children}
    </dialog>;
}

export function ConfirmModal({ title, onClose, onConfirm, confirmLabel = "Xác nhận", busy, error, danger, children }) {
    return <Dialog title={title} onClose={() => !busy && onClose()}>
        <p>{children}</p>
        {error && <p className="ad-error" role="alert">{error}</p>}
        <div className="ad-actions">
            <button type="button" className="btn" disabled={busy} onClick={onClose}>Quay lại</button>
            <button type="button" className={"btn " + (danger ? "danger" : "primary")} disabled={busy} onClick={onConfirm}>
                {busy ? "Đang xử lý…" : confirmLabel}
            </button>
        </div>
    </Dialog>;
}

export function Toast({ children, error = false }) {
    return <div className={error ? "ad-toast ad-toast-error" : "ad-toast"} role={error ? "alert" : "status"}>
        <Icon>{error ? "error" : "check_circle"}</Icon>{children}
    </div>;
}

export function AccountAvatar({ user, source = user.avatar }) {
    const [failedSource, setFailedSource] = useState(null);
    return <span className="ad-avatar" aria-hidden="true">
        {source && source !== failedSource
            ? <img src={source} alt="" onError={() => setFailedSource(source)} />
            : user.name?.trim().charAt(0).toLocaleUpperCase() || "A"}
    </span>;
}

const statusTones = {
    pending: "amber", confirmed: "blue", shipping: "blue", delivered: "green", cancelled: "red",
    unpaid: "amber", paid: "green", failed: "red", refunded: "gray",
    PENDING: "amber", UNPAID: "amber", CONFIRMED: "blue", PACKING: "violet", SHIPPING: "blue",
    COMPLETED: "green", PAID: "green", FAILED: "red", CANCELLED: "red", RETURN_REQUESTED: "amber", REFUNDED: "gray",
    active: "green", inactive: "amber", banned: "red",
};

export function StatusBadge({ value, label }) {
    return <span className={"ad-badge " + (statusTones[value] ?? "gray")}>{label ?? value ?? "—"}</span>;
}
