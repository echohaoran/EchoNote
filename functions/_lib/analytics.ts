import type { Env } from './types';
import { requireAdminApi, adminJson, OFFICIAL_HOST } from './admin';

export const METRIC_TYPES = new Set([
  'pageview',
  'copy',
  'search',
  'tool_run',
  'detail_open',
  'book_turn',
  'submit',
  'outbound',
]);

export const PAGE_CATEGORIES = new Set([
  'pageview',
  'copy',
  'search',
  'tool_run',
  'detail_open',
  'book_turn',
  'submit',
  'outbound',
]);

const BOT_UA_RE = /(bot\b|crawler|spider|slurp|bingpreview|facebookexternalhit|headlesschrome|lighthouse|pagespeed|phantomjs|python-requests|wget\/|curl\/)/i;

export function shanghaiDay(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  return `${map.year}-${map.month}-${map.day}`;
}

export function shiftDay(day: string, deltaDays: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function sanitizeMetricPayload(raw: unknown): { metricType: string; targetPath: string; targetLabel: string } | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const metricType = typeof obj.metric_type === 'string' ? obj.metric_type.trim() : '';
  if (!METRIC_TYPES.has(metricType)) return null;

  let targetPath = typeof obj.target_path === 'string' ? obj.target_path.trim() : '';
  targetPath = targetPath.split('#')[0].split('?')[0];
  if (!targetPath || targetPath.length > 200) return null;
  if (!targetPath.startsWith('/') || targetPath.startsWith('//')) return null;
  if (/[\\\x00-\x1f]/.test(targetPath)) return null;
  const lower = targetPath.toLowerCase();
  if (lower === '/admin' || lower.startsWith('/admin/') || lower.startsWith('/api/')) return null;

  const targetLabel = typeof obj.target_label === 'string'
    ? obj.target_label.replace(/[\x00-\x1f]/g, ' ').trim().slice(0, 120)
    : '';

  return { metricType, targetPath, targetLabel };
}

const ipHits = new Map<string, { windowStart: number; count: number }>();
function checkRateLimit(request: Request): boolean {
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0].trim() || 'local';
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now - entry.windowStart > 60_000) {
    if (ipHits.size > 5000) ipHits.clear();
    ipHits.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= 90;
}

export const onTrack: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const url = new URL(request.url);
  if (url.hostname.toLowerCase() !== OFFICIAL_HOST) {
    return new Response(null, { status: 403, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
  }
  const origin = request.headers.get('Origin');
  if (origin) {
    try {
      if (new URL(origin).hostname.toLowerCase() !== OFFICIAL_HOST) return new Response(null, { status: 403 });
    } catch {
      return new Response(null, { status: 403 });
    }
  }

  const ua = request.headers.get('User-Agent') || '';
  if (BOT_UA_RE.test(ua)) {
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  }

  const contentLength = Number(request.headers.get('Content-Length') || '0');
  if (contentLength > 4096) return new Response(null, { status: 413 });

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'invalid json' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
  }
  const clean = sanitizeMetricPayload(raw);
  if (!clean) {
    return new Response(JSON.stringify({ error: 'invalid metric' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
  }

  if (!checkRateLimit(request)) {
    return new Response(null, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' } });
  }

  if (!env.DB) return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

  try {
    await env.DB.prepare(
      `INSERT INTO analytics_daily (day, metric_type, target_path, target_label, count, updated_at)
       VALUES (?, ?, ?, ?, 1, datetime('now'))
       ON CONFLICT(day, metric_type, target_path) DO UPDATE SET
         count = analytics_daily.count + 1,
         target_label = CASE WHEN excluded.target_label != '' THEN excluded.target_label ELSE analytics_daily.target_label END,
         updated_at = datetime('now')`,
    )
      .bind(shanghaiDay(), clean.metricType, clean.targetPath, clean.targetLabel)
      .run();
  } catch {
    // 表尚未创建或瞬时故障时静默降级，不影响前台体验
  }

  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
};

export function interactionExpr(): string {
  return `metric_type != 'pageview'`;
}

export const onOverview: PagesFunction<Env> = async (context) => {
  const auth = await requireAdminApi(context.request, context.env);
  if ('response' in auth) return auth.response;
  const env = context.env;
  if (!env.DB) return adminJson({ error: '数据库未绑定' }, 503);

  const url = new URL(context.request.url);
  const rangeParam = url.searchParams.get('range') || '7d';
  const range = ['today', '7d', '30d', 'all'].includes(rangeParam) ? rangeParam : '7d';

  const today = shanghaiDay();
  const day7 = shiftDay(today, -6);
  const day30 = shiftDay(today, -29);
  const rangeStart = range === 'today' ? today : range === '7d' ? day7 : range === '30d' ? day30 : '0000-01-01';

  try {
    const summarySql = `
      SELECT
        SUM(CASE WHEN metric_type = 'pageview' AND day = ? THEN count ELSE 0 END) AS pv_today,
        SUM(CASE WHEN metric_type = 'pageview' AND day >= ? THEN count ELSE 0 END) AS pv_7d,
        SUM(CASE WHEN metric_type = 'pageview' AND day >= ? THEN count ELSE 0 END) AS pv_30d,
        SUM(CASE WHEN metric_type = 'pageview' THEN count ELSE 0 END) AS pv_all,
        SUM(CASE WHEN metric_type != 'pageview' AND day = ? THEN count ELSE 0 END) AS iv_today,
        SUM(CASE WHEN metric_type != 'pageview' AND day >= ? THEN count ELSE 0 END) AS iv_7d,
        SUM(CASE WHEN metric_type != 'pageview' AND day >= ? THEN count ELSE 0 END) AS iv_30d,
        SUM(CASE WHEN metric_type != 'pageview' THEN count ELSE 0 END) AS iv_all
      FROM analytics_daily`;

    const seriesSql = `
      SELECT day,
        SUM(CASE WHEN metric_type = 'pageview' THEN count ELSE 0 END) AS views,
        SUM(CASE WHEN metric_type != 'pageview' THEN count ELSE 0 END) AS interactions
      FROM analytics_daily
      WHERE day >= ?
      GROUP BY day
      ORDER BY day ASC
      LIMIT 370`;

    const byTypeSql = `
      SELECT metric_type, SUM(count) AS count
      FROM analytics_daily
      WHERE metric_type != 'pageview' AND day >= ?
      GROUP BY metric_type
      ORDER BY count DESC`;

    const topPagesSql = `
      SELECT target_path, SUM(count) AS count
      FROM analytics_daily
      WHERE metric_type = 'pageview' AND day >= ?
      GROUP BY target_path
      ORDER BY count DESC
      LIMIT 10`;

    const topTargetsSql = `
      SELECT metric_type, target_path, target_label, SUM(count) AS count
      FROM analytics_daily
      WHERE metric_type != 'pageview' AND day >= ?
      GROUP BY metric_type, target_path, target_label
      ORDER BY count DESC
      LIMIT 10`;

    const [summaryRes, seriesRes, byTypeRes, topPagesRes, topTargetsRes, statusRes] = await Promise.all([
      env.DB.prepare(summarySql).bind(today, day7, day30, today, day7, day30).first<Record<string, number>>(),
      env.DB.prepare(seriesSql).bind(rangeStart).all(),
      env.DB.prepare(byTypeSql).bind(rangeStart).all(),
      env.DB.prepare(topPagesSql).bind(rangeStart).all(),
      env.DB.prepare(topTargetsSql).bind(rangeStart).all(),
      env.DB.prepare('SELECT status, COUNT(*) AS count FROM items GROUP BY status').all(),
    ]);

    const s = summaryRes || {};
    const counts: Record<string, number> = { pending: 0, approved: 0, rejected: 0, all: 0 };
    for (const r of (statusRes.results || []) as Record<string, unknown>[]) {
      const st = String(r.status);
      const c = Number(r.count) || 0;
      counts[st] = c;
      counts.all += c;
    }

    const series = ((seriesRes.results || []) as Record<string, unknown>[]).map((r) => ({
      day: String(r.day),
      views: Number(r.views) || 0,
      interactions: Number(r.interactions) || 0,
    }));

    // 确保近 7 / 30 天序列连续补齐 0 值日期，趋势图不会出现断层
    if (range !== 'all') {
      const daysCount = range === 'today' ? 1 : range === '7d' ? 7 : 30;
      const byDay = new Map(series.map((p) => [p.day, p]));
      const filled: { day: string; views: number; interactions: number }[] = [];
      for (let i = daysCount - 1; i >= 0; i--) {
        const d = shiftDay(today, -i);
        filled.push(byDay.get(d) || { day: d, views: 0, interactions: 0 });
      }
      series.splice(0, series.length, ...filled);
    }

    return adminJson({
      today,
      range,
      summary: {
        views: { today: Number(s.pv_today) || 0, d7: Number(s.pv_7d) || 0, d30: Number(s.pv_30d) || 0, all: Number(s.pv_all) || 0 },
        interactions: { today: Number(s.iv_today) || 0, d7: Number(s.iv_7d) || 0, d30: Number(s.iv_30d) || 0, all: Number(s.iv_all) || 0 },
      },
      series,
      byType: ((byTypeRes.results || []) as Record<string, unknown>[]).map((r) => ({ metric_type: String(r.metric_type), count: Number(r.count) || 0 })),
      topPages: ((topPagesRes.results || []) as Record<string, unknown>[]).map((r) => ({ target_path: String(r.target_path), count: Number(r.count) || 0 })),
      topTargets: ((topTargetsRes.results || []) as Record<string, unknown>[]).map((r) => ({
        metric_type: String(r.metric_type),
        target_path: String(r.target_path),
        target_label: String(r.target_label || ''),
        count: Number(r.count) || 0,
      })),
      submissionCounts: counts,
      ops: await loadOpsMetrics(env.DB),
    });
  } catch (err) {
    return adminJson({ error: '统计数据查询失败（请确认 analytics_daily 表已创建）' }, 500);
  }
};

async function loadOpsMetrics(db: D1Database) {
  const fallback = { totalUsers: 0, welcomeGrantedPoints: 0, referralSuccessCount: 0, referralRewardPoints: 0, unlockCount: 0, privateItemCount: 0 };
  try {
    const [u, w, r, unlocks, priv] = await Promise.all([
      db.prepare('SELECT COUNT(*) AS c FROM users').first<{ c: number }>(),
      db.prepare("SELECT COALESCE(SUM(delta_points), 0) AS s, COUNT(*) AS c FROM point_ledger WHERE reason = 'welcome_bonus'").first<{ s: number; c: number }>(),
      db.prepare("SELECT COALESCE(SUM(delta_points), 0) AS s, COUNT(*) AS c FROM point_ledger WHERE reason = 'referral_reward'").first<{ s: number; c: number }>(),
      db.prepare('SELECT COUNT(*) AS c FROM user_unlocks').first<{ c: number }>(),
      db.prepare("SELECT COUNT(*) AS c FROM items WHERE visibility = 'private'").first<{ c: number }>(),
    ]);
    return {
      totalUsers: Number(u?.c) || 0,
      welcomeGrantedPoints: Number(w?.s) || 0,
      referralSuccessCount: Number(r?.c) || 0,
      referralRewardPoints: Number(r?.s) || 0,
      unlockCount: Number(unlocks?.c) || 0,
      privateItemCount: Number(priv?.c) || 0,
    };
  } catch {
    return fallback;
  }
}
