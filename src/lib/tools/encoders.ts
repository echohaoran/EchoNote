const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });

function bytesToBinaryString(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let out = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return out;
}

function binaryStringToBytes(str: string): Uint8Array {
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i) & 0xff;
  return bytes;
}

export function base64Encode(input: string, urlSafe = false): string {
  let b64 = btoa(bytesToBinaryString(enc.encode(input)));
  if (urlSafe) b64 = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return b64;
}

export function base64Decode(input: string): string {
  let s = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!s) return '';
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new Error('包含非 Base64 字符，请检查输入');
  while (s.length % 4 !== 0) s += '=';
  if (s.length % 4 !== 0) throw new Error('Base64 长度不合法');
  const bytes = binaryStringToBytes(atob(s));
  try {
    return dec.decode(bytes);
  } catch {
    throw new Error('解码出的字节不是合法的 UTF-8 文本（可能是二进制文件内容）');
  }
}

export function looksLikeBase64(input: string): boolean {
  const s = input.trim().replace(/\s+/g, '');
  if (!s || s.length % 4 === 1) return false;
  return /^[A-Za-z0-9+/_-]+={0,2}$/.test(s) && /[+/=_-]|[A-Z]/.test(s);
}

export function stringToHex(input: string, separator = ''): string {
  return Array.from(enc.encode(input), (b) => b.toString(16).padStart(2, '0')).join(separator);
}

export function hexToString(hexInput: string): string {
  const cleaned = hexInput.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '');
  if (!cleaned) return '';
  if (cleaned.length % 2 !== 0) throw new Error('十六进制字符串长度必须为偶数');
  const bytes = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  try {
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    throw new Error('Hex 字节无法解析为有效 UTF-8 文本');
  }
}

export type UrlMode = 'component' | 'full' | 'form';

export function urlEncode(text: string, mode: UrlMode = 'component'): string {
  if (mode === 'full') return encodeURI(text);
  if (mode === 'form') return encodeURIComponent(text).replace(/%20/g, '+');
  return encodeURIComponent(text);
}

export function urlDecode(text: string, mode: UrlMode = 'component'): string {
  if (mode === 'form') text = text.replace(/\+/g, ' ');
  try {
    return decodeURIComponent(text);
  } catch {
    throw new Error('解码失败：包含不完整的 % 转义序列（请检查输入是否为合法 URL 编码）');
  }
}

export function parseQueryString(input: string): { key: string; value: string }[] {
  let s = input.trim();
  const qIdx = s.indexOf('?');
  if (qIdx >= 0) s = s.slice(qIdx + 1);
  s = s.replace(/^#/, '');
  if (s.includes('#')) s = s.split('#')[0];
  if (!s) return [];
  const urlParams = new URLSearchParams(s);
  return Array.from(urlParams.entries()).map(([key, value]) => ({ key, value }));
}

export function unicodeEscape(input: string, format: 'es6' | 'js' | 'html' | 'css' = 'es6'): string {
  let out = '';
  for (const ch of input) {
    const code = ch.codePointAt(0)!;
    if (code < 128) {
      out += ch === '\n' ? '\\n' : ch === '\r' ? '\\r' : ch === '\t' ? '\\t' : ch;
    } else if (format === 'html') {
      out += `&#x${code.toString(16).toUpperCase()};`;
    } else if (format === 'css') {
      out += `\\${code.toString(16).toUpperCase()} `;
    } else if (code > 0xffff) {
      if (format === 'es6') {
        out += `\\u{${code.toString(16).toUpperCase()}}`;
      } else {
        const pair = ch;
        out += `\\u${pair.charCodeAt(0).toString(16).padStart(4, '0').toUpperCase()}\\u${pair.charCodeAt(1).toString(16).padStart(4, '0').toUpperCase()}`;
      }
    } else {
      out += `\\u${code.toString(16).padStart(4, '0').toUpperCase()}`;
    }
  }
  return out;
}

export function unicodeUnescape(input: string): string {
  return input
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, h: string) => {
      const c = parseInt(h, 16);
      if (c > 0x10ffff) throw new Error(`非法 Unicode 码点：${h}`);
      return String.fromCodePoint(c);
    })
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)));
}
