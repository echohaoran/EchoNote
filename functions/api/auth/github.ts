import { json } from '../../_lib/http';

export function sanitizeNextPath(raw: string | null): string {
  if (!raw || raw.length > 200 || !raw.startsWith('/') || raw.startsWith('//')) return '/submit/';
  if (raw.includes('\\') || /[\x00-\x1f]/.test(raw)) return '/submit/';
  return raw;
}

export const onRequestGet: PagesFunction<{ GITHUB_CLIENT_ID?: string }> = async (context) => {
  const { request, env } = context;
  if (!env.GITHUB_CLIENT_ID) {
    return json({ error: 'GitHub OAuth 未配置（缺少 GITHUB_CLIENT_ID）' }, 503);
  }
  const url = new URL(request.url);
  const nextPath = sanitizeNextPath(url.searchParams.get('next'));
  const state = crypto.randomUUID();
  const redirectUri = `${url.origin}/api/auth/callback`;
  const githubUrl = new URL('https://github.com/login/oauth/authorize');
  githubUrl.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  githubUrl.searchParams.set('redirect_uri', redirectUri);
  githubUrl.searchParams.set('state', state);
  githubUrl.searchParams.set('scope', 'read:user');

  const headers = new Headers({
    Location: githubUrl.toString(),
  });
  headers.append('Set-Cookie', `oauth_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  headers.append('Set-Cookie', `oauth_next=${encodeURIComponent(nextPath)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);

  return new Response(null, { status: 302, headers });
};
