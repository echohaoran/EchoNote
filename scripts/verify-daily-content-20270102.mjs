/**
 * Local SQLite in-memory rehearsal for scripts/d1/seed-daily-content-20270102.sql.
 * Loads migrations 0001, 0003, 0004, 0006 (ALTER TABLE statements guarded by PRAGMA table_info),
 * replays the daily SQL twice, and verifies idempotency, type-scoped conflict protection and flags.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sql = fs.readFileSync(path.join(root, 'scripts/d1/seed-daily-content-20270102.sql'), 'utf8');

assert.ok(!/\bBEGIN\b|\bCOMMIT\b/i.test(sql), 'SQL must not contain BEGIN or COMMIT anywhere');
assert.ok(!/\bDELETE\s+FROM\b|\bDROP\b/i.test(sql), 'SQL must not contain DELETE FROM or DROP');
assert.equal((sql.match(/ON CONFLICT\(slug\) DO UPDATE/g) || []).length, 15, 'Expected 15 ON CONFLICT(slug) upserts');
assert.equal((sql.match(/WHERE items\.type = /g) || []).length, 15, 'Every upsert must be scoped by WHERE items.type');

const db = new DatabaseSync(':memory:');
const execMigration = (file) => {
  const text = fs.readFileSync(path.join(root, 'migrations', file), 'utf8')
    .split('\n').map((line) => line.replace(/--.*$/, '')).join('\n');
  for (const rawStmt of text.split(';')) {
    const stmt = rawStmt.trim();
    if (!stmt) continue;
    if (/^ALTER TABLE items ADD COLUMN/i.test(stmt)) {
      const m = stmt.match(/^ALTER TABLE items ADD COLUMN\s+(\w+)/i);
      const cols = db.prepare("PRAGMA table_info('items')").all().map((c) => c.name);
      if (m && cols.includes(m[1])) continue;
    }
    db.exec(stmt);
  }
};

execMigration('0001_init.sql');
execMigration('0003_add_icon_seed.sql');
execMigration('0004_prompt_gallery_fields.sql');
execMigration('0006_points_privacy_referral.sql');

const snapshot = () => db.prepare('SELECT * FROM items ORDER BY slug').all().map((r) => ({ ...r }));
const rowsBySlug = (rows) => new Map(rows.map((r) => [r.slug, r]));

try {
  db.exec(sql);
  const first = snapshot();
  assert.equal(first.length, 15, `Expected 15 rows after pass 1, got ${first.length}`);
  const counts = Object.fromEntries(db.prepare('SELECT type, COUNT(*) AS c FROM items GROUP BY type').all().map((r) => [r.type, Number(r.c)]));
  assert.deepEqual(counts, { bot: 5, prompt: 5, skill: 5 });
  for (const r of first) {
    assert.equal(r.is_official, 1, `is_official on ${r.slug}`);
    assert.equal(r.visibility, 'public', `visibility on ${r.slug}`);
    assert.equal(r.price_points, 0, `price_points on ${r.slug}`);
    assert.equal(r.status, 'approved', `status on ${r.slug}`);
    assert.equal(r.author_login, 'echohaoran', `author_login on ${r.slug}`);
    assert.ok(r.title && r.summary && r.content.length > 100, `non-empty fields on ${r.slug}`);
  }

  db.exec(sql);
  const second = snapshot();
  assert.deepEqual(second, first, 'Second execution must be identical (idempotent)');

  // Non-target collision test: insert a 'tool' row with a matching slug and verify WHERE items.type guard protects it
  const victimSlug = first[0].slug;
  db.prepare('UPDATE items SET type = ? WHERE slug = ?').run('tool', victimSlug);
  const victimBefore = { ...db.prepare('SELECT * FROM items WHERE slug = ?').get(victimSlug) };
  db.exec(sql);
  const afterCollision = snapshot();
  assert.equal(afterCollision.length, 15, 'Collision replay must not create extra or delete rows');
  const victimAfter = rowsBySlug(afterCollision).get(victimSlug);
  // victimBefore is the row after UPDATE (type tool, original title/content from upsert), so title/summary must be unchanged from original
  assert.equal(victimAfter.type, 'tool', 'Conflicting tool row type must remain tool');
  assert.equal(victimAfter.title, victimBefore.title, 'Conflicting tool row title must be untouched');
  assert.equal(victimAfter.summary, victimBefore.summary, 'Conflicting tool row summary must be untouched');
  assert.equal(victimAfter.content, victimBefore.content, 'Conflicting tool row content must be untouched');

  console.log(JSON.stringify({ ok: true, pass1Rows: first.length, pass2Identical: true, counts, collisionProtectedSlug: victimSlug, collisionTypeAfter: victimAfter.type }, null, 2));
} finally {
  db.close();
}
