import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { importTs } from '../scripts/_ts-loader.mjs';

const { generateCardLogoSvg, randomIconSeed, resolveItemIconSeed, SOURCE_ICON_PATHS } = await importTs(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/lib/card-logo.ts'));
const { fisherYatesShuffle, mixSkillsDeterministic } = await importTs(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/lib/skill-shuffle.ts'));
const { ORIGINAL_SKILLS } = await importTs(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data/original-skills.ts'));
const { SKILL_CATALOG } = await importTs(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data/skills-catalog.ts'));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function isSafeTextRepoPattern(text: string): boolean {
  if (/(sk-[a-zA-Z0-9]{20,}|ghp_[a-zA-Z0-9]{20,}|xoxb-[a-zA-Z0-9-]{20,}|AKIA[0-9A-Z]{16})/.test(text)) return false;
  if (/\b(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)\b/.test(text)) return false;
  if (/<script[\s>]|javascript:/i.test(text)) return false;
  return true;
}

test('card-logo: deterministic, diverse, type-aware and valid SVG', () => {
  const a1 = generateCardLogoSvg('my-slug', 'bot');
  const a2 = generateCardLogoSvg('my-slug', 'bot');
  assert.equal(a1, a2, 'same seed + type must be deterministic');
  assert.notEqual(a1, generateCardLogoSvg('my-slug', 'mcp'), 'type should influence the icon');

  const unique = new Set<string>();
  for (let i = 0; i < 300; i++) {
    const svg = generateCardLogoSvg(`seed-${i}`, 'tool');
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 48 48"/);
    assert.ok(svg.endsWith('</svg>'));
    unique.add(svg);
  }
  assert.ok(unique.size >= 295, `expected high diversity, got ${unique.size}/300`);
});

test('card-logo: XSS-safe for hostile seeds and randomIconSeed is non-repeating', () => {
  const hostile = ['"><script>alert(1)</script>', '<img src=x onerror=alert(1)>', "' onload='alert(1)", 'javascript:alert(1)'];
  for (const h of hostile) {
    const svg = generateCardLogoSvg(h, 'prompt');
    assert.ok(!svg.includes('<script'), 'no script tag');
    assert.ok(!svg.toLowerCase().includes('javascript:'), 'no javascript protocol');
    assert.ok(!svg.toLowerCase().includes('onload='), 'no event handler attribute');
    assert.ok(!svg.includes('<img'), 'no injected html element');
  }
  const seeds = new Set(Array.from({ length: 500 }, () => randomIconSeed()));
  assert.equal(seeds.size, 500, 'random seeds should not collide across 500 draws');
  for (const s of seeds) assert.match(s, /^icn-[a-z0-9]{10}$/);
});

test('card-logo: resolveItemIconSeed prefers icon_seed and falls back to slug', () => {
  assert.equal(resolveItemIconSeed({ icon_seed: 'custom-seed', slug: 's1' }), 'custom-seed');
  assert.equal(resolveItemIconSeed({ icon_seed: '  ', slug: 's1' }), 's1');
  assert.equal(resolveItemIconSeed({ slug: 's1' }), 's1');
});

test('source favicons exist on disk locally', () => {
  assert.ok(fs.existsSync(path.join(root, 'public/icons/sources/skills-sh.png')));
  assert.ok(fs.existsSync(path.join(root, 'public/icons/sources/skills-sh.ico')));
  assert.ok(fs.existsSync(path.join(root, 'public/icons/sources/clawhub.png')));
  assert.ok(fs.existsSync(path.join(root, 'public/icons/sources/clawhub.ico')));
  assert.ok(fs.existsSync(path.join(root, SOURCE_ICON_PATHS.original.replace(/^\//, 'public/'))));
});

test('skill-shuffle: deterministic Fisher-Yates permutation', () => {
  const arr = Array.from({ length: 50 }, (_, i) => i);
  const s1 = fisherYatesShuffle(arr, 'fixed-seed');
  const s2 = fisherYatesShuffle(arr, 'fixed-seed');
  const s3 = fisherYatesShuffle(arr, 'other-seed');
  assert.deepEqual(s1, s2);
  assert.notDeepEqual(s1, s3);
  assert.equal([...s1].sort((a, b) => a - b).join(','), arr.join(','), 'preserves all elements');
});

test('skill-shuffle: default mix is deterministic and interleaves sources from first 12', () => {
  const m1 = mixSkillsDeterministic(SKILL_CATALOG, 'echonote-skills-default-mix-2026');
  const m2 = mixSkillsDeterministic(SKILL_CATALOG, 'echonote-skills-default-mix-2026');
  assert.deepEqual(m1.map((x) => x.slug), m2.map((x) => x.slug));
  assert.equal(m1.length, SKILL_CATALOG.length, 'no items lost or duplicated');
  assert.equal(new Set(m1.map((x) => x.slug)).size, SKILL_CATALOG.length);

  const first12 = m1.slice(0, 12);
  const origins = new Set(first12.map((x) => x.origin));
  assert.ok(origins.has('skills.sh') && origins.has('clawhub') && origins.has('original'), `expected all origins in first 12, got ${[...origins]}`);
  // Never run of 5+ skills.sh-only cards at the start
  assert.ok(first12.slice(0, 6).filter((x) => x.origin === 'skills.sh').length <= 3);
});

test('original skills EN01–EN12: count, codes, slugs, SKILL.md structure and secret scan', () => {
  assert.equal(ORIGINAL_SKILLS.length, 12);
  const expectedCodes = Array.from({ length: 12 }, (_, i) => `EN${String(i + 1).padStart(2, '0')}`);
  assert.deepEqual(ORIGINAL_SKILLS.map((s) => s.code), expectedCodes);
  assert.equal(new Set(ORIGINAL_SKILLS.map((s) => s.slug)).size, 12);

  for (const s of ORIGINAL_SKILLS) {
    assert.ok(s.slug.startsWith('echonote-skill-'), `${s.code} slug prefix`);
    assert.ok(s.title.length >= 8 && s.title_en.length >= 8);
    assert.ok(s.summary.length >= 15 && s.summary_en.length >= 20);
    assert.ok(s.skillMd.startsWith('---\nname:'), `${s.code} frontmatter start`);
    assert.match(s.skillMd, /\ndescription: .+\n---\n/);
    assert.ok(s.skillMd.includes('## 触发条件'), `${s.code} trigger section`);
    assert.ok(s.skillMd.includes('输入规范'), `${s.code} input section`);
    assert.ok(s.skillMd.includes('执行步骤'), `${s.code} steps section`);
    assert.ok(s.skillMd.includes('输出规范'), `${s.code} output section`);
    assert.ok(s.skillMd.includes('## 验收清单'), `${s.code} checklist section`);
    assert.ok(s.skillMd.includes('## 安全边界'), `${s.code} safety section`);
    assert.ok(s.skillMd.includes('- [ ]'), `${s.code} checkbox items`);
    assert.ok(s.skillMd.length >= 1500, `${s.code} substantive length (${s.skillMd.length})`);
    const allFields = [s.title, s.title_en, s.summary, s.summary_en, s.prep, s.verify, s.skillMd].join('\n');
    assert.ok(isSafeTextRepoPattern(allFields), `${s.code} passes repo secret/injection regex`);
    assert.ok(!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(allFields), `${s.code} no private key material`);
  }

  for (const code of expectedCodes) {
    const found = SKILL_CATALOG.find((it) => it.code === code);
    assert.ok(found, `${code} present in SKILL_CATALOG`);
    assert.equal(found.origin, 'original');
    assert.ok(found.content.includes('## 安全边界'));
  }
  // Legacy S01-S04 removed in v2.1 integration
  for (const code of ['S01', 'S02', 'S03', 'S04']) {
    assert.ok(!SKILL_CATALOG.some((it) => it.code === code), `legacy ${code} removed from SKILL_CATALOG`);
  }
  assert.equal(SKILL_CATALOG.length, 871);
  assert.equal(SKILL_CATALOG.filter((s) => s.origin === 'original').length, 12);
  assert.equal(SKILL_CATALOG.filter((s) => s.origin === 'skills.sh').length, 628);
  assert.equal(SKILL_CATALOG.filter((s) => s.origin === 'clawhub').length, 231);
});

test('seed SQL is idempotent and runs twice cleanly on SQLite', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(root, 'migrations/0001_init.sql'), 'utf8'));
  const sql = fs.readFileSync(path.join(root, 'scripts/d1/seed-echonote-original-skills.sql'), 'utf8');
  assert.ok(!/^\s*BEGIN\b/im.test(sql) && !/^\s*COMMIT\b/im.test(sql), 'no BEGIN/COMMIT wrapper');
  assert.ok((sql.match(/ON CONFLICT\(slug\) DO UPDATE/g) || []).length === 12);
  db.exec(sql);
  db.exec(sql);
  const count = db.prepare("SELECT COUNT(*) as c FROM items WHERE type = 'skill'").get() as { c: number };
  assert.equal(count.c, 12);
  const titles = db.prepare('SELECT title, content FROM items WHERE slug = ?').get(ORIGINAL_SKILLS[0].slug) as { title: string; content: string };
  assert.equal(titles.title, ORIGINAL_SKILLS[0].title);
  assert.equal(titles.content, ORIGINAL_SKILLS[0].skillMd);
  db.close();
});

test('POST /api/items icon_seed: stores when column exists, falls back cleanly when missing', async () => {
  const { onRequestPost, onRequestGet } = await importTs(path.join(root, 'functions/api/items/index.ts'));
  const { signSession } = await importTs(path.join(root, 'functions/_lib/auth.ts'));

  function makeD1(withIconColumn: boolean) {
    const db = new DatabaseSync(':memory:');
    db.exec(fs.readFileSync(path.join(root, 'migrations/0001_init.sql'), 'utf8'));
    if (withIconColumn) {
      db.exec(fs.readFileSync(path.join(root, 'migrations/0003_add_icon_seed.sql'), 'utf8'));
    }
    db.prepare('INSERT INTO users (id, github_id, login, is_admin) VALUES (1, 1001, \'tester\', 0)').run();
    const api = {
      prepare(sql: string) {
        const stmt = db.prepare(sql);
        let bound: (string | number)[] = [];
        const wrapped = {
          bind(...args: (string | number)[]) { bound = args; return wrapped; },
          async first() { return stmt.get(...bound) ?? null; },
          async all() { return { results: stmt.all(...bound) }; },
        };
        return wrapped;
      },
    };
    return { db, api };
  }

  const secret = 'test-session-secret-for-unit-tests-only';
  const token = await signSession({ uid: 1, login: 'tester', exp: Math.floor(Date.now() / 1000) + 3600 }, secret);

  for (const withIcon of [true, false]) {
    const { db, api } = makeD1(withIcon);
    const env = { DB: api, SESSION_SECRET: secret };
    const req = new Request('https://note.echohaoran.top/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `plaza_session=${token}` },
      body: JSON.stringify({
        type: 'tool',
        title: '测试图标种子投稿',
        summary: '验证 icon_seed 向后兼容',
        content: '这是一段长度超过十个字的测试正文内容',
        icon_seed: 'icn-abc123xyz9',
      }),
    });
    const res = await onRequestPost({ request: req, env } as unknown as Parameters<typeof onRequestPost>[0]);
    assert.equal(res.status, 201, `POST status with icon column=${withIcon}`);
    const data = (await res.json()) as { item: { slug: string; icon_seed?: string } };
    assert.ok(data.item.slug.startsWith('tool-'));
    if (withIcon) {
      assert.equal(data.item.icon_seed, 'icn-abc123xyz9');
      const stored = db.prepare('SELECT icon_seed FROM items WHERE slug = ?').get(data.item.slug) as { icon_seed: string };
      assert.equal(stored.icon_seed, 'icn-abc123xyz9');
    } else {
      assert.equal(data.item.icon_seed, undefined);
      const cnt = db.prepare('SELECT COUNT(*) as c FROM items WHERE slug = ?').get(data.item.slug) as { c: number };
      assert.equal(cnt.c, 1, 'fallback insert inserted exactly 1 row');
    }

    // Approved rows render via GET /api/items with or without icon_seed column
    db.prepare("UPDATE items SET status = 'approved' WHERE slug = ?").run(data.item.slug);
    const getRes = await onRequestGet({
      request: new Request('https://note.echohaoran.top/api/items?type=tool'),
      env,
    } as unknown as Parameters<typeof onRequestGet>[0]);
    assert.equal(getRes.status, 200);
    const getData = (await getRes.json()) as { items: Array<{ slug: string; icon_seed?: string }> };
    const found = getData.items.find((x) => x.slug === data.item.slug);
    assert.ok(found, `approved item returned in GET (withIcon=${withIcon})`);
    if (withIcon) assert.equal(found.icon_seed, 'icn-abc123xyz9');
    db.close();
  }
});
