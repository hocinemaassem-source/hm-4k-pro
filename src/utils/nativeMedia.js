import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

const EXPORT_FOLDER = 'HM4KPro';

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('تعذّر تحويل الملف للحفظ المحلي'));
        return;
      }
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('فشل قراءة بيانات الملف قبل الحفظ'));
    reader.readAsDataURL(blob);
  });
}

function triggerBrowserDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function saveExportedMedia({ blob, fileName }) {
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await Filesystem.checkPermissions();
      if (perm.publicStorage !== 'granted') {
        await Filesystem.requestPermissions();
      }
    } catch {
      // Scoped storage on Android 13+ allows Documents writes without legacy permission.
    }

    const base64Data = await blobToBase64(blob);
    const targetPath = `${EXPORT_FOLDER}/${fileName}`;
    const written = await Filesystem.writeFile({
      path: targetPath,
      data: base64Data,
      directory: Directory.Documents,
      recursive: true,
    });

    return {
      isNative: true,
      savedPath: `Documents/${targetPath}`,
      uri: written.uri,
    };
  }

  triggerBrowserDownload(blob, fileName);
  return {
    isNative: false,
    savedPath: fileName,
    uri: null,
  };
}

export async function shareExportedMedia({ uri, blob, fileName, mimeType, title = 'HM 4K Pro' }) {
  if (Capacitor.isNativePlatform() && uri) {
    await Share.share({
      title,
      text: fileName,
      url: uri,
      dialogTitle: 'مشاركة الملف المحسّن',
    });
    return { shared: true };
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && blob) {
    const file = new File([blob], fileName, { type: mimeType || blob.type });
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      await navigator.share({
        title,
        files: [file],
      });
      return { shared: true };
    }
  }

  return { shared: false };
}

export async function syncNativeStatusBar(theme) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const isDark = theme === 'dark';
    await StatusBar.setBackgroundColor({ color: isDark ? '#09090B' : '#FAF8F5' });
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
  } catch {
    // Ignore on platforms/devices where status bar styling is unavailable.
  }
}

export async function hideNativeSplash() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore if splash screen was already dismissed.
  }
}
