import { json } from '../../_lib/http';

export const onRequestGet: PagesFunction<{ GITHUB_CLIENT_ID?: string }> = async (context) => {
  const { request, env } = context;
  if (!env.GITHUB_CLIENT_ID) {
    return json({ error: 'GitHub OAuth 未配置（缺少 GITHUB_CLIENT_ID）' }, 503);
  }
  const url = new URL(request.url);
  const state = crypto.randomUUID();
  const redirectUri = `${url.origin}/api/auth/callback`;
  const githubUrl = new URL('https://github.com/login/oauth/authorize');
  githubUrl.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  githubUrl.searchParams.set('redirect_uri', redirectUri);
  githubUrl.searchParams.set('state', state);
  githubUrl.searchParams.set('scope', 'read:user');

  return new Response(null, {
    status: 302,
    headers: {
      Location: githubUrl.toString(),
      'Set-Cookie': `oauth_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
    },
  });
};
