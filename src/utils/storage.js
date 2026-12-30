import { Preferences } from '@capacitor/preferences';

const STORAGE_PREFIX = 'hm4kpro:';

export const STORAGE_KEYS = {
  THEME: `${STORAGE_PREFIX}theme`,
  PRESET: `${STORAGE_PREFIX}preset`,
};

export async function getPreference(key, fallbackValue = null) {
  try {
    const { value } = await Preferences.get({ key });
    if (value !== null && value !== undefined) {
      return value;
    }
  } catch {
    // Fall back to localStorage when Capacitor bridge is unavailable.
  }

  try {
    const localValue = window.localStorage.getItem(key);
    if (localValue !== null) {
      return localValue;
    }
  } catch {
    // Storage access blocked in restricted webview contexts.
  }

  return fallbackValue;
}

export async function setPreference(key, value) {
  const stringValue = String(value);

  try {
    await Preferences.set({ key, value: stringValue });
    return;
  } catch {
    // Fall back to localStorage when Capacitor Preferences is unavailable.
  }

  try {
    window.localStorage.setItem(key, stringValue);
  } catch {
    // Ignore quota or privacy mode errors.
  }
}
