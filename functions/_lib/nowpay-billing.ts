import type { Env } from './types';
import { getWallet, creditPoints } from './points';
import {
  AlipayNowpayClient,
  AlipayNowpayError,
  externalBuyerId,
  type QuotaConsumeResult,
} from './alipay-nowpay';

const CONSUME_REASON = 'EchoNote积分充值入账核销';

export async function ensureNowpayConsumeTable(db: D1Database): Promise<void> {
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS nowpay_consume_requests (
      out_request_no TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      external_buyer_id TEXT NOT NULL,
      out_product_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      consume_reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      consumed INTEGER,
      ref_key TEXT UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
  ).run();
  await db.prepare('CREATE INDEX IF NOT EXISTS idx_nowpay_consume_user ON nowpay_consume_requests(user_id, status, created_at)').run();
}

interface ConsumeRow {
  out_request_no: string;
  user_id: number;
  external_buyer_id: string;
  out_product_id: string;
  amount: number;
  consume_reason: string;
  status: string;
}

function isInsufficientError(err: unknown): boolean {
  if (!(err instanceof AlipayNowpayError)) return false;
  return err.subCode === 'NOW_PAY_QUOTA_INSUFFICIENT' || /额度不足|INSUFFICIENT/i.test(err.subMsg || err.message);
}

function isNotFoundConsumeError(err: unknown): boolean {
  if (!(err instanceof AlipayNowpayError)) return false;
  return err.subCode === 'CONSUME_REQUEST_NOT_FOUND';
}

export interface SyncNowpayResult {
  creditedPoints: number;
  newBalance: number;
  ledgerEntry: Record<string, unknown> | null;
  pending?: boolean;
  failed?: boolean;
  outRequestNo?: string;
  remaining?: number;
  message: string;
}

export async function syncNowpayPoints(
  db: D1Database,
  client: AlipayNowpayClient,
  userId: number,
  productId: string,
): Promise<SyncNowpayResult> {
  await ensureNowpayConsumeTable(db);
  const buyerId = externalBuyerId(userId);

  const creditOnce = async (row: { out_request_no: string; amount: number; out_product_id: string }, metaExtra: Record<string, unknown> = {}) => {
    const refKey = `nowpay:${row.out_request_no}`;
    const res = await creditPoints(db, userId, row.amount, 'recharge_nowpay', refKey, {
      out_request_no: row.out_request_no,
      external_buyer_id: buyerId,
      out_product_id: row.out_product_id,
      provider: 'nowpaydirect',
      ...metaExtra,
    });
    await db.prepare(
      "UPDATE nowpay_consume_requests SET status = 'SUCCEEDED', consumed = ?, ref_key = ?, updated_at = datetime('now') WHERE out_request_no = ?",
    ).bind(row.amount, refKey, row.out_request_no).run();
    const ledgerRow = await db.prepare(
      'SELECT id, delta_points, balance_after, reason, ref_key, created_at FROM point_ledger WHERE ref_key = ?',
    ).bind(refKey).first<Record<string, unknown>>();
    return {
      creditedPoints: res.applied ? row.amount : 0,
      newBalance: res.balance_points,
      ledgerEntry: ledgerRow || null,
      outRequestNo: row.out_request_no,
      message: res.applied
        ? `支付已确认！已入账 ${row.amount} 积分到 EchoNote 账户。`
        : `该笔核销（${row.out_request_no}）此前已完成入账，余额为 ${res.balance_points} 积分。`,
    };
  };

  const handleConsumeResult = async (
    res: QuotaConsumeResult,
    row: { out_request_no: string; amount: number; out_product_id: string },
  ): Promise<SyncNowpayResult | null> => {
    if (res.consume_status === 'SUCCEEDED') {
      return creditOnce(row, { remaining_after_consume: res.remaining });
    }
    if (res.consume_status === 'FAILED') {
      await db.prepare(
        "UPDATE nowpay_consume_requests SET status = 'FAILED', updated_at = datetime('now') WHERE out_request_no = ?",
      ).bind(row.out_request_no).run();
      return {
        creditedPoints: 0,
        newBalance: (await getWallet(db, userId)).balance_points,
        ledgerEntry: null,
        failed: true,
        outRequestNo: row.out_request_no,
        message: '即刻收额度核销未成功（可能额度已被消费或不足），未产生任何扣费或入账。',
      };
    }
    return null;
  };

  const pollRefresh = async (row: { out_request_no: string; amount: number; out_product_id: string }, attempts: number): Promise<SyncNowpayResult | null> => {
    for (let i = 0; i < attempts; i++) {
      try {
        const refreshed = await client.refreshQuota({
          outRequestNo: row.out_request_no,
          outProductId: row.out_product_id || productId,
          externalBuyerId: buyerId,
        });
        const done = await handleConsumeResult(refreshed, row);
        if (done) return done;
      } catch (err) {
        if (isNotFoundConsumeError(err)) return null;
      }
      if (i + 1 < attempts) await new Promise((r) => setTimeout(r, 600 * (i + 1)));
    }
    return null;
  };

  const pendingRow = await db.prepare(
    "SELECT * FROM nowpay_consume_requests WHERE user_id = ? AND out_product_id = ? AND status = 'PENDING' ORDER BY created_at ASC LIMIT 1",
  ).bind(userId, productId).first<ConsumeRow>();

  if (pendingRow) {
    const refreshed = await pollRefresh(pendingRow, 2);
    if (refreshed) return refreshed;
    try {
      const retried = await client.verifyQuota({
        outRequestNo: pendingRow.out_request_no,
        outProductId: pendingRow.out_product_id,
        externalBuyerId: pendingRow.external_buyer_id,
        amount: pendingRow.amount,
        consumeReason: pendingRow.consume_reason,
      });
      const done = await handleConsumeResult(retried, pendingRow);
      if (done) return done;
    } catch (err) {
      if (isInsufficientError(err)) {
        await db.prepare(
          "UPDATE nowpay_consume_requests SET status = 'FAILED', updated_at = datetime('now') WHERE out_request_no = ?",
        ).bind(pendingRow.out_request_no).run();
      } else if (!isNotFoundConsumeError(err)) {
        // Network or gateway uncertainty: never issue a fresh out_request_no.
      }
    }
    const recheck = await pollRefresh(pendingRow, 1);
    if (recheck) return recheck;
    const stillPending = await db.prepare('SELECT status FROM nowpay_consume_requests WHERE out_request_no = ?').bind(pendingRow.out_request_no).first<{ status: string }>();
    if (stillPending?.status === 'PENDING') {
      return {
        creditedPoints: 0,
        newBalance: (await getWallet(db, userId)).balance_points,
        ledgerEntry: null,
        pending: true,
        outRequestNo: pendingRow.out_request_no,
        message: '上一笔核销仍在支付宝处理中，请稍后点击「同步积分」继续确认（使用同一请求号，绝不会重复扣减或漏账）。',
      };
    }
  }

  const quota = await client.queryQuota({ outProductId: productId, externalBuyerId: buyerId });
  if (quota.quota_unit && quota.quota_unit !== 'POINT') {
    return {
      creditedPoints: 0,
      newBalance: (await getWallet(db, userId)).balance_points,
      ledgerEntry: null,
      message: `当前商品额度单位为 ${quota.quota_unit}（非 POINT 积分包），请联系站长核对商品配置。`,
    };
  }
  const remaining = Math.max(0, Math.floor(Number(quota.remaining) || 0));
  if (remaining <= 0) {
    return {
      creditedPoints: 0,
      newBalance: (await getWallet(db, userId)).balance_points,
      ledgerEntry: null,
      remaining: 0,
      message: '暂未查询到可入账的即刻收积分额度。若刚完成支付，即刻收额度到账可能有短暂延迟，请稍等 5~10 秒后再次点击同步。',
    };
  }

  const outRequestNo = `echonote_c_u${userId}_${crypto.randomUUID().replace(/-/g, '')}`.slice(0, 128);
  await db.prepare(
    "INSERT INTO nowpay_consume_requests (out_request_no, user_id, external_buyer_id, out_product_id, amount, consume_reason, status) VALUES (?, ?, ?, ?, ?, ?, 'PENDING')",
  ).bind(outRequestNo, userId, buyerId, productId, remaining, CONSUME_REASON).run();

  const rowForCredit = { out_request_no: outRequestNo, amount: remaining, out_product_id: productId };
  try {
    const verified = await client.verifyQuota({
      outRequestNo,
      outProductId: productId,
      externalBuyerId: buyerId,
      amount: remaining,
      consumeReason: CONSUME_REASON,
    });
    const done = await handleConsumeResult(verified, rowForCredit);
    if (done) return done;
  } catch (err) {
    if (isInsufficientError(err)) {
      await db.prepare(
        "UPDATE nowpay_consume_requests SET status = 'FAILED', updated_at = datetime('now') WHERE out_request_no = ?",
      ).bind(outRequestNo).run();
      return {
        creditedPoints: 0,
        newBalance: (await getWallet(db, userId)).balance_points,
        ledgerEntry: null,
        remaining: 0,
        failed: true,
        outRequestNo,
        message: '支付宝即刻收可用额度不足或已被核销，本次未入账任何积分（请确认购买已完成且支付到账）。',
      };
    }
  }

  const afterPoll = await pollRefresh(rowForCredit, 3);
  if (afterPoll) return afterPoll;
  return {
    creditedPoints: 0,
    newBalance: (await getWallet(db, userId)).balance_points,
    ledgerEntry: null,
    pending: true,
    outRequestNo,
    message: '核销结果确认中，请勿重复支付；稍后再次点击「同步积分」将沿用原请求号自动确认并入账。',
  };
}
