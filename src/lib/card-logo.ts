/**
 * EchoNote deterministic geometric card logo generator.
 * Pure functions, zero external dependencies, zero raw input interpolation.
 */
export type CardLogoType = 'bot' | 'mcp' | 'tool' | 'prompt' | 'skill';

interface Palette {
  bg: string;
  fg: string;
  sub: string;
}

const ACCENTS = ['#f3ff00', '#facc15', '#fde047', '#eab308'] as const;

const PALETTES: readonly Palette[] = [
  { bg: '#111113', fg: '#fafafa', sub: '#3f3f46' },
  { bg: '#f4f4f5', fg: '#111113', sub: '#a1a1aa' },
  { bg: '#18181b', fg: '#facc15', sub: '#52525b' },
  { bg: '#fafaf9', fg: '#18181b', sub: '#d4d4d8' },
  { bg: '#09090b', fg: '#e4e4e7', sub: '#27272a' },
  { bg: '#e4e4e7', fg: '#09090b', sub: '#71717a' },
];

const TYPE_INDEX: Record<CardLogoType, number> = { bot: 0, mcp: 1, tool: 2, prompt: 3, skill: 4 };

function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeType(type?: string): CardLogoType {
  return type === 'bot' || type === 'mcp' || type === 'tool' || type === 'prompt' || type === 'skill' ? type : 'tool';
}

/**
 * Generates a 48x48 self-contained geometric SVG string.
 * Never embeds the seed string into markup, so XSS is impossible by construction.
 */
export function generateCardLogoSvg(seed: string, type: CardLogoType = 'tool'): string {
  const safeType = normalizeType(type);
  const seedStr = String(seed || 'echonote-default').slice(0, 128);
  const h1 = fnv1a(`${safeType}:${seedStr}`);
  const h2 = fnv1a(`${seedStr}#${safeType}:salt`);
  const rand = mulberry32((h1 ^ Math.imul(h2, 0x9e3779b1)) >>> 0);

  const pal = PALETTES[(h1 + TYPE_INDEX[safeType]) % PALETTES.length];
  const variant = (h2 >>> 3) % 4;
  const accent = ACCENTS[(h2 >>> 11) % ACCENTS.length];
  const uid = (h2 >>> 0).toString(36);

  const parts: string[] = [];
  parts.push(`<rect width="48" height="48" rx="10" fill="${pal.bg}"/>`);

  if (variant === 0) {
    // 5x5 horizontally mirrored modular matrix badge
    const cell = 5.2;
    const gap = 1.6;
    const step = cell + gap;
    const start = (48 - (5 * step - gap)) / 2;
    const grid: number[][] = [];
    for (let r = 0; r < 5; r++) {
      const row: number[] = [];
      for (let c = 0; c < 3; c++) row.push(rand() > 0.42 ? 1 : 0);
      row.push(row[1], row[0]);
      grid.push(row);
    }
    grid[2][2] = 1;
    const accentR = Math.floor(rand() * 5);
    const accentC = rand() > 0.5 ? 2 : Math.floor(rand() * 2) * 4;
    const accentFill = accentC === 2 ? accent : accent;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const x = (start + c * step).toFixed(2);
        const y = (start + r * step).toFixed(2);
        if (r === accentR && (c === accentC || c === 4 - accentC)) {
          parts.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${accentFill}"/>`);
        } else if (grid[r][c]) {
          const cross = r === 2 || c === 2;
          const fill = cross && rand() > 0.86 ? pal.sub : pal.fg;
          parts.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${fill}"/>`);
        }
      }
    }
  } else if (variant === 1) {
    // Bauhaus quarter-circles & blocks
    const rot = Math.floor(rand() * 4) * 90;
    parts.push(`<g transform="rotate(${rot} 24 24)">`);
    parts.push(`<path d="M8 8H23V23H8Z" fill="${pal.fg}"/>`);
    parts.push(`<path d="M25 8A15 15 0 0 1 40 23H25Z" fill="${accent}"/>`);
    parts.push(`<path d="M25 25H40V40H25Z" fill="${pal.sub}"/>`);
    if (rand() > 0.4) parts.push(`<circle cx="15.5" cy="32.5" r="6.5" fill="${pal.fg}"/>`);
    else parts.push(`<path d="M8 40L23 25V40Z" fill="${pal.fg}"/>`);
    parts.push('</g>');
  } else if (variant === 2) {
    // Layered geometric plates
    if (rand() > 0.5) {
      parts.push(`<path d="M10 16L24 8L38 16L24 24Z" fill="${pal.sub}"/>`);
      parts.push(`<path d="M10 24L24 16L38 24L24 32Z" fill="${pal.fg}"/>`);
      parts.push(`<path d="M10 32L24 24L38 32L24 40Z" fill="${accent}"/>`);
    } else {
      const r = rand() > 0.5 ? 4 : 0;
      parts.push(`<rect x="9" y="9" width="22" height="22" rx="${r}" fill="${pal.sub}" transform="rotate(12 20 20)"/>`);
      parts.push(`<rect x="13" y="13" width="22" height="22" rx="${r}" fill="${pal.fg}"/>`);
      parts.push(`<rect x="25" y="25" width="14" height="14" fill="${accent}"/>`);
    }
  } else {
    // Symmetric ring / signal emblem
    const style = Math.floor(rand() * 3);
    if (style === 0) {
      parts.push(`<circle cx="24" cy="24" r="15" fill="none" stroke="${pal.fg}" stroke-width="6"/>`);
      parts.push(`<circle cx="24" cy="24" r="5" fill="${accent}"/>`);
      parts.push(`<rect x="21" y="6" width="6" height="10" fill="${accent}"/>`);
    } else if (style === 1) {
      parts.push(`<path d="M24 8L40 36H8Z" fill="none" stroke="${pal.fg}" stroke-width="5" stroke-linejoin="miter"/>`);
      parts.push(`<rect x="20" y="24" width="8" height="8" fill="${accent}"/>`);
    } else {
      const bars = [10, 17, 24, 31, 38];
      for (const x of bars) {
        const bh = 10 + Math.floor(rand() * 22);
        const y = (48 - bh) / 2;
        const fill = x === 24 ? accent : pal.fg;
        parts.push(`<rect x="${x - 2.5}" y="${y.toFixed(1)}" width="5" height="${bh}" fill="${fill}"/>`);
      }
    }
  }

  // Subtle category signature dots (top-right)
  const dotCount = (TYPE_INDEX[safeType] % 3) + 1;
  for (let i = 0; i < dotCount; i++) {
    parts.push(`<rect x="${35.5 + i * 3}" y="4" width="2" height="2" fill="${accent}"/>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false" data-logo-id="${uid}">${parts.join('')}</svg>`;
}

export function randomIconSeed(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  const cryptoObj = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const buf = new Uint8Array(10);
    cryptoObj.getRandomValues(buf);
    for (const b of buf) out += alphabet[b % alphabet.length];
  } else {
    for (let i = 0; i < 10; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `icn-${out}`;
}

export function resolveItemIconSeed(item: { icon_seed?: string | null; slug?: string; title?: string }): string {
  return (item.icon_seed && String(item.icon_seed).trim()) || item.slug || item.title || 'echonote';
}

export const SOURCE_ICON_PATHS: Record<'skills.sh' | 'clawhub' | 'original', string> = {
  'skills.sh': '/icons/sources/skills-sh.png',
  clawhub: '/icons/sources/clawhub.png',
  original: '/brand/favicon-meowai.svg',
};

export function sourceIconHtml(origin: 'skills.sh' | 'clawhub' | 'original', className = 'sk-source-icon'): string {
  const src = SOURCE_ICON_PATHS[origin] || SOURCE_ICON_PATHS.original;
  const alt = origin === 'original' ? 'EchoNote' : origin === 'skills.sh' ? 'skills.sh' : 'ClawHub';
  return `<img class="${className}" src="${src}" alt="${alt}" width="22" height="22" loading="lazy" decoding="async" />`;
}
