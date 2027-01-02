import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { importTs } from '../scripts/_ts-loader.mjs';

const SECRET = 'test-secret-for-echonote-admin-unit-tests-32chars+';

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
  const adminFn = await importTs('functions/admin.ts');
  const overview = await importTs('functions/api/admin/overview.ts');
  const subs = await importTs('functions/api/admin/submissions.ts');
  const subItem = await importTs('functions/api/admin/submissions/[id].ts');
  const legacyItem = await importTs('functions/api/admin/items/[id].ts');
  const track = await importTs('functions/api/metrics/track.ts');
  const githubAuth = await importTs('functions/api/auth/github.ts');

  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf-8'));
  sqlite.exec(fs.readFileSync(new URL('../db/migrations/002_admin_metrics.sql', import.meta.url), 'utf-8'));
  sqlite.exec(`INSERT INTO items (id, slug, type, title, summary, content, url, tags, author_login, status, featured) VALUES
    (1, 'p-one', 'prompt', 'Prompt One', 'Summary one', 'Content body one two three', 'https://example.com', '["AI"]', 'alice', 'pending', 0),
    (2, 'p-two', 'skill', 'Skill Two', 'Summary two', 'Content body two three four', '', '[]', 'bob', 'approved', 1),
    (3, 'p-three', 'tool', 'Tool Three', 'Summary three', 'Content body three four five', '', '[]', 'carol', 'rejected', 0)`);

  const env = {
    DB: makeD1(sqlite),
    SESSION_SECRET: SECRET,
    ADMIN_GITHUB_LOGINS: 'echohaoran',
    GITHUB_CLIENT_ID: 'client-id',
    GITHUB_CLIENT_SECRET: 'client-secret',
  };

  async function cookieFor(login: string) {
    const token = await auth.signSession({ uid: 42, login, name: login, exp: Math.floor(Date.now() / 1000) + 3600 }, SECRET);
    return `plaza_session=${token}`;
  }

  function makeCtx(url: string, method = 'GET', opts: { cookie?: string; origin?: string; body?: unknown; id?: string; referer?: string; ua?: string } = {}) {
    const headers: Record<string, string> = {};
    if (opts.cookie) headers.Cookie = opts.cookie;
    if (opts.origin) headers.Origin = opts.origin;
    if (opts.referer) headers.Referer = opts.referer;
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    headers['User-Agent'] = opts.ua || 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131 Safari/537.36';
    const request = new Request(url, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    return {
      request,
      env,
      params: opts.id ? { id: opts.id } : {},
      next: async () => new Response('next'),
      waitUntil: () => {},
      passThroughOnException: () => {},
      data: {},
    } as never;
  }

  return { env, sqlite, auth, adminFn, overview, subs, subItem, legacyItem, track, githubAuth, cookieFor, makeCtx };
}

test('admin auth: *.pages.dev, localhost and other domains are rejected with 403 and no-store/noindex', async () => {
  const h = await setupHarness();
  const cookie = await h.cookieFor('echohaoran');
  for (const url of [
    'https://echonote-9q8.pages.dev/admin',
    'https://note.echohaoran.top.pages.dev/admin',
    'http://localhost:8788/admin',
    'https://evil.example.com/admin',
    'https://echonote-9q8.pages.dev/api/admin/overview',
  ]) {
    const isApi = url.includes('/api/');
    const res = isApi
      ? await h.overview.onRequestGet(h.makeCtx(url, 'GET', { cookie }))
      : await h.adminFn.onRequest(h.makeCtx(url, 'GET', { cookie }));
    assert.equal(res.status, 403, `${url} should be 403`);
    assert.equal(res.headers.get('Cache-Control')?.includes('no-store'), true);
    assert.equal(res.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  }
});

test('admin auth: unauthenticated gets gate page without data, and 401 on APIs; OAuth next is safe and round-trips', async () => {
  const h = await setupHarness();
  const gate = await h.adminFn.onRequest(h.makeCtx('https://note.echohaoran.top/admin'));
  assert.equal(gate.status, 401);
  const html = await gate.text();
  assert.match(html, /仅限管理员 GitHub 登录/);
  assert.match(html, /\/api\/auth\/github\?next=\/admin/);
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.ok(!html.includes('id="sub-list"'), 'gate page must not include console markup');
  assert.ok(!html.includes('adsbygoogle'), 'gate page must not load ads');
  assert.equal(gate.headers.get('X-Robots-Tag'), 'noindex, nofollow');

  const apiRes = await h.overview.onRequestGet(h.makeCtx('https://note.echohaoran.top/api/admin/overview'));
  assert.equal(apiRes.status, 401);
  const listRes = await h.subs.onRequestGet(h.makeCtx('https://note.echohaoran.top/api/admin/submissions'));
  assert.equal(listRes.status, 401);

  const loginRes = await h.githubAuth.onRequestGet(h.makeCtx('https://note.echohaoran.top/api/auth/github?next=/admin'));
  assert.equal(loginRes.status, 302);
  const cookies = loginRes.headers.getSetCookie();
  assert.ok(cookies.some((c: string) => c.includes('oauth_next=%2Fadmin')));
  assert.ok(cookies.some((c: string) => c.includes('oauth_state=')));
  assert.equal(h.auth, h.auth);

  // open redirect attempts rejected by sanitizeNextPath
  const evil = await h.githubAuth.onRequestGet(h.makeCtx('https://note.echohaoran.top/api/auth/github?next=//evil.com/admin'));
  assert.equal(evil.status, 302);
  assert.ok(evil.headers.getSetCookie().some((c: string) => c.includes('oauth_next=%2Fsubmit%2F')));
});

test('admin auth: non-echohaoran user gets 403 on page and APIs, fail-closed when ADMIN_GITHUB_LOGINS empty', async () => {
  const h = await setupHarness();
  const cookie = await h.cookieFor('someotheruser');
  const pageRes = await h.adminFn.onRequest(h.makeCtx('https://note.echohaoran.top/admin', 'GET', { cookie }));
  assert.equal(pageRes.status, 403);
  const body = await pageRes.text();
  assert.match(body, /无管理员权限/);
  assert.ok(!body.includes('id="sub-list"'), 'forbidden page must not include console markup');

  for (const url of [
    'https://note.echohaoran.top/api/admin/overview',
    'https://note.echohaoran.top/api/admin/submissions',
    'https://note.echohaoran.top/api/admin/items',
  ]) {
    const res = url.endsWith('items')
      ? await h.subs.onRequestGet(h.makeCtx(url, 'GET', { cookie }))
      : await h.overview.onRequestGet(h.makeCtx(url, 'GET', { cookie }));
    assert.equal(res.status, 403);
  }
  const patchForbidden = await h.subItem.onRequestPatch(h.makeCtx('https://note.echohaoran.top/api/admin/submissions/1', 'PATCH', {
    cookie,
    origin: 'https://note.echohaoran.top',
    body: { status: 'approved' },
    id: '1',
  }));
  assert.equal(patchForbidden.status, 403);
  assert.equal(h.sqlite.prepare('SELECT status FROM items WHERE id = 1').get()!.status, 'pending');

  // fail-closed if env whitelist empty
  h.env.ADMIN_GITHUB_LOGINS = '';
  const emptyWhitelist = await h.adminFn.onRequest(h.makeCtx('https://note.echohaoran.top/admin', 'GET', { cookie: await h.cookieFor('echohaoran') }));
  assert.equal(emptyWhitelist.status, 403);
  const emptyApi = await h.overview.onRequestGet(h.makeCtx('https://note.echohaoran.top/api/admin/overview', 'GET', { cookie: await h.cookieFor('echohaoran') }));
  assert.equal(emptyApi.status, 403);
});

test('admin API: CSRF check rejects missing or foreign Origin/Referer on mutations', async () => {
  const h = await setupHarness();
  const cookie = await h.cookieFor('echohaoran');
  const noOrigin = await h.subItem.onRequestPatch(h.makeCtx('https://note.echohaoran.top/api/admin/submissions/1', 'PATCH', {
    cookie,
    body: { status: 'approved' },
    id: '1',
  }));
  assert.equal(noOrigin.status, 403);

  const badOrigin = await h.subItem.onRequestPatch(h.makeCtx('https://note.echohaoran.top/api/admin/submissions/1', 'PATCH', {
    cookie,
    origin: 'https://evil.example',
    body: { status: 'approved' },
    id: '1',
  }));
  assert.equal(badOrigin.status, 403);

  const okReferer = await h.subItem.onRequestPatch(h.makeCtx('https://note.echohaoran.top/api/admin/submissions/1', 'PATCH', {
    cookie,
    referer: 'https://note.echohaoran.top/admin',
    body: { status: 'approved' },
    id: '1',
  }));
  assert.equal(okReferer.status, 200);
});

test('submissions workflow: list counts/filter/search, approve+featured, reject, pending, delete, visible via approved filter', async () => {
  const h = await setupHarness();
  const cookie = await h.cookieFor('echohaoran');
  const origin = 'https://note.echohaoran.top';

  const listPending = await (await h.subs.onRequestGet(h.makeCtx('https://note.echohaoran.top/api/admin/submissions?status=pending', 'GET', { cookie }))).json();
  assert.equal(listPending.items.length, 1);
  assert.equal(listPending.items[0].title, 'Prompt One');
  assert.deepEqual(listPending.counts, { pending: 1, approved: 1, rejected: 1, all: 3 });

  const filtered = await (await h.subs.onRequestGet(h.makeCtx('https://note.echohaoran.top/api/admin/submissions?status=all&type=tool&q=Three', 'GET', { cookie }))).json();
  assert.equal(filtered.items.length, 1);
  assert.equal(filtered.items[0].id, 3);

  // approve via legacy route too (smooth extension without conflict)
  const approve = await h.legacyItem.onRequestPatch(h.makeCtx('https://note.echohaoran.top/api/admin/items/1', 'PATCH', {
    cookie, origin, body: { status: 'approved', featured: true }, id: '1',
  }));
  assert.equal(approve.status, 200);
  const row1 = h.sqlite.prepare('SELECT status, featured FROM items WHERE id = 1').get()!;
  assert.equal(row1.status, 'approved');
  assert.equal(row1.featured, 1);

  const reject = await h.subItem.onRequestPatch(h.makeCtx('https://note.echohaoran.top/api/admin/submissions/2', 'PATCH', {
    cookie, origin, body: { status: 'rejected' }, id: '2',
  }));
  assert.equal(reject.status, 200);

  const backToPending = await h.subItem.onRequestPatch(h.makeCtx('https://note.echohaoran.top/api/admin/submissions/2', 'PATCH', {
    cookie, origin, body: { status: 'pending' }, id: '2',
  }));
  assert.equal(backToPending.status, 200);

  const badStatus = await h.subItem.onRequestPatch(h.makeCtx('https://note.echohaoran.top/api/admin/submissions/2', 'PATCH', {
    cookie, origin, body: { status: 'hacked' }, id: '2',
  }));
  assert.equal(badStatus.status, 400);

  const del = await h.subItem.onRequestDelete(h.makeCtx('https://note.echohaoran.top/api/admin/submissions/3', 'DELETE', {
    cookie, origin, id: '3',
  }));
  assert.equal(del.status, 200);
  assert.equal(h.sqlite.prepare('SELECT COUNT(*) AS c FROM items').get()!.c, 2);

  // Verify public /api/items only returns approved
  const publicItems = await importTs('functions/api/items/index.ts');
  const pubRes = await publicItems.onRequestGet(h.makeCtx('https://note.echohaoran.top/api/items'));
  const pubJson = await pubRes.json();
  assert.ok(pubJson.items.some((i: { slug: string }) => i.slug === 'p-one'));
  assert.ok(!pubJson.items.some((i: { slug: string }) => i.slug === 'p-three'));
});

test('metrics track + overview: hostname/whitelist/bot/CSRF rules, daily aggregation upsert, overview summaries & rankings', async () => {
  const h = await setupHarness();

  // pages.dev rejected
  const devTrack = await h.track.onRequestPost(h.makeCtx('https://echonote-9q8.pages.dev/api/metrics/track', 'POST', {
    origin: 'https://echonote-9q8.pages.dev',
    body: { metric_type: 'pageview', target_path: '/skills/' },
  }));
  assert.equal(devTrack.status, 403);

  // invalid metric_type rejected
  const badType = await h.track.onRequestPost(h.makeCtx('https://note.echohaoran.top/api/metrics/track', 'POST', {
    origin: 'https://note.echohaoran.top',
    body: { metric_type: 'evil_metric', target_path: '/' },
  }));
  assert.equal(badType.status, 400);

  // /admin or /api target_path ignored/rejected
  const adminPath = await h.track.onRequestPost(h.makeCtx('https://note.echohaoran.top/api/metrics/track', 'POST', {
    origin: 'https://note.echohaoran.top',
    body: { metric_type: 'pageview', target_path: '/admin' },
  }));
  assert.equal(adminPath.status, 400);

  // bot UA silently dropped with 204 without DB write
  const botRes = await h.track.onRequestPost(h.makeCtx('https://note.echohaoran.top/api/metrics/track', 'POST', {
    origin: 'https://note.echohaoran.top',
    ua: 'Googlebot/2.1',
    body: { metric_type: 'pageview', target_path: '/skills/' },
  }));
  assert.equal(botRes.status, 204);
  assert.equal(h.sqlite.prepare('SELECT COUNT(*) AS c FROM analytics_daily').get()!.c, 0);

  // valid events aggregate on same day
  for (let i = 0; i < 3; i++) {
    const r = await h.track.onRequestPost(h.makeCtx('https://note.echohaoran.top/api/metrics/track', 'POST', {
      origin: 'https://note.echohaoran.top',
      body: { metric_type: 'pageview', target_path: '/skills/?utm=1#top' },
    }));
    assert.equal(r.status, 204);
  }
  for (let i = 0; i < 2; i++) {
    const r = await h.track.onRequestPost(h.makeCtx('https://note.echohaoran.top/api/metrics/track', 'POST', {
      origin: 'https://note.echohaoran.top',
      body: { metric_type: 'copy', target_path: '/skills/', target_label: 'slug:foo' },
    }));
    assert.equal(r.status, 204);
  }
  // also an older day (5 days ago, Shanghai) to verify range filtering
  h.sqlite.prepare(`INSERT INTO analytics_daily (day, metric_type, target_path, target_label, count) VALUES ('2020-01-01', 'pageview', '/old/', '', 50)`).run();

  const rows = h.sqlite.prepare('SELECT * FROM analytics_daily ORDER BY target_path').all() as Record<string, unknown>[];
  assert.equal(rows.length, 3);
  assert.equal(rows.find((r) => r.target_path === '/skills/' && r.metric_type === 'pageview')!.count, 3);

  const cookie = await h.cookieFor('echohaoran');
  const ov7 = await (await h.overview.onRequestGet(h.makeCtx('https://note.echohaoran.top/api/admin/overview?range=7d', 'GET', { cookie }))).json();
  assert.equal(ov7.summary.views.today, 3);
  assert.equal(ov7.summary.views.d7, 3);
  assert.equal(ov7.summary.views.all, 53);
  assert.equal(ov7.summary.interactions.today, 2);
  assert.equal(ov7.summary.interactions.all, 2);
  assert.equal(ov7.series.length, 7);
  assert.equal(ov7.topPages[0].target_path, '/skills/');
  assert.equal(ov7.topPages[0].count, 3);
  assert.equal(ov7.byType[0].metric_type, 'copy');
  assert.equal(ov7.topTargets[0].target_label, 'slug:foo');
});

test('robots.txt and frontend sources have no /admin entry links and block indexing', () => {
  const robots = fs.readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf-8');
  assert.ok(robots.includes('Disallow: /admin\n') || robots.includes('Disallow: /admin\r\n'));
  assert.ok(robots.includes('Disallow: /api/admin/'));
  const baseLayout = fs.readFileSync(new URL('../src/layouts/BaseLayout.astro', import.meta.url), 'utf-8');
  assert.ok(!baseLayout.includes('href="/admin"'));
});

test('oauth callback: honors safe oauth_next=/admin cookie and clears oauth cookies', async () => {
  const h = await setupHarness();
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const u = String(input);
    if (u.includes('github.com/login/oauth/access_token')) {
      return new Response(JSON.stringify({ access_token: 'gho_test_token' }), { headers: { 'Content-Type': 'application/json' } });
    }
    if (u.includes('api.github.com/user')) {
      return new Response(JSON.stringify({ id: 9001, login: 'EchoHaoRan', name: 'Echo', avatar_url: 'https://avatars.githubusercontent.com/u/9001' }), { headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('not found', { status: 404 });
  }) as typeof fetch;
  try {
    const cbMod = await importTs('functions/api/auth/callback.ts');
    const res = await cbMod.onRequestGet(h.makeCtx('https://note.echohaoran.top/api/auth/callback?code=abc&state=st1', 'GET', {
      cookie: 'oauth_state=st1; oauth_next=%2Fadmin',
    }));
    assert.equal(res.status, 302);
    assert.equal(res.headers.get('Location'), '/admin');
    const cookies = res.headers.getSetCookie();
    assert.ok(cookies.some((c: string) => c.startsWith('plaza_session=') && !c.startsWith('plaza_session=;')));
    assert.ok(cookies.some((c: string) => c.startsWith('oauth_next=;') || c.includes('oauth_next=;')));

    // default fallback still /submit/
    const resDefault = await cbMod.onRequestGet(h.makeCtx('https://note.echohaoran.top/api/auth/callback?code=abc&state=st1', 'GET', {
      cookie: 'oauth_state=st1',
    }));
    assert.equal(resDefault.headers.get('Location'), '/submit/');
  } finally {
    globalThis.fetch = origFetch;
  }
});
