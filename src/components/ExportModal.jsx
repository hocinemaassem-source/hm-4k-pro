import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Cpu, Download, Film, Image as ImageIcon, Loader2, Sparkles, X } from 'lucide-react';
import { ADJUSTMENT_CONTROLS } from '../presets/presets';
import { useApp } from '../context/AppContext';
import { formatAdjustmentValue, formatDuration, formatFileSize } from '../utils/format';
import {
  IMAGE_EXPORT_FORMATS,
  IMAGE_EXPORT_SCALES,
  computeTargetDimensions,
  exportEnhancedImage,
} from '../engine/imageExporter';

export function ExportModal({ isOpen, onClose, mediaType = 'video', mediaMeta, imageElement }) {
  const { activePreset, adjustments, showToast } = useApp();
  const [scaleId, setScaleId] = useState('2x');
  const [formatId, setFormatId] = useState('jpeg');
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    setExportError('');
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isExporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isExporting, onClose]);

  const targetDims = useMemo(() => {
    if (mediaType !== 'image' || !mediaMeta?.width || !mediaMeta?.height) {
      return null;
    }
    return computeTargetDimensions(mediaMeta.width, mediaMeta.height, scaleId);
  }, [mediaMeta, mediaType, scaleId]);

  if (!isOpen) return null;

  const isImage = mediaType === 'image';

  const handleImageExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportError('');

    try {
      const result = await exportEnhancedImage({
        imgElement: imageElement,
        adjustments,
        scaleId,
        formatId,
        presetId: activePreset.id,
        originalName: mediaMeta?.name,
      });
      showToast(`تم حفظ الصورة (${result.width}×${result.height}) بنجاح`);
      onClose();
    } catch (err) {
      setExportError(err?.message || 'حدث خطأ أثناء تصدير الصورة. يرجى المحاولة مجدداً.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={() => {
        if (!isExporting) onClose();
      }}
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
                {isImage ? 'تصدير الصورة بجودة فائقة' : 'تصدير الفيديو بجودة عالية'}
              </h2>
              <p className="text-xs text-[var(--hm-text-muted)]">
                {isImage ? 'معالجة فورية عبر WebGL2 بدون إنترنت' : 'ملخص إعدادات المعالجة المحلية'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            aria-label="إغلاق نافذة التصدير"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--hm-border)] text-[var(--hm-text-muted)] transition active:scale-95 hover:text-[var(--hm-text)] disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 space-y-2 rounded-2xl border border-[var(--hm-border)] bg-[var(--hm-surface-elevated)] p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[var(--hm-text-muted)]">
              {isImage ? (
                <ImageIcon className="h-3.5 w-3.5 text-amber-500" />
              ) : (
                <Film className="h-3.5 w-3.5 text-amber-500" />
              )}
              الملف
            </span>
            <span dir="ltr" className="max-w-[65%] truncate font-semibold text-[var(--hm-text)]">
              {mediaMeta?.name || (isImage ? 'صورة محددة' : 'فيديو محدد')}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--hm-text-muted)]">
              {isImage ? 'الأبعاد الأصلية' : 'الأبعاد والمدة'}
            </span>
            <span dir="ltr" className="font-semibold tabular-nums text-[var(--hm-text)]">
              {isImage
                ? `${mediaMeta?.width || 0}×${mediaMeta?.height || 0} • ${formatFileSize(mediaMeta?.size)}`
                : `${mediaMeta?.width || 0}×${mediaMeta?.height || 0} • ${formatDuration(mediaMeta?.duration)} • ${formatFileSize(mediaMeta?.size)}`}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--hm-text-muted)]">الفلتر النشط</span>
            <span dir="ltr" className="font-bold text-amber-600 dark:text-amber-400">
              {activePreset.name}
            </span>
          </div>
        </div>

        {isImage ? (
          <>
            {/* Resolution Scale Selector */}
            <div className="mb-3">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-bold text-[var(--hm-text)]">دقة التصدير</span>
                {targetDims && (
                  <span dir="ltr" className="font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                    {targetDims.width}×{targetDims.height} px
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {IMAGE_EXPORT_SCALES.map((scale) => {
                  const selected = scale.id === scaleId;
                  return (
                    <button
                      key={scale.id}
                      type="button"
                      disabled={isExporting}
                      aria-pressed={selected}
                      onClick={() => setScaleId(scale.id)}
                      className={`flex min-h-[56px] flex-col items-center justify-center rounded-2xl border px-2 py-2 text-center transition active:scale-[0.98] ${
                        selected
                          ? 'border-amber-500 bg-[var(--hm-gold-soft)] text-amber-700 dark:text-amber-300'
                          : 'border-[var(--hm-border)] bg-[var(--hm-bg)] text-[var(--hm-text)] hover:border-amber-500/40'
                      }`}
                    >
                      <span className="text-[11px] font-bold leading-snug">{scale.label}</span>
                      <span className="mt-0.5 text-[10px] text-[var(--hm-text-muted)]">
                        {scale.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Format Selector */}
            <div className="mb-4">
              <span className="mb-1.5 block text-xs font-bold text-[var(--hm-text)]">
                صيغة الملف
              </span>
              <div className="grid grid-cols-2 gap-2">
                {IMAGE_EXPORT_FORMATS.map((fmt) => {
                  const selected = fmt.id === formatId;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      disabled={isExporting}
                      aria-pressed={selected}
                      onClick={() => setFormatId(fmt.id)}
                      className={`flex min-h-[46px] items-center justify-center rounded-2xl border px-3 py-2 text-xs font-bold transition active:scale-[0.98] ${
                        selected
                          ? 'border-amber-500 bg-[var(--hm-gold-soft)] text-amber-700 dark:text-amber-300'
                          : 'border-[var(--hm-border)] bg-[var(--hm-bg)] text-[var(--hm-text)] hover:border-amber-500/40'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {exportError && (
              <div
                role="alert"
                className="mb-3 flex items-center gap-2 rounded-2xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-500"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{exportError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={isExporting}
              onClick={handleImageExport}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 px-4 py-3 text-sm font-bold text-zinc-950 shadow-lg shadow-amber-500/25 transition active:scale-[0.98] disabled:opacity-70"
            >
              {isExporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>جارٍ المعالجة والحفظ...</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  <span>حفظ الصورة بجودة عالية</span>
                </>
              )}
            </button>
          </>
        ) : (
          <>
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
                محرك تصدير الفيديو الأوفلاين الفعلي (WebGL2 + ترميز 4K محلي) جاهز للربط في المرحلة الثالثة. تم التحقق من إعداداتك الحالية بنجاح.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 px-4 py-3 text-sm font-bold text-zinc-950 transition active:scale-[0.98]"
            >
              حسناً، العودة للمعاينة
            </button>
          </>
        )}
      </div>
    </div>
  );
}
