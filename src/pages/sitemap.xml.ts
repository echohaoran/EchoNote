import { TOOLS } from '../lib/tools/catalog';
import { SEED_ITEMS } from '../data/seed-items';

export const prerender = true;

export function GET() {
  const today = new Date().toISOString().slice(0, 10);
  const site = 'https://note.echohaoran.top';
  const toolUrls = TOOLS.map((t) => ({ loc: `${site}/tools/${t.slug}/`, priority: '0.8', changefreq: 'monthly' }));
  const enToolUrls = TOOLS.map((t) => ({ loc: `${site}/en/tools/${t.slug}/`, priority: '0.75', changefreq: 'monthly' }));
  const termUrls = SEED_ITEMS.map((t) => ({ loc: `${site}/terms/${t.slug}/`, priority: '0.7', changefreq: 'monthly' }));
  const enTermUrls = SEED_ITEMS.map((t) => ({ loc: `${site}/en/terms/${t.slug}/`, priority: '0.65', changefreq: 'monthly' }));
  const urls = [
    { loc: `${site}/`, priority: '1.0', changefreq: 'daily' },
    { loc: `${site}/en/`, priority: '0.9', changefreq: 'daily' },
    { loc: `${site}/bots/`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${site}/skills/`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${site}/tools/`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${site}/mcps/`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${site}/prompts/`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${site}/en/bots/`, priority: '0.85', changefreq: 'weekly' },
    { loc: `${site}/en/skills/`, priority: '0.85', changefreq: 'weekly' },
    { loc: `${site}/en/tools/`, priority: '0.85', changefreq: 'weekly' },
    { loc: `${site}/en/mcps/`, priority: '0.85', changefreq: 'weekly' },
    { loc: `${site}/en/prompts/`, priority: '0.85', changefreq: 'weekly' },
    { loc: `${site}/terms-index/`, priority: '0.8', changefreq: 'weekly' },
    { loc: `${site}/en/terms-index/`, priority: '0.8', changefreq: 'weekly' },
    { loc: `${site}/links/`, priority: '0.7', changefreq: 'monthly' },
    { loc: `${site}/submit/`, priority: '0.6', changefreq: 'monthly' },
    { loc: `${site}/privacy/`, priority: '0.5', changefreq: 'yearly' },
    ...toolUrls,
    ...enToolUrls,
    ...termUrls,
    ...enTermUrls,
  ];
  const body = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`,
    )
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
