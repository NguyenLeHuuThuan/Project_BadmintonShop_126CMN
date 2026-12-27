import { CheckCircle2, CircleAlert } from "lucide-react";

export default function SellerToast({ toasts = [] }) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`max-w-[calc(100vw-3rem)] px-4 py-2.5 rounded-lg text-white font-seller-headline text-xs font-semibold shadow-md flex items-center gap-2 ${toast.error ? "bg-seller-error" : "bg-seller-secondary"}`}
        >
          {toast.error ? <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
            : <CheckCircle2 className="size-4 shrink-0 text-seller-primary-container" aria-hidden="true" />}
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
}
