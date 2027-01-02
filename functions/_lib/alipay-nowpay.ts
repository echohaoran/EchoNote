import type { Env } from './types';

export const DEFAULT_NOWPAY_PRODUCT_ID = 'DIRECT_c9d43845498f381785c4c7a4b221cb37';
export const DEFAULT_ALIPAY_GATEWAY_URL = 'https://openapi.alipay.com/gateway.do';
export const NOWPAY_CALLBACK_URL = 'https://note.echohaoran.top/me/?pay=return';
export const NOWPAY_REQUIRED_ENV = ['ALIPAY_APP_ID', 'ALIPAY_PRIVATE_KEY', 'ALIPAY_PUBLIC_KEY'] as const;

export interface NowpayPlan {
  key: string;
  name: string;
  displayName: string;
  price: string;
  priceYuan: number;
  points: number;
  sku_id?: string;
  label: string;
}

export const DEFAULT_NOWPAY_PLANS: NowpayPlan[] = [
  { key: 'lite', name: 'Lite', displayName: 'Lite 积分包', price: '1.00', priceYuan: 1, points: 100, label: 'Lite ¥1 / 100积分' },
  { key: 'plus', name: 'Plus', displayName: 'Plus 积分包', price: '9.90', priceYuan: 9.9, points: 1000, label: 'Plus ¥9.9 / 1000积分' },
  { key: 'pro', name: 'Pro', displayName: 'Pro 积分包', price: '29.90', priceYuan: 29.9, points: 3200, label: 'Pro ¥29.9 / 3200积分' },
  { key: 'ultra', name: 'Ultra', displayName: 'Ultra 积分包', price: '99.00', priceYuan: 99, points: 11000, label: 'Ultra ¥99 / 11000积分' },
];

export function getNowpayProductId(env: Pick<Env, 'ALIPAY_NOWPAY_PRODUCT_ID'>): string {
  return (env.ALIPAY_NOWPAY_PRODUCT_ID || '').trim() || DEFAULT_NOWPAY_PRODUCT_ID;
}

export function getMissingNowpayEnv(env: Env): string[] {
  return NOWPAY_REQUIRED_ENV.filter((k) => !String(env[k] || '').trim());
}

export function getNowpayCredentialsStatus(env: Env): Record<(typeof NOWPAY_REQUIRED_ENV)[number], boolean> {
  return {
    ALIPAY_APP_ID: Boolean(String(env.ALIPAY_APP_ID || '').trim()),
    ALIPAY_PRIVATE_KEY: Boolean(String(env.ALIPAY_PRIVATE_KEY || '').trim()),
    ALIPAY_PUBLIC_KEY: Boolean(String(env.ALIPAY_PUBLIC_KEY || '').trim()),
  };
}

export function externalBuyerId(userId: number): string {
  return `echonote_u${userId}`;
}

function stripPem(raw: string): { base64: string; label: string } {
  const cleaned = String(raw || '').trim().replace(/\\n/g, '\n').replace(/\r/g, '');
  const labelMatch = cleaned.match(/-----BEGIN ([A-Z0-9 ]+)-----/);
  const label = labelMatch ? labelMatch[1] : '';
  const body = cleaned
    .replace(/-----BEGIN [A-Z0-9 ]+-----/g, '')
    .replace(/-----END [A-Z0-9 ]+-----/g, '')
    .replace(/\s+/g, '');
  return { base64: body, label };
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const normalized = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

const RSA_ENCRYPTION_OID = [0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01];

function containsRsaOid(der: Uint8Array): boolean {
  for (let i = 0; i <= Math.min(der.length, 40) - RSA_ENCRYPTION_OID.length; i++) {
    let match = true;
    for (let j = 0; j < RSA_ENCRYPTION_OID.length; j++) {
      if (der[i + j] !== RSA_ENCRYPTION_OID[j]) { match = false; break; }
    }
    if (match) return true;
  }
  return false;
}

function derLengthBytes(len: number): number[] {
  if (len < 0x80) return [len];
  const bytes: number[] = [];
  let n = len;
  while (n > 0) { bytes.unshift(n & 0xff); n >>>= 8; }
  return [0x80 | bytes.length, ...bytes];
}

function derWrap(tag: number, content: Uint8Array | number[]): Uint8Array<ArrayBuffer> {
  const body = content instanceof Uint8Array ? content : new Uint8Array(content);
  const header = [tag, ...derLengthBytes(body.length)];
  const out = new Uint8Array(header.length + body.length);
  out.set(header, 0);
  out.set(body, header.length);
  return out;
}

/** Wrap a PKCS#1 RSAPrivateKey DER into PKCS#8 PrivateKeyInfo DER. */
export function wrapPkcs1ToPkcs8(pkcs1Der: Uint8Array): Uint8Array<ArrayBuffer> {
  const version = new Uint8Array([0x02, 0x01, 0x00]);
  const algId = new Uint8Array([0x30, 0x0d, 0x06, 0x09, ...RSA_ENCRYPTION_OID, 0x05, 0x00]);
  const octet = derWrap(0x04, pkcs1Der);
  const content = new Uint8Array(version.length + algId.length + octet.length);
  content.set(version, 0);
  content.set(algId, version.length);
  content.set(octet, version.length + algId.length);
  return derWrap(0x30, content);
}

export async function importAlipayPrivateKey(rawKey: string): Promise<CryptoKey> {
  const { base64, label } = stripPem(rawKey);
  if (!base64) throw new Error('ALIPAY_PRIVATE_KEY 为空');
  let der = base64ToBytes(base64);
  const isPkcs8 = label === 'PRIVATE KEY' || (label !== 'RSA PRIVATE KEY' && containsRsaOid(der));
  if (!isPkcs8) der = wrapPkcs1ToPkcs8(der);
  return crypto.subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

export async function importAlipayPublicKey(rawKey: string): Promise<CryptoKey> {
  const { base64, label } = stripPem(rawKey);
  if (!base64) throw new Error('ALIPAY_PUBLIC_KEY 为空');
  const der = base64ToBytes(base64);
  if (label === 'CERTIFICATE') {
    throw new Error('ALIPAY_PUBLIC_KEY 请使用支付宝公钥（BEGIN PUBLIC KEY），而不是证书格式');
  }
  return crypto.subtle.importKey(
    'spki',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
}

export function formatAlipayTimestamp(date: Date = new Date()): string {
  const cn = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${cn.getUTCFullYear()}-${pad(cn.getUTCMonth() + 1)}-${pad(cn.getUTCDate())} ${pad(cn.getUTCHours())}:${pad(cn.getUTCMinutes())}:${pad(cn.getUTCSeconds())}`;
}

export function buildSignContent(params: Record<string, string | number | undefined | null>): string {
  return Object.keys(params)
    .filter((k) => k !== 'sign' && params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
}

export async function signRsa2(content: string, privateKey: CryptoKey): Promise<string> {
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(content));
  return bytesToBase64(new Uint8Array(sig));
}

export async function verifyRsa2(content: string, signatureBase64: string, publicKey: CryptoKey): Promise<boolean> {
  try {
    return await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      base64ToBytes(signatureBase64),
      new TextEncoder().encode(content),
    );
  } catch {
    return false;
  }
}

/** Extract the exact raw JSON text of a top-level object value so Alipay's byte-exact signature is preserved. */
export function extractRawJsonObject(rawText: string, key: string): string | null {
  const keyPattern = new RegExp(`"${key}"\\s*:\\s*`);
  const m = keyPattern.exec(rawText);
  if (!m) return null;
  const start = m.index + m[0].length;
  if (rawText[start] !== '{') return null;
  let depth = 0;
  let inStr = false;
  let escaped = false;
  for (let i = start; i < rawText.length; i++) {
    const ch = rawText[i];
    if (inStr) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return rawText.slice(start, i + 1);
    }
  }
  return null;
}

export interface NowpayGatewayCallResult<T> {
  data: T;
  rawBody: Record<string, unknown>;
}

export class AlipayNowpayError extends Error {
  code: string;
  subCode: string;
  subMsg: string;
  constructor(message: string, code = '', subCode = '', subMsg = '') {
    super(message);
    this.name = 'AlipayNowpayError';
    this.code = code;
    this.subCode = subCode;
    this.subMsg = subMsg;
  }
}

export interface ChargeOption {
  sku_id: string;
  display_name: string;
  price: string;
  duration_period?: string;
  quota_amount?: number;
}

export interface ChargeQueryResult {
  capability_status: string;
  product_name?: string;
  billing_mode?: string;
  quota_unit?: string;
  charging_options: ChargeOption[];
  management_url?: string;
}

export interface PurchaseCreateResult {
  purchase_url: string;
  purchase_qr_code?: string;
  expire_time?: string;
}

export interface PurchaseConsultResult {
  decision?: string;
  purchase_url?: string;
  purchase_qr_code?: string;
  reason_code?: string;
  valid_from?: string;
  valid_until?: string;
}

export interface QuotaQueryResult {
  quota_unit: string;
  total: number;
  used: number;
  remaining: number;
  as_of_time?: string;
}

export interface QuotaConsumeResult {
  consume_status: 'SUCCEEDED' | 'FAILED' | 'PROCESSING' | string;
  quota_unit?: string;
  consumed?: number;
  remaining?: number;
  update_time?: string;
}

export class AlipayNowpayClient {
  private appId: string;
  private privateKeyPem: string;
  private publicKeyPem: string;
  private gatewayUrl: string;
  private appAuthToken?: string;
  private privateKeyPromise?: Promise<CryptoKey>;
  private publicKeyPromise?: Promise<CryptoKey>;

  constructor(env: Env) {
    this.appId = String(env.ALIPAY_APP_ID || '').trim();
    this.privateKeyPem = String(env.ALIPAY_PRIVATE_KEY || '').trim();
    this.publicKeyPem = String(env.ALIPAY_PUBLIC_KEY || '').trim();
    this.gatewayUrl = String(env.ALIPAY_GATEWAY_URL || '').trim() || DEFAULT_ALIPAY_GATEWAY_URL;
    this.appAuthToken = String(env.ALIPAY_APP_AUTH_TOKEN || '').trim() || undefined;
  }

  private privateKey(): Promise<CryptoKey> {
    if (!this.privateKeyPromise) this.privateKeyPromise = importAlipayPrivateKey(this.privateKeyPem);
    return this.privateKeyPromise;
  }

  private publicKey(): Promise<CryptoKey> {
    if (!this.publicKeyPromise) this.publicKeyPromise = importAlipayPublicKey(this.publicKeyPem);
    return this.publicKeyPromise;
  }

  async execute<T>(method: string, bizContent: Record<string, unknown>): Promise<T> {
    const cleanBiz: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(bizContent)) {
      if (v !== undefined && v !== null && v !== '') cleanBiz[k] = v;
    }
    const params: Record<string, string> = {
      app_id: this.appId,
      method,
      format: 'json',
      charset: 'UTF-8',
      sign_type: 'RSA2',
      timestamp: formatAlipayTimestamp(),
      version: '1.0',
      biz_content: JSON.stringify(cleanBiz),
    };
    if (this.appAuthToken) params.app_auth_token = this.appAuthToken;
    params.sign = await signRsa2(buildSignContent(params), await this.privateKey());

    const body = new URLSearchParams();
    for (const k of Object.keys(params).sort()) body.set(k, params[k]);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let resp: Response;
    try {
      resp = await fetch(this.gatewayUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8' },
        body: body.toString(),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    if (!resp.ok) {
      throw new AlipayNowpayError(`支付宝网关 HTTP ${resp.status}，请稍后重试`);
    }
    const rawText = await resp.text();
    let root: Record<string, unknown>;
    try {
      root = JSON.parse(rawText);
    } catch {
      throw new AlipayNowpayError('支付宝网关返回非 JSON 数据');
    }
    const responseKey = method.replace(/\./g, '_') + '_response';
    const node = root[responseKey] as Record<string, unknown> | undefined;
    if (!node || typeof node !== 'object') {
      throw new AlipayNowpayError('支付宝网关响应缺少业务节点 ' + responseKey);
    }

    const signature = typeof root.sign === 'string' ? root.sign : '';
    if (!signature) {
      throw new AlipayNowpayError('支付宝响应缺少签名（sign）', String(node.code || ''), String(node.sub_code || ''));
    }
    const rawNodeText = extractRawJsonObject(rawText, responseKey) || JSON.stringify(node);
    const valid = await verifyRsa2(rawNodeText, signature, await this.publicKey());
    if (!valid) {
      throw new AlipayNowpayError('支付宝响应验签失败，已拒绝处理业务数据', String(node.code || ''), 'INVALID_SIGNATURE');
    }

    const code = String(node.code || '');
    if (code !== '10000') {
      const subCode = String(node.sub_code || '');
      const subMsg = String(node.sub_msg || node.msg || '业务处理失败');
      throw new AlipayNowpayError(`支付宝即刻收接口失败：${subMsg}`, code, subCode, String(node.sub_msg || ''));
    }
    return node as unknown as T;
  }

  queryCharge(outProductId: string): Promise<ChargeQueryResult> {
    return this.execute<ChargeQueryResult>('alipay.aipay.nowpaydirect.charge.query', {
      out_product_id: outProductId,
    });
  }

  createPurchase(params: {
    outRequestNo: string;
    outProductId: string;
    externalBuyerId: string;
    skuId?: string;
    callbackUrl?: string;
  }): Promise<PurchaseCreateResult> {
    return this.execute<PurchaseCreateResult>('alipay.aipay.nowpaydirect.purchase.create', {
      out_request_no: params.outRequestNo,
      out_product_id: params.outProductId,
      external_buyer_id: params.externalBuyerId,
      sku_id: params.skuId,
      callback_url: params.callbackUrl,
    });
  }

  consultPurchase(params: { outProductId: string; externalBuyerId: string; callbackUrl?: string }): Promise<PurchaseConsultResult> {
    return this.execute<PurchaseConsultResult>('alipay.aipay.nowpaydirect.purchase.consult', {
      out_product_id: params.outProductId,
      external_buyer_id: params.externalBuyerId,
      callback_url: params.callbackUrl,
    });
  }

  queryQuota(params: { outProductId: string; externalBuyerId: string }): Promise<QuotaQueryResult> {
    return this.execute<QuotaQueryResult>('alipay.aipay.nowpaydirect.quota.query', {
      out_product_id: params.outProductId,
      external_buyer_id: params.externalBuyerId,
    });
  }

  verifyQuota(params: { outRequestNo: string; outProductId: string; externalBuyerId: string; amount: number; consumeReason: string }): Promise<QuotaConsumeResult> {
    return this.execute<QuotaConsumeResult>('alipay.aipay.nowpaydirect.quota.verify', {
      out_request_no: params.outRequestNo,
      out_product_id: params.outProductId,
      external_buyer_id: params.externalBuyerId,
      amount: Math.floor(params.amount),
      consume_reason: params.consumeReason.slice(0, 256),
    });
  }

  refreshQuota(params: { outRequestNo: string; outProductId: string; externalBuyerId: string }): Promise<QuotaConsumeResult> {
    return this.execute<QuotaConsumeResult>('alipay.aipay.nowpaydirect.quota.refresh', {
      out_request_no: params.outRequestNo,
      out_product_id: params.outProductId,
      external_buyer_id: params.externalBuyerId,
    });
  }
}

export function mapChargingOptionsToPlans(options: ChargeOption[]): NowpayPlan[] {
  const sorted = [...options].filter((o) => o && o.sku_id).sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
  return sorted.map((opt, idx) => {
    const fallback = DEFAULT_NOWPAY_PLANS.find((p) => Math.abs(Number(p.price) - Number(opt.price)) < 0.001)
      || DEFAULT_NOWPAY_PLANS[idx]
      || { key: `sku_${idx}`, name: opt.display_name };
    const priceNum = Number(opt.price || 0);
    const priceText = Number.isFinite(priceNum) ? priceNum.toFixed(2) : String(opt.price || '0');
    const points = Number(opt.quota_amount) || 0;
    return {
      key: fallback.key || `plan_${idx}`,
      name: fallback.name || opt.display_name,
      displayName: opt.display_name,
      price: priceText,
      priceYuan: Number(priceText),
      points,
      sku_id: opt.sku_id,
      label: `${opt.display_name} ¥${priceText} / ${points}积分`,
    };
  });
}
