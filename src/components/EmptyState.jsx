import { Film, Image as ImageIcon, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import { PRESETS } from '../presets/presets';

export function EmptyState({ onPickMedia, onPickVideoOnly, onPickImageOnly }) {
  return (
    <section
      aria-label="استيراد فيديو أو صورة"
      className="flex flex-1 flex-col items-center justify-center px-4 py-6"
    >
      <div className="w-full max-w-md rounded-3xl border border-[var(--hm-border)] bg-[var(--hm-surface)] p-6 text-center shadow-xl shadow-black/10 dark:shadow-black/40">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-amber-500/40 bg-[#09090B] shadow-lg shadow-amber-500/20">
          <img
            src="./logo.png"
            alt="HM 4K Pro"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-[var(--hm-gold-soft)] px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span>معالجة فورية 100% أوفلاين</span>
        </div>

        <h2 className="mb-2 text-xl font-bold tracking-tight text-[var(--hm-text)]">
          ارتقِ بجودة فيديوهاتك وصورك إلى 4K
        </h2>
        <p className="mb-5 text-sm leading-relaxed text-[var(--hm-text-muted)]">
          اختر فيديو أو صورة من هاتفك لمعاينة التحسين الفوري قبل وبعد بحدة سينمائية وتوهج ذهبي متوازن بدون إنترنت.
        </p>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onPickMedia}
            className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 px-5 py-3 text-base font-bold text-zinc-950 shadow-lg shadow-amber-500/25 transition active:scale-[0.98] hover:from-amber-400 hover:to-amber-500"
          >
            <Upload className="h-5 w-5 shrink-0" />
            <span>اختر فيديو أو صورة من الهاتف</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onPickVideoOnly}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-[var(--hm-border)] bg-[var(--hm-surface-elevated)] px-3 py-2.5 text-xs font-bold text-[var(--hm-text)] transition active:scale-[0.98] hover:border-amber-500/50"
            >
              <Film className="h-4 w-4 text-amber-500" />
              <span>فيديو فقط</span>
            </button>
            <button
              type="button"
              onClick={onPickImageOnly}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-[var(--hm-border)] bg-[var(--hm-surface-elevated)] px-3 py-2.5 text-xs font-bold text-[var(--hm-text)] transition active:scale-[0.98] hover:border-amber-500/50"
            >
              <ImageIcon className="h-4 w-4 text-amber-500" />
              <span>صورة فقط</span>
            </button>
          </div>
        </div>

        <div className="mt-6 border-t border-[var(--hm-border)] pt-4">
          <div className="mb-2.5 flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--hm-text-muted)]">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>فلاتر احترافية جاهزة</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {PRESETS.map((preset) => (
              <span
                key={preset.id}
                dir="ltr"
                className="rounded-lg border border-[var(--hm-border)] bg-[var(--hm-surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--hm-text-muted)]"
              >
                {preset.name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
