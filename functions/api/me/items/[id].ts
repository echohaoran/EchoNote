import type { Env } from '../../../_lib/types';
import { onRequestGet as listGet, onRequestPost } from '../items';
import { getCurrentUser } from '../../../_lib/auth';
import { json } from '../../../_lib/http';
import { mapUserItem } from '../../../_lib/user-items';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const user = await getCurrentUser(context.request, context.env);
  if (!user) return json({ error: '请先登录' }, 401);
  if (!context.env.DB) return json({ error: '数据库未绑定' }, 503);
  const id = Number(context.params.id);
  if (!Number.isInteger(id) || id <= 0) return json({ error: '无效的 ID' }, 400);
  const { SELECT_ME } = await import('../items');
  const row = await context.env.DB.prepare(`${SELECT_ME} WHERE id = ? AND author_id = ?`).bind(id, user.id).first<Record<string, unknown>>();
  if (!row) return json({ error: '资产不存在或无权访问' }, 404);
  return json({ item: mapUserItem(row) }, 200, { 'X-Robots-Tag': 'noindex, nofollow' });
};

import { handleUpdateMine, handleDeleteMine } from '../items';

export const onRequestPostItem = onRequestPost;
export const onRequestPatch: PagesFunction<Env> = (context) => handleUpdateMine(context.request, context.env, context.params.id);
export const onRequestPut: PagesFunction<Env> = (context) => handleUpdateMine(context.request, context.env, context.params.id);
export const onRequestDelete: PagesFunction<Env> = (context) => handleDeleteMine(context.request, context.env, context.params.id);
void listGet;
