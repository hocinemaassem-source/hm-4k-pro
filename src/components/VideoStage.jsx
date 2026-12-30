import { useCallback, useEffect, useRef, useState } from 'react';
import { MoveHorizontal, Play } from 'lucide-react';
import { useApp } from '../context/AppContext';

function buildPreviewFilter(adjustments) {
  const contrastPct = Math.max(50, Math.round(100 + adjustments.contrast * 0.9 + adjustments.sharpen * 0.12));
  const saturatePct = Math.max(40, Math.round(100 + adjustments.vibrance * 1.1));
  const brightnessPct = Math.round(100 + adjustments.horizontalGlow * 0.08 + adjustments.glowRange * 0.05);
  return `contrast(${contrastPct}%) saturate(${saturatePct}%) brightness(${brightnessPct}%)`;
}

export function VideoStage({
  videoRef,
  videoMeta,
  isPlaying,
  onTogglePlay,
  onRenderFrame,
}) {
  const { adjustments } = useApp();
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const [splitPercent, setSplitPercent] = useState(50);
  const isDraggingRef = useRef(false);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || video.readyState < 2) return;

    const vw = video.videoWidth || 720;
    const vh = video.videoHeight || 1280;
    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(vw, vh));
    const targetW = Math.max(2, Math.round(vw * scale));
    const targetH = Math.max(2, Math.round(vh * scale));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    if (typeof onRenderFrame === 'function') {
      onRenderFrame({ canvas, video, adjustments, splitPercent });
      return;
    }

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    // Map stage divider position onto the actual object-contain video rect
    let splitX = Math.round((targetW * splitPercent) / 100);
    const stage = stageRef.current;
    if (stage) {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const videoAspect = targetW / targetH;
        const stageAspect = rect.width / rect.height;
        const paintedW =
          videoAspect < stageAspect ? rect.height * videoAspect : rect.width;
        const offsetX = (rect.width - paintedW) / 2;
        const dividerX = (rect.width * splitPercent) / 100;
        const normalizedX = Math.max(0, Math.min(1, (dividerX - offsetX) / paintedW));
        splitX = Math.round(targetW * normalizedX);
      }
    }

    // Draw "Before" (original unprocessed video) on the left side
    ctx.save();
    ctx.filter = 'none';
    ctx.drawImage(video, 0, 0, targetW, targetH);
    ctx.restore();

    // Draw "After" (enhanced preview) clipped to the right side of the divider
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, 0, targetW - splitX, targetH);
    ctx.clip();
    ctx.filter = buildPreviewFilter(adjustments);
    ctx.drawImage(video, 0, 0, targetW, targetH);

    // Subtle horizontal golden bloom preview synced to horizontalGlow & glowRange
    if (adjustments.horizontalGlow > 0 && adjustments.glowRange > 0) {
      const glowAlpha = Math.min(
        0.22,
        (adjustments.horizontalGlow / 100) * (adjustments.glowRange / 100) * 0.24
      );
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'screen';
      const grad = ctx.createLinearGradient(splitX, 0, targetW, 0);
      grad.addColorStop(0, `rgba(245, 158, 11, ${glowAlpha * 0.35})`);
      grad.addColorStop(0.5, `rgba(251, 191, 36, ${glowAlpha})`);
      grad.addColorStop(1, `rgba(217, 119, 6, ${glowAlpha * 0.35})`);
      ctx.fillStyle = grad;
      ctx.fillRect(splitX, 0, targetW - splitX, targetH);
    }
    ctx.restore();
  }, [adjustments, onRenderFrame, splitPercent, videoRef]);

  useEffect(() => {
    let frameId = null;

    const loop = () => {
      drawFrame();
      if (isPlaying) {
        frameId = window.requestAnimationFrame(loop);
      }
    };

    drawFrame();
    if (isPlaying) {
      frameId = window.requestAnimationFrame(loop);
    }

    return () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [drawFrame, isPlaying]);

  useEffect(() => {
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
  }, [drawFrame, videoRef]);

  const updateSplitFromClientX = useCallback((clientX) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(4, Math.min(96, rawPct));
    setSplitPercent(clamped);
  }, []);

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
    event.currentTarget.releasePointerCapture?.(event.pointerId);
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

  return (
    <section aria-label="معاينة الفيديو قبل وبعد" className="w-full">
      <div
        ref={stageRef}
        dir="ltr"
        onClick={onTogglePlay}
        className="relative mx-auto flex h-[42dvh] min-h-[260px] max-h-[420px] w-full items-center justify-center overflow-hidden rounded-3xl border border-[var(--hm-border)] bg-black shadow-2xl shadow-black/40 select-none"
      >
        <canvas
          ref={canvasRef}
          className="h-full w-full object-contain"
          aria-label="لوحة عرض الفيديو المحسّن"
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

        {/* Video resolution badge */}
        {videoMeta?.width > 0 && videoMeta?.height > 0 && (
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-black/65 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-zinc-300 backdrop-blur-md">
            {videoMeta.width}×{videoMeta.height}
          </div>
        )}

        {/* Paused status pill when paused */}
        {!isPlaying && (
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
      </div>
    </section>
  );
}
