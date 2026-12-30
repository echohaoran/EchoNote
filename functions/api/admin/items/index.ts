import type { Env } from '../../../_lib/types';
import { json, parseTags } from '../../../_lib/http';
import { getCurrentUser } from '../../../_lib/auth';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const user = await getCurrentUser(context.request, context.env);
  if (!user?.is_admin) return json({ error: '无管理员权限' }, 403);
  if (!context.env.DB) return json({ items: [] });

  const status = new URL(context.request.url).searchParams.get('status') || 'pending';
  const allowed = ['pending', 'approved', 'rejected'];
  const filter = allowed.includes(status) ? status : 'pending';
  try {
    const { results } = await context.env.DB.prepare(
      `SELECT id, slug, type, title, summary, content, url, tags, author_login, status, created_at
       FROM items WHERE status = ? ORDER BY id ASC LIMIT 200`,
    ).bind(filter).all();
    return json({ items: (results || []).map((r: Record<string, unknown>) => ({ ...r, tags: parseTags(r.tags) })) });
  } catch {
    return json({ items: [] });
  }
};
