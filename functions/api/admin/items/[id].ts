import type { Env } from '../../../_lib/types';
import { json } from '../../../_lib/http';
import { getCurrentUser } from '../../../_lib/auth';

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const user = await getCurrentUser(context.request, context.env);
  if (!user?.is_admin) return json({ error: '无管理员权限' }, 403);
  if (!context.env.DB) return json({ error: '数据库未绑定' }, 503);

  const id = Number(context.params.id);
  if (!Number.isInteger(id) || id <= 0) return json({ error: '无效的 ID' }, 400);

  const body = (await requestJson(context.request)) as { status?: string };
  if (body.status !== 'approved' && body.status !== 'rejected') {
    return json({ error: 'status 只能是 approved 或 rejected' }, 400);
  }
  await context.env.DB.prepare(
    `UPDATE items SET status = ?, updated_at = datetime('now') WHERE id = ?`,
  ).bind(body.status, id).run();
  return json({ ok: true });
};

async function requestJson(request: Request): Promise<unknown> {
  try { return await request.json(); } catch { return {}; }
}
