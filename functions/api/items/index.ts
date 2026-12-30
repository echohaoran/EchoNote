import type { Env } from '../../_lib/types';
import { json, parseTags } from '../../_lib/http';
import { getCurrentUser } from '../../_lib/auth';
import { SEED_ITEMS, normalizeItem } from '../../../src/data/seed-items';
import { SKILL_CATALOG } from '../../../src/data/skills-catalog';

const VALID_TYPES = new Set(['prompt', 'skill', 'tool', 'mcp', 'bot']);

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
      let sql = `SELECT id, slug, type, title, summary, content, url, tags, author_login, status, featured, created_at
                 FROM items WHERE status = 'approved'`;
      const binds: (string | number)[] = [];
      if (type && type !== 'all' && VALID_TYPES.has(type)) {
        sql += ' AND type = ?';
        binds.push(type);
      }
      if (q && q.trim()) {
        sql += ' AND (title LIKE ? OR summary LIKE ? OR tags LIKE ?)';
        const like = `%${q.trim().slice(0, 50)}%`;
        binds.push(like, like, like);
      }
      sql += ' ORDER BY featured DESC, id DESC LIMIT 2000';
      let queryResult;
      try {
        const withIconSql = sql.replace('SELECT id,', 'SELECT id, icon_seed,');
        queryResult = await env.DB.prepare(withIconSql).bind(...binds).all();
      } catch {
        queryResult = await env.DB.prepare(sql).bind(...binds).all();
      }
      const results = queryResult.results;
      const d1Items: Record<string, unknown>[] = (results || []).map((row: Record<string, unknown>) => ({
        ...row,
        tags: parseTags(row.tags),
      }));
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
    try {
      const u = new URL(urlStr);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return json({ error: '链接仅支持 http/https' }, 400);
    } catch {
      return json({ error: '外部链接格式不正确' }, 400);
    }
  }
  if (type === 'mcp') {
    try { JSON.parse(content); } catch { return json({ error: 'MCP 正文必须是合法的 JSON' }, 400); }
  }

  const iconSeedRaw = typeof body.icon_seed === 'string' ? body.icon_seed.trim() : '';
  const iconSeed = /^[a-zA-Z0-9_-]{1,64}$/.test(iconSeedRaw) ? iconSeedRaw : '';
  const slug = `${type}-${crypto.randomUUID().slice(0, 8)}`;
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
