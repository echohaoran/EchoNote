/**
 * Security & policy audit for the 15 items introduced on 2027-01-02:
 * 5 original skills (EN13-EN17), 5 bots (U005-U009), 5 prompt gallery items,
 * plus scripts/d1/seed-daily-content-20270102.sql and new media in public/prompts-media.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { importTs } from './_ts-loader.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { ORIGINAL_SKILLS } = await importTs(path.join(root, 'src/data/original-skills.ts'));
const { DAILY_BOTS_20270102 } = await importTs(path.join(root, 'src/data/daily-bots-20270102.ts'));
const { PROMPT_GALLERY_ITEMS } = await importTs(path.join(root, 'src/data/prompt-gallery.ts'));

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
  ['Forbidden difficulty label', /上手难度/],
  ['Forbidden circle glyph', /●○○/],
];

const hits = [];
const scan = (label, text) => {
  for (const [name, re] of SENSITIVE) {
    for (const m of text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) {
      hits.push(`${label} -> ${name}: ${m[0]}`);
    }
  }
};

const skillCodes = new Set(['EN13', 'EN14', 'EN15', 'EN16', 'EN17']);
const promptCodes = new Set(['PG-IMG-05', 'PG-IMG-06', 'PG-IMG-07', 'PG-3D-05', 'PG-3D-06']);

const skills = ORIGINAL_SKILLS.filter((s) => skillCodes.has(s.code));
const bots = DAILY_BOTS_20270102;
const prompts = PROMPT_GALLERY_ITEMS.filter((p) => promptCodes.has(p.code));
if (skills.length !== 5 || bots.length !== 5 || prompts.length !== 5) throw new Error('Expected 5 items per category');

for (const s of skills) {
  scan(s.code, [s.code, s.slug, s.title, s.title_en, s.summary, s.summary_en, s.scenario, s.scenario_en, s.prep, s.verify, s.skillMd, ...s.tags, ...s.categoryKeys].join('\n'));
}
for (const b of bots) {
  scan(b.code, [b.code, b.slug, b.title, b.title_en, b.summary, b.summary_en, b.scenario, b.scenario_en, b.prep, b.verify, b.content, b.group, ...b.tags].join('\n'));
}
for (const p of prompts) {
  scan(p.code, [p.code, p.slug, p.title, p.title_en, p.summary, p.summary_en, p.promptZh, p.promptEn, p.model, p.aspect, p.scenario, p.scenario_en, p.tipsZh, p.tipsEn, ...p.params, ...p.tags, ...p.tagsEn].join('\n'));
}

const sqlPath = path.join(root, 'scripts/d1/seed-daily-content-20270102.sql');
const sql = fs.readFileSync(sqlPath, 'utf8');
scan('daily-sql', sql);

// Media file audit (file size, extension, hash — binary content never scanned as text)
const media = [];
for (const p of prompts) {
  const abs = path.join(root, 'public', p.media);
  const buf = fs.readFileSync(abs);
  const maxBytes = p.kind === '3d' ? 200 * 1024 : 350 * 1024;
  if (buf.length >= maxBytes) hits.push(`${p.code} media exceeds budget: ${buf.length} >= ${maxBytes}`);
  if (abs.endsWith('.png')) hits.push(`${p.code} PNG committed in prompts-media`);
  media.push({ slug: p.slug, path: p.media, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') });
}
const dirFiles = fs.readdirSync(path.join(root, 'public/prompts-media'));
const strayPngs = dirFiles.filter((f) => f.endsWith('.png'));
if (strayPngs.length) hits.push('PNG files in public/prompts-media: ' + strayPngs.join(', '));

if (hits.length) {
  console.error('DAILY CONTENT AUDIT FAILED:\n' + hits.join('\n'));
  process.exit(1);
}
console.log(JSON.stringify({
  ok: true,
  counts: { skills: skills.length, bots: bots.length, prompts: prompts.length },
  botContentLengths: bots.map((b) => b.content.length),
  skillMdLengths: skills.map((s) => s.skillMd.length),
  sqlBytes: Buffer.byteLength(sql),
  media,
  hits: 0,
}, null, 2));
