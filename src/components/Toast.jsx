import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Toast() {
  const { toast, dismissToast } = useApp();

  if (!toast) return null;

  const isError = toast.variant === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] z-50 flex justify-center px-3"
    >
      <div
        className={`pointer-events-auto flex w-full max-w-md items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 shadow-xl backdrop-blur-md ${
          isError
            ? 'border-red-500/40 bg-red-950/90 text-red-100'
            : 'border-amber-500/40 bg-zinc-900/95 text-zinc-100 dark:bg-zinc-900/95'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          {isError ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-400" />
          )}
          <span className="truncate text-xs font-semibold">{toast.message}</span>
        </div>

        <button
          type="button"
          onClick={dismissToast}
          aria-label="إغلاق الإشعار"
          className="flex h-11 w-11 -my-2 -me-2 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
