export interface RegexMatch {
  index: number;
  match: string;
  groups: string[];
  namedGroups?: Record<string, string>;
}

export function testRegex(pattern: string, flags: string, text: string, replacement?: string): {
  ok: boolean; error?: string; matches: RegexMatch[]; replaced?: string; durationMs: number;
} {
  const t0 = performance.now();
  if (!pattern) return { ok: false, error: '请输入正则表达式', matches: [], durationMs: 0 };
  try {
    const cleanFlags = Array.from(new Set(flags.split('').filter((f) => 'dgimsuvy'.includes(f)))).join('');
    const re = new RegExp(pattern, cleanFlags);
    const matches: RegexMatch[] = [];
    if (re.flags.includes('g')) {
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = re.exec(text)) !== null && guard < 10000) {
        matches.push({ index: m.index, match: m[0], groups: m.slice(1).map((g) => g ?? ''), namedGroups: m.groups });
        if (m[0] === '') re.lastIndex++;
        guard++;
      }
    } else {
      const m = re.exec(text);
      if (m) matches.push({ index: m.index, match: m[0], groups: m.slice(1).map((g) => g ?? ''), namedGroups: m.groups });
    }
    const replaced = replacement !== undefined ? text.replace(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'), replacement) : undefined;
    return { ok: true, matches, replaced, durationMs: performance.now() - t0 };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), matches: [], durationMs: performance.now() - t0 };
  }
}

export const REGEX_PRESETS = [
  { labelZh: '邮箱地址', labelEn: 'Email', pattern: '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}', flags: 'g' },
  { labelZh: '中国大陆手机号', labelEn: 'CN Mobile', pattern: '1[3-9]\\d{9}', flags: 'g' },
  { labelZh: 'IPv4 地址', labelEn: 'IPv4', pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\.){3}(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\b', flags: 'g' },
  { labelZh: 'HTTP(S) 链接', labelEn: 'URL', pattern: 'https?://[^\\s<>"\')]+', flags: 'gi' },
  { labelZh: '十六进制颜色', labelEn: 'Hex Color', pattern: '#(?:[0-9a-fA-F]{3}){1,2}\\b', flags: 'g' },
  { labelZh: '中文汉字', labelEn: 'Chinese Chars', pattern: '[\\u4e00-\\u9fa5]+', flags: 'g' },
];

// ─── Timestamp / Date helpers ───

export function parseTimestampInput(input: string, unit: 'auto' | 's' | 'ms' = 'auto'): Date | null {
  const s = input.trim();
  if (!s) return null;
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    let n = Number(s);
    if (!Number.isFinite(n)) return null;
    if (unit === 's' || (unit === 'auto' && Math.abs(n) < 1e11)) n *= 1000;
    const d = new Date(n);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  // Normalize "YYYY-MM-DD HH:mm:ss" for Safari compatibility
  const normalized = s.replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}(:\d{2})?)$/, '$1T$2');
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatInTimeZone(date: Date, timeZone: string): { datetime: string; full: string; tzOffset: string } {
  const fmt = new Intl.DateTimeFormat('zh-CN', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const datetime = `${get('year')}-${get('month')}-${get('day')} ${get('hour') === '24' ? '00' : get('hour')}:${get('minute')}:${get('second')}`;
  const shortFmt = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' });
  const tzPart = shortFmt.formatToParts(date).find((p) => p.type === 'timeZoneName')?.value || timeZone;
  return { datetime, full: `${datetime} (${tzPart})`, tzOffset: tzPart };
}

export const WORLD_TIMEZONES = [
  { zone: 'Asia/Shanghai', labelZh: '北京时间', labelEn: 'Beijing' },
  { zone: 'UTC', labelZh: 'UTC 标准时间', labelEn: 'UTC' },
  { zone: 'Asia/Tokyo', labelZh: '东京', labelEn: 'Tokyo' },
  { zone: 'Asia/Singapore', labelZh: '新加坡', labelEn: 'Singapore' },
  { zone: 'Asia/Dubai', labelZh: '迪拜', labelEn: 'Dubai' },
  { zone: 'Europe/London', labelZh: '伦敦', labelEn: 'London' },
  { zone: 'Europe/Paris', labelZh: '巴黎', labelEn: 'Paris' },
  { zone: 'Europe/Moscow', labelZh: '莫斯科', labelEn: 'Moscow' },
  { zone: 'America/New_York', labelZh: '纽约', labelEn: 'New York' },
  { zone: 'America/Los_Angeles', labelZh: '洛杉矶', labelEn: 'Los Angeles' },
  { zone: 'America/Sao_Paulo', labelZh: '圣保罗', labelEn: 'São Paulo' },
  { zone: 'Australia/Sydney', labelZh: '悉尼', labelEn: 'Sydney' },
];

// ─── Number Statistics ───

export function parseNumbers(text: string): { numbers: number[]; invalid: string[] } {
  const tokens = text.split(/[\s,，;；、|]+/).map((s) => s.trim()).filter(Boolean);
  const numbers: number[] = [];
  const invalid: string[] = [];
  for (const t of tokens) {
    if (/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(t)) {
      const n = Number(t);
      if (Number.isFinite(n)) numbers.push(n); else invalid.push(t);
    } else invalid.push(t);
  }
  return { numbers, invalid };
}

export function computeStatistics(nums: number[]) {
  const n = nums.length;
  if (!n) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const sum = nums.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const min = sorted[0], max = sorted[n - 1], range = max - min;
  const variancePop = nums.reduce((acc, x) => acc + (x - mean) ** 2, 0) / n;
  const varianceSample = n > 1 ? (nums.reduce((acc, x) => acc + (x - mean) ** 2, 0) / (n - 1)) : 0;
  const stdPop = Math.sqrt(variancePop);
  const stdSample = Math.sqrt(varianceSample);
  const quantile = (q: number) => {
    const pos = (n - 1) * q;
    const base = Math.floor(pos);
    const rest = pos - base;
    return sorted[base + 1] !== undefined ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
  };
  const q1 = quantile(0.25), q3 = quantile(0.75), iqr = q3 - q1;
  const geometricMean = nums.every((x) => x > 0) ? Math.exp(nums.reduce((a, x) => a + Math.log(x), 0) / n) : null;
  const harmonicMean = nums.every((x) => x !== 0) ? n / nums.reduce((a, x) => a + 1 / x, 0) : null;
  const rms = Math.sqrt(nums.reduce((a, x) => a + x * x, 0) / n);
  const freq = new Map<number, number>();
  for (const x of nums) freq.set(x, (freq.get(x) || 0) + 1);
  const maxFreq = Math.max(...freq.values());
  const modes = maxFreq > 1 ? Array.from(freq.entries()).filter(([, c]) => c === maxFreq).map(([x]) => x) : [];
  const skewness = stdPop ? nums.reduce((a, x) => a + ((x - mean) / stdPop) ** 3, 0) / n : 0;
  const kurtosis = stdPop ? nums.reduce((a, x) => a + ((x - mean) / stdPop) ** 4, 0) / n - 3 : 0;
  const outlierCount = nums.filter((x) => x < q1 - 1.5 * iqr || x > q3 + 1.5 * iqr).length;
  return {
    count: n, sum, mean, median, modes, min, max, range, q1, q3, iqr,
    variancePop, varianceSample, stdPop, stdSample, geometricMean, harmonicMean, rms,
    skewness, kurtosis, outlierCount,
  };
}

export function histogramBins(nums: number[], maxBins = 12): { label: string; count: number }[] {
  if (!nums.length) return [];
  const min = Math.min(...nums), max = Math.max(...nums);
  if (min === max) return [{ label: String(min), count: nums.length }];
  const binCount = Math.min(maxBins, Math.max(4, Math.ceil(Math.sqrt(nums.length))));
  const width = (max - min) / binCount;
  const bins = Array.from({ length: binCount }, (_, i) => ({
    label: `${Number((min + i * width).toPrecision(4))}~${Number((min + (i + 1) * width).toPrecision(4))}`,
    count: 0,
  }));
  for (const x of nums) {
    const idx = Math.min(binCount - 1, Math.floor((x - min) / width));
    bins[idx].count++;
  }
  return bins;
}

// ─── Random & Lottery (Crypto grade) ───

export function randomInt(min: number, max: number, count = 1, unique = false): number[] {
  min = Math.ceil(min); max = Math.floor(max);
  if (!Number.isFinite(min) || !Number.isFinite(max)) throw new Error('最小值和最大值必须是有效数字');
  if (min > max) throw new Error('最小值不能大于最大值');
  if (!Number.isInteger(count) || count < 1 || count > 10000) throw new Error('生成数量需在 1–10000 之间');
  if (unique && max - min + 1 < count) throw new Error(`范围太小（仅 ${max - min + 1} 个整数），无法生成 ${count} 个不重复数字`);
  const span = max - min + 1;
  const maxUint = 0x100000000;
  const limit = maxUint - (maxUint % span);
  const next = (): number => {
    const buf = new Uint32Array(1);
    let r: number;
    do { crypto.getRandomValues(buf); r = buf[0]; } while (r >= limit);
    return min + (r % span);
  };
  if (!unique) return Array.from({ length: count }, next);
  const pool = Array.from({ length: span }, (_, i) => min + i);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export function randomString(length: number, opts: { upper?: boolean; lower?: boolean; digits?: boolean; symbols?: boolean } = {}): string {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';
  const symbols = '!@#$%^&*()-_=+[]{}<>?';
  const pools: string[] = [];
  if (opts.upper !== false) pools.push(upper);
  if (opts.lower !== false) pools.push(lower);
  if (opts.digits !== false) pools.push(digits);
  if (opts.symbols) pools.push(symbols);
  if (!pools.length) throw new Error('请至少选择一种字符集');
  length = Math.min(1000, Math.max(1, Math.floor(length)));
  const alphabet = pools.join('');
  const result: string[] = [];
  // Guarantee at least one from each selected pool for first pools.length chars, then shuffle
  for (const p of pools) result.push(p[randomInt(0, p.length - 1)[0]]);
  while (result.length < length) result.push(alphabet[randomInt(0, alphabet.length - 1)[0]]);
  const arr = result.slice(0, length);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(0, i)[0];
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.join('');
}

export function randomColor(format: 'hex' | 'rgb' | 'hsl' = 'hex'): string {
  const r = randomInt(0, 255)[0], g = randomInt(0, 255)[0], b = randomInt(0, 255)[0];
  if (format === 'rgb') return `rgb(${r}, ${g}, ${b})`;
  if (format === 'hsl') {
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h /= 6;
    }
    return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
  }
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}

// ─── Color conversion helpers (bonus for color/HEX/RGB/HSL interactive field) ───

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  let s = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(s)) s = s.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
  return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) };
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}
