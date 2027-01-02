import type { Env } from '../../../_lib/types';
import { json } from '../../../_lib/http';
import { getCurrentUser } from '../../../_lib/auth';
import {
  AlipayNowpayClient,
  getMissingNowpayEnv,
  getNowpayProductId,
} from '../../../_lib/alipay-nowpay';
import { syncNowpayPoints } from '../../../_lib/nowpay-billing';
import { isSameOriginForBilling } from './checkout';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: '请先使用 GitHub 登录后再同步积分' }, 401, { 'X-Robots-Tag': 'noindex, nofollow' });
  if (!isSameOriginForBilling(request)) {
    return json({ error: 'CSRF 校验失败：非法请求来源' }, 403);
  }
  if (!env.DB) return json({ error: '数据库未绑定（D1 DB）' }, 503);

  const missingEnv = getMissingNowpayEnv(env);
  if (missingEnv.length > 0) {
    return json({
      error: `支付宝即刻收凭据尚未配置完整，缺少：${missingEnv.join('、')}`,
      missingEnv,
      code: 'nowpay_credentials_missing',
    }, 503);
  }

  try {
    const client = new AlipayNowpayClient(env);
    const result = await syncNowpayPoints(env.DB, client, user.id, getNowpayProductId(env));
    return json(result, 200, { 'X-Robots-Tag': 'noindex, nofollow' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '');
    return json({
      error: `同步即刻收积分失败：${msg.slice(0, 240)}`,
      hint: '若支付刚完成，请稍后重试；系统会按原请求号恢复未确认核销，不会重复加分。',
    }, 502);
  }
};
