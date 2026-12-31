export type PromptLayoutMode = 'landscape' | 'square' | 'portrait';

export interface StandardAspect {
  label: string;
  w: number;
  h: number;
  ratio: number;
  layout: PromptLayoutMode;
}

export const STANDARD_ASPECTS: StandardAspect[] = [
  { label: '5:4', w: 5, h: 4, ratio: 5 / 4, layout: 'landscape' },
  { label: '21:16', w: 21, h: 16, ratio: 21 / 16, layout: 'landscape' },
  { label: '3:2', w: 3, h: 2, ratio: 3 / 2, layout: 'landscape' },
  { label: '16:10', w: 16, h: 10, ratio: 16 / 10, layout: 'landscape' },
  { label: '16:9', w: 16, h: 9, ratio: 16 / 9, layout: 'landscape' },
  { label: '21:9', w: 21, h: 9, ratio: 21 / 9, layout: 'landscape' },
  { label: '1:1', w: 1, h: 1, ratio: 1, layout: 'square' },
  { label: '4:5', w: 4, h: 5, ratio: 4 / 5, layout: 'portrait' },
  { label: '16:21', w: 16, h: 21, ratio: 16 / 21, layout: 'portrait' },
  { label: '2:3', w: 2, h: 3, ratio: 2 / 3, layout: 'portrait' },
  { label: '10:16', w: 10, h: 16, ratio: 10 / 16, layout: 'portrait' },
  { label: '9:16', w: 9, h: 16, ratio: 9 / 16, layout: 'portrait' },
  { label: '9:21', w: 9, h: 21, ratio: 9 / 21, layout: 'portrait' },
];

const ASPECT_MAP: Record<string, StandardAspect> = Object.fromEntries(
  STANDARD_ASPECTS.map((a) => [a.label, a]),
);

export function parseAspectValue(aspect?: string | null): number | null {
  if (!aspect) return null;
  const s = String(aspect).trim();
  const m = s.match(/^(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)$/);
  if (m) {
    const w = Number(m[1]);
    const h = Number(m[2]);
    if (w > 0 && h > 0) return w / h;
    return null;
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function normalizeAspectLabel(aspect?: string | null): string | null {
  const ratio = parseAspectValue(aspect);
  if (ratio == null) return null;
  const canonical = STANDARD_ASPECTS.find(
    (a) => Math.abs(a.ratio - ratio) / a.ratio < 0.005,
  );
  return canonical ? canonical.label : null;
}

export function classifyAspectRatio(ratio?: number | null): PromptLayoutMode {
  if (ratio == null || !Number.isFinite(ratio) || ratio <= 0) return 'landscape';
  if (ratio >= 1.15) return 'landscape';
  if (ratio <= 0.87) return 'portrait';
  return 'square';
}

export function classifyAspect(aspect?: string | null): PromptLayoutMode {
  const canonical = normalizeAspectLabel(aspect);
  if (canonical) return ASPECT_MAP[canonical].layout;
  return classifyAspectRatio(parseAspectValue(aspect));
}

export function layoutFromDimensions(width?: number, height?: number, fallback?: string | null): PromptLayoutMode {
  if (width && height && width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height)) {
    return classifyAspectRatio(width / height);
  }
  return classifyAspect(fallback);
}

export function portraitTier(aspect?: string | null, ratio?: number | null): 'normal' | 'tall' {
  const r = ratio && ratio > 0 ? ratio : parseAspectValue(aspect);
  if (r != null && r > 0 && r <= 0.63) return 'tall';
  return 'normal';
}

export function aspectRatioValueForCss(aspect?: string | null, fallbackRatio = 16 / 9): string {
  const r = parseAspectValue(aspect);
  const use = r && r > 0 ? r : fallbackRatio;
  const canonical = normalizeAspectLabel(aspect);
  if (canonical && ASPECT_MAP[canonical]) {
    return `${ASPECT_MAP[canonical].w} / ${ASPECT_MAP[canonical].h}`;
  }
  return String(use.toFixed(5));
}

export function detectNearestAspectLabel(width?: number, height?: number): string {
  if (!width || !height || width <= 0 || height <= 0 || !Number.isFinite(width) || !Number.isFinite(height)) {
    return '';
  }
  const ratio = width / height;
  let best: StandardAspect | null = null;
  let bestErr = Infinity;
  for (const a of STANDARD_ASPECTS) {
    const err = Math.abs(a.ratio - ratio) / a.ratio;
    if (err < bestErr) { bestErr = err; best = a; }
  }
  if (best && bestErr <= 0.08) return best.label;
  const wInt = Math.round(width);
  const hInt = Math.round(height);
  const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
  const g = gcd(wInt, hInt);
  if (g > 0 && wInt / g <= 64 && hInt / g <= 64) return `${wInt / g}:${hInt / g}`;
  return ratio.toFixed(2);
}
