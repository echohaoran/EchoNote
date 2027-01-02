import type { Env } from './types';
import { isAdminLogin, json } from './http';
import { getCurrentUser } from './auth';
import type { SessionUser } from './auth';

export const OFFICIAL_HOST = 'note.echohaoran.top';
export const ADMIN_SECURITY_HEADERS: Record<string, string> = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' https://avatars.githubusercontent.com data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
};

export function isOfficialHost(request: Request): boolean {
  return new URL(request.url).hostname.toLowerCase() === OFFICIAL_HOST;
}

export function adminJson(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return json(data, status, {
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    ...extraHeaders,
  });
}

export function checkSameOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const source = request.headers.get('Origin') || request.headers.get('Referer');
  if (!source) return false;
  try {
    const u = new URL(source);
    return u.protocol === 'https:' && u.hostname.toLowerCase() === OFFICIAL_HOST;
  } catch {
    return false;
  }
}

export async function requireAdminApi(
  request: Request,
  env: Env,
): Promise<{ user: SessionUser } | { response: Response }> {
  if (!isOfficialHost(request)) {
    return { response: adminJson({ error: 'Forbidden: official domain only' }, 403) };
  }
  if (!env.ADMIN_GITHUB_LOGINS || !env.ADMIN_GITHUB_LOGINS.split(',').some((s) => s.trim())) {
    return { response: adminJson({ error: '管理员白名单未配置，已拒绝访问' }, 403) };
  }
  const user = await getCurrentUser(request, env);
  if (!user) {
    return { response: adminJson({ error: '请先使用 GitHub 登录' }, 401) };
  }
  if (!isAdminLogin(user.login, env)) {
    return { response: adminJson({ error: '当前 GitHub 账号无管理员权限' }, 403) };
  }
  if (!checkSameOrigin(request)) {
    return { response: adminJson({ error: 'CSRF 校验失败：非法请求来源' }, 403) };
  }
  return { user };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
