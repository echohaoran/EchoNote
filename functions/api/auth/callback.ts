import type { Env } from '../../_lib/types';
import { json, isAdminLogin } from '../../_lib/http';
import { getCookie, signSession, sessionCookie } from '../../_lib/auth';
import { sanitizeNextPath } from './github';
import { ensureUserReferralCode, grantReferralReward, grantWelcomeBonus } from '../../_lib/points';
import { shanghaiDay } from '../../_lib/analytics';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const savedState = getCookie(request, 'oauth_state');

  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !env.SESSION_SECRET || !env.DB) {
    return json({ error: '服务端未完整配置 OAuth、SESSION_SECRET 或 D1 数据库' }, 503);
  }
  if (!code || !state || !savedState || state !== savedState) {
    return json({ error: 'OAuth state 校验失败，请重新登录' }, 400);
  }

  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${url.origin}/api/auth/callback`,
    }),
  });
  const tokenData = (await tokenRes.json()) as { access_token?: string; error?: string };
  if (!tokenData.access_token) {
    return json({ error: 'GitHub token 换取失败', detail: tokenData.error || 'unknown' }, 400);
  }

  const userRes = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'EchoNote',
    },
  });
  if (!userRes.ok) return json({ error: '获取 GitHub 用户信息失败' }, 502);
  const gh = (await userRes.json()) as { id: number; login: string; name: string | null; avatar_url: string };
  const isAdmin = isAdminLogin(gh.login, env) ? 1 : 0;

  const existing = await env.DB.prepare('SELECT id FROM users WHERE github_id = ?').bind(gh.id).first<{ id: number }>();
  const isNewUser = !existing;

  const upserted = await env.DB.prepare(
    `INSERT INTO users (github_id, login, name, avatar_url, is_admin)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(github_id) DO UPDATE SET login = excluded.login, name = excluded.name, avatar_url = excluded.avatar_url, is_admin = excluded.is_admin
     RETURNING id`,
  ).bind(gh.id, gh.login, gh.name || '', gh.avatar_url || '', isAdmin).first<{ id: number }>();

  const userId = upserted?.id ?? gh.id;

  // Integer points: first-login welcome +100 (idempotent via welcome_granted + ledger ref_key)
  try {
    await ensureUserReferralCode(env.DB, userId);
    await grantWelcomeBonus(env.DB, userId);
  } catch {
    // If optional points tables are not migrated yet, login still succeeds.
  }

  const refCode = getCookie(request, 'oauth_ref') || '';
  if (isNewUser && refCode) {
    try {
      const refRes = await grantReferralReward(env.DB, userId, refCode);
      if (refRes.granted && refRes.referrerId) {
        await env.DB.prepare(
          `INSERT INTO analytics_daily (day, metric_type, target_path, target_label, count, updated_at)
           VALUES (?, 'referral_reward', '/', ?, 1, datetime('now'))
           ON CONFLICT(day, metric_type, target_path) DO UPDATE SET count = analytics_daily.count + 1, updated_at = datetime('now')`,
        ).bind(shanghaiDay(), `referrer:u${refRes.referrerId}`).run();
      }
    } catch {
      // Never block login on referral tracking failure
    }
  }

  const payload = {
    uid: userId,
    login: gh.login,
    name: gh.name || '',
    avatar_url: gh.avatar_url || '',
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
  };
  const token = await signSession(payload, env.SESSION_SECRET);

  let nextRaw = getCookie(request, 'oauth_next') || '/submit/';
  try { nextRaw = decodeURIComponent(nextRaw); } catch {}
  const nextPath = sanitizeNextPath(nextRaw);
  const headers = new Headers({ Location: nextPath });
  headers.append('Set-Cookie', sessionCookie(token));
  headers.append('Set-Cookie', 'oauth_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  headers.append('Set-Cookie', 'oauth_next=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  headers.append('Set-Cookie', 'oauth_ref=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  return new Response(null, { status: 302, headers });
};
