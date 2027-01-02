import { json, parseTags } from './http';

export const ITEM_TYPES = new Set(['prompt', 'skill', 'tool', 'mcp', 'bot']);
const PROMPT_KINDS = new Set(['image', 'video', '3d']);

export function cleanShort(value: unknown, maxLen: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

function isValidUrlRef(raw: string, allowLocal = true): boolean {
  if (!raw || raw.length > 1000) return false;
  if (allowLocal && /^\/prompts-media\/[a-zA-Z0-9._/-]+$/.test(raw) && !raw.includes('..')) return true;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizePromptMetaForUser(raw: unknown): Record<string, unknown> {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const strList = (v: unknown, maxItems: number, maxLen: number) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.trim()).filter(Boolean).slice(0, maxItems).map((x) => x.slice(0, maxLen)) : [];
  return {
    title_en: cleanShort(src.title_en, 200),
    summary_en: cleanShort(src.summary_en, 500),
    params: strList(src.params, 8, 80),
    tagsEn: strList(src.tagsEn, 6, 20),
    tipsZh: cleanShort(src.tipsZh, 1000),
    tipsEn: cleanShort(src.tipsEn, 1000),
    scenario: cleanShort(src.scenario, 120),
    scenario_en: cleanShort(src.scenario_en, 120),
    videoDuration: cleanShort(src.videoDuration, 20),
    group: cleanShort(src.group, 50),
  };
}

export interface ValidatedItemInput {
  type: string;
  title: string;
  summary: string;
  content: string;
  url: string;
  tags: string[];
  iconSeed: string;
  kind: string;
  mediaUrl: string;
  posterUrl: string;
  promptEn: string;
  aspect: string;
  model: string;
  promptMetaJson: string;
}

export function validateItemBody(body: Record<string, unknown>, partial = false, current?: Record<string, unknown>): { data?: ValidatedItemInput; error?: string } {
  const pick = (key: string, fallback: unknown) => (body[key] !== undefined ? body[key] : fallback);
  const type = cleanShort(pick('type', current?.type), 20);
  const title = cleanShort(pick('title', current?.title), 80);
  const summary = cleanShort(pick('summary', current?.summary), 200);
  const content = cleanShort(pick('content', current?.content), 20000);
  const url = cleanShort(pick('url', current?.url), 1000);
  const tags = parseTags(body.tags !== undefined ? body.tags : current?.tags);

  if (!ITEM_TYPES.has(type)) return { error: '分类必须是 prompt / skill / tool / mcp / bot' };
  if (title.length < 2 || title.length > 80) return { error: '标题长度需在 2–80 字之间' };
  if (summary.length < 4 || summary.length > 200) return { error: '简介长度需在 4–200 字之间' };
  if (content.length < 10 || content.length > 20000) return { error: '正文长度需在 10–20000 字之间' };
  if (url && !isValidUrlRef(url, false)) return { error: '外部链接格式不正确' };
  if (type === 'mcp') {
    try { JSON.parse(content); } catch { return { error: 'MCP 正文必须是合法的 JSON' }; }
  }

  const kindRaw = cleanShort(pick('kind', current?.kind || 'image'), 20);
  const kind = PROMPT_KINDS.has(kindRaw) ? kindRaw : 'image';
  const mediaUrl = cleanShort(pick('media_url', current?.media_url), 1000);
  const posterUrl = cleanShort(pick('poster_url', current?.poster_url), 1000);
  const promptEn = cleanShort(pick('prompt_en', current?.prompt_en), 20000);
  if (type === 'prompt') {
    if (!mediaUrl || !isValidUrlRef(mediaUrl, true)) {
      return { error: 'Prompt 成果示例媒体地址（media_url）不能为空，且必须为合法的 http/https 链接或同源路径' };
    }
    if (posterUrl && !isValidUrlRef(posterUrl, true)) return { error: '封面图地址（poster_url）格式不正确' };
  }
  const iconRaw = cleanShort(body.icon_seed, 64);
  const iconSeed = /^[a-zA-Z0-9_-]{1,64}$/.test(iconRaw) ? iconRaw : cleanShort(current?.icon_seed, 64);
  let metaSource: unknown = body.prompt_meta !== undefined ? body.prompt_meta : undefined;
  if (metaSource === undefined && typeof current?.prompt_meta === 'string') {
    try { metaSource = JSON.parse(current.prompt_meta); } catch { metaSource = {}; }
  }

  void partial;
  return {
    data: {
      type, title, summary, content, url, tags, iconSeed,
      kind, mediaUrl: type === 'prompt' ? (url || mediaUrl) && mediaUrl : '',
      posterUrl, promptEn,
      aspect: cleanShort(pick('aspect', current?.aspect), 20),
      model: cleanShort(pick('model', current?.model), 120),
      promptMetaJson: JSON.stringify(sanitizePromptMetaForUser(metaSource)),
    },
  };
}

export function mapUserItem(r: Record<string, unknown>) {
  return {
    ...r,
    featured: Number(r.featured) || 0,
    is_official: Number(r.is_official) || 0,
    price_points: Number(r.price_points) || 0,
    visibility: r.visibility === 'private' ? 'private' : 'public',
    tags: parseTags(r.tags),
  };
}
