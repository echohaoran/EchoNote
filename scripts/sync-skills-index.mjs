#!/usr/bin/env node
/**
 * Fetches public skill index metadata from skills.sh (www.skills.sh) and ClawHub
 * for the EchoNote /skills/ page.
 *
 * Compliance rules:
 * - Only collects public index metadata (title, summary, author/repo, categories,
 *   stats, timestamps, install command and original URL). Never copies SKILL.md bodies.
 * - Respects robots.txt: ClawHub Disallow: /api/ is honored, so ClawHub is fetched
 *   only via its explicitly allowed /v1/feeds/skills feed and public HTML pages.
 * - Skips skills flagged as suspicious or with non-clean security scan states.
 * - Generates idempotent D1 sync SQL for offline review (never executes it).
 *
 * Usage: node scripts/sync-skills-index.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(__dirname, '.cache-skills-sync');
fs.mkdirSync(CACHE_DIR, { recursive: true });

const SKILLS_SH_BASE = 'https://www.skills.sh';
const CLAWHUB_BASE = 'https://clawhub.ai';
const USER_AGENT = 'EchoNote-IndexSync/1.0 (+https://note.echohaoran.top/skills/; metadata index only)';

const TOPIC_LABELS = {
  react: 'React',
  nextjs: 'Next.js',
  design: 'Design',
  mobile: 'Mobile',
  'agent-workflows': 'Agent workflows',
  databases: 'Databases',
  testing: 'Testing',
  marketing: 'Marketing',
};

const CLAW_CATEGORY_LABELS = {
  integrations: 'Integrations',
  automation: 'Automation',
  research: 'Research',
  development: 'Development',
  productivity: 'Productivity',
  communication: 'Communication',
  creative: 'Creative',
  knowledge: 'Knowledge',
  agents: 'Agents',
  operations: 'Operations',
  security: 'Security',
  finance: 'Finance',
  lifestyle: 'Lifestyle',
  other: 'Other',
};

const stats = {
  startedAt: new Date().toISOString(),
  skillsSh: {
    sitemapTotalEntries: 0,
    candidateUrls: 0,
    detailFetched: 0,
    detailFailed: 0,
    kept: 0,
    skippedSuspicious: 0,
  },
  clawHub: {
    officialFeedTotal: 0,
    categoryCardsFound: 0,
    candidateCount: 0,
    detailFetched: 0,
    detailFailed: 0,
    kept: 0,
    skippedSuspicious: 0,
    skippedNonCleanScan: 0,
    cacheHitEntries: 0,
  },
};

function decodeEntities(str = '') {
  return String(str)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanText(str, maxLen = 220) {
  const cleaned = String(str || '').replace(/\u0000/g, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return cleaned.slice(0, maxLen - 1).trimEnd() + '…';
}

function parseNumLabel(label) {
  if (!label) return 0;
  const m = String(label).replace(/,/g, '').match(/([\d.]+)\s*([KMB])?/i);
  if (!m) return 0;
  const mult = { K: 1e3, M: 1e6, B: 1e9 }[String(m[2] || '').toUpperCase()] || 1;
  return Math.round(parseFloat(m[1]) * mult);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchText(url, { retries = 2, timeoutMs = 12000 } = {}) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/json;q=0.9,*/*;q=0.8' },
        signal: ctrl.signal,
      });
      if (res.status === 429 || res.status >= 500) {
        await sleep(1200 * attempt);
        continue;
      }
      if (!res.ok) return { ok: false, status: res.status, text: '' };
      const text = await res.text();
      return { ok: true, status: res.status, text };
    } catch {
      await sleep(1000 * attempt);
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, status: 0, text: '' };
}

async function mapPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, run));
  return results;
}

function isSafeText(...fields) {
  const joined = fields.filter(Boolean).join(' ');
  if (/(sk-[a-zA-Z0-9]{20,}|ghp_[a-zA-Z0-9]{20,}|xoxb-[a-zA-Z0-9-]{20,}|AKIA[0-9A-Z]{16})/.test(joined)) return false;
  if (/\b(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)\b/.test(joined)) return false;
  if (/<script[\s>]|javascript:/i.test(joined)) return false;
  return true;
}

async function collectSkillsShCandidates() {
  const candidates = new Map();
  const home = await fetchText(`${SKILLS_SH_BASE}/`);
  if (home.ok) {
    const unescaped = home.text.replace(/\\"/g, '"');
    const re = /"source":"([^"]+)","skillId":"([^"]+)"/g;
    let m;
    while ((m = re.exec(unescaped))) {
      const [owner, repo] = m[1].split('/');
      if (!owner || !repo) continue;
      const key = `${m[1]}/${m[2]}`;
      if (!candidates.has(key)) {
        candidates.set(key, { source: m[1], skillId: m[2], owner, repo, topics: [] });
      }
    }
  }

  const topicPages = ['react', 'nextjs', 'design', 'mobile', 'agent-workflows', 'databases', 'testing', 'marketing'];
  await mapPool(topicPages, 4, async (topic) => {
    const page = await fetchText(`${SKILLS_SH_BASE}/topic/${topic}`);
    if (!page.ok) return;
    const links = new Set(
      [...page.text.matchAll(/href="(\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+)"/g)].map((x) => x[1]),
    );
    for (const link of links) {
      const parts = link.slice(1).split('/');
      if (parts.length !== 3) continue;
      const source = `${parts[0]}/${parts[1]}`;
      const skillId = parts[2];
      const key = `${source}/${skillId}`;
      const existing = candidates.get(key);
      if (existing) {
        if (!existing.topics.includes(topic)) existing.topics.push(topic);
      } else {
        candidates.set(key, { source, skillId, owner: parts[0], repo: parts[1], topics: [topic] });
      }
    }
  });

  const sitemap = await fetchText(`${SKILLS_SH_BASE}/sitemap.xml`);
  const sitemapFiles = sitemap.ok
    ? [...sitemap.text.matchAll(/<loc>(https:\/\/www\.skills\.sh\/sitemap-skills-\d+\.xml)<\/loc>/g)].map((m) => m[1])
    : [];
  for (const smUrl of sitemapFiles) {
    const sm = await fetchText(smUrl);
    if (sm.ok) stats.skillsSh.sitemapTotalEntries += (sm.text.match(/<loc>/g) || []).length;
  }

  return Array.from(candidates.values());
}

function parseSkillsShDetail(html, meta) {
  const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!ldMatch) return null;
  let ld;
  try {
    ld = JSON.parse(ldMatch[1]);
  } catch {
    return null;
  }
  if (!ld || !ld.name) return null;

  const installMatch = html.match(
    /npx skills add https:\/\/github\.com\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+\s+--skill\s+[a-zA-Z0-9_.-]+/,
  );
  const firstSeenMatch = html.match(/First Seen<\/span><\/div><div class="[^"]*">([^<]+)<\/div>/);
  const starsMatch = html.match(/GitHub Stars<\/span><\/div><div class="[^"]*">[\s\S]*?<span>([\d.,KMB]+)<\/span>/);
  const audits = [
    ...html.matchAll(
      /href="\/[^"]+\/security\/[^"]+"[^>]*>[\s\S]*?<span>([^<]+)<\/span>\s*<span class="[^"]*">([^<]+)<\/span>/g,
    ),
  ].map((m) => ({ auditor: decodeEntities(m[1]), verdict: decodeEntities(m[2]) }));

  const footerIdx = html.indexOf('<footer');
  const mainHtml = footerIdx > -1 ? html.slice(0, footerIdx) : html;
  const ownTopics = [];
  const seenTopicSlugs = new Set();
  for (const m of mainHtml.matchAll(/href="\/topic\/([a-z0-9-]+)"[^>]*>([^<]+)<\/a>/g)) {
    if (!seenTopicSlugs.has(m[1])) {
      seenTopicSlugs.add(m[1]);
      ownTopics.push({ slug: m[1], label: decodeEntities(m[2]) });
    }
  }

  const summary = cleanText(ld.description || '', 220);
  const installCmd =
    installMatch ? installMatch[0] : `npx skills add https://github.com/${meta.source} --skill ${meta.skillId}`;
  const pageUrl = `${SKILLS_SH_BASE}/${meta.source}/${meta.skillId}`;
  if (!isSafeText(ld.name, summary, meta.source, installCmd)) return { skippedSuspicious: true };

  const categories = Array.from(new Set([...ownTopics.map((t) => t.slug), ...meta.topics]));
  if (ownTopics.length === 0 && categories.length === 0) categories.push('other');

  const failCount = audits.filter((a) => /fail/i.test(a.verdict)).length;
  if (failCount > 0 && audits.every((a) => /fail/i.test(a.verdict))) {
    return { skippedSuspicious: true };
  }

  let firstSeen = '';
  if (firstSeenMatch) {
    const d = new Date(firstSeenMatch[1]);
    if (!Number.isNaN(d.getTime())) firstSeen = d.toISOString().slice(0, 10);
  }

  const installs = Number(ld.interactionStatistic?.userInteractionCount) || 0;
  return {
    slug: `ss-${meta.source.replace(/\//g, '--')}-${meta.skillId}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .slice(0, 120),
    type: 'skill',
    source: 'skills.sh',
    originName: 'skills.sh',
    originUrl: pageUrl,
    repoUrl: `https://github.com/${meta.source}`,
    author: meta.owner,
    repo: meta.source,
    externalSlug: meta.skillId,
    title: cleanText(ld.name, 80),
    summary,
    installCmd,
    categories,
    tags: Array.from(
      new Set(['skills.sh', ...ownTopics.map((t) => t.label), ...categories.map((c) => TOPIC_LABELS[c] || c)]),
    ).slice(0, 6),
    license: '',
    version: '',
    installs,
    downloads: 0,
    stars: starsMatch ? parseNumLabel(starsMatch[1]) : 0,
    featured: installs > 500000,
    isOfficial: /^(vercel-labs|anthropics)$/.test(meta.owner),
    auditSummary: audits.map((a) => `${a.auditor}: ${a.verdict}`).join('; '),
    updatedAt: '',
    firstSeenAt: firstSeen,
    fetchedAt: new Date().toISOString().slice(0, 10),
  };
}

function parseStringLiteralAt(s, startIdx) {
  const quote = s[startIdx];
  if (quote !== '"' && quote !== "'") return null;
  let out = '';
  for (let i = startIdx + 1; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\') {
      const next = s[i + 1];
      if (next === 'n') {
        out += '\n';
        i++;
      } else if (next === 'r') {
        out += '\r';
        i++;
      } else if (next === 't') {
        out += '\t';
        i++;
      } else if (next === 'u') {
        out += String.fromCharCode(parseInt(s.slice(i + 2, i + 6), 16));
        i += 5;
      } else {
        out += next;
        i++;
      }
    } else if (ch === quote) {
      return { value: out, end: i + 1 };
    } else {
      out += ch;
    }
  }
  return null;
}

function extractPropTail(str, key) {
  const re = new RegExp('(?:^|[,{\\s])' + key + ':', 'm');
  const m = re.exec(str);
  if (!m) return undefined;
  return str.slice(m.index + m[0].length);
}

function parseStringArrayProp(str, key) {
  const tail = extractPropTail(str, key);
  if (!tail) return [];
  const eq = tail.indexOf('=');
  const start = tail.indexOf('[', eq > -1 ? eq : 0);
  if (start < 0) return [];
  const out = [];
  let i = start + 1;
  while (i < tail.length) {
    while (i < tail.length && /[\s,]/.test(tail[i])) i++;
    if (tail[i] === ']') break;
    const r = parseStringLiteralAt(tail, i);
    if (!r) break;
    out.push(r.value);
    i = r.end;
  }
  return out;
}

function parseClawHubDetail(html, cardFallback) {
  const scripts = [...html.matchAll(/<script[^>]*data-tsr-stream-part[^>]*>([\s\S]*?)<\/script>/g)]
    .map((m) => m[1])
    .join('\n');
  if (/isSuspicious:!0/.test(scripts)) return { skippedSuspicious: true };

  const cleanTextBody = decodeEntities(html.replace(/<script[^>]*>[\s\S]*?<\/script>/g, ''));
  const secIdx = cleanTextBody.indexOf('Security check');
  const secWindow = secIdx >= 0 ? cleanTextBody.slice(secIdx + 13, secIdx + 80) : '';
  const secClean = /\bClean\b/.test(secWindow.slice(0, 25));
  if (secWindow && !secClean) return { skippedNonCleanScan: true };

  let categories = parseStringArrayProp(scripts, 'categories');
  const topics = parseStringArrayProp(scripts, 'topics');
  const statsTail = extractPropTail(scripts, 'stats') || '';
  const sumTail = extractPropTail(scripts, 'summary') || '';
  let summary = cardFallback.summary || '';
  if (sumTail) {
    const r = parseStringLiteralAt(sumTail, 0);
    if (r) summary = r.value;
  }
  const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || html.match(/<title>([^<]+)<\/title>/);
  const displayTitle =
    cardFallback.title || cleanText(titleMatch ? decodeEntities(titleMatch[1]) : cardFallback.slug, 80);
  if (!categories.length && cardFallback.categories?.length) categories = cardFallback.categories;

  const numProp = (key) => {
    const m = new RegExp('(?:^|[,{\\s])' + key + ':(\\d+)').exec(statsTail);
    return m ? Number(m[1]) : cardFallback[key] || 0;
  };
  const updatedM = scripts.match(/updatedAt:(\d{13})/);
  const licM = scripts.match(/license:"([^"]+)"/);
  const verM = scripts.match(/version:"([^"]+)"/);

  const originUrl = `${CLAWHUB_BASE}/${cardFallback.owner}/${cardFallback.slug}`;
  const installCmd = `openclaw skills install @${cardFallback.owner}/${cardFallback.slug}`;
  summary = cleanText(summary, 220);
  if (!isSafeText(displayTitle, summary, cardFallback.owner, installCmd)) {
    return { skippedSuspicious: true };
  }

  const tags = Array.from(
    new Set([
      'ClawHub',
      ...categories.slice(0, 3).map((c) => CLAW_CATEGORY_LABELS[c] || c),
      ...topics.slice(0, 3),
    ]),
  ).slice(0, 6);

  return {
    slug: `ch-${cardFallback.owner}-${cardFallback.slug}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .slice(0, 120),
    type: 'skill',
    source: 'clawhub',
    originName: 'ClawHub',
    originUrl,
    repoUrl: '',
    author: cardFallback.owner,
    repo: '',
    externalSlug: cardFallback.slug,
    title: cleanText(displayTitle, 80),
    summary: summary || `ClawHub community skill ${displayTitle} published by @${cardFallback.owner}.`,
    installCmd,
    categories: categories.slice(0, 4),
    tags,
    license: licM ? licM[1] : '',
    version: verM ? verM[1] : '',
    installs: numProp('installs'),
    downloads: numProp('downloads'),
    stars: numProp('stars'),
    featured: numProp('downloads') >= 100000,
    isOfficial: Boolean(cardFallback.isOfficial),
    auditSummary: secWindow ? 'ClawHub security scan: Clean' : '',
    updatedAt: updatedM ? new Date(Number(updatedM[1])).toISOString().slice(0, 10) : '',
    firstSeenAt: '',
    fetchedAt: new Date().toISOString().slice(0, 10),
  };
}

async function collectClawHub() {
  const cards = new Map();
  const feed = await fetchText(`${CLAWHUB_BASE}/v1/feeds/skills`);
  if (feed.ok) {
    try {
      const data = JSON.parse(feed.text);
      stats.clawHub.officialFeedTotal = Array.isArray(data.entries) ? data.entries.length : 0;
      for (const e of (data.entries || []).slice(0, 250)) {
        const handle = String(e.publisher?.id || '').toLowerCase();
        const pkg = String(e.id || '').replace(/^@[^/]+\//, '');
        if (!handle || !pkg || e.state !== 'available') continue;
        const key = `${handle}/${pkg}`;
        if (!cards.has(key)) {
          cards.set(key, {
            owner: handle,
            slug: pkg,
            title: cleanText(e.title || pkg, 80),
            summary: cleanText(e.description || '', 220),
            categories: [],
            topics: [],
            stars: 0,
            downloads: 0,
            installs: 0,
            isOfficial: e.publisher?.trust === 'official',
          });
        } else {
          cards.get(key).isOfficial = true;
        }
      }
    } catch {}
  }

  const categorySlugs = Object.keys(CLAW_CATEGORY_LABELS);
  let foundCards = 0;
  await mapPool(categorySlugs, 4, async (cat) => {
    const page = await fetchText(`${CLAWHUB_BASE}/skills?category=${cat}`);
    if (!page.ok) return;
    const re = /<a class="skill-list-item[^"]*" href="\/([^"/]+)\/([^"?#]+)"([^>]*)>([\s\S]*?)<\/a>/g;
    let m;
    while ((m = re.exec(page.text))) {
      const owner = m[1];
      const slug = m[2];
      if (owner === 'skills' || owner === 'plugins' || owner === 'templates') continue;
      foundCards++;
      const body = m[4];
      const key = `${owner}/${slug}`;
      const titleM = body.match(/class="skill-list-item-name"[^>]*>([\s\S]*?)<\/span>/);
      const sumM = body.match(/class="skill-list-item-summary"[^>]*>([\s\S]*?)<\/p>/);
      const topicsM = [...body.matchAll(/class="catalog-topic"[^>]*>#?([^<]+)<\/span>/g)].map((x) =>
        decodeEntities(x[1]),
      );
      const catM = body.match(/class="skill-list-item-category"[^>]*>([\s\S]*?)<\/span>/);
      const cats = catM
        ? decodeEntities(catM[1])
            .split(',')
            .map((s) => {
              const norm = s.trim().toLowerCase();
              return (
                Object.keys(CLAW_CATEGORY_LABELS).find(
                  (k) => CLAW_CATEGORY_LABELS[k].toLowerCase() === norm,
                ) || norm
              );
            })
        : [cat];
      const metaSpans = [
        ...body.matchAll(/class="skill-list-item-meta-item[^"]*"[^>]*>([\s\S]*?)<\/span>/g),
      ].map((x) => decodeEntities(x[1]));
      const stars = parseNumLabel(metaSpans[1] || '0');
      const downloads = parseNumLabel(metaSpans[2] || '0');
      const prev = cards.get(key);
      if (prev) {
        prev.categories = Array.from(new Set([...cats, ...prev.categories]));
        prev.topics = Array.from(new Set([...(prev.topics || []), ...topicsM]));
        if (!prev.stars) prev.stars = stars;
        if (!prev.downloads) prev.downloads = downloads;
      } else {
        cards.set(key, {
          owner,
          slug,
          title: cleanText(titleM ? decodeEntities(titleM[1]) : slug, 80),
          summary: cleanText(sumM ? decodeEntities(sumM[1]) : '', 220),
          categories: cats.length ? cats : [cat],
          topics: topicsM,
          stars,
          downloads,
          installs: 0,
          isOfficial: false,
        });
      }
    }
  });
  stats.clawHub.categoryCardsFound = foundCards;
  return Array.from(cards.values());
}

function sqlEscape(v) {
  return "'" + String(v ?? '').replace(/'/g, "''") + "'";
}

function buildD1Sql(items) {
  const lines = [
    '-- Generated by scripts/sync-skills-index.mjs',
    '-- Idempotent review-only SQL. DO NOT RUN AGAINST REMOTE D1 WITHOUT ECHO APPROVAL.',
    '-- Upserts approved skill metadata using deterministic slugs; never touches bot or non-skill rows.',
    '-- Note: D1 items table stores url=source originUrl and author_login=author; install command lives in content.',
    '',
    'BEGIN;',
  ];
  for (const it of items) {
    const content = [
      `Install command: ${it.installCmd}`,
      `Source: ${it.originName} (${it.originUrl})`,
      it.repo ? `Repository: https://github.com/${it.repo}` : '',
      `Author: @${it.author}`,
      it.version ? `Version: ${it.version}` : '',
      it.license ? `License: ${it.license}` : '',
      'Third-party community skill indexed by EchoNote. Review source, permissions and network behavior before installing.',
    ]
      .filter(Boolean)
      .join('\n');
    const tags = JSON.stringify(it.tags);
    const now = it.updatedAt
      ? `${it.updatedAt} 00:00:00`
      : new Date().toISOString().slice(0, 19).replace('T', ' ');
    lines.push(
      `INSERT INTO items (slug, type, title, summary, content, url, tags, author_login, status, featured, created_at, updated_at) VALUES (` +
        `${sqlEscape(it.slug)}, 'skill', ${sqlEscape(it.title.slice(0, 80))}, ${sqlEscape(it.summary.slice(0, 200))}, ` +
        `${sqlEscape(content)}, ${sqlEscape(it.originUrl)}, ${sqlEscape(tags)}, ${sqlEscape(it.author)}, 'approved', ` +
        `${it.featured ? 1 : 0}, ${sqlEscape(now)}, ${sqlEscape(now)}) ` +
        `ON CONFLICT(slug) DO UPDATE SET title=excluded.title, summary=excluded.summary, content=excluded.content, ` +
        `url=excluded.url, tags=excluded.tags, author_login=excluded.author_login, featured=excluded.featured, updated_at=excluded.updated_at;`,
    );
  }
  lines.push('COMMIT;', '');
  return lines.join('\n');
}

async function main() {
  console.log('[1/4] Collecting skills.sh candidates...');
  const ssCandidates = await collectSkillsShCandidates();
  stats.skillsSh.candidateUrls = ssCandidates.length;
  console.log(
    `      sitemap inventory: ${stats.skillsSh.sitemapTotalEntries}, selected candidates: ${ssCandidates.length}`,
  );

  console.log('[2/4] Fetching skills.sh detail pages...');
  let processed = 0;
  const ssResults = await mapPool(ssCandidates, 28, async (meta) => {
    const cacheKey = path.join(
      CACHE_DIR,
      `ss-${meta.source.replace('/', '--')}-${meta.skillId}.json`,
    );
    if (fs.existsSync(cacheKey) && process.env.REFRESH_SS !== '1') {
      processed++;
      return JSON.parse(fs.readFileSync(cacheKey, 'utf8'));
    }
    const res = await fetchText(`${SKILLS_SH_BASE}/${meta.source}/${meta.skillId}`);
    let parsed = null;
    if (res.ok) {
      stats.skillsSh.detailFetched++;
      parsed = parseSkillsShDetail(res.text, meta);
    } else {
      stats.skillsSh.detailFailed++;
    }
    if (parsed && !parsed.skippedSuspicious) fs.writeFileSync(cacheKey, JSON.stringify(parsed));
    processed++;
    if (processed % 100 === 0) {
      console.log(`      skills.sh progress: ${processed}/${ssCandidates.length}`);
    }
    return parsed;
  });
  const ssKept = ssResults.filter((r) => r && !r.skippedSuspicious);
  stats.skillsSh.skippedSuspicious = ssResults.filter((r) => r?.skippedSuspicious).length;
  stats.skillsSh.kept = ssKept.length;

  console.log('[3/4] Collecting ClawHub official feed + public category pages...');
  const chCandidates = await collectClawHub();
  stats.clawHub.candidateCount = chCandidates.length;
  console.log(
    `      official feed entries: ${stats.clawHub.officialFeedTotal}, category cards: ${stats.clawHub.categoryCardsFound}, unique candidates: ${chCandidates.length}`,
  );

  console.log('[4/4] Fetching ClawHub public detail pages...');
  let chProcessed = 0;
  const chResults = await mapPool(chCandidates, 10, async (card) => {
    const cacheKey = path.join(CACHE_DIR, `ch-${card.owner}-${card.slug}.json`);
    if (fs.existsSync(cacheKey)) {
      stats.clawHub.cacheHitEntries = (stats.clawHub.cacheHitEntries || 0) + 1;
      chProcessed++;
      return JSON.parse(fs.readFileSync(cacheKey, 'utf8'));
    }
    await sleep(120);
    const res = await fetchText(`${CLAWHUB_BASE}/${card.owner}/${card.slug}`);
    let parsed = null;
    if (res.ok) {
      stats.clawHub.detailFetched++;
      parsed = parseClawHubDetail(res.text, card);
    } else {
      stats.clawHub.detailFailed++;
    }
    if (parsed && !parsed.skippedSuspicious && !parsed.skippedNonCleanScan) {
      fs.writeFileSync(cacheKey, JSON.stringify(parsed));
    }
    chProcessed++;
    if (chProcessed % 80 === 0) {
      console.log(`      clawhub progress: ${chProcessed}/${chCandidates.length}`);
    }
    return parsed;
  });
  const chKept = chResults.filter(
    (r) => r && !r.skippedSuspicious && !r.skippedNonCleanScan,
  );
  stats.clawHub.skippedSuspicious = chResults.filter((r) => r?.skippedSuspicious).length;
  stats.clawHub.skippedNonCleanScan = chResults.filter((r) => r?.skippedNonCleanScan).length;
  stats.clawHub.kept = chKept.length;

  const allExternal = [...ssKept, ...chKept];
  const bySlug = new Map();
  for (const it of allExternal) bySlug.set(it.slug, it);
  const uniqueItems = Array.from(bySlug.values()).map((it) => ({
    ...it,
    tags: it.tags.filter((t) => t && t !== 'other'),
  }));
  uniqueItems.sort(
    (a, b) =>
      Number(b.featured) - Number(a.featured) ||
      (b.installs || b.downloads) - (a.installs || a.downloads),
  );

  fs.writeFileSync(
    path.join(ROOT, 'src/data/skills-external.json'),
    JSON.stringify(uniqueItems, null, 2) + '\n',
  );
  const outDir = path.join(__dirname, 'output');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'skills-d1-sync.sql'), buildD1Sql(uniqueItems));
  stats.completedAt = new Date().toISOString();
  stats.totalExternal = uniqueItems.length;
  fs.writeFileSync(path.join(__dirname, 'skills-sync-report.json'), JSON.stringify(stats, null, 2) + '\n');
  console.log(
    'Done:',
    JSON.stringify(
      { skillsSh: stats.skillsSh, clawHub: stats.clawHub, totalExternal: stats.totalExternal },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
