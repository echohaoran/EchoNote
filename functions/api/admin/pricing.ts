import type { Env } from '../../_lib/types';
import { requireAdminApi, adminJson } from '../../_lib/admin';

const SECTIONS = new Set(['skill', 'bot', 'mcp', 'prompt', 'tool']);
const DEFAULTS = [
  { section_key: 'skill', default_price_points: 0, official_only: 1 },
  { section_key: 'bot', default_price_points: 0, official_only: 1 },
  { section_key: 'mcp', default_price_points: 0, official_only: 1 },
  { section_key: 'prompt', default_price_points: 0, official_only: 1 },
  { section_key: 'tool', default_price_points: 0, official_only: 1 },
];

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const auth = await requireAdminApi(context.request, context.env);
  if ('response' in auth) return auth.response;
  if (!context.env.DB) return adminJson({ error: '数据库未绑定' }, 503);
  try {
    const { results } = await context.env.DB.prepare('SELECT section_key, default_price_points, official_only, updated_at FROM section_pricing ORDER BY section_key').all();
    const map = new Map((results || []).map((r: Record<string, unknown>) => [String(r.section_key), r]));
    const merged = DEFAULTS.map((d) => ({ ...d, ...(map.get(d.section_key) || {}) }));
    return adminJson({ sections: merged });
  } catch {
    return adminJson({ sections: DEFAULTS, fallback: true });
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const auth = await requireAdminApi(context.request, context.env);
  if ('response' in auth) return auth.response;
  if (!context.env.DB) return adminJson({ error: '数据库未绑定' }, 503);

  let body: { section_key?: string; default_price_points?: number; official_only?: boolean | number; apply_to_existing?: boolean; apply?: boolean };
  try { body = await context.request.json(); } catch { return adminJson({ error: '请求体必须是 JSON' }, 400); }

  const section = String(body.section_key || '').trim();
  if (!SECTIONS.has(section)) return adminJson({ error: '无效的板块 section_key' }, 400);
  const price = Number(body.default_price_points);
  if (!Number.isInteger(price) || price < 0 || price > 1000000) return adminJson({ error: 'default_price_points 必须是非负整数' }, 400);
  const officialOnly = body.official_only === undefined ? true : Boolean(body.official_only);

  await context.env.DB.prepare(
    `INSERT INTO section_pricing (section_key, default_price_points, official_only, updated_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(section_key) DO UPDATE SET default_price_points = excluded.default_price_points, official_only = excluded.official_only, updated_at = datetime('now')`,
  ).bind(section, price, officialOnly ? 1 : 0).run();

  let appliedCount = 0;
  if (body.apply_to_existing || body.apply) {
    // Safety guard: even if official_only=false is passed for config, bulk apply NEVER reprices public MCP or private items.
    const officialFilter = officialOnly ? 'AND is_official = 1' : '';
    const res = await context.env.DB.prepare(
      `UPDATE items SET price_points = ?, updated_at = datetime('now')
       WHERE type = ? AND COALESCE(visibility, 'public') = 'public' AND type != 'mcp' ${officialFilter}`,
    ).bind(price, section).run();
    appliedCount = Number(res.meta?.changes) || 0;
  }

  return adminJson({ ok: true, section_key: section, default_price_points: price, official_only: officialOnly ? 1 : 0, applied_count: appliedCount });
};
