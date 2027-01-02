import type { Env } from './_lib/types';
import { normalizeReferralCode } from './_lib/points';

export const onRequest: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const refParam = url.searchParams.get('ref');
  const response = await context.next();
  if (!refParam) return response;
  const code = normalizeReferralCode(refParam);
  if (!code) return response;
  const next = new Response(response.body, response);
  next.headers.append('Set-Cookie', `echo_ref=${code}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`);
  return next;
};
