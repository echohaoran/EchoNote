import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STANDARD_ASPECTS,
  classifyAspect,
  classifyAspectRatio,
  classifyAspect as classifyA,
  detectNearestAspectLabel,
  layoutFromDimensions,
  parseAspectValue,
} from '../src/lib/prompt-layout.ts';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// @ts-ignore - JS helper loader
import { importTs } from '../scripts/_ts-loader.mjs';
import { PROMPT_GALLERY_ITEMS } from '../src/data/prompt-gallery.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const mapMod = await importTs(path.join(root, 'src/lib/prompt-gallery-map.ts'));
const apiItemToPromptGalleryItem = mapMod.apiItemToPromptGalleryItem as (row: Record<string, unknown>, index?: number) => any;
const mergePromptGalleryItems = mapMod.mergePromptGalleryItems as (staticItems: typeof PROMPT_GALLERY_ITEMS, rows: Record<string, unknown>[]) => typeof PROMPT_GALLERY_ITEMS;

test('all 13 standard aspect ratios map to their exact layout buckets', () => {
  const expected = {
    '5:4': 'landscape', '21:16': 'landscape', '3:2': 'landscape', '16:10': 'landscape', '16:9': 'landscape', '21:9': 'landscape',
    '1:1': 'square',
    '4:5': 'portrait', '16:21': 'portrait', '2:3': 'portrait', '10:16': 'portrait', '9:16': 'portrait', '9:21': 'portrait',
  } as const;
  assert.equal(STANDARD_ASPECTS.length, 13);
  assert.equal(Object.keys(expected).length, 13);
  for (const [label, mode] of Object.entries(expected)) {
    assert.equal(classifyAspect(label), mode, `label ${label}`);
    assert.ok(STANDARD_ASPECTS.some((s) => s.label === label));
  }
  assert.equal(parseAspectValue('16:9'), 16 / 9);
  assert.equal(parseAspectValue('16 / 10'), 1.6);
  assert.equal(parseAspectValue('invalid'), null);
});

test('non-standard ratio thresholds and measured dimensions override metadata', () => {
  assert.equal(classifyAspectRatio(1.2), 'landscape');
  assert.equal(classifyAspectRatio(1.1), 'square');
  assert.equal(classifyAspectRatio(1.0), 'square');
  assert.equal(classifyAspectRatio(0.85), 'portrait');
  assert.equal(classifyAspect('实时 3D'), 'landscape');
  assert.equal(layoutFromDimensions(900, 1600, '16:9'), 'portrait');
  assert.equal(layoutFromDimensions(1600, 900, '9:16'), 'landscape');
  assert.equal(detectNearestAspectLabel(1280, 854), '3:2');
  assert.equal(detectNearestAspectLabel(1080, 1920), '9:16');
  assert.equal(detectNearestAspectLabel(1000, 1000), '1:1');
  assert.ok(detectNearestAspectLabel(700, 1500).length > 0);
  assert.equal(detectNearestAspectLabel(0, 0), '');
});

test('D1 -> PromptGalleryItem mapping handles pg-* seed rows, new prompt submissions and filters legacy text rows', () => {
  const pgRow = { id: 1, slug: 'pg-img-rainy-tokyo-film', type: 'prompt', title: '雨夜东京便利店胶片街头', summary: 's', content: '## 中文提示词...', url: '/prompts-media/img-03-rainy-tokyo.webp', kind: '' };
  const mappedPg = apiItemToPromptGalleryItem(pgRow);
  assert.ok(mappedPg);
  assert.equal(mappedPg.kind, 'image');
  assert.ok(mappedPg.promptEn.length > 20);

  const newRow = {
    id: 1099, slug: 'prompt-abcd1234', type: 'prompt', status: 'approved',
    title: '霓虹赛博街区', summary: '雨夜霓虹城市', content: '中文提示词：赛博街区…',
    prompt_en: 'Neon cyberpunk street at night',
    url: 'https://images.echohaoran.top/echonote/prompts/1/uuid.webp',
    media_url: 'https://images.echohaoran.top/echonote/prompts/1/uuid.webp',
    poster_url: '',
    kind: 'image', model: 'Flux 1.1', aspect: '9:16', tags: ['赛博'],
    prompt_meta: JSON.stringify({ title_en: 'Neon Street', params: ['Steps 30'], tagsEn: ['Cyberpunk'], tipsZh: '加一点冷光' }),
    prompt_meta_obj: { title_en: 'Neon Street', params: ['Steps 30'], tagsEn: ['Cyberpunk'], tipsZh: '加一点冷光' },
  };
  const mappedNew = apiItemToPromptGalleryItem(newRow);
  assert.ok(mappedNew);
  assert.equal(mappedNew.title_en, 'Neon Street');
  assert.equal(mappedNew.promptEn, 'Neon cyberpunk street at night');
  assert.equal(mappedNew.aspect, '9:16');
  assert.equal(mappedNew.kind, 'image');
  assert.deepEqual(mappedNew.tagsEn, ['Cyberpunk']);

  const noEn = apiItemToPromptGalleryItem({ ...newRow, id: 1100, prompt_meta: '{}', prompt_meta_obj: {}, prompt_en: '' });
  assert.ok(noEn);
  assert.equal(noEn.title_en, noEn.title);
  assert.equal(noEn.promptEn, noEn.promptZh);

  const legacyTextRow = { id: 500, slug: 'prompt-oldtext', type: 'prompt', title: '纯文字旧提示词', content: '写一首诗', url: '', kind: '' };
  assert.equal(apiItemToPromptGalleryItem(legacyTextRow), null);

  const merged = mergePromptGalleryItems(PROMPT_GALLERY_ITEMS, [pgRow, newRow, legacyTextRow]);
  assert.equal(merged.length, PROMPT_GALLERY_ITEMS.length + 1);
  assert.ok(merged.some((it) => it.slug === 'prompt-abcd1234'));
  assert.ok(!merged.some((it) => it.slug === 'prompt-oldtext'));
  assert.equal(classifyA(merged.find((it) => it.slug === 'prompt-abcd1234')?.aspect), 'portrait');
});
