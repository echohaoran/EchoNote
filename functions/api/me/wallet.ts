import type { Env } from '../../_lib/types';
import { json } from '../../_lib/http';
import { getCurrentUser } from '../../_lib/auth';
import { ensureUserReferralCode, getWallet, grantWelcomeBonus } from '../../_lib/points';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: '请先登录' }, 401, { 'X-Robots-Tag': 'noindex, nofollow' });
  if (!env.DB) return json({ error: '数据库未绑定' }, 503);
  try {
    await grantWelcomeBonus(env.DB, user.id);
    const [code, wallet, ledgerRes, unlocksRes, userRow] = await Promise.all([
      ensureUserReferralCode(env.DB, user.id),
      getWallet(env.DB, user.id),
      env.DB.prepare('SELECT id, delta_points, balance_after, reason, ref_key, created_at FROM point_ledger WHERE user_id = ? ORDER BY id DESC LIMIT 50').bind(user.id).all(),
      env.DB.prepare(`SELECT u.item_slug, u.price_points, u.created_at AS unlocked_at, i.title, i.summary, i.type, i.slug, i.status
                      FROM user_unlocks u LEFT JOIN items i ON i.slug = u.item_slug
                      WHERE u.user_id = ? ORDER BY u.created_at DESC LIMIT 100`).bind(user.id).all(),
      env.DB.prepare('SELECT referred_by_user_id FROM users WHERE id = ?').bind(user.id).first<{ referred_by_user_id?: number }>(),
    ]);
    return json({
      balance_points: wallet.balance_points,
      total_earned: wallet.total_earned,
      total_spent: wallet.total_spent,
      referral_code: code,
      invite_url: `https://note.echohaoran.top/?ref=${code}`,
      referred_by_user_id: userRow?.referred_by_user_id || null,
      ledger: ledgerRes.results || [],
      unlocks: unlocksRes.results || [],
    }, 200, { 'X-Robots-Tag': 'noindex, nofollow' });
  } catch {
    return json({ error: '积分账户读取失败' }, 500, { 'X-Robots-Tag': 'noindex, nofollow' });
  }
};
