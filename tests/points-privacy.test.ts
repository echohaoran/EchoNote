import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { importTs } from '../scripts/_ts-loader.mjs';

const SECRET = 'test-secret-for-echonote-points-and-privacy-32chars!';

function makeD1(sqlite: DatabaseSync) {
  return {
    prepare(sql: string) {
      let binds: unknown[] = [];
      const stmt = {
        bind(...args: unknown[]) {
          binds = args;
          return stmt;
        },
        async first<T = unknown>() {
          const row = sqlite.prepare(sql).get(...(binds as never[]));
          return (row || null) as T | null;
        },
        async all<T = unknown>() {
          const rows = sqlite.prepare(sql).all(...(binds as never[]));
          return { results: rows as T[], success: true };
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

async function setupHarness() {
  const auth = await importTs('functions/_lib/auth.ts');
  const points = await importTs('functions/_lib/points.ts');
  const cbMod = await importTs('functions/api/auth/callback.ts');
  const githubAuth = await importTs('functions/api/auth/github.ts');
  const meItems = await importTs('functions/api/me/items.ts');
  const meItemById = await importTs('functions/api/me/items/[id].ts');
  const meWallet = await importTs('functions/api/me/wallet.ts');
  const pubItems = await importTs('functions/api/items/index.ts');
  const mcp = await importTs('functions/mcp.ts');
  const unlockMod = await importTs('functions/api/items/[slug]/unlock.ts');
  const pricingMod = await importTs('functions/api/admin/pricing.ts');
  const subItem = await importTs('functions/api/admin/submissions/[id].ts');

  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf-8'));
  sqlite.exec(fs.readFileSync(new URL('../db/migrations/002_admin_metrics.sql', import.meta.url), 'utf-8'));
  // Apply 003 (ALTERs + DDL). Running twice on idempotent parts only to verify safety of DDL.
  sqlite.exec(fs.readFileSync(new URL('../db/migrations/003_points_privacy_referral.sql', import.meta.url), 'utf-8'));
  const ddlOnly = fs.readFileSync(new URL('../db/migrations/003_points_privacy_referral.sql', import.meta.url), 'utf-8')
    .split('\n').filter((l) => !l.startsWith('ALTER TABLE')).join('\n');
  sqlite.exec(ddlOnly);
  sqlite.exec(fs.readFileSync(new URL('../migrations/0004_prompt_gallery_fields.sql', import.meta.url), 'utf-8').replace(/^ALTER TABLE.*$/gm, '') || '');
  for (const stmt of [
    "ALTER TABLE items ADD COLUMN icon_seed TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE items ADD COLUMN kind TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE items ADD COLUMN prompt_en TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE items ADD COLUMN media_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE items ADD COLUMN poster_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE items ADD COLUMN model TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE items ADD COLUMN aspect TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE items ADD COLUMN prompt_meta TEXT NOT NULL DEFAULT '{}'",
  ]) {
    try { sqlite.exec(stmt); } catch {}
  }

  const env = {
    DB: makeD1(sqlite),
    SESSION_SECRET: SECRET,
    ADMIN_GITHUB_LOGINS: 'echohaoran',
    GITHUB_CLIENT_ID: 'client-id',
    GITHUB_CLIENT_SECRET: 'client-secret',
  };

  function insertUser(id: number, githubId: number, login: string) {
    sqlite.prepare('INSERT INTO users (id, github_id, login, name, avatar_url, is_admin) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, githubId, login, login, '', login === 'echohaoran' ? 1 : 0);
  }

  async function cookieFor(login: string, uid?: number) {
    const row = uid ? { id: uid } : sqlite.prepare('SELECT id FROM users WHERE login = ?').get(login) as { id: number } | undefined;
    const id = row?.id ?? 9999;
    const token = await auth.signSession({ uid: id, login, name: login, exp: Math.floor(Date.now() / 1000) + 3600 }, SECRET);
    return `plaza_session=${token}`;
  }

  function makeCtx(url: string, method = 'GET', opts: { cookie?: string; origin?: string; body?: unknown; id?: string; slug?: string } = {}) {
    const headers: Record<string, string> = { 'User-Agent': 'Mozilla/5.0' };
    if (opts.cookie) headers.Cookie = opts.cookie;
    if (opts.origin) headers.Origin = opts.origin;
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    const request = new Request(url, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    return {
      request, env,
      params: { ...(opts.id !== undefined ? { id: opts.id } : {}), ...(opts.slug !== undefined ? { slug: opts.slug } : {}) },
      next: async () => new Response('ok'),
      waitUntil: () => {}, passThroughOnException: () => {}, data: {},
    } as never;
  }

  function mockGithubOAuth(githubUser: { id: number; login: string }) {
    globalThis.fetch = (async (input: string | URL | Request) => {
      const u = String(input);
      if (u.includes('github.com/login/oauth/access_token')) {
        return new Response(JSON.stringify({ access_token: 'gho_test' }), { headers: { 'Content-Type': 'application/json' } });
      }
      if (u.includes('api.github.com/user')) {
        return new Response(JSON.stringify({ ...githubUser, name: githubUser.login, avatar_url: '' }), { headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('nf', { status: 404 });
    }) as typeof fetch;
  }

  return {
    env, sqlite, auth, points, cbMod, githubAuth, meItems, meItemById, meWallet, pubItems, mcp,
    unlockMod, pricingMod, subItem, insertUser, cookieFor, makeCtx, mockGithubOAuth,
  };
}

const origin = 'https://note.echohaoran.top';

test('OAuth uses minimal read:user scope (never requests repo scope) and propagates ref cookie', async (t) => {
  const h = await setupHarness();
  const res = await h.githubAuth.onRequestGet(h.makeCtx(`${origin}/api/auth/github?next=/me/&ref=ECHO8A2K`));
  assert.equal(res.status, 302);
  const loc = new URL(res.headers.get('Location')!);
  assert.equal(loc.searchParams.get('scope'), 'read:user');
  assert.ok(!loc.searchParams.get('scope')!.includes('repo'));
  const cookies = res.headers.getSetCookie();
  assert.ok(cookies.some((c: string) => c.startsWith('oauth_ref=ECHO8A2K')));
});

test('welcome bonus grants exactly 100 integer points on first login, idempotent on re-login and wallet read', async () => {
  const h = await setupHarness();
  const origFetch = globalThis.fetch;
  try {
    h.mockGithubOAuth({ id: 5001, login: 'newbie' });
    const r1 = await h.cbMod.onRequestGet(h.makeCtx(`${origin}/api/auth/callback?code=c1&state=st1`, 'GET', { cookie: 'oauth_state=st1' }));
    assert.equal(r1.status, 302);
    const uid = Number((h.sqlite.prepare('SELECT id FROM users WHERE github_id = 5001').get() as { id: number }).id);

    const walletRow = h.sqlite.prepare('SELECT balance_points, total_earned FROM user_wallets WHERE user_id = ?').get(uid) as { balance_points: number; total_earned: number };
    assert.equal(walletRow.balance_points, 100);
    assert.equal(walletRow.total_earned, 100);
    assert.equal(Number.isInteger(walletRow.balance_points), true);

    // Repeat login + repeat wallet fetch: never double-grant
    await h.cbMod.onRequestGet(h.makeCtx(`${origin}/api/auth/callback?code=c2&state=st2`, 'GET', { cookie: 'oauth_state=st2' }));
    const cookie = await h.cookieFor('newbie', uid);
    await h.meWallet.onRequestGet(h.makeCtx(`${origin}/api/me/wallet`, 'GET', { cookie }));
    await h.meWallet.onRequestGet(h.makeCtx(`${origin}/api/me/wallet`, 'GET', { cookie }));
    const ledgerCount = (h.sqlite.prepare('SELECT COUNT(*) AS c FROM point_ledger WHERE user_id = ?').get(uid) as { c: number }).c;
    const bal = (h.sqlite.prepare('SELECT balance_points FROM user_wallets WHERE user_id = ?').get(uid) as { balance_points: number }).balance_points;
    assert.equal(ledgerCount, 1);
    assert.equal(bal, 100);

    // referral_code lazy-generated 8 uppercase alphanumeric chars
    const code = (h.sqlite.prepare('SELECT referral_code FROM users WHERE id = ?').get(uid) as { referral_code: string }).referral_code;
    assert.match(code, /^[A-Z0-9]{8}$/);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('referral reward grants +100 to inviter (plus own +100 welcome), blocks self-referral, repeat bind, and existing users', async () => {
  const h = await setupHarness();
  const origFetch = globalThis.fetch;
  try {
    // Inviter exists with referral code REFERAAA
    h.insertUser(10, 9010, 'inviter');
    h.sqlite.prepare('UPDATE users SET referral_code = ? WHERE id = 10').run('REFERAAA');
    await h.points.grantWelcomeBonus(h.env.DB, 10);

    // Self referral: inviter's own new session cannot bind to itself
    const selfBind = await h.points.grantReferralReward(h.env.DB, 10, 'REFERAAA');
    assert.equal(selfBind.granted, false);
    assert.equal(selfBind.reason, 'self_referral');

    // New user B registers via referral link cookie oauth_ref=REFERAAA
    h.mockGithubOAuth({ id: 9002, login: 'friendB' });
    await h.cbMod.onRequestGet(h.makeCtx(`${origin}/api/auth/callback?code=b1&state=sB`, 'GET', { cookie: 'oauth_state=sB; oauth_ref=REFERAAA' }));
    const inviterBal = (h.sqlite.prepare('SELECT balance_points FROM user_wallets WHERE user_id = 10').get() as { balance_points: number }).balance_points;
    assert.equal(inviterBal, 200, 'inviter gets 100 welcome + 100 referral');
    const friendBal = (h.sqlite.prepare('SELECT w.balance_points FROM user_wallets w JOIN users u ON u.id = w.user_id WHERE u.login = \'friendB\'').get() as { balance_points: number }).balance_points;
    assert.equal(friendBal, 100, 'invitee gets 100 welcome');

    // Repeating OAuth callback for same user B (existing user) never re-rewards inviter
    await h.cbMod.onRequestGet(h.makeCtx(`${origin}/api/auth/callback?code=b2&state=sB2`, 'GET', { cookie: 'oauth_state=sB2; oauth_ref=REFERAAA' }));
    const inviterBalAfter = (h.sqlite.prepare('SELECT balance_points FROM user_wallets WHERE user_id = 10').get() as { balance_points: number }).balance_points;
    assert.equal(inviterBalAfter, 200);

    // Direct repeat bind attempt on user B blocked
    const bindAgain = await h.points.grantReferralReward(h.env.DB, 2, 'REFERAAA');
    assert.equal(bindAgain.granted, false);

    // New user C using non-existent code gets only welcome 100
    h.mockGithubOAuth({ id: 9003, login: 'friendC' });
    await h.cbMod.onRequestGet(h.makeCtx(`${origin}/api/auth/callback?code=c3&state=sC`, 'GET', { cookie: 'oauth_state=sC; oauth_ref=NOPECODE' }));
    const cBal = (h.sqlite.prepare('SELECT w.balance_points FROM user_wallets w JOIN users u ON u.id = w.user_id WHERE u.login = \'friendC\'').get() as { balance_points: number }).balance_points;
    assert.equal(cBal, 100);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('private items: strong server-side isolation from public API, /mcp, and other users; owner CRUD & publish flow', async () => {
  const h = await setupHarness();
  h.insertUser(21, 8001, 'alice');
  h.insertUser(22, 8002, 'bob');
  const aliceCookie = await h.cookieFor('alice', 21);
  const bobCookie = await h.cookieFor('bob', 22);

  // Unauthenticated /api/me/items -> 401
  const unauth = await h.meItems.onRequestGet(h.makeCtx(`${origin}/api/me/items`));
  assert.equal(unauth.status, 401);

  // Alice creates a private item via /api/items (main submit endpoint)
  const createPriv = await h.pubItems.onRequestPost(h.makeCtx(`${origin}/api/items`, 'POST', {
    cookie: aliceCookie, origin,
    body: { type: 'skill', title: 'Alice Secret Skill', summary: 'Private secret summary only', content: 'SECRET-CONTENT-DO-NOT-LEAK-1234567890', visibility: 'private', tags: ['secret'] },
  }));
  assert.equal(createPriv.status, 201);
  const createdPriv = (await createPriv.json()).item;
  assert.equal(createdPriv.visibility, 'private');
  assert.equal(createdPriv.status, 'approved');

  // Also create a public pending item for comparison
  const createPub = await h.pubItems.onRequestPost(h.makeCtx(`${origin}/api/items`, 'POST', {
    cookie: aliceCookie, origin,
    body: { type: 'skill', title: 'Alice Public Skill', summary: 'Public summary here', content: 'Public body content 1234567890', visibility: 'public' },
  }));
  const createdPub = (await createPub.json()).item;
  assert.equal(createdPub.status, 'pending');

  // Public /api/items never contains private item
  const pubJson = await (await h.pubItems.onRequestGet(h.makeCtx(`${origin}/api/items`))).json();
  assert.ok(!pubJson.items.some((i: any) => String(i.content).includes('SECRET-CONTENT') || i.slug === createdPriv.slug));

  const mcpGet = await (await h.mcp.onRequestPost(h.makeCtx(`${origin}/mcp`, 'POST', {
    body: { jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'get_item', arguments: { ref: createdPriv.slug } } },
  }))).text();
  assert.ok(!mcpGet.includes('SECRET-CONTENT'), '/mcp get_item must never return private content');
  const mcpResources = await (await h.mcp.onRequestPost(h.makeCtx(`${origin}/mcp`, 'POST', {
    body: { jsonrpc: '2.0', id: 10, method: 'resources/list', params: {} },
  }))).text();
  assert.ok(!mcpResources.includes(createdPriv.slug), '/mcp resources/list must never list private slug');

  // Search API q=Alice Secret also excludes private
  const searchJson = await (await h.pubItems.onRequestGet(h.makeCtx(`${origin}/api/items?q=${encodeURIComponent('Alice Secret')}`))).json();
  assert.ok(!searchJson.items.some((i: any) => i.slug === createdPriv.slug));

  // /mcp search_items and resources/list never expose private item
  const rpcRes = await h.mcp.onRequestPost(h.makeCtx(`${origin}/mcp`, 'POST', {
    body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'search_items', arguments: { query: 'SECRET-CONTENT' } } },
  }));
  assert.ok(!(await rpcRes.text()).includes('Alice Secret Skill'));
  const rpcList = await h.mcp.onRequestPost(h.makeCtx(`${origin}/mcp`, 'POST', {
    body: { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
  }));
  assert.equal(rpcList.status, 200);

  // Owner sees it via /api/me/items with full content
  const mineRes = await h.meItems.onRequestGet(h.makeCtx(`${origin}/api/me/items`, 'GET', { cookie: aliceCookie }));
  assert.equal(mineRes.status, 200);
  const mineData = await mineRes.json();
  assert.ok(mineData.items.some((i: any) => i.slug === createdPriv.slug && i.content.includes('SECRET-CONTENT')));

  // Bob cannot read, update, or delete Alice's private item
  const bobGet = await h.meItemById.onRequestGet(h.makeCtx(`${origin}/api/me/items/${createdPriv.id}`, 'GET', { cookie: bobCookie, id: String(createdPriv.id) }));
  assert.equal(bobGet.status, 404);
  const bobPatch = await h.meItemById.onRequestPatch(h.makeCtx(`${origin}/api/me/items/${createdPriv.id}`, 'PATCH', {
    cookie: bobCookie, origin, id: String(createdPriv.id), body: { title: 'Hacked by Bob' },
  }));
  assert.equal(bobPatch.status, 404);
  const bobDel = await h.meItemById.onRequestDelete(h.makeCtx(`${origin}/api/me/items/${createdPriv.id}`, 'DELETE', {
    cookie: bobCookie, origin, id: String(createdPriv.id),
  }));
  assert.equal(bobDel.status, 404);

  // Bob CAN create private via /api/me/items (approved immediately)
  const bobCreate = await h.meItems.onRequestPost(h.makeCtx(`${origin}/api/me/items`, 'POST', {
    cookie: bobCookie, origin,
    body: { type: 'mcp', title: 'Bob Private MCP', summary: 'Bob own MCP config', content: '{"mcpServers":{"x":{"command":"echo"}}}', visibility: 'private' },
  }));
  assert.equal(bobCreate.status, 201);

  // Alice switches private -> public: automatically status='pending'
  const switchPub = await h.meItemById.onRequestPatch(h.makeCtx(`${origin}/api/me/items/${createdPriv.id}`, 'PATCH', {
    cookie: aliceCookie, origin, id: String(createdPriv.id), body: { visibility: 'public' },
  }));
  assert.equal(switchPub.status, 200);
  const switched = (await switchPub.json()).item;
  assert.equal(switched.visibility, 'public');
  assert.equal(switched.status, 'pending');

  // Alice edits title, deletes another own item via /api/me/items
  const rename = await h.meItemById.onRequestPatch(h.makeCtx(`${origin}/api/me/items/${createdPriv.id}`, 'PATCH', {
    cookie: aliceCookie, origin, id: String(createdPriv.id), body: { title: 'Alice Renamed Draft', visibility: 'private' },
  }));
  assert.equal((await rename.json()).item.title, 'Alice Renamed Draft');
  const aliceDel = await h.meItemById.onRequestDelete(h.makeCtx(`${origin}/api/me/items/${createdPub.id}`, 'DELETE', {
    cookie: aliceCookie, origin, id: String(createdPub.id),
  }));
  assert.equal(aliceDel.status, 200);
});

test('points unlock: atomic deduction, repeat unlock idempotency, insufficient balance block, admin/author exemption, price=0 free', async () => {
  const h = await setupHarness();
  h.insertUser(31, 7001, 'buyer');
  h.insertUser(32, 7002, 'creator');
  h.insertUser(33, 7003, 'echohaoran');
  h.sqlite.prepare("UPDATE users SET is_admin = 1 WHERE login = 'echohaoran'").run();

  h.sqlite.prepare(`INSERT INTO items (slug, type, title, summary, content, author_id, author_login, status, visibility, is_official, price_points)
    VALUES ('orig-paid-1', 'skill', 'Original Paid One', 'Premium original skill', 'PAID-PREMIUM-BODY-CONTENT-XYZ', 32, 'creator', 'approved', 'public', 1, 10)`).run();
  h.sqlite.prepare(`INSERT INTO items (slug, type, title, summary, content, author_id, author_login, status, visibility, is_official, price_points)
    VALUES ('free-pub-1', 'skill', 'Free Public Skill', 'Always free skill', 'FREE-BODY-CONTENT', NULL, 'community', 'approved', 'public', 0, 0)`).run();

  const buyerCookie = await h.cookieFor('buyer', 31);
  await h.points.grantWelcomeBonus(h.env.DB, 31); // balance = 100

  // GET before unlock: locked, price 10, balance 100
  const statusBefore = await (await h.unlockMod.onRequestGet(h.makeCtx(`${origin}/api/items/orig-paid-1/unlock`, 'GET', { cookie: buyerCookie, slug: 'orig-paid-1' }))).json();
  assert.equal(statusBefore.unlocked, false);
  assert.equal(statusBefore.price_points, 10);

  // Unlock POST: deducts 10 -> 90
  const u1 = await (await h.unlockMod.onRequestPost(h.makeCtx(`${origin}/api/items/orig-paid-1/unlock`, 'POST', { cookie: buyerCookie, slug: 'orig-paid-1' }))).json();
  assert.equal(u1.ok, true);
  assert.equal(u1.charged, 10);
  assert.equal(u1.balance_points, 90);
  assert.equal(u1.item.content, 'PAID-PREMIUM-BODY-CONTENT-XYZ');

  // Repeat unlock: charges 0
  const u2 = await (await h.unlockMod.onRequestPost(h.makeCtx(`${origin}/api/items/orig-paid-1/unlock`, 'POST', { cookie: buyerCookie, slug: 'orig-paid-1' }))).json();
  assert.equal(u2.alreadyUnlocked, true);
  assert.equal(u2.charged, 0);
  assert.equal(u2.balance_points, 90);

  // Also public /api/items returns full content to unlocked buyer but masks locked content to strangers
  const buyerList = await (await h.pubItems.onRequestGet(h.makeCtx(`${origin}/api/items`, 'GET', { cookie: buyerCookie }))).json();
  assert.ok(buyerList.items.find((i: any) => i.slug === 'orig-paid-1').content === 'PAID-PREMIUM-BODY-CONTENT-XYZ');
  const anonList = await (await h.pubItems.onRequestGet(h.makeCtx(`${origin}/api/items`))).json();
  const masked = anonList.items.find((i: any) => i.slug === 'orig-paid-1');
  assert.equal(masked.content, '');
  assert.equal(masked.locked, true);

  // Insufficient balance: buyer tries to buy 200-point item with 90 -> 402 and balance unchanged
  h.sqlite.prepare(`INSERT INTO items (slug, type, title, summary, content, author_id, author_login, status, visibility, is_official, price_points)
    VALUES ('orig-exp-1', 'bot', 'Expensive Bot', 'Expensive original preset', 'EXPENSIVE-BODY-XYZ12345', 32, 'creator', 'approved', 'public', 1, 200)`).run();
  const poorRes = await h.unlockMod.onRequestPost(h.makeCtx(`${origin}/api/items/orig-exp-1/unlock`, 'POST', { cookie: buyerCookie, slug: 'orig-exp-1' }));
  assert.equal(poorRes.status, 402);
  assert.equal((h.sqlite.prepare('SELECT balance_points FROM user_wallets WHERE user_id = 31').get() as { balance_points: number }).balance_points, 90);

  // Author and admin unlock without deduction
  const authorRes = await (await h.unlockMod.onRequestPost(h.makeCtx(`${origin}/api/items/orig-paid-1/unlock`, 'POST', { cookie: await h.cookieFor('creator', 32), slug: 'orig-paid-1' }))).json();
  assert.equal(authorRes.charged, 0);
  const adminCookie = await h.cookieFor('echohaoran', 33);
  await h.points.grantWelcomeBonus(h.env.DB, 33);
  const adminRes = await (await h.unlockMod.onRequestPost(h.makeCtx(`${origin}/api/items/orig-exp-1/unlock`, 'POST', { cookie: adminCookie, slug: 'orig-exp-1' }))).json();
  assert.equal(adminRes.charged, 0);

  // price=0 item free without auth
  const freeRes = await (await h.unlockMod.onRequestGet(h.makeCtx(`${origin}/api/items/free-pub-1/unlock`, 'GET', { slug: 'free-pub-1' }))).json();
  assert.equal(freeRes.unlocked, true);

  // Unauthenticated unlock POST -> 401
  const unauthUnlock = await h.unlockMod.onRequestPost(h.makeCtx(`${origin}/api/items/orig-paid-1/unlock`, 'POST', { slug: 'orig-paid-1' }));
  assert.equal(unauthUnlock.status, 401);
});

test('/admin single-item and section pricing: 401 unauthenticated, 403 non-admin / non-official host, 200 admin, integer validation & MCP safety guard', async () => {
  const h = await setupHarness();
  h.insertUser(51, 6001, 'echohaoran');
  const adminCookie = await h.cookieFor('echohaoran', 51);
  const userCookie = await h.cookieFor('notadmin', 99);

  h.sqlite.prepare(`INSERT INTO items (id, slug, type, title, summary, content, author_login, status, visibility, is_official, price_points)
    VALUES (201, 'adm-skill-1', 'skill', 'Admin Skill One', 'Summary for skill', 'Body content one two three', 'community', 'approved', 'public', 0, 0)`).run();
  h.sqlite.prepare(`INSERT INTO items (id, slug, type, title, summary, content, author_login, status, visibility, is_official, price_points)
    VALUES (202, 'adm-mcp-1', 'mcp', 'Public MCP Must Stay Free', 'MCP summary here', '{"mcpServers":{}}', 'community', 'approved', 'public', 0, 0)`).run();

  // Unauthenticated 401
  const u401 = await h.pricingMod.onRequestGet(h.makeCtx(`${origin}/api/admin/pricing`, 'GET'));
  assert.equal(u401.status, 401);
  const u401Patch = await h.subItem.onRequestPatch(h.makeCtx(`${origin}/api/admin/submissions/201`, 'PATCH', { body: { price_points: 10 }, id: '201' }));
  assert.equal(u401Patch.status, 401);

  // Non-admin 403
  const f403 = await h.pricingMod.onRequestPost(h.makeCtx(`${origin}/api/admin/pricing`, 'POST', { cookie: userCookie, origin, body: { section_key: 'skill', default_price_points: 10 } }));
  assert.equal(f403.status, 403);

  // pages.dev host 403 even with admin session
  const dev403 = await h.pricingMod.onRequestGet(h.makeCtx('https://echonote-9q8.pages.dev/api/admin/pricing', 'GET', { cookie: adminCookie }));
  assert.equal(dev403.status, 403);

  // Invalid price_points rejected (negative / float)
  const negRes = await h.subItem.onRequestPatch(h.makeCtx(`${origin}/api/admin/submissions/201`, 'PATCH', { cookie: adminCookie, origin, body: { price_points: -5 }, id: '201' }));
  assert.equal(negRes.status, 400);
  const floatRes = await h.subItem.onRequestPatch(h.makeCtx(`${origin}/api/admin/submissions/201`, 'PATCH', { cookie: adminCookie, origin, body: { price_points: 1.5 }, id: '201' }));
  assert.equal(floatRes.status, 400);

  // Valid PATCH updates is_official, price_points, featured, status, visibility
  const okPatch = await h.subItem.onRequestPatch(h.makeCtx(`${origin}/api/admin/submissions/201`, 'PATCH', {
    cookie: adminCookie, origin, id: '201',
    body: { is_official: true, price_points: 10, featured: true, status: 'approved', visibility: 'public' },
  }));
  assert.equal(okPatch.status, 200);
  const patched = (await okPatch.json()).item;
  assert.equal(patched.is_official, 1);
  assert.equal(patched.price_points, 10);
  assert.equal(patched.featured, 1);

  // Section pricing: set skill default 50 and apply_to_existing with official_only=true
  const secRes = await h.pricingMod.onRequestPost(h.makeCtx(`${origin}/api/admin/pricing`, 'POST', {
    cookie: adminCookie, origin,
    body: { section_key: 'skill', default_price_points: 50, official_only: true, apply_to_existing: true },
  }));
  assert.equal(secRes.status, 200);
  const secData = await secRes.json();
  assert.equal(secData.applied_count, 1);
  // item 201 (official) updated to 50, public MCP untouched
  assert.equal((h.sqlite.prepare('SELECT price_points FROM items WHERE id = 201').get() as { price_points: number }).price_points, 50);

  // Even if official_only=false explicitly requested, MCP and private items remain free
  await h.pricingMod.onRequestPost(h.makeCtx(`${origin}/api/admin/pricing`, 'POST', {
    cookie: adminCookie, origin,
    body: { section_key: 'mcp', default_price_points: 99, official_only: false, apply_to_existing: true },
  }));
  assert.equal((h.sqlite.prepare('SELECT price_points FROM items WHERE id = 202').get() as { price_points: number }).price_points, 0);

  // Overview includes ops metrics and pricing GET lists 5 sections
  const listPricing = await (await h.pricingMod.onRequestGet(h.makeCtx(`${origin}/api/admin/pricing`, 'GET', { cookie: adminCookie }))).json();
  assert.equal(listPricing.sections.length, 5);
});

test('SEO guards: /me not in sitemap, robots disallows /me, /me page has noindex and zero ads', () => {
  const sitemapSrc = fs.readFileSync(new URL('../src/pages/sitemap.xml.ts', import.meta.url), 'utf-8');
  assert.ok(!sitemapSrc.includes('/me/'));
  assert.ok(!sitemapSrc.includes('/admin'));
  const robots = fs.readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf-8');
  assert.ok(robots.includes('Disallow: /me'));
  const mePage = fs.readFileSync(new URL('../src/pages/me/index.astro', import.meta.url), 'utf-8');
  assert.ok(mePage.includes('robots="noindex, nofollow"'));
  assert.ok(!mePage.includes('NoteFooterAd'));
  assert.ok(!mePage.includes('adsbygoogle'));
});
