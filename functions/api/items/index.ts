import type { Env } from '../../_lib/types';
import { json, parseTags } from '../../_lib/http';
import { getCurrentUser } from '../../_lib/auth';
import { SEED_ITEMS, normalizeItem } from '../../../src/data/seed-items';
import { SKILL_CATALOG } from '../../../src/data/skills-catalog';

const VALID_TYPES = new Set(['prompt', 'skill', 'tool', 'mcp', 'bot']);
const PROMPT_KINDS = new Set(['image', 'video', '3d']);
const ITEM_SELECT_BASE = 'SELECT id, slug, type, title, summary, content, url, tags, author_login, status, featured, created_at';
const ITEM_SELECT_ICON = 'SELECT id, slug, type, title, summary, content, url, tags, author_login, status, featured, created_at, icon_seed';
const ITEM_SELECT_FULL = ITEM_SELECT_ICON + ', kind, prompt_en, media_url, poster_url, model, aspect, prompt_meta, visibility, is_official, price_points, author_id';

function isValidMediaRef(raw: string, allowLocal = true): boolean {
  if (!raw || raw.length > 1000) return false;
  if (allowLocal && /^\/prompts-media\/[a-zA-Z0-9._/-]+$/.test(raw) && !raw.includes('..')) return true;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function cleanShortText(value: unknown, maxLen: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

function cleanStringList(value: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string').map((s) => s.trim()).filter(Boolean).slice(0, maxItems).map((s) => s.slice(0, maxItemLen));
}

export function sanitizePromptMeta(raw: unknown): Record<string, unknown> {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    title_en: cleanShortText(src.title_en, 200),
    summary_en: cleanShortText(src.summary_en, 500),
    params: cleanStringList(src.params, 8, 80),
    tagsEn: cleanStringList(src.tagsEn, 6, 20),
    tipsZh: cleanShortText(src.tipsZh, 1000),
    tipsEn: cleanShortText(src.tipsEn, 1000),
    scenario: cleanShortText(src.scenario, 120),
    scenario_en: cleanShortText(src.scenario_en, 120),
    videoDuration: cleanShortText(src.videoDuration, 20),
    group: cleanShortText(src.group, 50),
  };
}

function filterSeed(type: string | null, q: string | null) {
  const query = (q || '').trim().toLowerCase();
  const pool = type === 'skill' ? SKILL_CATALOG : SEED_ITEMS;
  return pool.filter((item) => {
    if (type && type !== 'all' && item.type !== type) return false;
    if (query && !`${item.title} ${item.summary} ${item.tags.join(' ')}`.toLowerCase().includes(query)) return false;
    return true;
  });
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const url = new URL(request.url);
  const type = url.searchParams.get('type');
  const q = url.searchParams.get('q');

  const typeFilter = type && type !== 'all' && VALID_TYPES.has(type) ? type : null;
  const seedPool = (typeFilter === 'skill' ? SKILL_CATALOG : SEED_ITEMS).filter((it) => !typeFilter || it.type === typeFilter).map((it, i) => normalizeItem(it, i));

  if (env.DB) {
    try {
      let whereExtra = '';
      const binds: (string | number)[] = [];
      if (typeFilter) {
        whereExtra += ' AND type = ?';
        binds.push(typeFilter);
      }
      if (q && q.trim()) {
        whereExtra += ' AND (title LIKE ? OR summary LIKE ? OR tags LIKE ?)';
        const like = `%${q.trim().slice(0, 50)}%`;
        binds.push(like, like, like);
      }
      const suffix = ' FROM items WHERE status = \'approved\' AND COALESCE(visibility, \'public\') = \'public\'' + whereExtra + ' ORDER BY featured DESC, id DESC LIMIT 2000';
      const runQuery = (selectSql: string) => env.DB!.prepare(selectSql + suffix).bind(...binds).all();
      let queryResult;
      try {
        queryResult = await runQuery(ITEM_SELECT_FULL);
      } catch {
        // Fallback for schemas before 003 (visibility/price_points columns) — keep legacy visibility-free behavior
        const legacySuffix = suffix.replace(" AND COALESCE(visibility, 'public') = 'public'", '');
        const runLegacy = (selectSql: string) => env.DB!.prepare(selectSql + legacySuffix).bind(...binds).all();
        try { queryResult = await runLegacy(ITEM_SELECT_FULL.replace(', visibility, is_official, price_points, author_id', '')); }
        catch {
          try { queryResult = await runLegacy(ITEM_SELECT_ICON); }
          catch { queryResult = await runLegacy(ITEM_SELECT_BASE); }
        }
      }
      const results = queryResult.results;
      let unlockedSlugs = new Set<string>();
      const viewer = await getCurrentUser(request, env);
      if (viewer && env.DB) {
        try {
          const uRes = await env.DB.prepare('SELECT item_slug FROM user_unlocks WHERE user_id = ?').bind(viewer.id).all();
          unlockedSlugs = new Set((uRes.results || []).map((r: Record<string, unknown>) => String(r.item_slug)));
        } catch {}
      }
      const d1Items: Record<string, unknown>[] = (results || []).map((row: Record<string, unknown>) => {
        const price = Math.max(0, Number(row.price_points) || 0);
        const authorLogin = String(row.author_login || '').toLowerCase();
        const freeView = price === 0 || (viewer && (viewer.is_admin || viewer.login.toLowerCase() === 'echohaoran' || authorLogin === viewer.login.toLowerCase()));
        const unlocked = freeView || (viewer && unlockedSlugs.has(String(row.slug)));
        if (!unlocked) {
          return {
            slug: row.slug, type: row.type, title: row.title, summary: row.summary,
            tags: parseTags(row.tags), author_login: row.author_login, featured: row.featured,
            price_points: price, is_official: Number(row.is_official) || 0, locked: true,
            content: '', url: '',
          };
        }
        return {
          ...row,
          price_points: price,
          is_official: Number(row.is_official) || 0,
          locked: false,
          tags: parseTags(row.tags),
        };
      });
      if (d1Items.length === 0) return json({ items: seedPool, source: 'seed' });
      const bySlug = new Map<string, Record<string, unknown>>();
      for (const it of seedPool) bySlug.set(String(it.slug), it as unknown as Record<string, unknown>);
      const seedUrls = new Set(seedPool.map((s) => s.url).filter(Boolean));
      for (const it of d1Items) {
        const rowSlug = String(it.slug || '');
        const rowUrl = it.url ? String(it.url) : '';
        const existing = bySlug.get(rowSlug) as unknown as { code?: string; type?: string } | undefined;
        if (existing) {
          bySlug.set(rowSlug, { ...it, code: existing.code, type: existing.type || it.type });
        } else {
          if (rowUrl && seedUrls.has(rowUrl)) continue;
          bySlug.set(rowSlug, it);
        }
      }
      return json({ items: Array.from(bySlug.values()), source: 'd1' });
    } catch {
      // D1 未迁移或不可用时回退到种子数据
    }
  }
  return json({ items: filterSeed(type, q).map((it, i) => normalizeItem(it, i)), source: 'seed' });
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: '请先使用 GitHub 登录' }, 401);
  if (!env.DB) return json({ error: '数据库未绑定（D1 不可用）' }, 503);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: '请求体必须是 JSON' }, 400);
  }

  const type = String(body.type || '').trim();
  const title = String(body.title || '').trim();
  const summary = String(body.summary || '').trim();
  const content = String(body.content || '').trim();
  const urlStr = String(body.url || '').trim();
  const tags = parseTags(body.tags);

  if (!VALID_TYPES.has(type)) return json({ error: '分类必须是 prompt / skill / tool / mcp / bot' }, 400);
  if (title.length < 2 || title.length > 80) return json({ error: '标题长度需在 2–80 字之间' }, 400);
  if (summary.length < 4 || summary.length > 200) return json({ error: '简介长度需在 4–200 字之间' }, 400);
  if (content.length < 10 || content.length > 20000) return json({ error: '正文长度需在 10–20000 字之间' }, 400);
  if (urlStr) {
    if (!isValidMediaRef(urlStr, false)) {
      return json({ error: '外部链接格式不正确' }, 400);
    }
  }
  if (type === 'mcp') {
    try { JSON.parse(content); } catch { return json({ error: 'MCP 正文必须是合法的 JSON' }, 400); }
  }

  const slug = `${type}-${crypto.randomUUID().slice(0, 8)}`;
  const visibility = body.visibility === 'private' ? 'private' : 'public';
  const submitStatus = visibility === 'private' ? 'approved' : 'pending';

  if (type === 'prompt') {
    const kindRaw = String(body.kind || 'image').trim();
    const kind = PROMPT_KINDS.has(kindRaw) ? kindRaw : 'image';
    const mediaUrl = String(body.media_url || '').trim();
    const posterUrl = String(body.poster_url || '').trim();
    const promptEn = String(body.prompt_en || '').trim();
    const aspect = cleanShortText(body.aspect, 20);
    const model = cleanShortText(body.model, 120);
    if (!mediaUrl || !isValidMediaRef(mediaUrl, true)) {
      return json({ error: 'Prompt 成果示例媒体地址（media_url）不能为空，且必须为合法的 http/https 链接或同源路径（≤1000 字符）' }, 400);
    }
    if (posterUrl && !isValidMediaRef(posterUrl, true)) {
      return json({ error: '封面图地址（poster_url）格式不正确（需为合法的 http/https 链接或同源路径，≤1000 字符）' }, 400);
    }
    if (promptEn.length > 20000) return json({ error: 'English Prompt 最长 20000 字符' }, 400);
    const promptMetaJson = JSON.stringify(sanitizePromptMeta(body.prompt_meta));
    const itemUrl = urlStr || mediaUrl;
    const result = await env.DB.prepare(
      `INSERT INTO items (slug, type, title, summary, content, url, tags, author_id, author_login, status, icon_seed, kind, prompt_en, media_url, poster_url, model, aspect, prompt_meta, visibility, is_official, price_points)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)
       RETURNING id, slug, status, kind, visibility`,
    ).bind(slug, type, title, summary, content, itemUrl, JSON.stringify(tags), user.id, user.login, submitStatus, kind, promptEn, mediaUrl, posterUrl, model, aspect, promptMetaJson, visibility).first();
    return json({ item: result }, 201);
  }

  const iconSeedRaw = typeof body.icon_seed === 'string' ? body.icon_seed.trim() : '';
  const iconSeed = /^[a-zA-Z0-9_-]{1,64}$/.test(iconSeedRaw) ? iconSeedRaw : '';
  if (visibility === 'private') {
    const privResult = await env.DB.prepare(
      `INSERT INTO items (slug, type, title, summary, content, url, tags, author_id, author_login, status, icon_seed, visibility, is_official, price_points)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, 'private', 0, 0)
       RETURNING id, slug, status, visibility`,
    ).bind(slug, type, title, summary, content, urlStr, JSON.stringify(tags), user.id, user.login, iconSeed).first();
    return json({ item: privResult }, 201);
  }
  let result;
  if (iconSeed) {
    try {
      result = await env.DB.prepare(
        `INSERT INTO items (slug, type, title, summary, content, url, tags, author_id, author_login, status, icon_seed)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
         RETURNING id, slug, status, icon_seed`,
      ).bind(slug, type, title, summary, content, urlStr, JSON.stringify(tags), user.id, user.login, iconSeed).first();
    } catch {
      result = null;
    }
  }
  if (!result) {
    result = await env.DB.prepare(
      `INSERT INTO items (slug, type, title, summary, content, url, tags, author_id, author_login, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
       RETURNING id, slug, status`,
    ).bind(slug, type, title, summary, content, urlStr, JSON.stringify(tags), user.id, user.login).first();
  }

  return json({ item: result }, 201);
};
