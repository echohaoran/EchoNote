import type { Env } from '../../../_lib/types';
import { json } from '../../../_lib/http';
import { getCurrentUser } from '../../../_lib/auth';
import {
  AlipayNowpayClient,
  DEFAULT_NOWPAY_PLANS,
  NOWPAY_CALLBACK_URL,
  externalBuyerId,
  getMissingNowpayEnv,
  getNowpayProductId,
  mapChargingOptionsToPlans,
} from '../../../_lib/alipay-nowpay';

export function isSameOriginForBilling(request: Request): boolean {
  const source = request.headers.get('Origin') || request.headers.get('Referer');
  if (!source) return false;
  try {
    const originHost = new URL(source).hostname.toLowerCase();
    const reqHost = new URL(request.url).hostname.toLowerCase();
    return originHost === reqHost || originHost === 'note.echohaoran.top';
  } catch {
    return false;
  }
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: '请先使用 GitHub 登录后再充值' }, 401, { 'X-Robots-Tag': 'noindex, nofollow' });
  if (!isSameOriginForBilling(request)) {
    return json({ error: 'CSRF 校验失败：非法请求来源' }, 403);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  } catch {
    body = {};
  }
  const planKey = String(body.planKey || body.key || body.plan || '').trim().toLowerCase();
  const explicitSkuId = String(body.sku_id || body.skuId || '').trim();

  const missingEnv = getMissingNowpayEnv(env);
  if (missingEnv.length > 0) {
    return json({
      error: `支付宝即刻收凭据尚未配置完整，缺少：${missingEnv.join('、')}`,
      missingEnv,
      code: 'nowpay_credentials_missing',
    }, 503, { 'X-Robots-Tag': 'noindex, nofollow' });
  }

  const productId = getNowpayProductId(env);
  const client = new AlipayNowpayClient(env);
  let skuId = '';
  try {
    const charge = await client.queryCharge(productId);
    if (charge.capability_status && charge.capability_status !== 'ENABLED') {
      return json({
        error: `商品当前暂不可购买（即刻收状态：${charge.capability_status}）。请在支付宝「即刻收」小程序确认商品已上架并通过审核。`,
        capabilityStatus: charge.capability_status,
      }, 503);
    }
    const options = charge.charging_options || [];
    if (explicitSkuId) {
      if (options.length > 0 && !options.some((o) => o.sku_id === explicitSkuId)) {
        return json({ error: '所选 sku_id 不属于当前即刻收商品档位，请刷新档位后重试' }, 400);
      }
      skuId = explicitSkuId;
    } else if (planKey || options.length) {
      const plans = options.length ? mapChargingOptionsToPlans(options) : DEFAULT_NOWPAY_PLANS;
      const matchedPlan = plans.find((p) => p.key.toLowerCase() === planKey);
      if (planKey && !matchedPlan) {
        return json({ error: `未找到档位「${planKey}」，请从页面展示的档位中选择` }, 400);
      }
      if (matchedPlan?.sku_id) {
        skuId = matchedPlan.sku_id;
      } else if (matchedPlan) {
        const byPrice = options.find((o) => Math.abs(Number(o.price) - matchedPlan.priceYuan) < 0.001);
        if (byPrice) skuId = byPrice.sku_id;
      }
    }
  } catch (err) {
    if (explicitSkuId) {
      skuId = explicitSkuId;
    } else {
      const msg = err instanceof Error ? err.message : String(err || '');
      return json({
        error: `查询即刻收商品档位失败：${msg.slice(0, 240)}`,
        hint: '请检查 ALIPAY_APP_ID、ALIPAY_PRIVATE_KEY、ALIPAY_PUBLIC_KEY 是否与即刻收商户归属一致，且应用已开通即刻收接口权限。',
      }, 502);
    }
  }

  try {
    const outRequestNo = `echonote_buy_u${user.id}_${Date.now()}_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`.slice(0, 128);
    const created = await client.createPurchase({
      outRequestNo,
      outProductId: productId,
      externalBuyerId: externalBuyerId(user.id),
      skuId: skuId || undefined,
      callbackUrl: NOWPAY_CALLBACK_URL,
    });
    if (!created.purchase_url) {
      return json({ error: '即刻收未返回购买链接，请稍后重试' }, 502);
    }
    return json({
      payUrl: created.purchase_url,
      purchaseUrl: created.purchase_url,
      qrCodeUrl: created.purchase_qr_code || '',
      qrImageUrl: created.purchase_qr_code || '',
      expireTime: created.expire_time || '',
      outRequestNo,
      skuId: skuId || null,
    }, 200, { 'X-Robots-Tag': 'noindex, nofollow' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '');
    return json({ error: `生成支付宝购买链接失败：${msg.slice(0, 240)}` }, 502);
  }
};
