export const WELCOME_BONUS_POINTS = 100;
export const REFERRAL_BONUS_POINTS = 100;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeReferralCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,16}$/.test(code)) return '';
  return code;
}

export function generateReferralCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) out += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return out;
}

function isConstraintError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /unique|constraint|primary key/i.test(msg);
}

export async function getWallet(db: D1Database, userId: number) {
  await db.prepare('INSERT OR IGNORE INTO user_wallets (user_id) VALUES (?)').bind(userId).run();
  const row = await db.prepare('SELECT user_id, balance_points, total_earned, total_spent FROM user_wallets WHERE user_id = ?').bind(userId).first<Record<string, number>>();
  return {
    user_id: userId,
    balance_points: Number(row?.balance_points) || 0,
    total_earned: Number(row?.total_earned) || 0,
    total_spent: Number(row?.total_spent) || 0,
  };
}

export async function ensureUserReferralCode(db: D1Database, userId: number): Promise<string> {
  const row = await db.prepare('SELECT referral_code FROM users WHERE id = ?').bind(userId).first<{ referral_code?: string }>();
  if (row?.referral_code) return row.referral_code;
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateReferralCode();
    try {
      const updated = await db.prepare('UPDATE users SET referral_code = ? WHERE id = ? AND (referral_code IS NULL OR referral_code = \'\')').bind(candidate, userId).run();
      if ((updated.meta?.changes || 0) > 0) return candidate;
      const check = await db.prepare('SELECT referral_code FROM users WHERE id = ?').bind(userId).first<{ referral_code?: string }>();
      if (check?.referral_code) return check.referral_code;
    } catch (err) {
      if (!isConstraintError(err)) throw err;
    }
  }
  throw new Error('生成推荐码失败，请重试');
}

/**
 * Atomic idempotent ledger credit using UNIQUE ref_key as the claim token.
 * Inserts the ledger row first; if ref_key already exists, UNIQUE constraint stops a second credit.
 */
export async function creditPoints(
  db: D1Database,
  userId: number,
  deltaPoints: number,
  reason: string,
  refKey: string,
  meta: Record<string, unknown> = {},
): Promise<{ applied: boolean; balance_points: number }> {
  await db.prepare('INSERT OR IGNORE INTO user_wallets (user_id) VALUES (?)').bind(userId).run();
  const before = await db.prepare('SELECT balance_points FROM user_wallets WHERE user_id = ?').bind(userId).first<{ balance_points: number }>();
  const beforeBal = Number(before?.balance_points) || 0;
  try {
    await db.prepare(
      'INSERT INTO point_ledger (user_id, delta_points, balance_after, reason, ref_key, meta) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind(userId, deltaPoints, beforeBal + deltaPoints, reason, refKey, JSON.stringify(meta)).run();
  } catch (err) {
    if (isConstraintError(err)) {
      const w = await getWallet(db, userId);
      return { applied: false, balance_points: w.balance_points };
    }
    throw err;
  }
  const field = deltaPoints >= 0 ? 'total_earned = total_earned + ?' : 'total_spent = total_spent + ?';
  const absDelta = Math.abs(deltaPoints);
  await db.prepare(
    `UPDATE user_wallets SET balance_points = balance_points + ?, ${field}, updated_at = datetime('now') WHERE user_id = ?`,
  ).bind(deltaPoints, absDelta, userId).run();
  const w = await getWallet(db, userId);
  await db.prepare('UPDATE point_ledger SET balance_after = ? WHERE ref_key = ?').bind(w.balance_points, refKey).run();
  return { applied: true, balance_points: w.balance_points };
}

export async function grantWelcomeBonus(db: D1Database, userId: number): Promise<{ granted: boolean; balance_points: number }> {
  const claim = await db.prepare('UPDATE users SET welcome_granted = 1 WHERE id = ? AND welcome_granted = 0').bind(userId).run();
  if ((claim.meta?.changes || 0) === 0) {
    const existing = await db.prepare('SELECT balance_points FROM user_wallets WHERE user_id = ?').bind(userId).first<{ balance_points: number }>();
    return { granted: false, balance_points: Number(existing?.balance_points) || 0 };
  }
  const res = await creditPoints(db, userId, WELCOME_BONUS_POINTS, 'welcome_bonus', `welcome:u${userId}`);
  return { granted: res.applied, balance_points: res.balance_points };
}

export async function grantReferralReward(
  db: D1Database,
  newUserId: number,
  rawCode: string,
): Promise<{ granted: boolean; referrerId?: number; reason?: string }> {
  const code = normalizeReferralCode(rawCode);
  if (!code) return { granted: false, reason: 'invalid_code' };
  const referrer = await db.prepare('SELECT id FROM users WHERE referral_code = ?').bind(code).first<{ id: number }>();
  if (!referrer) return { granted: false, reason: 'referrer_not_found' };
  const referrerId = Number(referrer.id);
  if (referrerId === newUserId) return { granted: false, reason: 'self_referral' };

  const bind = await db.prepare(
    'UPDATE users SET referred_by_user_id = ? WHERE id = ? AND referred_by_user_id IS NULL AND id != ?',
  ).bind(referrerId, newUserId, referrerId).run();
  if ((bind.meta?.changes || 0) === 0) {
    return { granted: false, reason: 'already_bound' };
  }

  const res = await creditPoints(
    db,
    referrerId,
    REFERRAL_BONUS_POINTS,
    'referral_reward',
    `referral:u${referrerId}:u${newUserId}`,
    { new_user_id: newUserId, referral_code: code },
  );
  return { granted: res.applied, referrerId };
}

export async function debitForUnlock(
  db: D1Database,
  userId: number,
  slug: string,
  pricePoints: number,
): Promise<{ ok: boolean; code?: string; balance_points: number; alreadyUnlocked?: boolean }> {
  const price = Number(pricePoints);
  if (!Number.isInteger(price) || price < 0) {
    return { ok: false, code: 'invalid_price', balance_points: (await getWallet(db, userId)).balance_points };
  }
  const existingUnlock = await db.prepare('SELECT user_id FROM user_unlocks WHERE user_id = ? AND item_slug = ?').bind(userId, slug).first();
  if (existingUnlock) {
    return { ok: true, alreadyUnlocked: true, balance_points: (await getWallet(db, userId)).balance_points };
  }

  const wallet = await getWallet(db, userId);
  const refKey = `unlock:u${userId}:${slug}`;
  const beforeBal = wallet.balance_points;
  if (beforeBal < price) {
    return { ok: false, code: 'insufficient_points', balance_points: beforeBal };
  }

  // Claim ledger ref_key first so concurrent unlocks cannot charge twice.
  try {
    await db.prepare(
      'INSERT INTO point_ledger (user_id, delta_points, balance_after, reason, ref_key, meta) VALUES (?, ?, ?, \'item_unlock\', ?, ?)',
    ).bind(userId, -price, beforeBal - price, refKey, JSON.stringify({ slug, price_points: price })).run();
  } catch (err) {
    if (isConstraintError(err)) {
      await db.prepare('INSERT OR IGNORE INTO user_unlocks (user_id, item_slug, price_points) VALUES (?, ?, ?)').bind(userId, slug, price).run();
      return { ok: true, alreadyUnlocked: true, balance_points: (await getWallet(db, userId)).balance_points };
    }
    throw err;
  }

  const debit = await db.prepare(
    'UPDATE user_wallets SET balance_points = balance_points - ?, total_spent = total_spent + ?, updated_at = datetime(\'now\') WHERE user_id = ? AND balance_points >= ?',
  ).bind(price, price, userId, price).run();

  if ((debit.meta?.changes || 0) === 0) {
    await db.prepare('DELETE FROM point_ledger WHERE ref_key = ?').bind(refKey).run();
    return { ok: false, code: 'insufficient_points', balance_points: (await getWallet(db, userId)).balance_points };
  }

  await db.prepare('INSERT OR IGNORE INTO user_unlocks (user_id, item_slug, price_points) VALUES (?, ?, ?)').bind(userId, slug, price).run();
  const after = await getWallet(db, userId);
  await db.prepare('UPDATE point_ledger SET balance_after = ? WHERE ref_key = ?').bind(after.balance_points, refKey).run();
  return { ok: true, balance_points: after.balance_points };
}

export function isFreePrivileged(login: string, isAdmin: boolean, authorLogin?: string): boolean {
  return isAdmin || login.toLowerCase() === 'echohaoran' || Boolean(authorLogin && authorLogin.toLowerCase() === login.toLowerCase());
}
