import type { Env } from '../../_lib/types';
import { json, parseTags } from '../../_lib/http';
import { getCurrentUser } from '../../_lib/auth';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const user = await getCurrentUser(context.request, context.env);
  if (!user) return json({ error: '请先登录' }, 401);
  if (!context.env.DB) return json({ items: [] });
  try {
    const { results } = await context.env.DB.prepare(
      `SELECT id, type, title, summary, status, created_at, updated_at, tags
       FROM items WHERE author_login = ? ORDER BY id DESC LIMIT 100`,
    ).bind(user.login).all();
    return json({
      items: (results || []).map((row: Record<string, unknown>) => ({ ...row, tags: parseTags(row.tags) })),
    });
  } catch {
    return json({ items: [] });
  }
};
