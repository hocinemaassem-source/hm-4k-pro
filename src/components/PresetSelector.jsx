import { Sparkles } from 'lucide-react';
import { PRESETS } from '../presets/presets';
import { useApp } from '../context/AppContext';

export function PresetSelector() {
  const { activePresetId, selectPreset } = useApp();

  return (
    <section aria-label="اختيار فلتر التحسين" className="w-full">
      <div className="mb-2 flex items-center justify-between px-0.5">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-amber-500" />
          <h2 className="text-xs font-bold text-[var(--hm-text)]">فلاتر التحسين الجاهزة</h2>
        </div>
        <span className="text-[11px] text-[var(--hm-text-muted)]">3 أوضاع</span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {PRESETS.map((preset) => {
          const isActive = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => selectPreset(preset.id)}
              className={`flex min-h-[76px] flex-col items-start justify-between rounded-2xl border p-2.5 text-start transition active:scale-[0.97] ${
                isActive
                  ? 'border-amber-500 bg-[var(--hm-gold-soft)] shadow-md shadow-amber-500/15'
                  : 'border-[var(--hm-border)] bg-[var(--hm-surface)] hover:border-amber-500/40'
              }`}
            >
              <span
                dir="ltr"
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider ${
                  isActive
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-[var(--hm-surface-elevated)] text-[var(--hm-text-muted)]'
                }`}
              >
                {preset.badge}
              </span>
              <div className="mt-1.5 w-full min-w-0">
                <p
                  dir="ltr"
                  className={`text-[11px] font-bold leading-snug ${
                    isActive
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-[var(--hm-text)]'
                  }`}
                >
                  {preset.name}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-[var(--hm-text-muted)]">
                  {preset.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
