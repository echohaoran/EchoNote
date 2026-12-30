import { md5, sha1, ripemd160 } from '@noble/hashes/legacy.js';
import { sha256, sha224, sha512, sha384 } from '@noble/hashes/sha2.js';
import { sha3_256 } from '@noble/hashes/sha3.js';
import { hmac } from '@noble/hashes/hmac.js';
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { utf8ToBytes, bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

export type HashAlg =
  | 'md5' | 'sha1' | 'sha224' | 'sha256' | 'sha384' | 'sha512' | 'sha3'
  | 'ripemd160' | 'hmac-md5' | 'hmac-sha1' | 'hmac-sha256' | 'hmac-sha512' | 'pbkdf2';

export const HASH_ALGORITHMS: { value: HashAlg; label: string; needsKey?: boolean; descZh: string; descEn: string }[] = [
  { value: 'md5', label: 'MD5', descZh: '128 位摘要，仅用于校验非安全场景', descEn: '128-bit digest (non-cryptographic integrity only)' },
  { value: 'sha1', label: 'SHA-1', descZh: '160 位摘要，已不推荐安全签名', descEn: '160-bit digest (legacy, avoid for security)' },
  { value: 'sha256', label: 'SHA-256', descZh: '256 位安全散列，广泛应用', descEn: '256-bit secure hash, widely used' },
  { value: 'sha512', label: 'SHA-512', descZh: '512 位安全散列', descEn: '512-bit secure hash' },
  { value: 'sha224', label: 'SHA-224', descZh: 'SHA-256 的 224 位截断版本', descEn: '224-bit truncated SHA-256' },
  { value: 'sha384', label: 'SHA-384', descZh: 'SHA-512 的 384 位截断版本', descEn: '384-bit truncated SHA-512' },
  { value: 'sha3', label: 'SHA3-256', descZh: '基于 Keccak 的新一代散列算法', descEn: 'Next-gen hash based on Keccak' },
  { value: 'ripemd160', label: 'RIPEMD-160', descZh: '160 位 RIPEMD 摘要', descEn: '160-bit RIPEMD message digest' },
  { value: 'hmac-md5', label: 'HMAC-MD5', needsKey: true, descZh: '基于 MD5 的消息认证码', descEn: 'HMAC based on MD5' },
  { value: 'hmac-sha1', label: 'HMAC-SHA1', needsKey: true, descZh: '基于 SHA-1 的消息认证码', descEn: 'HMAC based on SHA-1' },
  { value: 'hmac-sha256', label: 'HMAC-SHA256', needsKey: true, descZh: '常用 API 签名校验算法', descEn: 'Common API signing algorithm' },
  { value: 'hmac-sha512', label: 'HMAC-SHA512', needsKey: true, descZh: '高强度消息认证码', descEn: 'Strong message authentication code' },
  { value: 'pbkdf2', label: 'PBKDF2-SHA256', needsKey: true, descZh: '密码派生函数（密钥作密码，盐作 salt）', descEn: 'Key derivation (key field = password, salt field = salt)' },
];

export function computeHash(alg: HashAlg, message: string, key = '', salt = 'salt', iterations = 100000): string {
  const data = utf8ToBytes(message);
  const keyBytes = utf8ToBytes(key);
  switch (alg) {
    case 'md5': return bytesToHex(md5(data));
    case 'sha1': return bytesToHex(sha1(data));
    case 'sha224': return bytesToHex(sha224(data));
    case 'sha256': return bytesToHex(sha256(data));
    case 'sha384': return bytesToHex(sha384(data));
    case 'sha512': return bytesToHex(sha512(data));
    case 'sha3': return bytesToHex(sha3_256(data));
    case 'ripemd160': return bytesToHex(ripemd160(data));
    case 'hmac-md5': return bytesToHex(hmac(md5, keyBytes, data));
    case 'hmac-sha1': return bytesToHex(hmac(sha1, keyBytes, data));
    case 'hmac-sha256': return bytesToHex(hmac(sha256, keyBytes, data));
    case 'hmac-sha512': return bytesToHex(hmac(sha512, keyBytes, data));
    case 'pbkdf2': return bytesToHex(pbkdf2(sha256, keyBytes.length ? keyBytes : data, utf8ToBytes(salt || 'salt'), { c: Math.min(1000000, Math.max(1, Math.floor(iterations) || 100000)), dkLen: 32 }));
  }
}

export function computeAllBasicHashes(message: string): { alg: string; label: string; hex: string }[] {
  const list: { alg: HashAlg; label: string }[] = [
    { alg: 'md5', label: 'MD5' }, { alg: 'sha1', label: 'SHA-1' }, { alg: 'sha224', label: 'SHA-224' },
    { alg: 'sha256', label: 'SHA-256' }, { alg: 'sha384', label: 'SHA-384' }, { alg: 'sha512', label: 'SHA-512' },
    { alg: 'sha3', label: 'SHA3-256' }, { alg: 'ripemd160', label: 'RIPEMD-160' },
  ];
  return list.map((i) => ({ alg: i.alg, label: i.label, hex: computeHash(i.alg, message) }));
}

export async function digestFileBuffer(buf: ArrayBuffer): Promise<{ alg: string; hex: string }[]> {
  const view = new Uint8Array(buf);
  const out: { alg: string; hex: string }[] = [];
  out.push({ alg: 'MD5', hex: bytesToHex(md5(view)) });
  for (const [name, algo] of [['SHA-1', 'SHA-1'], ['SHA-256', 'SHA-256'], ['SHA-512', 'SHA-512']] as const) {
    const digest = await crypto.subtle.digest(algo, buf);
    out.push({ alg: name, hex: bytesToHex(new Uint8Array(digest)) });
  }
  return out;
}

/** Web Crypto AES-CBC with PKCS7 padding, IV prepended, base64-encoded (Web Crypto native, no OpenSSL Salted__ wrapper). */
export async function aesEncrypt(text: string, keyStr: string): Promise<string> {
  const keyBytes = enc.encode(keyStr);
  if (![16, 24, 32].includes(keyBytes.length)) throw new Error('AES 密钥长度必须是 16、24 或 32 字节（对应 AES-128/192/256）');
  const iv = crypto.getRandomValues(new Uint8Array(16));
  const cryptoKey = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-CBC' }, false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, cryptoKey, enc.encode(text)));
  const combined = new Uint8Array(iv.length + cipher.length);
  combined.set(iv, 0); combined.set(cipher, 16);
  return btoa(String.fromCharCode(...combined));
}

export async function aesDecrypt(cipherB64: string, keyStr: string): Promise<string> {
  const keyBytes = enc.encode(keyStr);
  if (![16, 24, 32].includes(keyBytes.length)) throw new Error('AES 密钥长度必须是 16、24 或 32 字节');
  let raw: Uint8Array;
  try { raw = Uint8Array.from(atob(cipherB64.trim()), (c) => c.charCodeAt(0)); } catch { throw new Error('密文不是合法的 Base64 字符串'); }
  if (raw.length < 32 || raw.length % 16 !== 0) throw new Error('密文长度不正确（需为 16 字节倍数且包含 16 字节 IV）');
  const iv = raw.slice(0, 16);
  const data = raw.slice(16);
  const cryptoKey = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-CBC' }, false, ['decrypt']);
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, cryptoKey, data);
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error('解密失败：密钥不匹配或密文已损坏');
  }
}
const enc = new TextEncoder();

// ─── UUID ───

export function uuidV4(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return hexBytesToUuid(b);
}

function hexBytesToUuid(b: Uint8Array): string {
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** UUID v1 from current timestamp + random node ID (RFC 4122 layout, not exposing real MAC). */
export function uuidV1(): string {
  const nowMs = Date.now();
  // Gregorian epoch offset to Unix epoch in 100ns intervals
  const ticks = BigInt(nowMs) * 10000n + 0x01b21dd213814000n;
  const timeLow = Number(ticks & 0xffffffffn);
  const timeMid = Number((ticks >> 32n) & 0xffffn);
  const timeHi = Number((ticks >> 48n) & 0x0fffn) | 0x1000;
  const clockSeq = crypto.getRandomValues(new Uint16Array(1))[0] & 0x3fff;
  const clockHi = ((clockSeq >> 8) & 0x3f) | 0x80;
  const clockLo = clockSeq & 0xff;
  const node = crypto.getRandomValues(new Uint8Array(6));
  node[0] |= 0x01; // multicast bit indicates random node ID per RFC 4122
  const hex2 = (n: number) => n.toString(16).padStart(2, '0');
  const hex8 = (n: number) => n.toString(16).padStart(8, '0');
  const hex4 = (n: number) => n.toString(16).padStart(4, '0');
  return `${hex8(timeLow)}-${hex4(timeMid)}-${hex4(timeHi)}-${hex2(clockHi)}${hex2(clockLo)}-${Array.from(node, hex2).join('')}`;
}

/** UUID v5 (SHA-1 namespace + name). */
export function uuidV5(name: string, namespace = '6ba7b810-9dad-11d1-80b4-00c04fd430c8'): string {
  if (!validateUuid(namespace)) throw new Error('命名空间 UUID 格式不正确');
  const nsHex = namespace.replace(/-/g, '');
  const nsBytes = hexToBytes(nsHex);
  const data = new Uint8Array(nsBytes.length + name.length);
  data.set(nsBytes);
  data.set(utf8ToBytes(name), nsBytes.length);
  const digest = sha1(data).slice(0, 16);
  digest[6] = (digest[6] & 0x0f) | 0x50;
  digest[8] = (digest[8] & 0x3f) | 0x80;
  return hexBytesToUuid(digest);
}

export function validateUuid(s: string): boolean {
  return /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000)$/i.test(s.trim());
}

export function uuidVersion(s: string): string {
  if (!validateUuid(s)) return '无效 UUID';
  const v = s.trim()[14].toLowerCase();
  return v === '0' && s.trim() === '00000000-0000-0000-0000-000000000000' ? 'Nil' : `v${v}`;
}

// ─── JWT (HMAC HS256/384/512 via Web Crypto) ───

export function base64UrlEncodeBytes(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function base64UrlEncodeStr(s: string): string {
  return base64UrlEncodeBytes(enc.encode(s));
}
export function base64UrlDecodeStr(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export interface JwtDecoded {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  rawLength: number;
  expStatus?: { exp: number; expired: boolean; text: string };
}

export function decodeJwt(token: string): JwtDecoded {
  const parts = token.trim().split('.');
  if (parts.length !== 3) throw new Error(`JWT 必须由 3 段组成（Header.Payload.Signature），当前为 ${parts.length} 段`);
  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try { header = JSON.parse(base64UrlDecodeStr(parts[0])); } catch { throw new Error('Header 段不是合法的 Base64URL JSON'); }
  try { payload = JSON.parse(base64UrlDecodeStr(parts[1])); } catch { throw new Error('Payload 段不是合法的 Base64URL JSON'); }
  const result: JwtDecoded = { header, payload, signature: parts[2], rawLength: token.length };
  if (typeof payload.exp === 'number') {
    const now = Math.floor(Date.now() / 1000);
    const expired = payload.exp < now;
    const diff = Math.abs(payload.exp - now);
    const mins = Math.floor(diff / 60);
    const timeStr = new Date(payload.exp * 1000).toLocaleString();
    result.expStatus = { exp: payload.exp, expired, text: expired ? `已于 ${timeStr} 过期（${mins} 分钟前）` : `${timeStr} 过期（剩余 ${mins} 分钟）` };
  }
  return result;
}

const HMAC_ALGS: Record<string, string> = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };

export async function signJwt(headerObj: Record<string, unknown>, payloadObj: Record<string, unknown>, secret: string): Promise<string> {
  const algName = String(headerObj.alg || 'HS256');
  if (algName === 'none') {
    return `${base64UrlEncodeStr(JSON.stringify(headerObj))}.${base64UrlEncodeStr(JSON.stringify(payloadObj))}.`;
  }
  const hash = HMAC_ALGS[algName];
  if (!hash) throw new Error(`本工具本地签名支持 HS256 / HS384 / HS512 / none，不支持 ${algName}`);
  const head = { ...headerObj, alg: algName, typ: headerObj.typ || 'JWT' };
  const signingInput = `${base64UrlEncodeStr(JSON.stringify(head))}.${base64UrlEncodeStr(JSON.stringify(payloadObj))}`;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(signingInput)));
  return `${signingInput}.${base64UrlEncodeBytes(sig)}`;
}

export async function verifyJwt(token: string, secret: string): Promise<{ verified: boolean; message: string }> {
  const parts = token.trim().split('.');
  if (parts.length !== 3) return { verified: false, message: 'JWT 格式错误（非三段式）' };
  let algName = '';
  try { algName = String(JSON.parse(base64UrlDecodeStr(parts[0])).alg || ''); } catch { return { verified: false, message: '无法解析 Header' }; }
  const hash = HMAC_ALGS[algName];
  if (!hash) return { verified: false, message: `暂不支持算法 ${algName}（本地 HMAC 验签仅支持 HS256 / HS384 / HS512）` };
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash }, false, ['verify']);
  const b64 = parts[2].replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const sig = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) sig[i] = bin.charCodeAt(i);
  const ok = await crypto.subtle.verify('HMAC', key, sig, enc.encode(`${parts[0]}.${parts[1]}`));
  return { verified: ok, message: ok ? '签名验证通过 ✓（密钥匹配，内容未被篡改）' : '签名验证失败 ✗（密钥错误或 Token 被修改）' };
}
