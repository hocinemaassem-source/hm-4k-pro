import { useState } from 'react';
import { ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { ADJUSTMENT_CONTROLS } from '../presets/presets';
import { useApp } from '../context/AppContext';
import { formatAdjustmentValue } from '../utils/format';

export function ManualAdjustDrawer() {
  const { adjustments, isCustomAdjusted, updateAdjustment, resetAdjustments } = useApp();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section
      aria-label="تعديل يدوي لإعدادات التحسين"
      className="overflow-hidden rounded-2xl border border-[var(--hm-border)] bg-[var(--hm-surface)]"
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="manual-adjust-panel"
        className="flex min-h-[50px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-start transition active:bg-[var(--hm-surface-elevated)]"
      >
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-amber-500" />
          <span className="text-sm font-bold text-[var(--hm-text)]">تعديل يدوي</span>
          {isCustomAdjusted && (
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
              معدّل
            </span>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 text-[var(--hm-text-muted)] transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          id="manual-adjust-panel"
          className="space-y-1 border-t border-[var(--hm-border)] px-3.5 py-3"
        >
          {ADJUSTMENT_CONTROLS.map((control) => {
            const value = adjustments[control.key];
            const displayValue = formatAdjustmentValue(control, value);

            return (
              <div key={control.key} className="py-0.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-baseline gap-1.5">
                    <label
                      htmlFor={`slider-${control.key}`}
                      className="font-semibold text-[var(--hm-text)]"
                    >
                      {control.label}
                    </label>
                    <span dir="ltr" className="text-[10px] text-[var(--hm-text-muted)]">
                      {control.sublabel}
                    </span>
                  </div>
                  <span
                    dir="ltr"
                    className="rounded-md bg-[var(--hm-surface-elevated)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-amber-600 dark:text-amber-400"
                  >
                    {displayValue}
                  </span>
                </div>
                <input
                  id={`slider-${control.key}`}
                  type="range"
                  dir="ltr"
                  min={control.min}
                  max={control.max}
                  step={control.step}
                  value={value}
                  onChange={(e) => updateAdjustment(control.key, Number(e.target.value))}
                  className="hm-slider"
                />
              </div>
            );
          })}

          {isCustomAdjusted && (
            <div className="pt-2">
              <button
                type="button"
                onClick={resetAdjustments}
                aria-label="إعادة ضبط القيم الافتراضية للفلتر"
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-[var(--hm-gold-soft)] px-3 py-2 text-xs font-bold text-amber-700 transition active:scale-[0.98] dark:text-amber-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>إعادة ضبط القيم الافتراضية</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
