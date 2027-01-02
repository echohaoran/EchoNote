import type { Env } from './types';
import { parseTags } from './http';
import { requireAdminApi, adminJson } from './admin';

const STATUSES = new Set(['pending', 'approved', 'rejected']);
const TYPES = new Set(['prompt', 'skill', 'tool', 'mcp', 'bot']);

const SELECT_FULL = 'SELECT id, slug, type, title, summary, content, url, tags, author_id, author_login, status, featured, created_at, updated_at, icon_seed, kind, prompt_en, media_url, poster_url, model, aspect, prompt_meta FROM items';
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

  let body: { status?: string; featured?: boolean | number };
  try {
    body = (await context.request.json()) as typeof body;
  } catch {
    return adminJson({ error: '请求体必须是 JSON' }, 400);
  }

  const hasStatus = typeof body.status === 'string';
  if (hasStatus && !STATUSES.has(body.status!)) {
    return adminJson({ error: 'status 只能是 pending / approved / rejected' }, 400);
  }
  const hasFeatured = typeof body.featured === 'boolean' || body.featured === 0 || body.featured === 1;
  if (!hasStatus && !hasFeatured) {
    return adminJson({ error: '缺少要更新的 status 或 featured' }, 400);
  }

  const sets: string[] = [];
  const binds: (string | number)[] = [];
  if (hasStatus) {
    sets.push('status = ?');
    binds.push(body.status!);
  }
  if (hasFeatured) {
    sets.push('featured = ?');
    binds.push(body.featured ? 1 : 0);
  }
  sets.push("updated_at = datetime('now')");
  binds.push(id);

  const res = await env.DB.prepare(`UPDATE items SET ${sets.join(', ')} WHERE id = ?`).bind(...binds).run();
  if (!res.success) return adminJson({ error: '更新失败' }, 500);
  const row = await env.DB.prepare(`${SELECT_BASE} WHERE id = ?`).bind(id).first<Record<string, unknown>>();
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
