import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from '../scripts/_ts-loader.mjs';

test('seo: all 1077 entries have unique slugs, bilingual fields, 3-5 related terms and real blog URLs', async () => {
  const seed = await importTs('src/data/seed-items.ts');
  const seo = await importTs('src/lib/seo.ts');
  const toolsMod = await importTs('src/lib/tools/catalog.ts');

  const items = seed.SEED_ITEMS.map((it, i) => seed.normalizeItem(it, i));
  assert.equal(items.length, 1077);
  assert.equal(toolsMod.TOOLS.length, 23);
  assert.equal(new Set(items.map((i) => i.slug)).size, 1077);
  assert.equal(new Set(toolsMod.TOOLS.map((t) => t.slug)).size, 23);

  for (const item of items) {
    assert.ok(item.title_en, `missing title_en on ${item.slug}`);
    assert.ok(item.summary_en, `missing summary_en on ${item.slug}`);
    const related = seo.getRelatedTerms(item, items, 5);
    assert.ok(related.length >= 3 && related.length <= 5, `bad related count for ${item.slug}`);
    assert.ok(!related.some((r) => r.slug === item.slug));
    const articles = seo.getBlogArticlesForTerm(item);
    assert.equal(articles.length, 3);
    for (const a of articles) {
      const u = seo.blogPostUrl(a);
      assert.ok(u.startsWith('https://blog.echohaoran.top/posts/'));
      assert.ok(u.includes('utm_source=echonote'));
    }
  }

  for (const t of toolsMod.TOOLS) {
    const arts = seo.getBlogArticlesForTool(t);
    assert.equal(arts.length, 3);
    assert.notEqual(seo.toolUrl(t.slug, 'zh'), seo.toolUrl(t.slug, 'en'));
  }
  assert.notEqual(seo.termUrl('agent-chief-orchestrator', 'zh'), seo.termUrl('agent-chief-orchestrator', 'en'));
});

test('seo: affiliate config contains no fake affiliate IDs and filters disabled entries', async () => {
  const aff = await importTs('src/data/affiliate.ts');
  const fs = await import('node:fs');
  const raw = JSON.parse(fs.readFileSync(new URL('../src/data/affiliate-links.json', import.meta.url), 'utf-8'));
  for (const list of Object.values(raw.categories)) {
    for (const entry of list) assert.ok(entry.label && entry.url.startsWith('http'));
  }
  for (const t of ['json-formatter', 'calculator', 'base-converter']) {
    const links = aff.getAffiliateLinksForTool(t, 'development');
    assert.ok(Array.isArray(links));
    for (const l of links) {
      assert.ok(l.enabled !== false);
      assert.ok(!/YOUR_|XXXX|AFFILIATE_ID/i.test(l.url));
    }
  }
});
