import type { Env } from '../../_lib/types';
import { json, parseTags } from '../../_lib/http';
import { getCurrentUser } from '../../_lib/auth';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const user = await getCurrentUser(context.request, context.env);
  if (!user) return json({ error: '请先登录' }, 401);
  if (!context.env.DB) return json({ items: [] });
  try {
    const { results } = await context.env.DB.prepare(
      `SELECT id, type, title, summary, status, visibility, COALESCE(price_points, 0) AS price_points, created_at, updated_at, tags
       FROM items WHERE author_id = ? OR author_login = ? ORDER BY id DESC LIMIT 100`,
    ).bind(user.id, user.login).all();
    return json({
      items: (results || []).map((row: Record<string, unknown>) => ({ ...row, tags: parseTags(row.tags) })),
    });
  } catch {
    return json({ items: [] });
  }
};
