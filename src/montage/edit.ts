/**
 * Montage editing model shared by the editor preview (React Native `filter` style)
 * and the native export (Media3 effects on Android). Keep both mappings in this file.
 */

export type Adjustments = {
  /** -100..100 */
  brightness: number;
  contrast: number;
  saturation: number;
  /** -100 (cool/blue) .. 100 (warm/orange) */
  warmth: number;
};

export type FilterPreset = {
  id: string;
  name: string;
  grayscale?: boolean;
  adjust: Adjustments;
};

const zero: Adjustments = { brightness: 0, contrast: 0, saturation: 0, warmth: 0 };

export const FILTERS: FilterPreset[] = [
  { id: 'original', name: 'Original', adjust: zero },
  { id: 'vivid', name: 'Vivid', adjust: { brightness: 4, contrast: 25, saturation: 45, warmth: 5 } },
  { id: 'golden', name: 'Golden', adjust: { brightness: 6, contrast: 10, saturation: 15, warmth: 60 } },
  { id: 'coastal', name: 'Coastal', adjust: { brightness: 6, contrast: 8, saturation: 10, warmth: -55 } },
  { id: 'film', name: 'Film', adjust: { brightness: 4, contrast: -18, saturation: -25, warmth: 30 } },
  { id: 'matte', name: 'Matte', adjust: { brightness: 12, contrast: -35, saturation: -10, warmth: 0 } },
  { id: 'dream', name: 'Dream', adjust: { brightness: 14, contrast: -20, saturation: 20, warmth: 25 } },
  { id: 'mono', name: 'Mono', grayscale: true, adjust: { brightness: 0, contrast: 10, saturation: 0, warmth: 0 } },
  { id: 'noir', name: 'Noir', grayscale: true, adjust: { brightness: -6, contrast: 55, saturation: 0, warmth: 0 } },
];

export type TextOptions = {
  title: string;
  showTitle: boolean;
  showDate: boolean;
  showCaptions: boolean;
};

export type MusicId = 'none' | 'chill' | 'upbeat' | 'dreamy';

export const MUSIC: { id: MusicId; name: string; mood: string }[] = [
  { id: 'none', name: 'No music', mood: 'Silent' },
  { id: 'chill', name: 'Sunday Drift', mood: 'Chill · 82 BPM' },
  { id: 'upbeat', name: 'Bright Side', mood: 'Upbeat · 120 BPM' },
  { id: 'dreamy', name: 'Slow Glow', mood: 'Dreamy · 68 BPM' },
];

export type ClipOrder = 'oldest' | 'newest' | 'shuffle';
export type MoodFilter = 'all' | 'good';

export function combine(preset: FilterPreset, user: Adjustments): Adjustments {
  const c = (n: number) => Math.max(-100, Math.min(100, n));
  return {
    brightness: c(preset.adjust.brightness + user.brightness),
    contrast: c(preset.adjust.contrast + user.contrast),
    saturation: c(preset.adjust.saturation + user.saturation),
    warmth: c(preset.adjust.warmth + user.warmth),
  };
}

/** Values passed to the native exporter (Media3 ranges). */
export function toNativeFilter(preset: FilterPreset, user: Adjustments) {
  const a = combine(preset, user);
  return {
    grayscale: !!preset.grayscale,
    brightness: (a.brightness / 100) * 0.35, // Media3 Brightness: -1..1 offset
    contrast: (a.contrast / 100) * 0.4, // Media3 Contrast: -1..1
    saturation: preset.grayscale ? 0 : a.saturation, // Media3 HslAdjustment: -100..100
    warmth: (a.warmth / 100) * 0.16, // RGB channel scale offset
  };
}

/** CSS-style filter string for the live preview (React Native `filter` style). */
export function toPreviewFilter(preset: FilterPreset, user: Adjustments): string {
  const n = toNativeFilter(preset, user);
  const contrast = (1 + n.contrast) / (1 - n.contrast);
  const parts = [
    n.grayscale ? 'grayscale(1)' : `saturate(${(1 + n.saturation / 100).toFixed(2)})`,
    `contrast(${contrast.toFixed(2)})`,
    `brightness(${(1 + n.brightness).toFixed(2)})`,
  ];
  return parts.join(' ');
}

/** Warm/cool tint drawn over the preview to approximate the warmth channel shift. */
export function previewTint(preset: FilterPreset, user: Adjustments): { color: string; opacity: number } | null {
  if (preset.grayscale) return null;
  const w = combine(preset, user).warmth;
  if (Math.abs(w) < 2) return null;
  return { color: w > 0 ? '#FF9A3C' : '#3C9DFF', opacity: (Math.abs(w) / 100) * 0.22 };
}

export function formatStamp(date: string) {
  const [y, m, d] = date.split('-');
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return `${months[Number(m) - 1]} ${Number(d)} ${y}`;
}
