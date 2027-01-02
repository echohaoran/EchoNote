/**
 * Local-only rehearsal for EchoNote v2.1 D1 upgrade path.
 * Uses node:sqlite in-memory database only — never touches remote D1.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { importTs } from './_ts-loader.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { SEED_ITEMS } = await importTs(path.join(root, 'src/data/seed-items.ts'));
const { SKILL_CATALOG } = await importTs(path.join(root, 'src/data/skills-catalog.ts'));

assert.equal(SEED_ITEMS.length, 1077, 'SEED_ITEMS must contain exactly 1077 catalog entries');
const seedCounts = Object.fromEntries(
  Object.entries(
    SEED_ITEMS.reduce((acc, it) => { acc[it.type] = (acc[it.type] || 0) + 1; return acc; }, {}),
  ).sort(),
);
assert.deepEqual(seedCounts, { bot: 117, mcp: 69, prompt: 15, skill: 876 });
assert.equal(SKILL_CATALOG.length, 876);

const LEGACY_20 = [
  ['maowbot-cat-companion-preset', 'bot'], ['openclaw-repo-guardian-preset', 'bot'], ['sql-performance-tuner-bot', 'bot'], ['product-socratic-coach-bot', 'bot'],
  ['frontend-three-aspect-qa-skill', 'skill'], ['tech-blog-seo-publish-skill', 'skill'], ['pr-arch-security-review-skill', 'skill'], ['linux-root-cause-debug-skill', 'skill'],
  ['wrangler-d1-migrate-helper', 'tool'], ['github-oauth-curl-tester', 'tool'], ['mac-port-kill-safe', 'tool'], ['json-diff-and-format-snippets', 'tool'],
  ['mcp-filesystem-safe-dir', 'mcp'], ['mcp-fetch-and-memory', 'mcp'], ['mcp-git-repo-inspector', 'mcp'], ['mcp-sequential-thinking', 'mcp'],
  ['code-review-senior-checklist', 'prompt'], ['tech-blog-humanizer-zh', 'prompt'], ['regex-and-shell-builder', 'prompt'], ['prd-to-tech-spec', 'prompt'],
];

const deleteSql = fs.readFileSync(path.join(root, 'scripts/d1/delete-legacy-20-seeds.sql'), 'utf-8');
const originalSkillsSql = fs.readFileSync(path.join(root, 'scripts/d1/seed-echonote-original-skills.sql'), 'utf-8');
const promptGallerySql = fs.readFileSync(path.join(root, 'scripts/d1/seed-prompt-gallery.sql'), 'utf-8');
const migrationSql = fs.readFileSync(path.join(root, 'migrations/0003_add_icon_seed.sql'), 'utf-8');

for (const [name, sql] of [['delete', deleteSql], ['originalSkills', originalSkillsSql], ['promptGallery', promptGallerySql]]) {
  assert.ok(!/^\s*(BEGIN|COMMIT)\b/im.test(sql), `${name} SQL must not contain explicit transactions`);
}
assert.ok(!/DROP|TRUNCATE|ALTER TABLE/i.test(deleteSql), 'delete SQL must only contain the scoped DELETE');

const db = new DatabaseSync(':memory:');
try {
  db.exec(fs.readFileSync(path.join(root, 'migrations/0001_init.sql'), 'utf-8'));
  const insert = db.prepare(`INSERT INTO items (slug, type, title, summary, content, tags, author_login, status, featured) VALUES (?, ?, ?, ?, ?, '[]', ?, 'approved', 0)`);

  // Reconstruct pre-upgrade production state: 112 bots + 859 external skills + 69 MCPs = 1,040 new rows, plus legacy 20 = 1,060 rows.
  const preUpgradeCatalog = SEED_ITEMS.filter((it) => it.code && !String(it.code).startsWith('EN') && !String(it.code).startsWith('PG-'));
  assert.equal(preUpgradeCatalog.length, 1045);
  for (const it of preUpgradeCatalog) insert.run(it.slug, it.type, it.title, it.summary, it.content, it.author_login || 'echohaoran');
  for (const [slug, type] of LEGACY_20) insert.run(slug, type, 'legacy ' + slug, 'legacy', 'legacy content', 'echohaoran');
  insert.run('community-user-post-0001', 'prompt', '社区投稿测试 Prompt', '用户投稿不应被清理', '社区正文内容', 'community-user');

  const before = Number(db.prepare('SELECT COUNT(*) c FROM items').get().c);
  assert.equal(before, 1066, 'Pre-upgrade + 1 community row must equal 1,066');

  // Apply icon_seed migration (0003_add_icon_seed.sql). DDL: ALTER TABLE items ADD COLUMN icon_seed TEXT NOT NULL DEFAULT '';
  db.exec(migrationSql);
  const cols = db.prepare("PRAGMA table_info('items')").all().map((c) => c.name);
  assert.ok(cols.includes('icon_seed'), 'icon_seed column must exist after migration');
  assert.equal(Number(db.prepare("SELECT COUNT(*) c FROM items WHERE icon_seed = ''").get().c), 1066);

  const runUpgradeOnce = () => {
    db.exec(deleteSql);
    db.exec(originalSkillsSql);
    db.exec(promptGallerySql);
  };

  runUpgradeOnce();
  const afterFirst = Number(db.prepare('SELECT COUNT(*) c FROM items').get().c);
  assert.equal(afterFirst, 1078, 'Post-upgrade rows must equal 1,077 catalog + 1 community = 1,078');
  const countsWithCommunity = Object.fromEntries(db.prepare('SELECT type, COUNT(*) AS c FROM items GROUP BY type').all().map((r) => [r.type, Number(r.c)]));
  assert.deepEqual(countsWithCommunity, { bot: 117, mcp: 69, prompt: 16, skill: 876 });
  const seedOnlyCounts = Object.fromEntries(
    db.prepare("SELECT type, COUNT(*) AS c FROM items WHERE slug != 'community-user-post-0001' GROUP BY type").all().map((r) => [r.type, Number(r.c)]),
  );
  assert.deepEqual(seedOnlyCounts, { bot: 117, mcp: 69, prompt: 15, skill: 876 });

  // Every catalog slug present and approved in D1.
  for (const it of SEED_ITEMS) {
    const row = db.prepare('SELECT status, type FROM items WHERE slug = ?').get(it.slug);
    assert.ok(row && row.status === 'approved' && row.type === it.type, `D1 missing approved seed ${it.slug}`);
  }

  // Second pass idempotency check: snapshot of content + updated_at-independent counts.
  const snapshotRows = () => db.prepare('SELECT slug, type, title, summary, content, tags, status, featured FROM items ORDER BY slug').all();
  const beforeReplay = JSON.stringify(snapshotRows());
  runUpgradeOnce();
  const afterSecond = Number(db.prepare('SELECT COUNT(*) c FROM items').get().c);
  assert.equal(afterSecond, 1078, 'Replay must still yield 1,063 rows');
  assert.equal(JSON.stringify(snapshotRows()), beforeReplay, 'Replay must not alter any row content or delete community post');
  assert.equal(Number(db.prepare("SELECT COUNT(*) c FROM items WHERE slug = 'community-user-post-0001'").get().c), 1);
  assert.equal(Number(db.prepare("SELECT COUNT(*) c FROM items WHERE slug = 'agent-chief-orchestrator' AND type = 'bot'").get().c), 1);

  console.log(JSON.stringify({
    ok: true,
    migration_file: 'migrations/0003_add_icon_seed.sql',
    migration_ddl: "ALTER TABLE items ADD COLUMN icon_seed TEXT NOT NULL DEFAULT '';",
    before_rows: before,
    after_first_rows: afterFirst,
    after_replay_rows: afterSecond,
    seed_counts: seedOnlyCounts,
    counts_with_community: countsWithCommunity,
    community_preserved: true,
    idempotent_replay: true,
  }, null, 2));
} finally {
  db.close();
}
