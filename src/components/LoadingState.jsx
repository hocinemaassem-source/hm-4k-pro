import { Loader2 } from 'lucide-react';

export function LoadingState({ fileName, mediaType = 'video' }) {
  const isImage = mediaType === 'image';
  return (
    <section
      aria-live="polite"
      aria-busy="true"
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-3 py-4"
    >
      <div className="relative flex min-h-[320px] flex-1 flex-col items-center justify-center overflow-hidden rounded-3xl border border-[var(--hm-border)] bg-[var(--hm-surface)] p-6 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/30 bg-[var(--hm-gold-soft)]">
          <Loader2 className="h-7 w-7 animate-spin text-amber-500" />
        </div>
        <h2 className="text-base font-bold text-[var(--hm-text)]">
          {isImage ? 'جارٍ تحميل الصورة وتجهيز المعاينة' : 'جارٍ تحليل الفيديو وتجهيز المعاينة'}
        </h2>
        {fileName && (
          <p
            dir="ltr"
            className="mt-1.5 max-w-full truncate text-xs text-[var(--hm-text-muted)]"
          >
            {fileName}
          </p>
        )}
        <p className="mt-3 text-xs text-amber-600 dark:text-amber-400">
          {isImage ? 'تجهيز محرك WebGL2 لمعالجة الصورة محلياً...' : 'قراءة الأبعاد والإطارات محلياً على جهازك...'}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-16 animate-pulse rounded-2xl border border-[var(--hm-border)] bg-[var(--hm-surface)]"
          />
        ))}
      </div>
    </section>
  );
}
