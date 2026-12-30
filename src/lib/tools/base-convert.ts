const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

export interface BaseConversionResult {
  ok: boolean;
  error?: string;
  value?: string;
  approximate?: boolean;
}

export interface MultiBaseResult {
  ok: boolean;
  error?: string;
  bin?: string;
  oct?: string;
  dec?: string;
  hex?: string;
  custom?: string;
}

function checkBase(base: number): boolean {
  return Number.isInteger(base) && base >= 2 && base <= 36;
}

/** Parse a radix string (integer or fraction, optional sign, 0x/0b/0o prefixes) into exact numerator/denominator. */
export function parseRadixFraction(input: string, base: number): { num: bigint; den: bigint; negative: boolean } | { error: string } {
  if (!checkBase(base)) return { error: `进制必须在 2–36 之间（当前：${base}）` };
  let s = input.trim().replace(/[\s_']/g, '');
  if (!s) return { error: '请输入要转换的数字' };

  let negative = false;
  if (s.startsWith('-')) { negative = true; s = s.slice(1); }
  else if (s.startsWith('+')) { s = s.slice(1); }
  if (!s) return { error: '符号后缺少数字' };

  // Handle scientific notation like 1.5e10 in decimal only (to avoid ambiguity with hex digits e/E)
  if (base === 10 && /[eE]/.test(s)) {
    const m = s.match(/^(\d+(?:\.\d*)?|\.\d+)[eE]([+-]?\d+)$/);
    if (!m) return { error: `无效的科学计数法数字：${input}` };
    const exp = Number(m[2]);
    if (!Number.isSafeInteger(exp) || Math.abs(exp) > 100000) return { error: '指数超出支持范围（±100000）' };
    const mant = m[1];
    const dot = mant.indexOf('.');
    const digits = dot === -1 ? mant : mant.slice(0, dot) + mant.slice(dot + 1);
    const fracLen = dot === -1 ? 0 : mant.length - dot - 1;
    const scale = exp - fracLen;
    let num = BigInt(digits || '0');
    let den = 1n;
    if (scale >= 0) num *= 10n ** BigInt(scale);
    else den = 10n ** BigInt(-scale);
    return { num: negative ? -num : num, den, negative };
  }

  // Strip matching base prefixes (only at start, before decimal point)
  const lower = s.toLowerCase();
  if ((base === 16 && lower.startsWith('0x')) || (base === 2 && lower.startsWith('0b')) || (base === 8 && lower.startsWith('0o'))) {
    s = s.slice(2);
  }

  const parts = s.split('.');
  if (parts.length > 2) return { error: '数字中最多只能有一个小数点' };
  const intPart = parts[0] || '';
  const fracPart = parts[1] || '';
  if (!intPart && !fracPart) return { error: '缺少有效数字' };

  const b = BigInt(base);
  let intVal = 0n;
  for (const ch of intPart) {
    const idx = DIGITS.indexOf(ch.toLowerCase());
    if (idx < 0 || idx >= base) return { error: `数字「${ch}」不属于 ${base} 进制` };
    intVal = intVal * b + BigInt(idx);
  }
  let fracVal = 0n;
  let den = 1n;
  for (const ch of fracPart) {
    const idx = DIGITS.indexOf(ch.toLowerCase());
    if (idx < 0 || idx >= base) return { error: `小数位「${ch}」不属于 ${base} 进制` };
    fracVal = fracVal * b + BigInt(idx);
    den *= b;
  }
  let num = intVal * den + fracVal;
  if (negative) num = -num;
  return { num, den, negative };
}

function bigintToBaseAbs(n: bigint, base: number): string {
  if (n === 0n) return '0';
  const b = BigInt(base);
  const neg = n < 0n;
  let x = neg ? -n : n;
  const out: string[] = [];
  while (x > 0n) {
    out.push(DIGITS[Number(x % b)]);
    x /= b;
  }
  if (neg) out.push('-');
  return out.reverse().join('');
}

export function formatBigInt(value: string | bigint, base = 10, group = false): string {
  const clean = String(value).trim().replace(/_/g, '').replace(/[…\.]+$/, '');
  let n: bigint;
  try {
    if (typeof value === 'bigint') n = value;
    else {
      // Parse integer part in `base` radix to avoid BigInt base-10 mismatch
      const neg = clean.startsWith('-');
      const body = neg ? clean.slice(1) : clean.replace(/^\+/, '');
      const prefixless = (base === 16 && body.toLowerCase().startsWith('0x')) || (base === 2 && body.toLowerCase().startsWith('0b')) || (base === 8 && body.toLowerCase().startsWith('0o')) ? body.slice(2) : body;
      if (!prefixless) return '';
      n = 0n;
      const b = BigInt(base);
      for (const ch of prefixless) {
        const d = DIGITS.indexOf(ch.toLowerCase());
        if (d < 0 || d >= base) throw new Error('bad digit');
        n = n * b + BigInt(d);
      }
      if (neg) n = -n;
    }
  } catch {
    return String(value);
  }
  const raw = bigintToBaseAbs(n, base);
  if (!group) return raw;
  const neg = raw.startsWith('-');
  const body = neg ? raw.slice(1) : raw;
  const size = base === 16 || base === 2 ? 4 : base === 8 ? 3 : 3;
  const grouped = body.replace(new RegExp(`(.)(?=(?:.{${size}})+$)`, 'g'), '$1_');
  return (neg ? '-' : '') + grouped;
}

/** Convert a number in fromBase to toBase. Fractions convert exactly when terminating, else up to maxDigits places. */
export function convertBase(input: string, fromBase: number, toBase: number, maxDigits = 64): BaseConversionResult {
  if (!checkBase(fromBase) || !checkBase(toBase)) {
    return { ok: false, error: '进制必须在 2–36 之间' };
  }
  const parsed = parseRadixFraction(input, fromBase);
  if ('error' in parsed) return { ok: false, error: parsed.error };
  let { num, den } = parsed;

  // Reduce fraction for cleaner remainder loop
  const gcdBig = (a: bigint, b: bigint): bigint => (b === 0n ? a : gcdBig(b, a % b));
  const g = gcdBig(num < 0n ? -num : num, den);
  num /= g; den /= g;

  const neg = num < 0n;
  const absNum = neg ? -num : num;
  let intPart = absNum / den;
  let rem = absNum % den;

  const intStr = bigintToBaseAbs(intPart, toBase);
  if (rem === 0n) return { ok: true, value: (neg && intPart !== 0n ? '-' : '') + intStr };

  const b = BigInt(toBase);
  const fracChars: string[] = [];
  let approximate = false;
  for (let i = 0; i < maxDigits && rem !== 0n; i++) {
    rem *= b;
    const d = rem / den;
    fracChars.push(DIGITS[Number(d)]);
    rem %= den;
  }
  if (rem !== 0n) approximate = true;

  const sign = neg ? '-' : '';
  const val = `${sign}${intStr}.${fracChars.join('')}`;
  return { ok: true, value: approximate ? val + '…' : val, approximate };
}

export function convertToAllBases(input: string, fromBase: number, customBase = 36): MultiBaseResult {
  const bin = convertBase(input, fromBase, 2);
  if (!bin.ok) return { ok: false, error: bin.error };
  const oct = convertBase(input, fromBase, 8);
  const dec = convertBase(input, fromBase, 10);
  const hex = convertBase(input, fromBase, 16);
  const custom = convertBase(input, fromBase, customBase);
  return { ok: true, bin: bin.value, oct: oct.value, dec: dec.value, hex: hex.value, custom: custom.value };
}

/** IEEE-754 binary64 bit representation (useful for float bit inspection). */
export function floatToHexBits(num: number): { bits64: string; bits32: string } {
  const buf = new ArrayBuffer(8);
  const dv = new DataView(buf);
  dv.setFloat64(0, num);
  const hi = dv.getUint32(0).toString(16).padStart(8, '0');
  const lo = dv.getUint32(4).toString(16).padStart(8, '0');
  dv.setFloat32(0, num);
  const f32 = dv.getUint32(0).toString(16).padStart(8, '0');
  return { bits64: (hi + lo).toUpperCase(), bits32: f32.toUpperCase() };
}
