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
    const tail = ` FROM items WHERE status = ? ORDER BY id ASC LIMIT 200`;
    const fullSql = `SELECT id, slug, type, title, summary, content, url, tags, author_login, status, created_at, icon_seed, kind, prompt_en, media_url, poster_url, model, aspect, prompt_meta` + tail;
    const fallbackSql = `SELECT id, slug, type, title, summary, content, url, tags, author_login, status, created_at` + tail;
    let rows;
    try {
      rows = await context.env.DB.prepare(fullSql).bind(filter).all();
    } catch {
      rows = await context.env.DB.prepare(fallbackSql).bind(filter).all();
    }
    return json({
      items: (rows.results || []).map((r: Record<string, unknown>) => {
        let promptMeta: Record<string, unknown> = {};
        if (typeof r.prompt_meta === 'string') {
          try {
            const parsed = JSON.parse(r.prompt_meta);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) promptMeta = parsed as Record<string, unknown>;
          } catch {}
        }
        return { ...r, tags: parseTags(r.tags), prompt_meta_obj: promptMeta };
      }),
    });
  } catch {
    return json({ items: [] });
  }
};
