export interface Env {
  DB?: D1Database;
  MEDIA_BUCKET?: R2Bucket;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
  ADMIN_GITHUB_LOGINS?: string;
  ALIPAY_APP_ID?: string;
  ALIPAY_PRIVATE_KEY?: string;
  ALIPAY_PUBLIC_KEY?: string;
  ALIPAY_NOWPAY_PRODUCT_ID?: string;
  ALIPAY_GATEWAY_URL?: string;
  ALIPAY_APP_AUTH_TOKEN?: string;
}

export interface SessionPayload {
  uid: number;
  login: string;
  name?: string;
  avatar_url?: string;
  exp: number;
}
