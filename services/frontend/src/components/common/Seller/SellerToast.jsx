import { CheckCircle2 } from "lucide-react";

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
          className="px-4 py-2.5 rounded-lg bg-seller-secondary text-white font-seller-headline text-xs font-semibold shadow-md flex items-center gap-2"
        >
          <CheckCircle2
            className="w-4 h-4 text-seller-primary-container shrink-0"
            aria-hidden="true"
          />
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
}
