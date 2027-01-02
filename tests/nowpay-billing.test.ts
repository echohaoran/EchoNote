import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync, sign as nodeSign, verify as nodeVerify } from 'node:crypto';
import { importTs } from '../scripts/_ts-loader.mjs';

const SESSION_SECRET = 'nowpay-test-session-secret-32-bytes-minimum!!';
const PRODUCT_ID = 'DIRECT_c9d43845498f381785c4c7a4b221cb37';

const merchant = generateKeyPairSync('rsa', { modulusLength: 2048 });
const alipay = generateKeyPairSync('rsa', { modulusLength: 2048 });

const merchantPrivatePkcs8 = merchant.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const merchantPrivatePkcs1 = merchant.privateKey.export({ type: 'pkcs1', format: 'pem' }).toString();
const merchantPrivateRawB64 = merchantPrivatePkcs8
  .replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\n/g, '');
const alipayPublicPem = alipay.publicKey.export({ type: 'spki', format: 'pem' }).toString();
const alipayPublicRawB64 = alipayPublicPem
  .replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\n/g, '');

function makeD1(sqlite: DatabaseSync) {
  return {
    prepare(sql: string) {
      let binds: unknown[] = [];
      const stmt = {
        bind(...args: unknown[]) { binds = args; return stmt; },
        async first<T = unknown>() {
          const row = sqlite.prepare(sql).get(...(binds as never[]));
          return (row || null) as T | null;
        },
        async all<T = unknown>() {
          return { results: sqlite.prepare(sql).all(...(binds as never[])) as T[], success: true };
        },
        async run() {
          const info = sqlite.prepare(sql).run(...(binds as never[]));
          return { success: true, meta: { changes: Number(info.changes || 0) } };
        },
      };
      return stmt;
    },
  };
}

function makeGatewayBody(nodeName: string, body: Record<string, unknown>): string {
  const rawNode = JSON.stringify(body);
  const sig = nodeSign('RSA-SHA256', Buffer.from(rawNode, 'utf-8'), alipay.privateKey).toString('base64');
  return `{"${nodeName}":${rawNode},"sign":"${sig}"}`;
}

interface GatewayState {
  capabilityStatus: string;
  remaining: number;
  verifyMode: 'succeed' | 'processing_then_succeed' | 'insufficient' | 'timeout_once';
  forceBadSign: boolean;
  calls: { method: string; params: Record<string, string>; biz: Record<string, unknown> }[];
  consumeRecords: Map<string, { amount: number; status: 'SUCCEEDED' | 'PROCESSING'; external_buyer_id: string }>;
}

function createMockGateway() {
  const state: GatewayState = {
    capabilityStatus: 'ENABLED',
    remaining: 0,
    verifyMode: 'succeed',
    forceBadSign: false,
    calls: [],
    consumeRecords: new Map(),
  };
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    if (!url.includes('/gateway.do')) throw new Error('Unexpected fetch: ' + url);
    assert.equal(init?.method, 'POST');
    assert.match(String((init?.headers as Record<string, string>)['Content-Type'] || ''), /application\/x-www-form-urlencoded/);
    const bodyParams: Record<string, string> = {};
    new URLSearchParams(String(init?.body || '')).forEach((v, k) => { bodyParams[k] = v; });

    const signParts = Object.keys(bodyParams)
      .filter((k) => k !== 'sign' && bodyParams[k] !== '')
      .sort()
      .map((k) => `${k}=${bodyParams[k]}`)
      .join('&');
    const sigOk = nodeVerify('RSA-SHA256', Buffer.from(signParts, 'utf-8'), merchant.publicKey, Buffer.from(bodyParams.sign, 'base64'));
    assert.equal(sigOk, true, 'Gateway must verify merchant RSA2 request signature');

    const method = bodyParams.method;
    const biz = JSON.parse(bodyParams.biz_content);
    state.calls.push({ method, params: bodyParams, biz });

    const reply = (nodeName: string, obj: Record<string, unknown>, badSign = false) => {
      if (!badSign) return new Response(makeGatewayBody(nodeName, obj), { headers: { 'Content-Type': 'application/json' } });
      return new Response(JSON.stringify({ [nodeName]: obj, sign: 'AAAA' }), { headers: { 'Content-Type': 'application/json' } });
    };

    if (method === 'alipay.aipay.nowpaydirect.charge.query') {
      assert.equal(biz.out_product_id, PRODUCT_ID);
      return reply('alipay_aipay_nowpaydirect_charge_query_response', {
        code: '10000', msg: 'Success',
        capability_status: state.capabilityStatus,
        product_name: 'EchoNote AI百科全书积分包',
        billing_mode: 'QUANTITY',
        quota_unit: 'POINT',
        charging_options: [
          { sku_id: 'SKU_PRO_3200', display_name: 'Pro积分包', price: '29.90', quota_amount: 3200 },
          { sku_id: 'SKU_LITE_100', display_name: 'Lite积分包', price: '1.00', quota_amount: 100 },
          { sku_id: 'SKU_ULTRA_11000', display_name: 'Ultra积分包', price: '99.00', quota_amount: 11000 },
          { sku_id: 'SKU_PLUS_1000', display_name: 'Plus积分包', price: '9.90', quota_amount: 1000 },
        ],
      }, state.forceBadSign);
    }
    if (method === 'alipay.aipay.nowpaydirect.purchase.create') {
      assert.ok(biz.out_request_no && String(biz.out_request_no).length <= 128);
      assert.equal(biz.out_product_id, PRODUCT_ID);
      assert.equal(biz.external_buyer_id, 'echonote_u1');
      assert.equal(biz.callback_url, 'https://note.echohaoran.top/me/?pay=return');
      return reply('alipay_aipay_nowpaydirect_purchase_create_response', {
        code: '10000', msg: 'Success',
        purchase_url: `alipays://platformapi/startapp?appId=2021006180624128&page=pages%2Forder%2Findex%3Fsku%3D${encodeURIComponent(String(biz.sku_id || 'any'))}`,
        purchase_qr_code: 'https://mobilecodec.alipay.com/show.htm?code=MOCK_QR',
        expire_time: '2027-01-02 12:30:00',
      });
    }
    if (method === 'alipay.aipay.nowpaydirect.quota.query') {
      return reply('alipay_aipay_nowpaydirect_quota_query_response', {
        code: '10000', msg: 'Success',
        quota_unit: 'POINT',
        total: 1000,
        used: 1000 - state.remaining,
        remaining: state.remaining,
        as_of_time: '2027-01-02 12:00:00',
      });
    }
    if (method === 'alipay.aipay.nowpaydirect.quota.verify') {
      const reqNo = String(biz.out_request_no);
      const existing = state.consumeRecords.get(reqNo);
      if (existing) {
        if (existing.status === 'PROCESSING') {
          return reply('alipay_aipay_nowpaydirect_quota_verify_response', {
            code: '10000', msg: 'Success', consume_status: 'PROCESSING', quota_unit: 'POINT',
          });
        }
        return reply('alipay_aipay_nowpaydirect_quota_verify_response', {
          code: '10000', msg: 'Success', consume_status: 'SUCCEEDED', quota_unit: 'POINT',
          consumed: existing.amount, remaining: state.remaining,
        });
      }
      if (state.verifyMode === 'insufficient' || state.remaining < Number(biz.amount)) {
        return reply('alipay_aipay_nowpaydirect_quota_verify_response', {
          code: '40004', msg: 'Business Failed', sub_code: 'NOW_PAY_QUOTA_INSUFFICIENT', sub_msg: '额度不足',
        });
      }
      const amount = Number(biz.amount);
      assert.ok(Number.isInteger(amount) && amount > 0);
      assert.ok(String(biz.consume_reason || '').length <= 256);
      if (state.verifyMode === 'timeout_once') {
        state.consumeRecords.set(reqNo, { amount, status: 'SUCCEEDED', external_buyer_id: String(biz.external_buyer_id) });
        state.remaining -= amount;
        state.verifyMode = 'succeed';
        throw new Error('socket hang up (simulated network timeout)');
      }
      if (state.verifyMode === 'processing_then_succeed') {
        state.consumeRecords.set(reqNo, { amount, status: 'PROCESSING', external_buyer_id: String(biz.external_buyer_id) });
        return reply('alipay_aipay_nowpaydirect_quota_verify_response', {
          code: '10000', msg: 'Success', consume_status: 'PROCESSING', quota_unit: 'POINT',
        });
      }
      state.consumeRecords.set(reqNo, { amount, status: 'SUCCEEDED', external_buyer_id: String(biz.external_buyer_id) });
      state.remaining -= amount;
      return reply('alipay_aipay_nowpaydirect_quota_verify_response', {
        code: '10000', msg: 'Success', consume_status: 'SUCCEEDED', quota_unit: 'POINT',
        consumed: amount, remaining: state.remaining, update_time: '2027-01-02 12:00:01',
      });
    }
    if (method === 'alipay.aipay.nowpaydirect.quota.refresh') {
      const rec = state.consumeRecords.get(String(biz.out_request_no));
      if (!rec) {
        return reply('alipay_aipay_nowpaydirect_quota_refresh_response', {
          code: '40004', msg: 'Business Failed', sub_code: 'CONSUME_REQUEST_NOT_FOUND', sub_msg: '未找到记录',
        });
      }
      if (rec.status === 'PROCESSING' && state.verifyMode === 'processing_then_succeed') {
        rec.status = 'SUCCEEDED';
        state.remaining = Math.max(0, state.remaining - rec.amount);
      }
      return reply('alipay_aipay_nowpaydirect_quota_refresh_response', rec.status === 'SUCCEEDED'
        ? { code: '10000', msg: 'Success', consume_status: 'SUCCEEDED', quota_unit: 'POINT', consumed: rec.amount, remaining: state.remaining }
        : { code: '10000', msg: 'Success', consume_status: 'PROCESSING', quota_unit: 'POINT' });
    }
    throw new Error('Unexpected method ' + method);
  }) as typeof fetch;
  return {
    state,
    restore() { globalThis.fetch = origFetch; },
  };
}

function setupDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf-8'));
  sqlite.exec(fs.readFileSync(new URL('../db/migrations/003_points_privacy_referral.sql', import.meta.url), 'utf-8'));
  sqlite.prepare("INSERT INTO users (id, github_id, login, name) VALUES (1, 1001, 'echo_tester', 'Echo Tester')").run();
  return { sqlite, db: makeD1(sqlite) };
}

async function ctxFor(url: string, method = 'GET', opts: { cookie?: string; origin?: string; body?: unknown } = {}, envOverride: Record<string, unknown> = {}) {
  const headers: Record<string, string> = {};
  if (opts.origin) headers.Origin = opts.origin;
  if (opts.cookie) headers.Cookie = opts.cookie;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const request = new Request(url, { method, headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
  const env = { SESSION_SECRET, DB: undefined, ...envOverride };
  return { request, env, params: {}, next: async () => new Response(''), waitUntil: () => {}, passThroughOnException: () => {}, data: {} } as never;
}

async function loggedInCookie() {
  const auth = await importTs('functions/_lib/auth.ts');
  const token = await auth.signSession({ uid: 1, login: 'echo_tester', exp: Math.floor(Date.now() / 1000) + 3600 }, SESSION_SECRET);
  return `plaza_session=${token}`;
}

test('RSA2 signing & verification supports PKCS#8 PEM, PKCS#1 PEM and raw Base64 keys', async () => {
  const np = await importTs('functions/_lib/alipay-nowpay.ts');
  const msg = 'app_id=2021000000001&method=test&utf8=中文百科';
  for (const priv of [merchantPrivatePkcs8, merchantPrivatePkcs1, merchantPrivateRawB64]) {
    const key = await np.importAlipayPrivateKey(priv);
    const sig = await np.signRsa2(msg, key);
    assert.equal(nodeVerify('RSA-SHA256', Buffer.from(msg), merchant.publicKey, Buffer.from(sig, 'base64')), true);
  }
  for (const pub of [alipayPublicPem, alipayPublicRawB64]) {
    const key = await np.importAlipayPublicKey(pub);
    const sig = nodeSign('RSA-SHA256', Buffer.from(msg), alipay.privateKey).toString('base64');
    assert.equal(await np.verifyRsa2(msg, sig, key), true);
    assert.equal(await np.verifyRsa2(msg + 'tampered', sig, key), false);
  }
  assert.equal(np.extractRawJsonObject('{"a_b":{"x":1,"y":"{"},"sign":"z"}', 'a_b'), '{"x":1,"y":"{"}');
});

test('plans endpoint returns product ID, fallback plans when unconfigured, live mapped plans and safe errors when configured', async () => {
  const plansMod = await importTs('functions/api/billing/nowpay/plans.ts');
  const gw = createMockGateway();
  try {
    const r1 = await plansMod.onRequestGet(await ctxFor('https://note.echohaoran.top/api/billing/nowpay/plans'));
    assert.equal(r1.status, 200);
    const j1 = await r1.json();
    assert.equal(j1.configured, false);
    assert.deepEqual(j1.missingEnv, ['ALIPAY_APP_ID', 'ALIPAY_PRIVATE_KEY', 'ALIPAY_PUBLIC_KEY']);
    assert.equal(j1.outProductId, PRODUCT_ID);
    assert.equal(j1.plans.length, 4);
    assert.deepEqual(j1.plans.map((p: any) => [p.name, p.points, p.priceYuan]), [['Lite', 100, 1], ['Plus', 1000, 9.9], ['Pro', 3200, 29.9], ['Ultra', 11000, 99]]);
    assert.ok(!JSON.stringify(j1).includes('PRIVATE KEY'));

    const envFull = {
      ALIPAY_APP_ID: '2021006179678000',
      ALIPAY_PRIVATE_KEY: merchantPrivatePkcs1,
      ALIPAY_PUBLIC_KEY: alipayPublicPem,
      ALIPAY_GATEWAY_URL: 'https://openapi-mock.alipay.com/gateway.do',
    };
    const r2 = await plansMod.onRequestGet(await ctxFor('https://note.echohaoran.top/api/billing/nowpay/plans', 'GET', {}, envFull));
    const j2 = await r2.json();
    assert.equal(j2.configured, true);
    assert.equal(j2.source, 'nowpay');
    assert.equal(j2.capabilityStatus, 'ENABLED');
    assert.deepEqual(j2.plans.map((p: any) => p.sku_id), ['SKU_LITE_100', 'SKU_PLUS_1000', 'SKU_PRO_3200', 'SKU_ULTRA_11000']);
    assert.equal(gw.state.calls.length, 1);

    gw.state.forceBadSign = true;
    const r3 = await plansMod.onRequestGet(await ctxFor('https://note.echohaoran.top/api/billing/nowpay/plans', 'GET', {}, envFull));
    const j3 = await r3.json();
    assert.equal(j3.source, 'fallback');
    assert.match(j3.gatewayMessage, /验签失败/);
  } finally {
    gw.restore();
  }
});

test('checkout enforces auth + Origin CSRF + 503 missing env, and generates real purchase URL with exact nowpaydirect params', async () => {
  const checkoutMod = await importTs('functions/api/billing/nowpay/checkout.ts');
  const { db } = setupDb();
  const cookie = await loggedInCookie();
  const gw = createMockGateway();
  try {
    const unauth = await checkoutMod.onRequestPost(await ctxFor('https://note.echohaoran.top/api/billing/nowpay/checkout', 'POST', { origin: 'https://note.echohaoran.top', body: { planKey: 'lite' } }));
    assert.equal(unauth.status, 401);

    const noOrigin = await checkoutMod.onRequestPost(await ctxFor('https://note.echohaoran.top/api/billing/nowpay/checkout', 'POST', { cookie, body: { planKey: 'lite' } }));
    assert.equal(noOrigin.status, 403);
    const evilOrigin = await checkoutMod.onRequestPost(await ctxFor('https://note.echohaoran.top/api/billing/nowpay/checkout', 'POST', { cookie, origin: 'https://evil.example.com', body: { planKey: 'lite' } }));
    assert.equal(evilOrigin.status, 403);

    const unconfigured = await checkoutMod.onRequestPost(await ctxFor(
      'https://note.echohaoran.top/api/billing/nowpay/checkout', 'POST',
      { cookie, origin: 'https://note.echohaoran.top', body: { planKey: 'lite' } },
      { DB: db },
    ));
    assert.equal(unconfigured.status, 503);
    const uj = await unconfigured.json();
    assert.deepEqual(uj.missingEnv, ['ALIPAY_APP_ID', 'ALIPAY_PRIVATE_KEY', 'ALIPAY_PUBLIC_KEY']);

    const envFull = {
      DB: db,
      ALIPAY_APP_ID: '2021006179678000',
      ALIPAY_PRIVATE_KEY: merchantPrivatePkcs8,
      ALIPAY_PUBLIC_KEY: alipayPublicRawB64,
      ALIPAY_GATEWAY_URL: 'https://openapi-mock.alipay.com/gateway.do',
    };
    const ok = await checkoutMod.onRequestPost(await ctxFor(
      'https://note.echohaoran.top/api/billing/nowpay/checkout', 'POST',
      { cookie, origin: 'https://note.echohaoran.top', body: { planKey: 'lite' } },
      envFull,
    ));
    assert.equal(ok.status, 200);
    const oj = await ok.json();
    assert.match(oj.payUrl, /^alipays:\/\//);
    assert.ok(oj.qrCodeUrl.includes('mobilecodec.alipay.com'));
    assert.equal(oj.qrImageUrl, oj.qrCodeUrl);
    const purchaseCalls = gw.state.calls.filter((c) => c.method === 'alipay.aipay.nowpaydirect.purchase.create');
    assert.equal(purchaseCalls.length, 1);
    assert.equal(purchaseCalls[0].biz.sku_id, 'SKU_LITE_100');
    assert.equal(purchaseCalls[0].biz.out_product_id, PRODUCT_ID);
    assert.equal(purchaseCalls[0].biz.external_buyer_id, 'echonote_u1');
    assert.equal(purchaseCalls[0].biz.price, undefined);
  } finally {
    gw.restore();
  }
});

test('nowpay checkout view renders purchase_qr_code as image URL and never auto-opens alipays:// on desktop', async () => {
  const { resolveNowpayCheckoutView } = await importTs('src/lib/nowpay-checkout.ts');
  const qrImage = 'https://mobilecodec.alipay.com/show.htm?code=SAMPLE_CODE_123';
  const alipayScheme = 'alipays://platformapi/startapp?appId=2021006180624128&page=pages%2Forder%2Findex%3FpurchaseLinkId%3DLINK123';
  const desktopUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const iphoneUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';

  const desktop = resolveNowpayCheckoutView({ payUrl: alipayScheme, qrCodeUrl: qrImage, expireTime: '2027-01-02 12:30:00' }, desktopUa);
  assert.equal(desktop.qrImageUrl, qrImage);
  assert.equal(desktop.payUrl, alipayScheme);
  assert.equal(desktop.isMobile, false);
  assert.equal(desktop.showOpenButton, false, 'Desktop must not offer direct alipays:// navigation');
  assert.equal(desktop.autoOpenUrl, '', 'Must never auto window.open after async checkout');
  assert.equal(desktop.openInNewTab, false);

  const mobile = resolveNowpayCheckoutView({ payUrl: alipayScheme, qrCodeUrl: qrImage }, iphoneUa);
  assert.equal(mobile.isMobile, true);
  assert.equal(mobile.showOpenButton, true, 'Mobile can launch Alipay app via alipays://');
  assert.equal(mobile.openInNewTab, false, 'Custom scheme links should navigate in same context without blank _blank tab');
  assert.equal(mobile.autoOpenUrl, '');

  const httpsDesktop = resolveNowpayCheckoutView({ payUrl: 'https://render.alipay.com/p/s/example', qrImageUrl: qrImage }, desktopUa);
  assert.equal(httpsDesktop.showOpenButton, true);
  assert.equal(httpsDesktop.openInNewTab, true);

  const untrusted = resolveNowpayCheckoutView({ payUrl: 'javascript:alert(1)', qrCodeUrl: 'https://evil.example.com/qr.png' }, iphoneUa);
  assert.equal(untrusted.payUrl, '');
  assert.equal(untrusted.qrImageUrl, '');
  assert.equal(untrusted.showOpenButton, false);
});

test('sync performs quota.query -> verify -> idempotent D1 credit, handles timeout recovery, PROCESSING and insufficient quota safely', async () => {
  const syncMod = await importTs('functions/api/billing/nowpay/sync.ts');
  const { sqlite, db } = setupDb();
  const cookie = await loggedInCookie();
  const gw = createMockGateway();
  const envBase = {
    DB: db,
    ALIPAY_APP_ID: '2021006179678000',
    ALIPAY_PRIVATE_KEY: merchantPrivatePkcs8,
    ALIPAY_PUBLIC_KEY: alipayPublicPem,
    ALIPAY_GATEWAY_URL: 'https://openapi-mock.alipay.com/gateway.do',
  };
  const postSync = async () => syncMod.onRequestPost(await ctxFor(
    'https://note.echohaoran.top/api/billing/nowpay/sync', 'POST',
    { cookie, origin: 'https://note.echohaoran.top', body: {} },
    envBase,
  ));
  try {
    assert.equal((await syncMod.onRequestPost(await ctxFor('https://note.echohaoran.top/api/billing/nowpay/sync', 'POST', { origin: 'https://note.echohaoran.top' }, envBase))).status, 401);
    assert.equal((await syncMod.onRequestPost(await ctxFor('https://note.echohaoran.top/api/billing/nowpay/sync', 'POST', { cookie, origin: 'https://evil.com' }, envBase))).status, 403);
    assert.equal((await syncMod.onRequestPost(await ctxFor('https://note.echohaoran.top/api/billing/nowpay/sync', 'POST', { cookie, origin: 'https://note.echohaoran.top' }, { ...envBase, ALIPAY_PUBLIC_KEY: '' }))).status, 503);

    // Case A: user paid 100 points, sync credits once; repeated sync does not double-credit
    gw.state.remaining = 100;
    const r1 = await postSync();
    assert.equal(r1.status, 200);
    const j1 = await r1.json();
    assert.equal(j1.creditedPoints, 100);
    assert.equal(j1.newBalance, 100);
    assert.equal(j1.ledgerEntry.reason, 'recharge_nowpay');
    assert.ok(String(j1.ledgerEntry.ref_key).startsWith('nowpay:'));

    const r2 = await postSync();
    const j2 = await r2.json();
    assert.equal(j2.creditedPoints, 0);
    assert.equal(j2.newBalance, 100);
    const countA = sqlite.prepare("SELECT COUNT(*) AS c FROM point_ledger WHERE reason = 'recharge_nowpay'").get() as { c: number };
    assert.equal(countA.c, 1);

    // Case B: insufficient balance never credits points
    gw.state.remaining = 0;
    gw.state.verifyMode = 'insufficient';
    sqlite.exec("INSERT INTO nowpay_consume_requests (out_request_no, user_id, external_buyer_id, out_product_id, amount, consume_reason, status) VALUES ('stale_insuff', 1, 'echonote_u1', '" + PRODUCT_ID + "', 500, 'test', 'PENDING')");
    const insuff = await postSync();
    const insJ = await insuff.json();
    assert.equal(insJ.creditedPoints, 0);
    assert.equal(insJ.newBalance, 100);
    gw.state.verifyMode = 'succeed';

    // Case C: network timeout after Alipay actually deducted -> recovered via quota.refresh, never re-deducted
    gw.state.remaining = 1000;
    gw.state.verifyMode = 'timeout_once';
    const c1 = await postSync();
    const cj1 = await c1.json();
    assert.equal(cj1.creditedPoints, 1000, JSON.stringify(cj1));
    assert.equal(cj1.newBalance, 1100);
    const remainingAfterTimeout = gw.state.remaining;
    const c2 = await postSync();
    const cj2 = await c2.json();
    assert.equal(cj2.creditedPoints, 0);
    assert.equal(cj2.newBalance, 1100);
    assert.equal(gw.state.remaining, remainingAfterTimeout);
    gw.state.verifyMode = 'succeed';

    // Case D: PROCESSING -> quota.refresh returns SUCCEEDED -> credits once
    gw.state.remaining = 3200;
    gw.state.verifyMode = 'processing_then_succeed';
    const d1 = await postSync();
    const dj1 = await d1.json();
    assert.equal(dj1.creditedPoints, 3200, JSON.stringify(dj1));
    assert.equal(dj1.newBalance, 4300);
    const verifyMethodCount = gw.state.calls.filter((c) => c.method === 'alipay.aipay.nowpaydirect.quota.verify' && c.biz.amount === 3200).length;
    assert.equal(verifyMethodCount, 1);
    gw.state.verifyMode = 'succeed';

    const ledger = sqlite.prepare("SELECT delta_points FROM point_ledger ORDER BY id").all() as { delta_points: number }[];
    assert.equal(ledger.reduce((s, r) => s + r.delta_points, 0), 4300);
  } finally {
    gw.restore();
  }
});

test('BubbleFilter is removed from source layout and Header keeps auth + My Space entry', async () => {
  const layout = fs.readFileSync(new URL('../src/layouts/BaseLayout.astro', import.meta.url), 'utf-8');
  assert.ok(!layout.includes('BubbleFilter'));
  assert.ok(!layout.includes('showBubbleBar'));
  assert.ok(layout.includes('id="auth-area"'));
  assert.ok(!fs.existsSync(new URL('../src/components/BubbleFilter.astro', import.meta.url)));
});
