import { Link } from "react-router-dom";

export function AuthIcon({ children, className = "" }) {
    return <span className={`material-symbols-outlined select-none leading-none ${className}`} aria-hidden="true">{children}</span>;
}

export function AuthAlert({ kind, children }) {
    const style = {
        success: "bg-auth-success text-auth-on-success",
        error: "bg-auth-error text-auth-on-error",
        warning: "bg-auth-warning text-auth-on-warning",
    }[kind];

    return (
        <div className={`flex gap-2.5 items-start rounded-lg px-4 py-3 text-sm ${style}`}>
            <AuthIcon className="text-xl">{kind === "success" ? "check_circle" : "error"}</AuthIcon>
            <span>{children}</span>
        </div>
    );
}

export function AuthToast({ id, toast, onDismiss }) {
    return (
        <div id={id} role="status" className="fixed z-50 bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm font-auth-body">
            {toast && (
                <div className="relative rounded-xl border border-auth-border bg-white p-1 pr-9 shadow-lg">
                    <AuthAlert kind={toast.kind}>{toast.text}</AuthAlert>
                    <button type="button" aria-label="Đóng thông báo" onClick={onDismiss}
                        className="absolute right-2 top-2.5 grid size-6 place-items-center rounded hover:bg-auth-background">
                        <AuthIcon className="text-lg">close</AuthIcon>
                    </button>
                </div>
            )}
        </div>
    );
}

export default function AuthLayout({ children, toast, onDismiss }) {
    return (
        <div className="min-h-dvh flex flex-col bg-auth-background text-auth-secondary font-auth-body">
            <header className="h-16 shrink-0 bg-auth-surface border-b border-auth-border">
                <div className="mx-auto max-w-7xl h-full px-4 sm:px-8 flex items-center justify-between gap-3">
                    <Link to="/" className="inline-flex items-center gap-2 font-auth-headline text-lg sm:text-xl font-bold tracking-tight">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-auth-primary text-white">
                            <AuthIcon className="text-[22px]">sports_tennis</AuthIcon>
                        </span>
                        <span>Badminton<span className="text-auth-primary">Shop</span></span>
                    </Link>
                    <Link to="/" className="inline-flex items-center gap-1.5 font-auth-headline text-xs sm:text-sm font-semibold hover:text-auth-primary">
                        <AuthIcon className="text-base">arrow_back</AuthIcon> Về trang chủ
                    </Link>
                </div>
            </header>
            <main className="flex flex-1 items-center justify-center px-4 py-8 sm:py-12">
                <section className="w-full max-w-md flex flex-col gap-6 rounded-xl border border-auth-border bg-auth-surface p-6 sm:p-8">
                    {children}
                </section>
            </main>
            <footer className="px-4 pb-5 text-center text-sm text-auth-muted">
                © 2026 BadmintonShop Việt Nam
            </footer>
            <AuthToast id="toast-container" toast={toast} onDismiss={onDismiss} />
        </div>
    );
}
