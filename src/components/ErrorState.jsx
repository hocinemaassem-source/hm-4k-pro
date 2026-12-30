import { AlertTriangle, FolderUp, RotateCcw } from 'lucide-react';

export function ErrorState({ message, onRetry, onPickAnother }) {
  return (
    <section
      role="alert"
      className="flex flex-1 flex-col items-center justify-center px-4 py-6"
    >
      <div className="w-full max-w-md rounded-3xl border border-red-500/30 bg-[var(--hm-surface)] p-6 text-center shadow-lg">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-500">
          <AlertTriangle className="h-7 w-7" />
        </div>

        <h2 className="mb-2 text-lg font-bold text-[var(--hm-text)]">
          تعذّر فتح الملف
        </h2>
        <p className="mb-6 text-sm leading-relaxed text-[var(--hm-text-muted)]">
          {message || 'الملف غير مدعوم أو تالف. يرجى اختيار فيديو (MP4/MOV/WebM) أو صورة (JPG/PNG/WebP).'}
        </p>

        <div className="flex flex-col gap-2.5">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 px-4 py-3 text-sm font-bold text-zinc-950 transition active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>إعادة المحاولة</span>
            </button>
          )}
          <button
            type="button"
            onClick={onPickAnother}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[var(--hm-border)] bg-[var(--hm-surface-elevated)] px-4 py-3 text-sm font-semibold text-[var(--hm-text)] transition active:scale-[0.98]"
          >
            <FolderUp className="h-4 w-4 text-amber-500" />
            <span>اختيار فيديو أو صورة أخرى</span>
          </button>
        </div>
      </div>
    </section>
  );
}
