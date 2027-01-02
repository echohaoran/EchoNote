import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './_ts-loader.mjs';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const seedMod = await importTs('src/data/seed-items.ts');
const toolsMod = await importTs('src/lib/tools/catalog.ts');
const seedItems = seedMod.SEED_ITEMS;
const tools = toolsMod.TOOLS;

const beaconToken = 'bfde6549e5c24066af4153cfff6a88f5';
const errors = [];

function countFiles(dir) {
  let n = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) n += countFiles(full);
    else n++;
  }
  return n;
}

function checkHtml(file, html, { expectTerm, expectTool, expectLang }) {
  const rel = path.relative(distDir, file);
  const mustContain = [
    '<h1',
    'name="description"',
    'property="og:title"',
    'property="og:image"',
    'type="application/ld+json"',
    `data-cf-beacon='{"token": "${beaconToken}", "spa": true}'`,
    'rel="canonical"',
    'https://echohaoran.top/',
    'blog.echohaoran.top/posts/',
  ];
  for (const token of mustContain) {
    if (!html.includes(token)) errors.push(`${rel}: missing ${token}`);
  }
  const expectedHreflangEn = expectLang === 'en' ? '/en/' : null;
  if (expectTerm) {
    for (const ld of ['"DefinedTerm"', '"BreadcrumbList"']) {
      if (!html.includes(ld)) errors.push(`${rel}: missing JSON-LD ${ld}`);
    }
    if (html.includes('class="hg-promo"')) errors.push(`${rel}: visible EchoBlog promo card must be removed`);
    if (!html.includes('"relatedLink"')) errors.push(`${rel}: missing JSON-LD relatedLink`);
    for (const href of ['hreflang="zh-CN"', 'hreflang="en"', `hreflang="x-default"`]) {
      if (!html.includes(href)) errors.push(`${rel}: missing ${href}`);
    }
  }
  if (expectTool && !html.includes('"SoftwareApplication"')) {
    errors.push(`${rel}: missing SoftwareApplication JSON-LD`);
  }
  if (expectTool && (html.includes('class="hg-promo"') || html.includes('class="tool-resources"') || html.includes('tool-affiliate-list'))) {
    errors.push(`${rel}: visible promo/affiliate block must be removed`);
  }
  if (expectLang === 'en' && expectedHreflangEn && !html.includes(expectedHreflangEn)) {
    errors.push(`${rel}: missing en hreflang`);
  }
}

const zhTermsDir = path.join(distDir, 'terms');
const enTermsDir = path.join(distDir, 'en', 'terms');
const zhTermPages = fs.readdirSync(zhTermsDir, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(zhTermsDir, d.name, 'index.html')));
const enTermPages = fs.readdirSync(enTermsDir, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(enTermsDir, d.name, 'index.html')));
const toolPages = tools.filter((t) => fs.existsSync(path.join(distDir, 'tools', t.slug, 'index.html')));
const enToolPages = tools.filter((t) => fs.existsSync(path.join(distDir, 'en', 'tools', t.slug, 'index.html')));

if (zhTermPages.length !== 1077 || seedItems.length !== 1077) errors.push(`zh term pages count mismatch: ${zhTermPages.length} vs 1077`);
if (enTermPages.length !== 1077) errors.push(`en term pages count mismatch: ${enTermPages.length} vs 1077`);
if (toolPages.length !== 23) errors.push(`zh tool pages count mismatch: ${toolPages.length} vs 23`);
if (enToolPages.length !== 23) errors.push(`en tool pages count mismatch: ${enToolPages.length} vs 23`);

for (const d of zhTermPages) {
  const f = path.join(zhTermsDir, d.name, 'index.html');
  checkHtml(f, fs.readFileSync(f, 'utf-8'), { expectTerm: true, expectLang: 'zh' });
}
for (const d of enTermPages) {
  const f = path.join(enTermsDir, d.name, 'index.html');
  checkHtml(f, fs.readFileSync(f, 'utf-8'), { expectTerm: true, expectLang: 'en' });
}
for (const t of tools) {
  const fz = path.join(distDir, 'tools', t.slug, 'index.html');
  const fe = path.join(distDir, 'en', 'tools', t.slug, 'index.html');
  checkHtml(fz, fs.readFileSync(fz, 'utf-8'), { expectTool: true, expectLang: 'zh' });
  checkHtml(fe, fs.readFileSync(fe, 'utf-8'), { expectTool: true, expectLang: 'en' });
}

const sitemapPath = path.join(distDir, 'sitemap.xml');
const sitemapXml = fs.readFileSync(sitemapPath, 'utf-8');
const locs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const locSet = new Set(locs);
if (locs.length !== locSet.size) errors.push('sitemap.xml contains duplicate URLs');
if (locs.length !== 2217) errors.push(`sitemap.xml expected 2217 URLs, got ${locs.length}`);
if (!sitemapXml.startsWith('<?xml version="1.0"')) errors.push('sitemap.xml missing XML declaration');
for (const it of seedItems) {
  const u1 = `https://note.echohaoran.top/terms/${it.slug}/`;
  const u2 = `https://note.echohaoran.top/en/terms/${it.slug}/`;
  if (!locSet.has(u1)) errors.push(`sitemap missing ${u1}`);
  if (!locSet.has(u2)) errors.push(`sitemap missing ${u2}`);
}
for (const t of tools) {
  if (!locSet.has(`https://note.echohaoran.top/tools/${t.slug}/`)) errors.push(`sitemap missing tool ${t.slug}`);
  if (!locSet.has(`https://note.echohaoran.top/en/tools/${t.slug}/`)) errors.push(`sitemap missing en tool ${t.slug}`);
}
for (const must of ['https://note.echohaoran.top/', 'https://note.echohaoran.top/en/', 'https://note.echohaoran.top/mcps/', 'https://note.echohaoran.top/privacy/']) {
  if (!locSet.has(must)) errors.push(`sitemap missing core page ${must}`);
}

const robots = fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf-8');
if (!robots.includes('Sitemap: https://note.echohaoran.top/sitemap.xml')) errors.push('robots.txt missing Sitemap declaration');
if (robots.includes('Disallow: /terms')) errors.push('robots.txt blocks /terms/');
if (!robots.includes('Disallow: /admin\n') && !robots.includes('Disallow: /admin\r\n')) errors.push('robots.txt must contain Disallow: /admin');
if (!robots.includes('Disallow: /api/admin/')) errors.push('robots.txt must contain Disallow: /api/admin/');
for (const u of locs) {
  if (u.includes('/admin')) errors.push(`sitemap must not contain /admin URL: ${u}`);
}
if (fs.existsSync(path.join(distDir, 'admin', 'index.html'))) {
  errors.push('dist/admin/index.html must not exist (it would bypass server-side Pages Function auth)');
}

const homeHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf-8');
const enHomeHtml = fs.readFileSync(path.join(distDir, 'en', 'index.html'), 'utf-8');
for (const [label, html] of [['zh home', homeHtml], ['en home', enHomeHtml]]) {
  if (html.includes('home-static-directory') || html.includes('static-term-links') || html.includes('href="/terms/') || html.includes('href="/en/terms/')) {
    errors.push(`${label} still contains static SEO link blocks`);
  }
  if (html.includes('class="hg-promo"')) errors.push(`${label} contains promo cards`);
  if (!html.includes('town-canvas')) errors.push(`${label} missing 3D book canvas`);
}
const noStaticDirectoryPages = [
  ['zh home', path.join(distDir, 'index.html')],
  ['en home', path.join(distDir, 'en', 'index.html')],
  ['zh bots', path.join(distDir, 'bots', 'index.html')],
  ['zh skills', path.join(distDir, 'skills', 'index.html')],
  ['zh mcps', path.join(distDir, 'mcps', 'index.html')],
  ['zh prompts', path.join(distDir, 'prompts', 'index.html')],
  ['zh tools', path.join(distDir, 'tools', 'index.html')],
  ['en bots', path.join(distDir, 'en', 'bots', 'index.html')],
  ['en skills', path.join(distDir, 'en', 'skills', 'index.html')],
  ['en mcps', path.join(distDir, 'en', 'mcps', 'index.html')],
  ['en prompts', path.join(distDir, 'en', 'prompts', 'index.html')],
  ['en tools', path.join(distDir, 'en', 'tools', 'index.html')],
  ['terms-index', path.join(distDir, 'terms-index', 'index.html')],
  ['en terms-index', path.join(distDir, 'en', 'terms-index', 'index.html')],
  ['privacy', path.join(distDir, 'privacy', 'index.html')],
];
for (const [label, file] of noStaticDirectoryPages) {
  const html = fs.readFileSync(file, 'utf-8');
  const rel = path.relative(distDir, file);
  for (const token of [
    '<h1',
    'name="description"',
    'rel="canonical"',
    'type="application/ld+json"',
    `data-cf-beacon='{"token": "${beaconToken}", "spa": true}'`,
    'name="google-adsense-account" content="ca-pub-4408119496264681"',
  ]) {
    if (!html.includes(token)) errors.push(`${rel}: missing ${token}`);
  }
  if (html.includes('static-term-links') || html.includes('独立词条静态目录') || html.includes('home-static-directory')) {
    errors.push(`${label} still contains static term directory block`);
  }
  if (html.includes('adsbygoogle.js') || html.includes('data-note-footer-ad')) {
    errors.push(`${label} must not contain footer ad scripts/containers`);
  }
}
for (const f of [
  path.join(distDir, 'terms-index', 'index.html'),
  path.join(distDir, 'en', 'terms-index', 'index.html'),
]) {
  const html = fs.readFileSync(f, 'utf-8');
  if (!html.includes('/terms/')) errors.push(`${path.relative(distDir, f)} missing term links`);
}
for (const t of tools) {
  for (const dir of ['tools', path.join('en', 'tools')]) {
    const html = fs.readFileSync(path.join(distDir, dir, t.slug, 'index.html'), 'utf-8');
    if (!html.includes('name="google-adsense-account" content="ca-pub-4408119496264681"')) {
      errors.push(`${dir}/${t.slug}/ missing google-adsense-account meta`);
    }
    if (process.env.PUBLIC_ADSENSE_CLIENT && process.env.PUBLIC_ADSENSE_SLOT) {
      if (!html.includes('data-note-footer-ad') || !html.includes('adsbygoogle.js')) {
        errors.push(`${dir}/${t.slug}/ missing NoteFooterAd`);
      }
    }
  }
}
const adsTxt = fs.readFileSync(path.join(distDir, 'ads.txt'), 'utf-8');
if (!adsTxt.includes('google.com, pub-4408119496264681, DIRECT')) errors.push('ads.txt publisher record mismatch');
const homeScripts = [...homeHtml.matchAll(/<script[^>]+src="([^"]+)"[^>]*>/g)].map((m) => m[1]).filter((s) => s.startsWith('/_astro/'));
const homeModulesText = homeScripts.map((s) => fs.readFileSync(path.join(distDir, s), 'utf-8')).join('\n');
if (!homeModulesText.includes('book3d')) errors.push('homepage 3D book script missing');

const llmsTxt = fs.readFileSync(path.join(distDir, 'llms.txt'), 'utf-8');
if (!llmsTxt.includes('https://blog.echohaoran.top/')) errors.push('llms.txt missing EchoBlog link');
if (!llmsTxt.includes('https://echohaoran.top/') || !llmsTxt.includes('/mcp')) errors.push('llms.txt missing EchoHome or MCP link');

const totalFiles = countFiles(distDir);
if (totalFiles > 5000) errors.push(`dist file count ${totalFiles} exceeds 5000 safety budget`);
if (totalFiles >= 20000) errors.push(`dist file count exceeds Cloudflare Pages 20000 limit`);

if (errors.length) {
  console.error(`SEO BUILD VERIFICATION FAILED (${errors.length} errors):`);
  for (const e of errors.slice(0, 30)) console.error(' -', e);
  process.exit(1);
}

console.log(JSON.stringify({
  ok: true,
  zhTermPages: zhTermPages.length,
  enTermPages: enTermPages.length,
  toolPages: toolPages.length,
  enToolPages: enToolPages.length,
  sitemapUrls: locs.length,
  totalDistFiles: totalFiles,
  maxHtmlSizeBytes: Math.max(
    ...zhTermPages.map((d) => fs.statSync(path.join(zhTermsDir, d.name, 'index.html')).size),
  ),
}, null, 2));
