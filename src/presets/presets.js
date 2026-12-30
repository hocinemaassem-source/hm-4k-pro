export const DEFAULT_PRESET_ID = 'capcut-4k-glow';

export const PRESETS = [
  {
    id: 'capcut-4k-glow',
    name: 'CapCut 4K Glow',
    badge: '4K',
    subtitle: 'توهج ذهبي ناعم',
    values: {
      sharpen: 68,
      contrast: 24,
      vibrance: 32,
      horizontalGlow: 55,
      glowRange: 62,
    },
  },
  {
    id: 'tiktok-8k-sharp',
    name: 'TikTok 8K Sharp',
    badge: '8K',
    subtitle: 'حدة فائقة للريلز',
    values: {
      sharpen: 92,
      contrast: 34,
      vibrance: 28,
      horizontalGlow: 18,
      glowRange: 25,
    },
  },
  {
    id: 'cinema-clean',
    name: 'Cinema Clean',
    badge: 'PRO',
    subtitle: 'توازن سينمائي نقي',
    values: {
      sharpen: 42,
      contrast: 18,
      vibrance: 16,
      horizontalGlow: 30,
      glowRange: 48,
    },
  },
];

export const ADJUSTMENT_CONTROLS = [
  {
    key: 'sharpen',
    label: 'حدة التفاصيل',
    sublabel: 'Sharpen',
    min: 0,
    max: 100,
    step: 1,
    unit: '%',
  },
  {
    key: 'contrast',
    label: 'التباين',
    sublabel: 'Contrast',
    min: -50,
    max: 50,
    step: 1,
    unit: '',
  },
  {
    key: 'vibrance',
    label: 'حيوية الألوان',
    sublabel: 'Vibrance',
    min: -50,
    max: 50,
    step: 1,
    unit: '',
  },
  {
    key: 'horizontalGlow',
    label: 'توهج أفقي',
    sublabel: 'Horizontal Glow',
    min: 0,
    max: 100,
    step: 1,
    unit: '%',
  },
  {
    key: 'glowRange',
    label: 'مدى التوهج',
    sublabel: 'Glow Range',
    min: 0,
    max: 100,
    step: 1,
    unit: '%',
  },
];

export function getPresetById(id) {
  return PRESETS.find((preset) => preset.id === id) || PRESETS[0];
}
