import { useEffect, useId, useRef } from "react";
import { Package, X } from "lucide-react";

export const primaryButton = "inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50";
export const secondaryButton = "inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#1B2B4B] transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";
export const inputClass = "w-full min-w-0 rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-[#1B2B4B] outline-none transition focus:border-red-500 aria-invalid:border-red-600";

export function Field({ label, error, children, ...props }) {
    const id = useId();
    const attributes = { id, "aria-invalid": Boolean(error), "aria-describedby": error ? id + "-error" : undefined, className: inputClass };
    return <div className="min-w-0">
        <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-[#1B2B4B]">{label}</label>
        {children ? children(attributes) : <input {...props} {...attributes} />}
        {error && <p id={id + "-error"} className="mt-1 text-xs text-red-700">{error}</p>}
    </div>;
}

export function PanelHeading({ title, action }) {
    return <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
        <h2 className="text-xl font-bold text-[#1B2B4B]">{title}</h2>{action}
    </header>;
}

export function EmptyState({ icon: Icon = Package, title, children }) {
    return <div className="grid justify-items-center gap-2 rounded-xl border border-dashed border-gray-200 bg-slate-50 px-4 py-9 text-center">
        <span className="grid size-11 place-items-center rounded-full bg-rose-50 text-red-600"><Icon className="size-5" aria-hidden="true" /></span>
        <strong className="text-sm text-[#1B2B4B]">{title}</strong>
        {children && <p className="text-sm text-gray-600">{children}</p>}
    </div>;
}

export function LoadState({ error, retry }) {
    return error
        ? <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-rose-50 p-3 text-sm text-red-800">
            {error}<button type="button" onClick={retry} className={secondaryButton}>Thử lại</button>
        </div>
        : <div role="status" aria-label="Đang tải" className="space-y-3 motion-safe:animate-pulse">
            {[1, 2, 3].map(row => <div key={row} className="h-20 rounded-xl bg-slate-100" />)}
        </div>;
}

export function AccountDialog({ title, children, onClose, busy = false }) {
    const ref = useRef(null);
    const titleId = useId();
    useEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);
    return <dialog ref={ref} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-gray-200 bg-white p-4 text-[#1B2B4B] shadow-xl backdrop:bg-slate-900/55 sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-3">
            <h2 id={titleId} className="text-lg font-bold">{title}</h2>
            <button type="button" disabled={busy} aria-label="Đóng" onClick={onClose} className="rounded-lg p-1 text-gray-600 hover:bg-gray-100"><X className="size-5" /></button>
        </div>
        {children}
    </dialog>;
}

export function Pagination({ page, last, onChange }) {
    if (last < 2) return null;
    return <nav aria-label="Phân trang" className="mt-5 flex flex-wrap items-center justify-end gap-2 text-sm">
        <button type="button" className={secondaryButton} disabled={page <= 1} onClick={() => onChange(page - 1)}>Trước</button>
        <span className="px-2 tabular-nums">{page} / {last}</span>
        <button type="button" className={secondaryButton} disabled={page >= last} onClick={() => onChange(page + 1)}>Sau</button>
    </nav>;
}

export function FilterTabs({ options, active, onChange, label }) {
    return <nav aria-label={label} className="flex min-w-0 gap-2 overflow-x-auto pb-2">
        {options.map(([key, text]) => <button type="button" key={key} aria-pressed={active === key} onClick={() => onChange(key)}
            className={"shrink-0 rounded-xl border px-3 py-2 text-sm font-semibold " + (active === key ? "border-red-100 bg-red-50 text-red-700" : "border-gray-200 text-[#1B2B4B] hover:bg-gray-50")}>
            {text}
        </button>)}
    </nav>;
}

export function ProductSummary({ item, meta, children }) {
    const name = item.product_name ?? item.product?.name ?? "Sản phẩm";
    const thumbnail = item.product?.thumbnail;
    return <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-gray-100 bg-slate-50 text-slate-400">
            {thumbnail
                ? <img src={thumbnail} alt="" loading="lazy" className="size-full object-cover" onError={event => { event.currentTarget.hidden = true; }} />
                : <Package aria-hidden="true" className="size-5" />}
        </span>
        <div className="min-w-0 flex-1 break-words">
            {children || <p className="text-sm font-semibold">{name}</p>}
            {item.variant_name && <p className="text-xs text-gray-600">{item.variant_name}</p>}
            {meta && <p className="mt-0.5 text-xs text-gray-600">{meta}</p>}
        </div>
    </div>;
}
