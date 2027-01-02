import type { Env } from '../../../_lib/types';
import { json } from '../../../_lib/http';
import { getCurrentUser } from '../../../_lib/auth';
import { getWallet } from '../../../_lib/points';

/**
 * Alipay "即刻收" (NowPay) webhook & recharge status placeholder.
 * NowPay credentials are not configured yet. Once merchant ID / secret / notify URL are available,
 * implement signature verification + fixed amount tier mapping + creditPoints(db, userId, points, 'recharge_nowpay', `nowpay:<orderId>`).
 */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: '请先登录' }, 401);
  const wallet = env.DB ? await getWallet(env.DB, user.id) : null;
  return json({
    enabled: false,
    provider: 'nowpay',
    balance_points: wallet?.balance_points || 0,
    message: '充值通道准备中，可通过新用户赠送与邀请好友获取积分',
  });
};

export const onRequestPost: PagesFunction<Env> = async () => {
  return json({
    ok: false,
    code: 'nowpay_not_configured',
    message: '充值通道准备中，可通过新用户赠送与邀请好友获取积分',
  }, 503);
};
