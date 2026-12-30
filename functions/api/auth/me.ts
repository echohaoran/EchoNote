import type { Env } from '../../_lib/types';
import { json } from '../../_lib/http';
import { getCurrentUser } from '../../_lib/auth';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const user = await getCurrentUser(context.request, context.env);
  return json({ user });
};
