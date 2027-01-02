import type { Env } from '../../_lib/types';
import { json } from '../../_lib/http';
import { getCurrentUser } from '../../_lib/auth';
import { mapUserItem, validateItemBody } from '../../_lib/user-items';

export const SELECT_ME = `SELECT id, slug, type, title, summary, content, url, tags, author_id, author_login, status, featured,
  created_at, updated_at, icon_seed, kind, prompt_en, media_url, poster_url, model, aspect, prompt_meta,
  visibility, is_official, price_points FROM items`;

export async function handleGetMine(request: Request, env: Env) {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: '请先登录' }, 401);
  if (!env.DB) return json({ error: '数据库未绑定' }, 503);
  const url = new URL(request.url);
  const vis = url.searchParams.get('visibility');
  const visibility = vis === 'private' || vis === 'public' ? vis : undefined;
  try {
    const where = visibility ? 'WHERE author_id = ? AND visibility = ?' : 'WHERE author_id = ?';
    const binds = visibility ? [user.id, visibility] : [user.id];
    const { results } = await env.DB.prepare(`${SELECT_ME} ${where} ORDER BY id DESC LIMIT 300`).bind(...binds).all();
    const items = (results || []).map((r) => mapUserItem(r as Record<string, unknown>));
    const privateCount = items.filter((i) => i.visibility === 'private').length;
    return json({ items, privateCount }, 200, { 'X-Robots-Tag': 'noindex, nofollow' });
  } catch {
    return json({ error: '读取我的资产失败' }, 500);
  }
}

export async function handlePostMine(request: Request, env: Env) {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: '请先使用 GitHub 登录' }, 401);
  if (!env.DB) return json({ error: '数据库未绑定' }, 503);

  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return json({ error: '请求体必须是 JSON' }, 400); }
  const visibility = body.visibility === 'private' ? 'private' : body.visibility === 'public' ? 'public' : 'private';
  const status = visibility === 'private' ? 'approved' : 'pending';
  const v = validateItemBody(body);
  if (v.error || !v.data) return json({ error: v.error || '参数错误' }, 400);
  const d = v.data;
  const slug = `${d.type}-${crypto.randomUUID().slice(0, 8)}`;
  const itemUrl = d.type === 'prompt' ? (d.mediaUrl || d.url) : d.url;

  const result = await env.DB.prepare(
    `INSERT INTO items (slug, type, title, summary, content, url, tags, author_id, author_login, status, icon_seed,
      kind, prompt_en, media_url, poster_url, model, aspect, prompt_meta, visibility, is_official, price_points)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)
     RETURNING id, slug, status, visibility`,
  ).bind(
    slug, d.type, d.title, d.summary, d.content, itemUrl, JSON.stringify(d.tags), user.id, user.login, status,
    d.iconSeed, d.kind, d.promptEn, d.mediaUrl, d.posterUrl, d.model, d.aspect, d.promptMetaJson, visibility,
  ).first();

  return json({ item: result, message: visibility === 'private' ? '已保存到私有库，立即可用' : '已提交审核，通过后将公开展示' }, 201);
}

export async function handleUpdateMine(request: Request, env: Env, rawId: unknown) {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: '请先使用 GitHub 登录' }, 401);
  if (!env.DB) return json({ error: '数据库未绑定' }, 503);
  const id = Number(Array.isArray(rawId) ? rawId[0] : rawId);
  if (!Number.isInteger(id) || id <= 0) return json({ error: '无效的 ID' }, 400);

  const current = await env.DB.prepare(`${SELECT_ME} WHERE id = ?`).bind(id).first<Record<string, unknown>>();
  if (!current || Number(current.author_id) !== user.id) return json({ error: '资产不存在或无权访问' }, 404);

  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return json({ error: '请求体必须是 JSON' }, 400); }

  const nextVis = body.visibility !== undefined
    ? (body.visibility === 'private' ? 'private' : body.visibility === 'public' ? 'public' : null)
    : (current.visibility === 'private' ? 'private' : 'public');
  if (!nextVis) return json({ error: 'visibility 只能是 public 或 private' }, 400);

  const v = validateItemBody(body, true, current);
  if (v.error || !v.data) return json({ error: v.error || '参数错误' }, 400);
  const d = v.data;
  const visChangedToPublic = nextVis === 'public' && current.visibility !== 'public';
  const nextStatus = nextVis === 'private'
    ? 'approved'
    : (visChangedToPublic ? 'pending' : String(current.status));

  const itemUrl = d.type === 'prompt' ? (d.mediaUrl || d.url) : d.url;
  await env.DB.prepare(
    `UPDATE items SET type=?, title=?, summary=?, content=?, url=?, tags=?, status=?, visibility=?, icon_seed=?,
      kind=?, prompt_en=?, media_url=?, poster_url=?, model=?, aspect=?, prompt_meta=?, updated_at=datetime('now')
     WHERE id = ? AND author_id = ?`,
  ).bind(
    d.type, d.title, d.summary, d.content, itemUrl, JSON.stringify(d.tags), nextStatus, nextVis,
    d.iconSeed, d.kind, d.promptEn, d.mediaUrl, d.posterUrl, d.model, d.aspect, d.promptMetaJson, id, user.id,
  ).run();
  const updated = await env.DB.prepare(`${SELECT_ME} WHERE id = ?`).bind(id).first<Record<string, unknown>>();
  return json({ ok: true, item: updated ? mapUserItem(updated) : null });
}

export async function handleDeleteMine(request: Request, env: Env, rawId: unknown) {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: '请先使用 GitHub 登录' }, 401);
  if (!env.DB) return json({ error: '数据库未绑定' }, 503);
  const id = Number(Array.isArray(rawId) ? rawId[0] : rawId);
  if (!Number.isInteger(id) || id <= 0) return json({ error: '无效的 ID' }, 400);
  const current = await env.DB.prepare('SELECT id, author_id FROM items WHERE id = ?').bind(id).first<{ id: number; author_id: number }>();
  if (!current || Number(current.author_id) !== user.id) return json({ error: '资产不存在或无权访问' }, 404);
  await env.DB.prepare('DELETE FROM user_unlocks WHERE item_slug = (SELECT slug FROM items WHERE id = ?)').bind(id).run();
  await env.DB.prepare('DELETE FROM items WHERE id = ? AND author_id = ?').bind(id, user.id).run();
  return json({ ok: true, id });
}

export const onRequestGet: PagesFunction<Env> = (c) => handleGetMine(c.request, c.env);
export const onRequestPost: PagesFunction<Env> = (c) => handlePostMine(c.request, c.env);
export const onRequestPatch: PagesFunction<Env> = (c) => {
  const raw = new URL(c.request.url).searchParams.get('id') || c.params.id;
  return handleUpdateMine(c.request, c.env, raw);
};
export const onRequestPut: PagesFunction<Env> = onRequestPatch;
export const onRequestDelete: PagesFunction<Env> = (c) => {
  const raw = new URL(c.request.url).searchParams.get('id') || c.params.id;
  return handleDeleteMine(c.request, c.env, raw);
};
