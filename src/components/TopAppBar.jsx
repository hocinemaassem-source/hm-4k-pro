import { FolderUp, Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function TopAppBar({ hasMedia, onPickMedia }) {
  const { theme, toggleTheme } = useApp();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--hm-border)] bg-[var(--hm-bg)]/90 backdrop-blur-md safe-top-pad">
      <div className="mx-auto flex h-14 max-w-md items-center justify-between px-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-amber-500/40 bg-[#09090B] shadow-sm shadow-amber-500/15">
            <img
              src="./logo.png"
              alt="شعار HM 4K Pro"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <h1
              dir="ltr"
              className="truncate text-base font-bold tracking-tight text-[var(--hm-text)]"
            >
              HM 4K Pro
            </h1>
            <p className="truncate text-[11px] font-medium text-amber-600 dark:text-amber-400">
              محسّن الفيديو والصور الاحترافي
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {hasMedia && (
            <button
              type="button"
              onClick={onPickMedia}
              aria-label="اختيار فيديو أو صورة أخرى"
              title="اختيار فيديو أو صورة أخرى"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--hm-border)] bg-[var(--hm-surface)] text-[var(--hm-text)] transition active:scale-95 hover:border-amber-500/50"
            >
              <FolderUp className="h-5 w-5 text-amber-500" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الداكن'}
            title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الداكن'}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--hm-border)] bg-[var(--hm-surface)] text-[var(--hm-text)] transition active:scale-95 hover:border-amber-500/50"
          >
            {theme === 'dark' ? (
              <Sun className="h-5 w-5 text-amber-400" />
            ) : (
              <Moon className="h-5 w-5 text-amber-600" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
