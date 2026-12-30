import { WebGLProcessor } from './webglProcessor';

export const IMAGE_EXPORT_SCALES = [
  { id: '1x', label: 'الأصلية (1x)', subtitle: 'نفس أبعاد الصورة' },
  { id: '2x', label: 'مضاعفة (2x HD)', subtitle: 'ضعف الدقة' },
  { id: '4k', label: 'فائقة (4K Ultra)', subtitle: 'حتى 3840px' },
];

export const IMAGE_EXPORT_FORMATS = [
  {
    id: 'jpeg',
    label: 'JPEG (جودة 95%)',
    mimeType: 'image/jpeg',
    ext: 'jpg',
    quality: 0.95,
  },
  {
    id: 'png',
    label: 'PNG (بدون ضغط)',
    mimeType: 'image/png',
    ext: 'png',
    quality: undefined,
  },
];

const MAX_SAFE_PIXELS = 16_777_216; // 4096 x 4096 mobile WebView memory ceiling

export function computeTargetDimensions(
  naturalWidth,
  naturalHeight,
  scaleId = '1x',
  maxTextureSize = 4096
) {
  const safeW = Math.max(1, Math.round(naturalWidth || 1));
  const safeH = Math.max(1, Math.round(naturalHeight || 1));
  const maxEdgeLimit = Math.min(4096, Math.max(1024, maxTextureSize || 4096));

  let targetW = safeW;
  let targetH = safeH;

  if (scaleId === '2x') {
    targetW = safeW * 2;
    targetH = safeH * 2;
  } else if (scaleId === '4k') {
    const longEdge = Math.max(safeW, safeH);
    const scaleTo4K = Math.max(1, 3840 / longEdge);
    targetW = Math.round(safeW * scaleTo4K);
    targetH = Math.round(safeH * scaleTo4K);
  }

  // Clamp to GPU max texture dimension while preserving exact aspect ratio
  const currentLong = Math.max(targetW, targetH);
  if (currentLong > maxEdgeLimit) {
    const ratio = maxEdgeLimit / currentLong;
    targetW = Math.max(1, Math.round(targetW * ratio));
    targetH = Math.max(1, Math.round(targetH * ratio));
  }

  // Clamp total pixel budget for mobile WebView stability
  const totalPixels = targetW * targetH;
  if (totalPixels > MAX_SAFE_PIXELS) {
    const ratio = Math.sqrt(MAX_SAFE_PIXELS / totalPixels);
    targetW = Math.max(1, Math.round(targetW * ratio));
    targetH = Math.max(1, Math.round(targetH * ratio));
  }

  return { width: targetW, height: targetH };
}

function buildOutputFileName(originalName, presetId, scaleId, ext) {
  const baseName = (originalName || 'photo')
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 32) || 'photo';
  return `HM4KPro_${baseName}_${presetId}_${scaleId}.${ext}`;
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('تعذّر إنشاء ملف الصورة المحسّنة'));
        }
      },
      mimeType,
      quality
    );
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

export async function exportEnhancedImage({
  imgElement,
  adjustments,
  scaleId = '1x',
  formatId = 'jpeg',
  presetId = 'capcut-4k-glow',
  originalName = 'photo',
  onSaveBlob,
}) {
  if (!imgElement || !imgElement.complete || !imgElement.naturalWidth) {
    throw new Error('لا توجد صورة صالحة للتصدير');
  }

  const format =
    IMAGE_EXPORT_FORMATS.find((item) => item.id === formatId) || IMAGE_EXPORT_FORMATS[0];

  const offscreenCanvas = document.createElement('canvas');
  let processor = null;

  try {
    processor = new WebGLProcessor(offscreenCanvas, { preserveDrawingBuffer: true });
    const maxTex = processor.getMaxTextureSize();
    const { width, height } = computeTargetDimensions(
      imgElement.naturalWidth,
      imgElement.naturalHeight,
      scaleId,
      maxTex
    );

    offscreenCanvas.width = width;
    offscreenCanvas.height = height;

    // split: 0 ensures 100% of the exported image receives the active enhancement
    processor.renderImage(imgElement, {
      ...adjustments,
      split: 0,
    });

    const blob = await canvasToBlob(offscreenCanvas, format.mimeType, format.quality);
    const fileName = buildOutputFileName(originalName, presetId, scaleId, format.ext);

    if (typeof onSaveBlob === 'function') {
      await onSaveBlob({ blob, fileName, width, height, mimeType: format.mimeType });
    } else {
      triggerBrowserDownload(blob, fileName);
    }

    return {
      blob,
      fileName,
      width,
      height,
      mimeType: format.mimeType,
      size: blob.size,
    };
  } finally {
    if (processor) {
      processor.dispose();
    }
    offscreenCanvas.width = 0;
    offscreenCanvas.height = 0;
  }
}
