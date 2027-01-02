export interface NowpayCheckoutResponse {
  payUrl?: unknown;
  purchaseUrl?: unknown;
  qrCodeUrl?: unknown;
  qrImageUrl?: unknown;
  expireTime?: unknown;
}

export interface NowpayCheckoutView {
  payUrl: string;
  qrImageUrl: string;
  expireTime: string;
  isMobile: boolean;
  isAlipayScheme: boolean;
  showOpenButton: boolean;
  openInNewTab: boolean;
  autoOpenUrl: string;
}

export function isSafeNowpayPayUrl(url: unknown): url is string {
  return typeof url === 'string' && (url.startsWith('alipays://') || url.startsWith('https://'));
}

export function isMobileUserAgent(ua: string): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
}

export function isNowpayQrImageUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url.startsWith('https://mobilecodec.alipay.com/')) return false;
  try {
    const parsed = new URL(url);
    return Boolean(parsed.searchParams.get('code'));
  } catch {
    return false;
  }
}

export function resolveNowpayCheckoutView(data: NowpayCheckoutResponse, userAgent: string): NowpayCheckoutView {
  const payUrl = [data.payUrl, data.purchaseUrl].find(isSafeNowpayPayUrl) || '';
  const qrCandidate = [data.qrImageUrl, data.qrCodeUrl].find(isNowpayQrImageUrl) || '';
  const isMobile = isMobileUserAgent(userAgent);
  const isAlipayScheme = payUrl.startsWith('alipays://');
  const showOpenButton = isSafeNowpayPayUrl(payUrl) && (!isAlipayScheme || isMobile);
  return {
    payUrl,
    qrImageUrl: qrCandidate,
    expireTime: typeof data.expireTime === 'string' ? data.expireTime : '',
    isMobile,
    isAlipayScheme,
    showOpenButton,
    openInNewTab: !isAlipayScheme,
    autoOpenUrl: '',
  };
}
