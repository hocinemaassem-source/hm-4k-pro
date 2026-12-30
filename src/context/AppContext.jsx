import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_PRESET_ID, PRESETS, getPresetById } from '../presets/presets';
import { STORAGE_KEYS, getPreference, setPreference } from '../utils/storage';
import { hideNativeSplash, syncNativeStatusBar } from '../utils/nativeMedia';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [theme, setThemeState] = useState('dark');
  const [activePresetId, setActivePresetId] = useState(DEFAULT_PRESET_ID);
  const [adjustments, setAdjustments] = useState(() => ({
    ...getPresetById(DEFAULT_PRESET_ID).values,
  }));
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, variant = 'success') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), message, variant });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2800);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  useEffect(() => {
    let active = true;

    async function hydratePreferences() {
      const [savedTheme, savedPreset] = await Promise.all([
        getPreference(STORAGE_KEYS.THEME, 'dark'),
        getPreference(STORAGE_KEYS.PRESET, DEFAULT_PRESET_ID),
      ]);

      if (!active) return;

      if (savedTheme === 'light' || savedTheme === 'dark') {
        setThemeState(savedTheme);
      }

      const validPreset = PRESETS.find((p) => p.id === savedPreset);
      if (validPreset) {
        setActivePresetId(validPreset.id);
        setAdjustments({ ...validPreset.values });
      }
      void hideNativeSplash();
    }

    hydratePreferences();
    return () => {
      active = false;
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', theme === 'dark' ? '#09090B' : '#FAF8F5');
    }

    void syncNativeStatusBar(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setThemeState(next);
    void setPreference(STORAGE_KEYS.THEME, next);
    showToast(next === 'dark' ? 'تم تفعيل الوضع الداكن الفاخر' : 'تم تفعيل الوضع النهاري');
  }, [showToast, theme]);

  const selectPreset = useCallback(
    (presetId, { silent = false } = {}) => {
      const preset = getPresetById(presetId);
      setActivePresetId(preset.id);
      setAdjustments({ ...preset.values });
      void setPreference(STORAGE_KEYS.PRESET, preset.id);
      if (!silent) {
        showToast(`تم تطبيق فلتر ${preset.name}`);
      }
    },
    [showToast]
  );

  const updateAdjustment = useCallback((key, value) => {
    setAdjustments((prev) => ({
      ...prev,
      [key]: Number(value),
    }));
  }, []);

  const resetAdjustments = useCallback(() => {
    const preset = getPresetById(activePresetId);
    setAdjustments({ ...preset.values });
    showToast(`تمت إعادة ضبط ${preset.name}`);
  }, [activePresetId, showToast]);

  const activePreset = useMemo(() => getPresetById(activePresetId), [activePresetId]);

  const isCustomAdjusted = useMemo(() => {
    return Object.keys(activePreset.values).some(
      (key) => adjustments[key] !== activePreset.values[key]
    );
  }, [activePreset, adjustments]);

  const value = useMemo(
    () => ({
      theme,
      toggleTheme,
      activePresetId,
      activePreset,
      adjustments,
      isCustomAdjusted,
      selectPreset,
      updateAdjustment,
      resetAdjustments,
      toast,
      showToast,
      dismissToast,
    }),
    [
      theme,
      toggleTheme,
      activePresetId,
      activePreset,
      adjustments,
      isCustomAdjusted,
      selectPreset,
      updateAdjustment,
      resetAdjustments,
      toast,
      showToast,
      dismissToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
