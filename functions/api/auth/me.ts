import type { Env } from '../../_lib/types';
import { json } from '../../_lib/http';
import { getCurrentUser } from '../../_lib/auth';
import { getWallet, ensureUserReferralCode } from '../../_lib/points';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const user = await getCurrentUser(context.request, context.env);
  if (!user) return json({ user: null });
  let balance_points: number | null = null;
  let referral_code = '';
  if (context.env.DB) {
    try {
      balance_points = (await getWallet(context.env.DB, user.id)).balance_points;
      referral_code = await ensureUserReferralCode(context.env.DB, user.id);
    } catch {}
  }
  return json({ user: { ...user, balance_points, referral_code } });
};
