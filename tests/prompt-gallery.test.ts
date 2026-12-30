import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createRequire } from 'node:module';
import { PROMPT_GALLERY_ITEMS, PROMPT_GALLERY_PLAZA_ITEMS, toPlazaItem } from '../src/data/prompt-gallery.ts';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

test('prompt gallery: 4 image + 2 video + 4 three.js presets with unique PG codes', () => {
  assert.equal(PROMPT_GALLERY_ITEMS.length, 10);
  assert.equal(PROMPT_GALLERY_ITEMS.filter((i) => i.kind === 'image').length, 4);
  assert.equal(PROMPT_GALLERY_ITEMS.filter((i) => i.kind === 'video').length, 2);
  assert.equal(PROMPT_GALLERY_ITEMS.filter((i) => i.kind === '3d').length, 4);

  const codes = new Set(PROMPT_GALLERY_ITEMS.map((i) => i.code));
  const slugs = new Set(PROMPT_GALLERY_ITEMS.map((i) => i.slug));
  assert.equal(codes.size, 10);
  assert.equal(slugs.size, 10);
  for (const it of PROMPT_GALLERY_ITEMS) {
    assert.ok(it.code.startsWith('PG-'), `${it.code} must start with PG-`);
    assert.ok(!['P01', 'P02', 'P03', 'P04'].includes(it.code));
    assert.equal(it.type, 'prompt');
    assert.ok(it.promptZh.length >= 50 && it.promptEn.length >= 80, `${it.code} prompt length`);
    assert.ok(it.title && it.title_en && it.summary && it.summary_en);
    assert.ok(it.model && it.aspect && it.tipsZh && it.tipsEn);
    if (it.kind === '3d') assert.ok(it.sceneKey, `${it.code} sceneKey`);
  }
});

test('prompt gallery: referenced media exists, compressed budgets respected, no giant PNGs', () => {
  let totalMediaBytes = 0;
  for (const it of PROMPT_GALLERY_ITEMS) {
    const rel = it.media.replace(/^\//, '');
    const abs = path.join(root, 'public', rel);
    assert.ok(fs.existsSync(abs), `Missing media ${rel}`);
    const size = fs.statSync(abs).size;
    totalMediaBytes += size;
    assert.ok(!abs.endsWith('.png'), `${rel} must not be a raw PNG`);
    if (it.kind === 'image') assert.ok(size < 350 * 1024, `${rel} image too large: ${size}`);
    if (it.kind === '3d') assert.ok(size < 200 * 1024, `${rel} 3d poster too large: ${size}`);
    if (it.kind === 'video') {
      assert.ok(size < 2.5 * 1024 * 1024, `${rel} video too large: ${size}`);
      assert.ok(it.poster, `${it.code} needs poster`);
      const posterAbs = path.join(root, 'public', it.poster!.replace(/^\//, ''));
      assert.ok(fs.existsSync(posterAbs));
      assert.ok(fs.statSync(posterAbs).size < 150 * 1024);
    }
  }
  assert.ok(totalMediaBytes < 3 * 1024 * 1024, `Total gallery media too heavy: ${totalMediaBytes}`);
  const pngs = fs.readdirSync(path.join(root, 'public', 'prompts-media')).filter((f) => f.endsWith('.png'));
  assert.deepEqual(pngs, []);
});

test('prompt gallery SQL: no BEGIN/COMMIT, no legacy codes, double-pass idempotent in SQLite', async () => {
  const sqlPath = path.join(root, 'scripts/d1/seed-prompt-gallery.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  assert.ok(!/\bBEGIN\b|\bCOMMIT\b/i.test(sql), 'SQL must not contain BEGIN or COMMIT');
  for (const code of ['P01', 'P02', 'P03', 'P04']) assert.ok(!sql.includes(code), `SQL must not touch ${code}`);
  assert.ok(!/\bDELETE\s+FROM\b|\bDROP\b/i.test(sql));

  const { importTs } = await import(path.join(root, 'scripts/_ts-loader.mjs'));
  void importTs;
  const mig = fs.readFileSync(path.join(root, 'migrations/0001_init.sql'), 'utf8');
  const db = new DatabaseSync(':memory:');
  db.exec(mig);
  db.exec(sql);
  const firstRows = db.prepare("SELECT slug, type, title, content, tags, status, featured FROM items ORDER BY slug").all();
  assert.equal(firstRows.length, 10);
  for (const r of firstRows) {
    assert.equal(r.type, 'prompt');
    assert.equal(r.status, 'approved');
  }
  db.exec(sql);
  const secondRows = db.prepare("SELECT slug, type, title, content, tags, status, featured FROM items ORDER BY slug").all();
  assert.deepEqual(secondRows, firstRows, 'Second run must be idempotent');
  // Non-prompt collision safety: pre-existing non-prompt row with same slug is not overwritten
  db.exec(`INSERT INTO items (slug, type, title, summary, content, tags) VALUES ('${PROMPT_GALLERY_ITEMS[0].slug}-test', 'tool', 'x', 'y', 'z', '[]')`);
  db.exec(sql);
  const count = db.prepare('SELECT COUNT(*) AS c FROM items').get() as { c: number };
  assert.equal(count.c, 11);
  db.close();
});

test('prompt gallery integrates into SEED_ITEMS, /api/items and MCP handlers', async () => {
  const requireLoader = createRequire(import.meta.url);
  void requireLoader;
  const { importTs } = await import('../scripts/_ts-loader.mjs');
  const { SEED_ITEMS, normalizeItem } = await importTs(path.join(root, 'src/data/seed-items.ts'));
  for (const raw of PROMPT_GALLERY_PLAZA_ITEMS) {
    const found = SEED_ITEMS.find((s: { slug: string }) => s.slug === raw.slug);
    assert.ok(found, `SEED_ITEMS missing ${raw.slug}`);
  }
  assert.ok(normalizeItem(PROMPT_GALLERY_PLAZA_ITEMS[0]).code === 'PG-IMG-01');
  assert.equal(toPlazaItem(PROMPT_GALLERY_ITEMS[0], 0).type, 'prompt');
  assert.ok(PROMPT_GALLERY_PLAZA_ITEMS[0].content.includes('## 中文提示词'));
  assert.ok(PROMPT_GALLERY_PLAZA_ITEMS[0].content.includes('English Prompt'));

  const apiMod = await importTs(path.join(root, 'functions/api/items/index.ts'));
  const res = await apiMod.onRequestGet({ request: new Request('http://localhost/api/items?type=prompt'), env: {} });
  const data = (await res.json()) as { items: { code?: string }[] };
  const codes = data.items.map((i) => i.code);
  for (const it of PROMPT_GALLERY_ITEMS) assert.ok(codes.includes(it.code), `/api/items missing ${it.code}`);
  for (const legacy of ['P01', 'P02', 'P03', 'P04']) assert.ok(!codes.includes(legacy), `Legacy ${legacy} must be removed`);
  assert.equal(data.items.length, 10);

  const mcpMod = await importTs(path.join(root, 'functions/mcp.ts'));
  const callRpc = (body: unknown) =>
    mcpMod.onRequestPost({ request: new Request('http://localhost/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), env: {} });
  const getItemRes = await callRpc({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_item', arguments: { ref: 'PG-3D-01' } } });
  const getJson = (await getItemRes.json()) as { result: { content: { text: string }[] } };
  assert.ok(getJson.result.content[0].text.includes('PG-3D-01'));
  const promptGetRes = await callRpc({ jsonrpc: '2.0', id: 2, method: 'prompts/get', params: { name: PROMPT_GALLERY_ITEMS[0].slug } });
  const promptGetJson = (await promptGetRes.json()) as { result: { messages: { content: { text: string } }[] } };
  assert.ok(promptGetJson.result.messages[0].content.text.includes(PROMPT_GALLERY_ITEMS[0].promptEn));

  const statsRes = await callRpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_catalog_stats', arguments: {} } });
  const statsJson = (await statsRes.json()) as { result: { content: { text: string }[] } };
  const stats = JSON.parse(statsJson.result.content[0].text) as { total: number; counts: Record<string, number> };
  assert.equal(stats.total, 1062);
  assert.deepEqual(stats.counts, { bot: 112, skill: 871, tool: 0, mcp: 69, prompt: 10 });

  const allApiRes = await apiMod.onRequestGet({ request: new Request('http://localhost/api/items'), env: {} });
  const allApi = (await allApiRes.json()) as { items: { type: string; code?: string }[] };
  assert.equal(allApi.items.length, 1062);
  assert.equal(allApi.items.filter((i) => i.type === 'skill').length, 871);
});
