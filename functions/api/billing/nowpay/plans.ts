import type { Env } from '../../../_lib/types';
import { json } from '../../../_lib/http';
import {
  AlipayNowpayClient,
  DEFAULT_NOWPAY_PLANS,
  getMissingNowpayEnv,
  getNowpayCredentialsStatus,
  getNowpayProductId,
  mapChargingOptionsToPlans,
} from '../../../_lib/alipay-nowpay';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const productId = getNowpayProductId(env);
  const missingEnv = getMissingNowpayEnv(env);
  const credentials = getNowpayCredentialsStatus(env);
  const configured = missingEnv.length === 0;
  const payloadBase = {
    provider: 'alipay-nowpaydirect',
    configured,
    missingEnv,
    credentials,
    productId,
    outProductId: productId,
    capabilityStatus: null as string | null,
    productName: null as string | null,
    source: 'fallback',
    gatewayMessage: null as string | null,
    plans: DEFAULT_NOWPAY_PLANS,
  };

  if (!configured) {
    payloadBase.gatewayMessage = `即刻收接口已就绪，待配置支付宝应用凭据（缺少 ${missingEnv.join('、')}）后即可发起支付`;
    return json(payloadBase, 200, { 'Cache-Control': 'no-store' });
  }

  try {
    const client = new AlipayNowpayClient(env);
    const charge = await client.queryCharge(productId);
    const mapped = mapChargingOptionsToPlans(charge.charging_options || []);
    return json({
      ...payloadBase,
      capabilityStatus: charge.capability_status || null,
      productName: charge.product_name || null,
      source: mapped.length > 0 ? 'nowpay' : 'fallback',
      plans: mapped.length > 0 ? mapped : DEFAULT_NOWPAY_PLANS,
      gatewayMessage: charge.capability_status && charge.capability_status !== 'ENABLED'
        ? `商品当前收费状态为 ${charge.capability_status}（非 ENABLED 时暂不开放新增购买）`
        : null,
    }, 200, { 'Cache-Control': 'no-store' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '');
    return json({
      ...payloadBase,
      gatewayMessage: `已配置凭据，但实时查询即刻收档位失败（已展示默认档位）：${msg.slice(0, 240)}`,
    }, 200, { 'Cache-Control': 'no-store' });
  }
};
