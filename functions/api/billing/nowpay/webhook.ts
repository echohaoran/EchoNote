import type { Env } from '../../../_lib/types';
import { json } from '../../../_lib/http';
import { getCurrentUser } from '../../../_lib/auth';
import { getWallet } from '../../../_lib/points';

/**
 * Legacy compatibility status endpoint for NowPay.
 * Real NowPay Direct integration uses /api/billing/nowpay/plans, /checkout and /sync
 * (purchase/quota are confirmed by server-to-server query & quota.verify).
 */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: '请先登录' }, 401);
  const wallet = env.DB ? await getWallet(env.DB, user.id) : null;
  return json({
    enabled: true,
    provider: 'nowpay',
    balance_points: wallet?.balance_points || 0,
    endpoints: {
      plans: '/api/billing/nowpay/plans',
      checkout: '/api/billing/nowpay/checkout',
      sync: '/api/billing/nowpay/sync',
    },
    message: '请通过 /me/ 页面发起支付宝购买并在支付后点击「同步积分到账户」',
  });
};

export const onRequestPost: PagesFunction<Env> = async () => {
  return json({
    ok: false,
    code: 'nowpay_not_configured',
    message: '充值通道准备中，可通过新用户赠送与邀请好友获取积分',
  }, 503);
};
