import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { formatDuration } from '../utils/format';

export function PlaybackControls({
  isPlaying,
  isMuted,
  currentTime,
  duration,
  onTogglePlay,
  onToggleMute,
  onSeek,
}) {
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const safeCurrent = Math.min(safeDuration, Math.max(0, currentTime || 0));

  return (
    <div className="flex items-center gap-1.5 rounded-2xl border border-[var(--hm-border)] bg-[var(--hm-surface)] px-2 py-1">
      <button
        type="button"
        onClick={onTogglePlay}
        aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل الفيديو'}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 transition active:scale-95 dark:text-amber-400"
      >
        {isPlaying ? (
          <Pause className="h-5 w-5 fill-current" />
        ) : (
          <Play className="h-5 w-5 fill-current" />
        )}
      </button>

      <div dir="ltr" className="flex min-w-0 flex-1 items-center gap-2">
        <span className="w-10 shrink-0 text-center text-[11px] font-semibold tabular-nums text-[var(--hm-text-muted)]">
          {formatDuration(safeCurrent)}
        </span>

        <input
          type="range"
          min={0}
          max={safeDuration || 1}
          step={0.05}
          value={safeCurrent}
          disabled={safeDuration <= 0}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="شريط تقدم الفيديو"
          className="hm-slider flex-1"
        />

        <span className="w-10 shrink-0 text-center text-[11px] font-semibold tabular-nums text-[var(--hm-text-muted)]">
          {formatDuration(safeDuration)}
        </span>
      </div>

      <button
        type="button"
        onClick={onToggleMute}
        aria-label={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
        aria-pressed={isMuted}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition active:scale-95 ${
          isMuted
            ? 'bg-red-500/15 text-red-500'
            : 'text-[var(--hm-text-muted)] hover:bg-[var(--hm-surface-elevated)] hover:text-[var(--hm-text)]'
        }`}
      >
        {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
      </button>
    </div>
  );
}
