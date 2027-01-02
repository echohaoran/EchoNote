import type { Env } from './types';
import { parseTags } from './http';
import { requireAdminApi, adminJson } from './admin';

const STATUSES = new Set(['pending', 'approved', 'rejected']);
const TYPES = new Set(['prompt', 'skill', 'tool', 'mcp', 'bot']);

const SELECT_FULL = 'SELECT id, slug, type, title, summary, content, url, tags, author_id, author_login, status, featured, created_at, updated_at, icon_seed, kind, prompt_en, media_url, poster_url, model, aspect, prompt_meta, visibility, is_official, price_points FROM items';
const SELECT_BASE = 'SELECT id, slug, type, title, summary, content, url, tags, author_id, author_login, status, featured, created_at, updated_at FROM items';
const COLS_FULL = SELECT_FULL.slice('SELECT '.length);
const COLS_BASE = SELECT_BASE.slice('SELECT '.length);

function mapRow(r: Record<string, unknown>) {
  let promptMeta: Record<string, unknown> = {};
  if (typeof r.prompt_meta === 'string') {
    try {
      const parsed = JSON.parse(r.prompt_meta);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) promptMeta = parsed as Record<string, unknown>;
    } catch {}
  }
  return {
    ...r,
    featured: Number(r.featured) || 0,
    visibility: r.visibility === 'private' ? 'private' : 'public',
    is_official: Number(r.is_official) || 0,
    price_points: Number(r.price_points) || 0,
    tags: parseTags(r.tags),
    prompt_meta_obj: promptMeta,
  };
}

export const handleAdminList: PagesFunction<Env> = async (context) => {
  const auth = await requireAdminApi(context.request, context.env);
  if ('response' in auth) return auth.response;
  const env = context.env;
  if (!env.DB) return adminJson({ error: '数据库未绑定' }, 503);

  const url = new URL(context.request.url);
  const statusParam = url.searchParams.get('status') || 'pending';
  const typeParam = url.searchParams.get('type') || '';
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80);

  const where: string[] = [];
  const binds: (string | number)[] = [];
  if (statusParam !== 'all') {
    where.push('status = ?');
    binds.push(STATUSES.has(statusParam) ? statusParam : 'pending');
  }
  if (typeParam && TYPES.has(typeParam)) {
    where.push('type = ?');
    binds.push(typeParam);
  }
  if (q) {
    where.push('(title LIKE ? OR summary LIKE ? OR slug LIKE ? OR author_login LIKE ?)');
    const like = `%${q}%`;
    binds.push(like, like, like, like);
  }
  const whereSql = where.length ? ` WHERE ${where.join(' AND ')}` : '';

  try {
    const [rowsRes, countsRes] = await Promise.all([
      env.DB.prepare(`${SELECT_FULL}${whereSql} ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, id DESC LIMIT 300`)
        .bind(...binds)
        .all(),
      env.DB.prepare(
        `SELECT status, COUNT(*) AS count FROM items ${typeParam && TYPES.has(typeParam) ? 'WHERE type = ?' : ''} GROUP BY status`,
      )
        .bind(...(typeParam && TYPES.has(typeParam) ? [typeParam] : []))
        .all(),
    ]);
    const counts: Record<string, number> = { pending: 0, approved: 0, rejected: 0, all: 0 };
    for (const r of (countsRes.results || []) as Record<string, unknown>[]) {
      const st = String(r.status);
      const c = Number(r.count) || 0;
      counts[st] = c;
      counts.all += c;
    }
    return adminJson({
      items: (rowsRes.results || []).map((r) => mapRow(r as Record<string, unknown>)),
      counts,
    });
  } catch {
    try {
      const rowsRes = await env.DB.prepare(`${SELECT_BASE}${whereSql} ORDER BY id DESC LIMIT 300`)
        .bind(...binds)
        .all();
      const countsRes = await env.DB.prepare('SELECT status, COUNT(*) AS count FROM items GROUP BY status').all();
      const counts: Record<string, number> = { pending: 0, approved: 0, rejected: 0, all: 0 };
      for (const r of (countsRes.results || []) as Record<string, unknown>[]) {
        const st = String(r.status);
        const c = Number(r.count) || 0;
        counts[st] = c;
        counts.all += c;
      }
      return adminJson({
        items: (rowsRes.results || []).map((r) => mapRow(r as Record<string, unknown>)),
        counts,
        fallback: COLS_FULL ? undefined : undefined,
      });
    } catch {
      return adminJson({ error: '读取投稿失败' }, 500);
    }
  }
};

export const handleAdminPatch: PagesFunction<Env> = async (context) => {
  const auth = await requireAdminApi(context.request, context.env);
  if ('response' in auth) return auth.response;
  const env = context.env;
  if (!env.DB) return adminJson({ error: '数据库未绑定' }, 503);

  const id = Number(Array.isArray(context.params.id) ? context.params.id[0] : context.params.id);
  if (!Number.isInteger(id) || id <= 0) return adminJson({ error: '无效的 ID' }, 400);

  let body: {
    status?: string; featured?: boolean | number; is_official?: boolean | number;
    price_points?: number; visibility?: string;
  };
  try {
    body = (await context.request.json()) as typeof body;
  } catch {
    return adminJson({ error: '请求体必须是 JSON' }, 400);
  }

  const sets: string[] = [];
  const binds: (string | number)[] = [];

  if (body.status !== undefined) {
    if (!STATUSES.has(body.status)) return adminJson({ error: 'status 只能是 pending / approved / rejected' }, 400);
    sets.push('status = ?');
    binds.push(body.status);
  }
  if (body.featured !== undefined) {
    if (!(typeof body.featured === 'boolean' || body.featured === 0 || body.featured === 1)) {
      return adminJson({ error: 'featured 只能是布尔值或 0/1' }, 400);
    }
    sets.push('featured = ?');
    binds.push(body.featured ? 1 : 0);
  }
  if (body.is_official !== undefined) {
    if (!(typeof body.is_official === 'boolean' || body.is_official === 0 || body.is_official === 1)) {
      return adminJson({ error: 'is_official 只能是布尔值或 0/1' }, 400);
    }
    sets.push('is_official = ?');
    binds.push(body.is_official ? 1 : 0);
  }
  if (body.price_points !== undefined) {
    const pp = typeof body.price_points === 'string' ? Number(body.price_points) : body.price_points;
    if (typeof pp !== 'number' || !Number.isInteger(pp) || pp < 0 || pp > 1000000) {
      return adminJson({ error: 'price_points 必须是非负整数（0–1000000）' }, 400);
    }
    sets.push('price_points = ?');
    binds.push(pp);
  }
  if (body.visibility !== undefined) {
    if (body.visibility !== 'public' && body.visibility !== 'private') {
      return adminJson({ error: 'visibility 只能是 public 或 private' }, 400);
    }
    sets.push('visibility = ?');
    binds.push(body.visibility);
    if (body.visibility === 'private' && body.status === undefined) {
      sets.push("status = 'approved'");
    }
  }

  if (!sets.length) {
    return adminJson({ error: '缺少要更新的字段（status / featured / is_official / price_points / visibility）' }, 400);
  }

  sets.push("updated_at = datetime('now')");
  binds.push(id);

  let res;
  try {
    res = await env.DB.prepare(`UPDATE items SET ${sets.join(', ')} WHERE id = ?`).bind(...binds).run();
  } catch {
    const legacySets: string[] = [];
    const legacyBinds: (string | number)[] = [];
    if (body.status !== undefined) { legacySets.push('status = ?'); legacyBinds.push(body.status); }
    if (body.featured !== undefined) { legacySets.push('featured = ?'); legacyBinds.push(body.featured ? 1 : 0); }
    if (!legacySets.length) return adminJson({ error: '数据库尚未迁移积分/可见性列，请先执行 003 迁移' }, 503);
    legacySets.push("updated_at = datetime('now')");
    legacyBinds.push(id);
    res = await env.DB.prepare(`UPDATE items SET ${legacySets.join(', ')} WHERE id = ?`).bind(...legacyBinds).run();
  }
  if (!res.success) return adminJson({ error: '更新失败' }, 500);
  let row: Record<string, unknown> | null = null;
  try {
    row = await env.DB.prepare(`${SELECT_FULL} WHERE id = ?`).bind(id).first<Record<string, unknown>>();
  } catch {
    row = await env.DB.prepare(`${SELECT_BASE} WHERE id = ?`).bind(id).first<Record<string, unknown>>();
  }
  if (!row) return adminJson({ error: '投稿不存在' }, 404);
  return adminJson({ ok: true, item: mapRow(row) });
};

export const handleAdminDelete: PagesFunction<Env> = async (context) => {
  const auth = await requireAdminApi(context.request, context.env);
  if ('response' in auth) return auth.response;
  const env = context.env;
  if (!env.DB) return adminJson({ error: '数据库未绑定' }, 503);

  const id = Number(Array.isArray(context.params.id) ? context.params.id[0] : context.params.id);
  if (!Number.isInteger(id) || id <= 0) return adminJson({ error: '无效的 ID' }, 400);

  await env.DB.prepare('DELETE FROM items WHERE id = ?').bind(id).run();
  return adminJson({ ok: true, id });
};
