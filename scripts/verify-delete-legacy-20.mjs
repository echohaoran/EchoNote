/**
 * Local-only rehearsal for scripts/d1/delete-legacy-20-seeds.sql (in-memory node:sqlite, never touches remote D1).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { importTs } from './_ts-loader.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { SEED_ITEMS } = await importTs(path.join(root, 'src/data/seed-items.ts'));
assert.equal(SEED_ITEMS.length, 1040);

const LEGACY_20 = [
  ['maowbot-cat-companion-preset', 'bot'], ['openclaw-repo-guardian-preset', 'bot'], ['sql-performance-tuner-bot', 'bot'], ['product-socratic-coach-bot', 'bot'],
  ['frontend-three-aspect-qa-skill', 'skill'], ['tech-blog-seo-publish-skill', 'skill'], ['pr-arch-security-review-skill', 'skill'], ['linux-root-cause-debug-skill', 'skill'],
  ['wrangler-d1-migrate-helper', 'tool'], ['github-oauth-curl-tester', 'tool'], ['mac-port-kill-safe', 'tool'], ['json-diff-and-format-snippets', 'tool'],
  ['mcp-filesystem-safe-dir', 'mcp'], ['mcp-fetch-and-memory', 'mcp'], ['mcp-git-repo-inspector', 'mcp'], ['mcp-sequential-thinking', 'mcp'],
  ['code-review-senior-checklist', 'prompt'], ['tech-blog-humanizer-zh', 'prompt'], ['regex-and-shell-builder', 'prompt'], ['prd-to-tech-spec', 'prompt'],
];

const sql = fs.readFileSync(path.join(root, 'scripts/d1/delete-legacy-20-seeds.sql'), 'utf-8');
assert.ok(!/\bBEGIN\b|\bCOMMIT\b/i.test(sql), 'SQL must not contain explicit transactions');
assert.ok(!/DROP|TRUNCATE|ALTER TABLE/i.test(sql), 'SQL must only contain the scoped DELETE');

const db = new DatabaseSync(':memory:');
try {
  db.exec(fs.readFileSync(path.join(root, 'migrations/0001_init.sql'), 'utf-8'));
  const insert = db.prepare(`INSERT INTO items (slug, type, title, summary, content, tags, author_login, status, featured) VALUES (?, ?, ?, ?, ?, '[]', 'echohaoran', 'approved', 0)`);
  for (const it of SEED_ITEMS) insert.run(it.slug, it.type, it.title, it.summary, it.content);
  for (const [slug, type] of LEGACY_20) insert.run(slug, type, 'legacy ' + slug, 'legacy', 'legacy content');
  insert.run('community-user-post-0001', 'prompt', '社区投稿测试 Prompt', '用户投稿不应被清理', '社区正文内容');
  // Also test cross-type code collision guard: a bot with code M01 slug agent-chief-orchestrator must survive MCP deletion.

  const before = Number(db.prepare('SELECT COUNT(*) c FROM items').get().c);
  assert.equal(before, 1061);
  const changesBefore = db.prepare('SELECT total_changes() c FROM main.sqlite_master').get();

  const runSqlWithChanges = () => {
    const beforeChg = Number(db.prepare('SELECT total_changes() AS c FROM items').get().c);
    db.exec(sql);
    const afterChg = Number(db.prepare('SELECT total_changes() AS c FROM items').get().c);
    return afterChg - beforeChg;
  };

  const deleted1 = runSqlWithChanges();
  assert.equal(deleted1, 20, `Expected 20 deleted rows, got ${deleted1}`);
  const after = Number(db.prepare('SELECT COUNT(*) c FROM items').get().c);
  assert.equal(after, 1041);
  const counts = Object.fromEntries(db.prepare("SELECT type, COUNT(*) AS c FROM items GROUP BY type").all().map((r) => [r.type, Number(r.c)]));
  assert.deepEqual(counts, { bot: 112, skill: 859, mcp: 69, prompt: 1 });
  assert.equal(Number(db.prepare("SELECT COUNT(*) c FROM items WHERE slug = 'community-user-post-0001'").get().c), 1);
  assert.equal(Number(db.prepare("SELECT COUNT(*) c FROM items WHERE slug = 'agent-chief-orchestrator' AND type = 'bot'").get().c), 1);

  const deleted2 = runSqlWithChanges();
  assert.equal(deleted2, 0, `Idempotency failed: replay deleted ${deleted2} rows`);

  // Check legacy code M01 bot slug still intact, legacy mcp M01 slug gone
  assert.equal(Number(db.prepare("SELECT COUNT(*) c FROM items WHERE slug = 'mcp-filesystem-safe-dir'").get().c), 0);
  console.log(JSON.stringify({ ok: true, before, deleted_first: deleted1, after, counts: counts, deleted_replay: deleted2 }, null, 2));
} finally {
  db.close();
}
