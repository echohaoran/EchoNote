import type { Env } from '../../../_lib/types';
import { json } from '../../../_lib/http';
import { getCurrentUser } from '../../../_lib/auth';
import { debitForUnlock, getWallet, isFreePrivileged } from '../../../_lib/points';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  const slug = String(Array.isArray(params.slug) ? params.slug[0] : params.slug || '').trim();
  if (!slug || !env.DB) return json({ error: '无效的请求' }, 400);
  const row = await env.DB.prepare(
    `SELECT slug, title, summary, author_id, author_login, status, visibility, is_official, price_points
     FROM items WHERE slug = ?`,
  ).bind(slug).first<Record<string, unknown>>();
  if (!row || row.status !== 'approved') return json({ error: '词条不存在', code: 'not_found' }, 404);
  const user = await getCurrentUser(request, env);
  const price = Math.max(0, Math.floor(Number(row.price_points) || 0));
  const isOwner = user && (Number(row.author_id) === user.id || String(row.author_login).toLowerCase() === user.login.toLowerCase());
  if (row.visibility === 'private' && !isOwner && !user?.is_admin) {
    return json({ error: '词条不存在', code: 'not_found' }, 404);
  }
  if (row.visibility === 'private') {
    const full = await env.DB.prepare('SELECT * FROM items WHERE slug = ?').bind(slug).first<Record<string, unknown>>();
    return json({ unlocked: true, price_points: 0, is_private: true, item: full });
  }
  const freeView = price === 0 || (user && isFreePrivileged(user.login, user.is_admin, String(row.author_login || '')));
  let unlocked = Boolean(freeView);
  if (!unlocked && user) {
    const u = await env.DB.prepare('SELECT user_id FROM user_unlocks WHERE user_id = ? AND item_slug = ?').bind(user.id, slug).first();
    unlocked = Boolean(u);
  }
  const wallet = user ? await getWallet(env.DB, user.id) : null;
  if (!unlocked) {
    return json({ unlocked: false, price_points: price, loggedIn: Boolean(user), balance_points: wallet?.balance_points || 0 });
  }
  const full = await env.DB.prepare('SELECT * FROM items WHERE slug = ?').bind(slug).first<Record<string, unknown>>();
  return json({ unlocked: true, price_points: price, balance_points: wallet?.balance_points ?? null, item: full });
};
import { shanghaiDay } from '../../../_lib/analytics';

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: '请先使用 GitHub 登录', code: 'unauthorized' }, 401);
  if (!env.DB) return json({ error: '数据库未绑定' }, 503);

  const slug = String(Array.isArray(params.slug) ? params.slug[0] : params.slug || '').trim();
  if (!slug || slug.length > 120) return json({ error: '无效的 slug' }, 400);

  const row = await env.DB.prepare(
    `SELECT slug, title, summary, author_id, author_login, status, visibility, is_official, price_points
     FROM items WHERE slug = ?`,
  ).bind(slug).first<Record<string, unknown>>();
  if (!row) return json({ error: '词条不存在', code: 'not_found' }, 404);
  const isOwner = Number(row.author_id) === user.id || String(row.author_login).toLowerCase() === user.login.toLowerCase();
  if (row.visibility === 'private' && !isOwner && !user.is_admin) {
    return json({ error: '词条不存在', code: 'not_found' }, 404);
  }

  const price = Math.max(0, Math.floor(Number(row.price_points) || 0));
  if (price === 0 || isFreePrivileged(user.login, user.is_admin, String(row.author_login || ''))) {
    const full = await env.DB.prepare('SELECT * FROM items WHERE slug = ?').bind(slug).first<Record<string, unknown>>();
    return json({ ok: true, unlocked: true, charged: 0, balance_points: (await getWallet(env.DB, user.id)).balance_points, item: full });
  }

  const result = await debitForUnlock(env.DB, user.id, slug, price);
  if (!result.ok) {
    return json({
      ok: false,
      unlocked: false,
      code: result.code,
      error: result.code === 'insufficient_points' ? '积分余额不足' : '解锁失败',
      price_points: price,
      balance_points: result.balance_points,
      message: '充值通道准备中，可通过新用户赠送与邀请好友获取积分',
    }, result.code === 'insufficient_points' ? 402 : 400);
  }

  if (!result.alreadyUnlocked) {
    try {
      await env.DB.prepare(
        `INSERT INTO analytics_daily (day, metric_type, target_path, target_label, count, updated_at)
         VALUES (?, 'item_unlock', ?, ?, 1, datetime('now'))
         ON CONFLICT(day, metric_type, target_path) DO UPDATE SET count = analytics_daily.count + 1, updated_at = datetime('now')`,
      ).bind(shanghaiDay(), `/terms/${slug}/`, `price:${price}`).run();
    } catch {}
  }

  const full = await env.DB.prepare('SELECT * FROM items WHERE slug = ?').bind(slug).first<Record<string, unknown>>();
  return json({ ok: true, unlocked: true, alreadyUnlocked: Boolean(result.alreadyUnlocked), charged: result.alreadyUnlocked ? 0 : price, price_points: price, balance_points: result.balance_points, item: full });
};
