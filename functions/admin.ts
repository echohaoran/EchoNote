import type { Env } from './_lib/types';
import { isOfficialHost, checkSameOrigin, ADMIN_SECURITY_HEADERS } from './_lib/admin';
import { getCurrentUser } from './_lib/auth';
import { isAdminLogin } from './_lib/http';
import { ADMIN_GATE_HTML, buildAdminForbiddenHtml, buildAdminConsoleHtml } from './_lib/admin-page';

function htmlResponse(body: string, status: number, cacheControl = 'private, no-store'): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      ...ADMIN_SECURITY_HEADERS,
      'Cache-Control': cacheControl,
    },
  });
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  if (!isOfficialHost(request)) {
    return htmlResponse('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><title>403 Forbidden</title><h1>403 Forbidden</h1>', 403);
  }

  if (!env.ADMIN_GITHUB_LOGINS || !env.ADMIN_GITHUB_LOGINS.split(',').some((s) => s.trim())) {
    return htmlResponse('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><title>403 Forbidden</title><h1>403 Forbidden</h1>', 403);
  }

  const user = await getCurrentUser(request, env);
  if (!user) {
    return htmlResponse(ADMIN_GATE_HTML, 401);
  }
  if (!isAdminLogin(user.login, env)) {
    return htmlResponse(buildAdminForbiddenHtml(user.login), 403);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    if (!checkSameOrigin(request)) return htmlResponse('Forbidden', 403);
    return htmlResponse('Method Not Allowed', 405);
  }
  return htmlResponse(buildAdminConsoleHtml(user.login, user.avatar_url), 200, 'private, no-store');
};
