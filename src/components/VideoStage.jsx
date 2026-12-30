import { useCallback, useEffect, useRef, useState } from 'react';
import { MoveHorizontal, Play } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { WebGLProcessor } from '../engine/webglProcessor';

export function VideoStage({
  mediaType = 'video',
  videoRef,
  imageElement,
  mediaMeta,
  isPlaying,
  onTogglePlay,
}) {
  const { adjustments } = useApp();
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const processorRef = useRef(null);
  const [splitPercent, setSplitPercent] = useState(50);
  const [resizeTick, setResizeTick] = useState(0);
  const [engineRetryTick, setEngineRetryTick] = useState(0);
  const [engineError, setEngineError] = useState('');
  const isDraggingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let processor = null;
    try {
      processor = new WebGLProcessor(canvas, { preserveDrawingBuffer: false });
      processorRef.current = processor;
      setEngineError('');
    } catch {
      processorRef.current = null;
      setEngineError('تعذّر تشغيل محرك WebGL2 على هذا الجهاز.');
    }

    const handleContextLost = (event) => {
      event.preventDefault();
      if (processor) {
        processor.dispose();
        processor = null;
      }
      processorRef.current = null;
      setEngineError('انقطع سياق معالجة الرسوميات (WebGL2). اضغط لإعادة المحاولة.');
    };

    const handleContextRestored = () => {
      setEngineRetryTick((t) => t + 1);
    };

    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    return () => {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      if (processor) {
        processor.dispose();
      }
      if (processorRef.current === processor) {
        processorRef.current = null;
      }
    };
  }, [engineRetryTick]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(() => {
      setResizeTick((v) => v + 1);
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const processor = processorRef.current;
    if (!canvas || !processor) return;

    let sourceW = 0;
    let sourceH = 0;

    if (mediaType === 'image') {
      if (!imageElement || !imageElement.complete) return;
      sourceW = imageElement.naturalWidth || 0;
      sourceH = imageElement.naturalHeight || 0;
    } else {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      sourceW = video.videoWidth || 0;
      sourceH = video.videoHeight || 0;
    }

    if (sourceW <= 0 || sourceH <= 0) return;

    const stage = stageRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const maxTex = Math.min(processor.getMaxTextureSize(), mediaType === 'image' ? 2048 : 1280);

    let targetW = sourceW;
    let targetH = sourceH;
    let normalizedSplit = splitPercent / 100;

    if (stage) {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const mediaAspect = sourceW / sourceH;
        const stageAspect = rect.width / rect.height;
        const paintedW = mediaAspect < stageAspect ? rect.height * mediaAspect : rect.width;
        const paintedH = mediaAspect < stageAspect ? rect.height : rect.width / mediaAspect;

        const desiredW = Math.round(paintedW * dpr);
        const desiredH = Math.round(paintedH * dpr);
        const scaleDown = Math.min(1, maxTex / Math.max(desiredW, desiredH));
        targetW = Math.max(2, Math.round(desiredW * scaleDown));
        targetH = Math.max(2, Math.round(desiredH * scaleDown));

        const offsetX = (rect.width - paintedW) / 2;
        const dividerX = (rect.width * splitPercent) / 100;
        normalizedSplit = Math.max(0, Math.min(1, (dividerX - offsetX) / paintedW));
      }
    } else {
      const scaleDown = Math.min(1, maxTex / Math.max(sourceW, sourceH));
      targetW = Math.max(2, Math.round(sourceW * scaleDown));
      targetH = Math.max(2, Math.round(sourceH * scaleDown));
    }

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const uniforms = {
      ...adjustments,
      split: normalizedSplit,
    };

    if (mediaType === 'image') {
      processor.renderImage(imageElement, uniforms);
    } else {
      processor.renderVideo(videoRef.current, uniforms);
    }
  }, [adjustments, engineRetryTick, imageElement, mediaType, resizeTick, splitPercent, videoRef]);

  useEffect(() => {
    let frameId = null;

    const loop = () => {
      drawFrame();
      if (mediaType === 'video' && isPlaying) {
        frameId = window.requestAnimationFrame(loop);
      }
    };

    drawFrame();
    if (mediaType === 'video' && isPlaying) {
      frameId = window.requestAnimationFrame(loop);
    }

    return () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [drawFrame, isPlaying, mediaType]);

  useEffect(() => {
    if (mediaType !== 'video') return undefined;
    const video = videoRef.current;
    if (!video) return undefined;

    const handleRedraw = () => drawFrame();
    video.addEventListener('seeked', handleRedraw);
    video.addEventListener('loadeddata', handleRedraw);
    video.addEventListener('timeupdate', handleRedraw);

    return () => {
      video.removeEventListener('seeked', handleRedraw);
      video.removeEventListener('loadeddata', handleRedraw);
      video.removeEventListener('timeupdate', handleRedraw);
    };
  }, [drawFrame, mediaType, videoRef]);

  const updateSplitFromClientX = useCallback((clientX) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(4, Math.min(96, rawPct));
    setSplitPercent(clamped);
  }, []);

  const lastDragEndRef = useRef(0);

  const handleDividerPointerDown = (event) => {
    event.stopPropagation();
    isDraggingRef.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    updateSplitFromClientX(event.clientX);
  };

  const handleDividerPointerMove = (event) => {
    if (!isDraggingRef.current) return;
    event.stopPropagation();
    updateSplitFromClientX(event.clientX);
  };

  const handleDividerPointerUp = (event) => {
    if (!isDraggingRef.current) return;
    event.stopPropagation();
    isDraggingRef.current = false;
    lastDragEndRef.current = Date.now();
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const handleStageClick = () => {
    if (!isVideo) return;
    if (Date.now() - lastDragEndRef.current < 180) return;
    onTogglePlay?.();
  };

  const handleStageKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setSplitPercent((p) => Math.max(4, p - 4));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setSplitPercent((p) => Math.min(96, p + 4));
    }
  };

  const isVideo = mediaType === 'video';

  return (
    <section
      aria-label={isVideo ? 'معاينة الفيديو قبل وبعد' : 'معاينة الصورة قبل وبعد'}
      className="w-full"
    >
      <div
        ref={stageRef}
        dir="ltr"
        onClick={handleStageClick}
        className="relative mx-auto flex h-[44dvh] min-h-[260px] max-h-[440px] w-full items-center justify-center overflow-hidden rounded-3xl border border-[var(--hm-border)] bg-black shadow-2xl shadow-black/40 select-none"
      >
        <canvas
          ref={canvasRef}
          className="h-full w-full object-contain"
          aria-label={isVideo ? 'لوحة عرض الفيديو المحسّن' : 'لوحة عرض الصورة المحسّنة'}
        />

        {/* Before / After floating labels */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between">
          <span
            dir="rtl"
            className="rounded-full border border-white/20 bg-black/65 px-2.5 py-1 text-[11px] font-bold text-zinc-200 backdrop-blur-md"
          >
            قبل
          </span>
          <span
            dir="rtl"
            className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-300 backdrop-blur-md"
          >
            بعد
          </span>
        </div>

        {/* Media resolution & type badge */}
        {mediaMeta?.width > 0 && mediaMeta?.height > 0 && (
          <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-lg bg-black/65 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-zinc-300 backdrop-blur-md">
            <span>{mediaMeta.width}×{mediaMeta.height}</span>
            <span className="text-amber-400">•</span>
            <span dir="rtl">{isVideo ? 'فيديو' : 'صورة'}</span>
          </div>
        )}

        {/* Paused status pill for video only */}
        {isVideo && !isPlaying && (
          <div className="pointer-events-none absolute right-3 bottom-3 flex items-center gap-1 rounded-full border border-amber-400/40 bg-black/70 px-2.5 py-1 text-[10px] font-semibold text-amber-300 backdrop-blur-md">
            <Play className="h-3 w-3 fill-amber-300" />
            <span dir="rtl">اضغط للتشغيل</span>
          </div>
        )}

        {/* Vertical interactive split divider */}
        <div
          role="slider"
          tabIndex={0}
          aria-label="مؤشر المقارنة بين قبل وبعد"
          aria-valuemin={4}
          aria-valuemax={96}
          aria-valuenow={Math.round(splitPercent)}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={handleStageKeyDown}
          onPointerDown={handleDividerPointerDown}
          onPointerMove={handleDividerPointerMove}
          onPointerUp={handleDividerPointerUp}
          onPointerCancel={handleDividerPointerUp}
          style={{ left: `${splitPercent}%` }}
          className="absolute inset-y-0 z-10 -ml-6 flex w-12 cursor-ew-resize touch-none items-center justify-center focus:outline-none"
        >
          <div className="h-full w-0.5 bg-gradient-to-b from-amber-300 via-amber-500 to-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.85)]" />
          <div className="absolute flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-400 bg-zinc-950/90 text-amber-400 shadow-lg shadow-black/60">
            <MoveHorizontal className="h-5 w-5" />
          </div>
        </div>
        {/* WebGL2 error overlay with retry */}
        {engineError && (
          <div
            role="alert"
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/85 p-5 text-center backdrop-blur-sm"
          >
            <p className="text-sm font-semibold text-red-400">{engineError}</p>
            <button
              type="button"
              onClick={() => setEngineRetryTick((t) => t + 1)}
              className="flex min-h-[44px] items-center justify-center rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 transition active:scale-95"
            >
              إعادة المحاولة
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
