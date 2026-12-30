import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { importTs } from './_ts-loader.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const { SEED_ITEMS, normalizeItem } = await importTs(path.join(root, 'src/data/seed-items.ts'));
const { BOT_ITEMS, BOT_GROUP_ORDER } = await importTs(path.join(root, 'src/data/bot-items.ts'));

const bots = SEED_ITEMS.filter((it) => it.type === 'bot').map((it, i) => normalizeItem(it, i));
assert.equal(BOT_ITEMS.length, 112, 'Expected 112 universal bot presets in BOT_ITEMS');
assert.equal(bots.length, 116, 'Expected 116 total bots including B01–B04');
for (const code of ['B01', 'B02', 'B03', 'B04']) {
  assert.ok(bots.some((b) => b.code === code), `Missing preserved original bot ${code}`);
}

const expectedCategories = {
  底座: ['M01','M02','M03','M04','M05','M06','M07','M08','U003','U004'],
  打工人: Array.from({ length: 17 }, (_, i) => `G${String(i + 1).padStart(2, '0')}`),
  自媒体: [...Array.from({ length: 24 }, (_, i) => `C${String(i + 1).padStart(2, '0')}`), 'U001', 'U002'],
  电商: Array.from({ length: 7 }, (_, i) => `E${String(i + 1).padStart(2, '0')}`),
  财务: Array.from({ length: 5 }, (_, i) => `F${String(i + 1).padStart(2, '0')}`),
  设计: Array.from({ length: 7 }, (_, i) => `S${String(i + 1).padStart(2, '0')}`),
  生活: Array.from({ length: 27 }, (_, i) => `L${String(i + 1).padStart(2, '0')}`),
  拉群: Array.from({ length: 4 }, (_, i) => `T${String(i + 1).padStart(2, '0')}`),
  算力接入: Array.from({ length: 9 }, (_, i) => `K${String(i + 1).padStart(2, '0')}`),
};
const presetBots = bots.filter((b) => b.group !== '原创精选');
assert.ok(!BOT_GROUP_ORDER.includes('本机预设'), '本机预设 must be removed from BOT_GROUP_ORDER');
assert.equal(presetBots.length, 112, 'Imported preset count must be 112');
const seenCodes = new Set();
for (const [cat, codes] of Object.entries(expectedCategories)) {
  const inCat = presetBots.filter((b) => b.group === cat);
  assert.equal(inCat.length, codes.length, `Category ${cat} expected ${codes.length}, got ${inCat.length}`);
  for (const code of codes) {
    assert.ok(inCat.some((b) => b.code === code), `Missing preset code ${code} in ${cat}`);
    assert.ok(!seenCodes.has(code), `Duplicate preset code ${code}`);
    seenCodes.add(code);
  }
  assert.ok(inCat.every((b) => b.tags.includes(cat)), `Category tag missing on some ${cat} bots`);
}
assert.equal(seenCodes.size, 112);

const slugs = new Set();
const ids = new Set();
for (const b of bots) {
  assert.notEqual(b.group, '本机预设', 'Unexpected 本机预设 group on ' + b.code);
  assert.ok(!slugs.has(b.slug), `Duplicate slug ${b.slug}`);
  assert.ok(!ids.has(String(b.id)), `Duplicate id ${b.id}`);
  slugs.add(b.slug); ids.add(String(b.id));
  assert.ok(b.title && b.title_en && b.summary && b.summary_en, `Missing bilingual fields on ${b.code}`);
  assert.ok(b.content.length >= 100 && b.content.length <= 20000, `Content length out of range on ${b.code}`);
}

const SENSITIVE = [
  ['API key (sk-*)', /\bsk-[A-Za-z0-9_-]{16,}/],
  ['GitHub token', /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['Private/Tailscale IPv4', /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3})\b/],
  ['Non-loopback IPv4', /\b(?!127\.0\.0\.1\b)(?!0\.0\.0\.0\b)(?:\d{1,3}\.){3}\d{1,3}\b/],
  ['Email address', /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/],
  ['Mainland phone', /(?<!\d)1[3-9]\d{9}(?!\d)/],
  ['Personal home path', /\/(?:home|Users)\/[A-Za-z0-9_.-]+/],
  ['dotenv / secret file ref', /\.env\b|\.dev\.vars\b/],
  ['Hardcoded secret assignment', new RegExp(String.raw`(?:api[_ -]?key|token|secret|password|passwd)\s*[:=]\s*["']?(?!\{\{)[A-Za-z0-9_\-/.+]{8,}`, 'i')],
  ['Obsidian wiki link', /\[\[|\]\]/],
    ['Unresolved redaction token', /\{\{PERSON_/],
  ['Platform-bound brand (Grok)', /grok/i],
  ['Platform-bound mailbox domain', /mail\.grokbot\.com/i],
  ['Platform-bound source domain', /mdldm\.club/i],
  ['Platform-bound cloud PC term', /云电脑/],
  ['Platform-bound Pages feature', /\bPages\b/],
  ['Platform-bound Connect Apps', /Connect Apps/i],
  ['Platform-bound Bot Town term', /Bot\s*小镇|小镇联络官|小镇连接器/],
];

const hits = [];
for (const b of bots) {
  assert.notEqual(b.group, '本机预设', 'Unexpected 本机预设 group on ' + b.code);
  const text = [b.title, b.title_en, b.summary, b.summary_en, b.content, b.prep, b.verify, b.scenario, b.scenario_en, ...(b.tags || [])].join('\n');
  for (const [name, re] of SENSITIVE) {
    if (name === 'dotenv / secret file ref' && ['B01','B02','B03','B04'].includes(String(b.code))) continue; // B02 is a safety guardrail: 'do not read .dev.vars'
    for (const m of text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) {
      hits.push(`${b.code} ${name}: ${m[0]}`);
    }
  }
}
assert.deepEqual(hits, [], 'Sensitive data audit failed:\n' + hits.join('\n'));

const sql = fs.readFileSync(path.join(root, 'migrations/0002_seed_openviking_bots.sql'), 'utf-8');
const sqlLines = sql.split('\n').map((l) => l.trim()); assert.ok(!sqlLines.some((l) => /^(?:DROP|DELETE\s+FROM|ALTER\s+TABLE)\b/i.test(l)), 'SQL must not contain destructive statements');

const { DatabaseSync } = await import('node:sqlite');
const db = new DatabaseSync(':memory:');
let sqlTestMsg = '';
try {
  db.exec(fs.readFileSync(path.join(root, 'migrations/0001_init.sql'), 'utf-8'));
  db.exec(sql);
  db.exec(sql); // replay to prove idempotency
  const row = db.prepare("SELECT count(*) AS c FROM items WHERE type='bot' AND status='approved'").get();
  assert.equal(Number(row.c), 116, `Expected 116 bots after double SQL replay, got ${row.c}`);
  sqlTestMsg = `node:sqlite in-memory double replay passed (${row.c} rows)`;
} finally {
  db.close();
}

console.log(JSON.stringify({
  ok: true,
  total_bots: bots.length,
  imported_presets: presetBots.length,
  original_bots: 4,
  local_presets: 0,
  featured_bots: bots.filter((b) => b.featured).length,
  categories: Object.fromEntries(Object.entries(expectedCategories).map(([k]) => [k, presetBots.filter((b) => b.group === k).length])),
  bot_groups: BOT_GROUP_ORDER,
  sensitive_hits: hits.length,
  sql_test: sqlTestMsg,
}, null, 2));
