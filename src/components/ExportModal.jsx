import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDuration, formatFileSize } from '../utils/format';
import {
  IMAGE_EXPORT_FORMATS,
  IMAGE_EXPORT_SCALES,
  computeTargetDimensions,
  exportEnhancedImage,
} from '../engine/imageExporter';
import {
  VIDEO_EXPORT_RESOLUTIONS,
  computeVideoExportDimensions,
  exportEnhancedVideo,
} from '../engine/videoExporter';
import { shareExportedMedia } from '../utils/nativeMedia';

function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  if (seconds < 60) {
    return `${Math.ceil(seconds)} ثانية متبقية`;
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.ceil(seconds % 60);
  return `${mins}د ${secs}ث متبقية`;
}

export function ExportModal({
  isOpen,
  onClose,
  mediaType = 'video',
  mediaMeta,
  videoUrl,
  imageElement,
  onExportingChange,
}) {
  const { activePreset, adjustments, showToast } = useApp();

  // Image export options
  const [scaleId, setScaleId] = useState('2x');
  const [formatId, setFormatId] = useState('jpeg');

  // Video export options
  const [resolutionId, setResolutionId] = useState('1080p');

  // Shared export lifecycle state
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportEta, setExportEta] = useState(null);
  const [exportEngine, setExportEngine] = useState('');
  const [exportError, setExportError] = useState('');
  const [completedExport, setCompletedExport] = useState(null);

  const abortControllerRef = useRef(null);

  useEffect(() => {
    onExportingChange?.(isExporting);
  }, [isExporting, onExportingChange]);

  useEffect(() => {
    if (!isOpen) return;
    setExportError('');
    setCompletedExport(null);
    setExportProgress(0);
    setExportEta(null);
    setExportEngine('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isExporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isExporting, onClose]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const targetImageDims = useMemo(() => {
    if (mediaType !== 'image' || !mediaMeta?.width || !mediaMeta?.height) {
      return null;
    }
    return computeTargetDimensions(mediaMeta.width, mediaMeta.height, scaleId);
  }, [mediaMeta, mediaType, scaleId]);

  const targetVideoDims = useMemo(() => {
    if (mediaType !== 'video' || !mediaMeta?.width || !mediaMeta?.height) {
      return null;
    }
    return computeVideoExportDimensions(mediaMeta.width, mediaMeta.height, resolutionId);
  }, [mediaMeta, mediaType, resolutionId]);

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
      setCompletedExport(result);
      showToast(`تم حفظ الصورة (${result.width}×${result.height}) في ${result.savedPath}`);
    } catch (err) {
      setExportError(err?.message || 'حدث خطأ أثناء تصدير الصورة. يرجى المحاولة مجدداً.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleVideoExport = async () => {
    if (isExporting) return;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsExporting(true);
    setExportError('');
    setExportProgress(1);
    setExportEta(null);
    setExportEngine('');
    setCompletedExport(null);

    try {
      const result = await exportEnhancedVideo({
        videoUrl,
        mediaMeta,
        adjustments,
        resolutionId,
        presetId: activePreset.id,
        signal: controller.signal,
        onProgress: ({ progress, etaSeconds, engine }) => {
          setExportProgress(progress);
          setExportEta(etaSeconds);
          if (engine) setExportEngine(engine);
        },
      });
      setCompletedExport(result);
      showToast(`تم حفظ الفيديو (${result.width}×${result.height}) في ${result.savedPath}`);
    } catch (err) {
      if (err?.name === 'AbortError') {
        showToast('تم إلغاء التصدير وتحرير الذاكرة');
      } else {
        setExportError(err?.message || 'تعذّر تصدير الفيديو. يرجى المحاولة بدقة أقل.');
      }
    } finally {
      abortControllerRef.current = null;
      setIsExporting(false);
    }
  };

  const handleCancelExport = () => {
    abortControllerRef.current?.abort();
  };

  const handleShare = async () => {
    if (!completedExport) return;
    try {
      const res = await shareExportedMedia({
        uri: completedExport.uri,
        blob: completedExport.blob,
        fileName: completedExport.fileName,
        mimeType: completedExport.mimeType,
        title: 'HM 4K Pro',
      });
      if (!res.shared) {
        showToast('تم حفظ الملف بنجاح؛ يمكنك مشاركته من مدير الملفات');
      }
    } catch {
      showToast('تعذّرت المشاركة المباشرة حالياً', 'error');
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
        className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-[var(--hm-border)] bg-[var(--hm-surface)] p-5 shadow-2xl safe-bottom-pad"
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
                معالجة فورية عبر WebGL2 بدون إنترنت
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            aria-label="إغلاق نافذة التصدير"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--hm-border)] text-[var(--hm-text-muted)] transition active:scale-95 hover:text-[var(--hm-text)] disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Media metadata summary */}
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

        {/* Completed State (Video or Image) with Native Share */}
        {completedExport ? (
          <div className="space-y-3">
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs">
              <div className="mb-1.5 flex items-center gap-2 font-bold text-emerald-500">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>تم التصدير والحفظ بنجاح</span>
              </div>
              <p dir="ltr" className="truncate font-semibold text-[var(--hm-text)]">
                {completedExport.savedPath}
              </p>
              <p dir="ltr" className="mt-1 text-[11px] text-[var(--hm-text-muted)]">
                {completedExport.width}×{completedExport.height} • {formatFileSize(completedExport.size)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleShare}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 px-4 py-3 text-sm font-bold text-zinc-950 transition active:scale-[0.98]"
              >
                <Share2 className="h-4 w-4" />
                <span>مشاركة</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex min-h-[48px] items-center justify-center rounded-2xl border border-[var(--hm-border)] bg-[var(--hm-surface-elevated)] px-4 py-3 text-sm font-semibold text-[var(--hm-text)] transition active:scale-[0.98]"
              >
                إغلاق
              </button>
            </div>
          </div>
        ) : isImage ? (
          <>
            {/* Image Resolution Scale Selector */}
            <div className="mb-3">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-bold text-[var(--hm-text)]">دقة التصدير</span>
                {targetImageDims && (
                  <span dir="ltr" className="font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                    {targetImageDims.width}×{targetImageDims.height} px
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

            {/* Image Format Selector */}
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
            {/* Video Resolution Selector */}
            <div className="mb-4">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-bold text-[var(--hm-text)]">دقة تصدير MP4</span>
                {targetVideoDims && (
                  <span dir="ltr" className="font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                    {targetVideoDims.width}×{targetVideoDims.height} px
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {VIDEO_EXPORT_RESOLUTIONS.map((res) => {
                  const selected = res.id === resolutionId;
                  return (
                    <button
                      key={res.id}
                      type="button"
                      disabled={isExporting}
                      aria-pressed={selected}
                      onClick={() => setResolutionId(res.id)}
                      className={`flex min-h-[60px] flex-col items-center justify-center rounded-2xl border px-2 py-2 text-center transition active:scale-[0.98] disabled:opacity-60 ${
                        selected
                          ? 'border-amber-500 bg-[var(--hm-gold-soft)] text-amber-700 dark:text-amber-300'
                          : 'border-[var(--hm-border)] bg-[var(--hm-bg)] text-[var(--hm-text)] hover:border-amber-500/40'
                      }`}
                    >
                      <span className="text-[11px] font-bold leading-snug">{res.label}</span>
                      <span dir="ltr" className="mt-0.5 text-[10px] text-[var(--hm-text-muted)]">
                        {res.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Real-time Video Export Progress */}
            {isExporting && (
              <div className="mb-4 rounded-2xl border border-amber-500/30 bg-[var(--hm-bg)] p-3.5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--hm-text)]">
                    {exportEngine === 'mediarecorder'
                      ? 'جارٍ التصدير (الوضع المتوافق)...'
                      : 'جارٍ ترميز الفيديو H.264...'}
                  </span>
                  <span dir="ltr" className="font-extrabold tabular-nums text-amber-500">
                    {exportProgress}%
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={exportProgress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--hm-border)]"
                >
                  <div
                    style={{ width: `${exportProgress}%` }}
                    className="h-full rounded-full bg-gradient-to-l from-amber-400 to-amber-600 transition-all duration-150"
                  />
                </div>
                {exportEta !== null && (
                  <p className="mt-2 text-[11px] text-[var(--hm-text-muted)]">
                    {formatEta(exportEta)}
                  </p>
                )}
              </div>
            )}

            {exportError && (
              <div
                role="alert"
                className="mb-3 flex items-center gap-2 rounded-2xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-500"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{exportError}</span>
              </div>
            )}

            {isExporting ? (
              <button
                type="button"
                onClick={handleCancelExport}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-500 transition active:scale-[0.98]"
              >
                <X className="h-4 w-4" />
                <span>إلغاء التصدير</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleVideoExport}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 px-4 py-3 text-sm font-bold text-zinc-950 shadow-lg shadow-amber-500/25 transition active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                <span>بدء تصدير الفيديو MP4</span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
