import {
  PROMPT_GALLERY_ITEMS,
  type PromptGalleryItem,
  type PromptMediaKind,
  type PromptSceneKey,
} from '../data/prompt-gallery';

export type ApiItemRow = Record<string, unknown>;

const STATIC_BY_SLUG = new Map(PROMPT_GALLERY_ITEMS.map((it) => [it.slug, it]));
const SCENE_KEYS = new Set<string>(['acrylic-vinyl', 'lighthouse-island', 'gyroscope-core', 'mobius-knot', 'magnetic-ferrofluid', 'origami-lotus']);
const KIND_SET = new Set<string>(['image', 'video', '3d']);

function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function toStringArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string').map((s) => s.trim()).filter(Boolean);
  if (typeof v === 'string' && v.trim()) {
    try {
      const parsed = JSON.parse(v);
      if (Array.isArray(parsed)) return toStringArray(parsed);
    } catch {}
  }
  return [];
}

function toMeta(row: ApiItemRow): Record<string, unknown> {
  if (row.prompt_meta_obj && typeof row.prompt_meta_obj === 'object' && !Array.isArray(row.prompt_meta_obj)) {
    return row.prompt_meta_obj as Record<string, unknown>;
  }
  const raw = row.prompt_meta;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch {}
  } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

export function isGalleryMediaUrl(url: string): boolean {
  if (!url) return false;
  if (/^\/prompts-media\//.test(url)) return true;
  if (/^https?:\/\/images\.echohaoran\.top\/echonote\//.test(url)) return true;
  return /\.(jpe?g|png|webp|gif|avif|mp4|webm|mov)(\?|$)/i.test(url);
}

export function apiItemToPromptGalleryItem(row: ApiItemRow, index = 0): PromptGalleryItem | null {
  const slug = asString(row.slug);
  if (!slug || row.type !== 'prompt') return null;

  const kindRaw = asString(row.kind).trim();
  const staticMatch = STATIC_BY_SLUG.get(slug);
  if (!kindRaw && staticMatch) return { ...staticMatch };

  let kind: PromptMediaKind;
  const mediaUrl = asString(row.media_url).trim() || asString(row.url).trim();
  if (KIND_SET.has(kindRaw)) {
    kind = kindRaw as PromptMediaKind;
  } else {
    if (!isGalleryMediaUrl(mediaUrl)) return null;
    kind = /\.(mp4|webm|mov)(\?|$)/i.test(mediaUrl) ? 'video' : 'image';
  }
  if (!mediaUrl) return null;

  const meta = toMeta(row);
  const title = asString(row.title, 'Untitled');
  const summary = asString(row.summary, '');
  const content = asString(row.content, '');
  const tags = toStringArray(row.tags);
  const metaTagsEn = toStringArray(meta.tagsEn);
  const tagsEn = metaTagsEn.length ? metaTagsEn : tags;
  const params = toStringArray(meta.params);
  const tipsZh = asString(meta.tipsZh, '');
  const metaPromptZh = content.includes('## 中文提示词') ? content : content;

  const numericId = typeof row.id === 'number' ? row.id : Number(row.id);
  const id = asString(row.id) || (Number.isFinite(numericId) ? String(numericId) : slug);
  const code = asString(row.code).trim() || `PG-U${String(Number.isFinite(numericId) && numericId > 0 ? numericId : index + 1).padStart(3, '0')}`;

  const defaultGroup = kind === 'image' ? '图片生成' : kind === 'video' ? '短视频' : '3D 建模 (Three.js)';
  const sceneKeyRaw = asString(meta.sceneKey);
  const sceneKey = (SCENE_KEYS.has(sceneKeyRaw) ? sceneKeyRaw : undefined) as PromptSceneKey | undefined;

  return {
    id,
    slug,
    code,
    type: 'prompt',
    kind,
    group: asString(meta.group, '') || defaultGroup,
    title,
    title_en: asString(meta.title_en, '') || asString(row.title_en, '') || title,
    summary,
    summary_en: asString(meta.summary_en, '') || asString(row.summary_en, '') || summary,
    promptZh: metaPromptZh,
    promptEn: asString(row.prompt_en, '') || content,
    tags,
    tagsEn,
    model: asString(row.model, '') || 'Community Preset',
    aspect: asString(row.aspect, '') || '16:9',
    params,
    scenario: asString(meta.scenario, '') || summary,
    scenario_en: asString(meta.scenario_en, '') || asString(meta.scenario, '') || summary,
    tipsZh,
    tipsEn: asString(meta.tipsEn, '') || tipsZh,
    media: mediaUrl,
    poster: asString(row.poster_url, '') || undefined,
    videoDuration: asString(meta.videoDuration, '') || undefined,
    sceneKey,
    featured: Boolean(row.featured),
  };
}

export function mergePromptGalleryItems(staticItems: PromptGalleryItem[], apiRows: ApiItemRow[]): PromptGalleryItem[] {
  const map = new Map<string, PromptGalleryItem>();
  for (const it of staticItems) map.set(it.slug, it);
  let extraIndex = staticItems.length;
  for (const row of apiRows) {
    const mapped = apiItemToPromptGalleryItem(row, extraIndex);
    extraIndex++;
    if (!mapped) continue;
    const existing = map.get(mapped.slug);
    if (existing && !asString(row.kind)) {
      map.set(mapped.slug, existing);
    } else {
      map.set(mapped.slug, mapped);
    }
  }
  return Array.from(map.values());
}
