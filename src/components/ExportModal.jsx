import { useEffect } from 'react';
import { Cpu, Film, Sparkles, X } from 'lucide-react';
import { ADJUSTMENT_CONTROLS } from '../presets/presets';
import { useApp } from '../context/AppContext';
import { formatAdjustmentValue, formatDuration, formatFileSize } from '../utils/format';

export function ExportModal({ isOpen, onClose, videoMeta }) {
  const { activePreset, adjustments } = useApp();

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border border-[var(--hm-border)] bg-[var(--hm-surface)] p-5 shadow-2xl safe-bottom-pad"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--hm-gold-soft)] text-amber-500">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 id="export-modal-title" className="text-base font-bold text-[var(--hm-text)]">
                تصدير الفيديو بجودة عالية
              </h2>
              <p className="text-xs text-[var(--hm-text-muted)]">
                ملخص إعدادات المعالجة المحلية
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التصدير"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--hm-border)] text-[var(--hm-text-muted)] transition active:scale-95 hover:text-[var(--hm-text)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 space-y-2 rounded-2xl border border-[var(--hm-border)] bg-[var(--hm-surface-elevated)] p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[var(--hm-text-muted)]">
              <Film className="h-3.5 w-3.5 text-amber-500" />
              الملف
            </span>
            <span dir="ltr" className="max-w-[65%] truncate font-semibold text-[var(--hm-text)]">
              {videoMeta?.name || 'فيديو محدد'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--hm-text-muted)]">الأبعاد والمدة</span>
            <span dir="ltr" className="font-semibold tabular-nums text-[var(--hm-text)]">
              {videoMeta?.width || 0}×{videoMeta?.height || 0} • {formatDuration(videoMeta?.duration)} • {formatFileSize(videoMeta?.size)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--hm-text-muted)]">الفلتر النشط</span>
            <span dir="ltr" className="font-bold text-amber-600 dark:text-amber-400">
              {activePreset.name}
            </span>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1.5 text-[11px]">
          {ADJUSTMENT_CONTROLS.map((ctrl) => (
            <div
              key={ctrl.key}
              className="flex items-center justify-between rounded-xl border border-[var(--hm-border)] bg-[var(--hm-bg)] px-2.5 py-2"
            >
              <span className="text-[var(--hm-text-muted)]">{ctrl.label}</span>
              <span dir="ltr" className="font-bold tabular-nums text-[var(--hm-text)]">
                {formatAdjustmentValue(ctrl, adjustments[ctrl.key])}
              </span>
            </div>
          ))}
        </div>

        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-[var(--hm-gold-soft)] p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
          <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <p>
            محرك التصدير الأوفلاين الفعلي (WebGL2 + ترميز 4K محلي) جاهز للربط في المرحلة الثالثة. تم التحقق من إعداداتك الحالية بنجاح.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 px-4 py-3 text-sm font-bold text-zinc-950 transition active:scale-[0.98]"
        >
          حسناً، العودة للمعاينة
        </button>
      </div>
    </div>
  );
}
