import { TOOLS } from '../lib/tools/catalog';

export const prerender = true;

export function GET() {
  const today = new Date().toISOString().slice(0, 10);
  const toolUrls = TOOLS.map((t) => ({ loc: `https://note.echohaoran.top/tools/${t.slug}/`, priority: '0.75', changefreq: 'monthly' }));
  const urls = [
    { loc: 'https://note.echohaoran.top/', priority: '1.0', changefreq: 'daily' },
    { loc: 'https://note.echohaoran.top/bots/', priority: '0.9', changefreq: 'weekly' },
    { loc: 'https://note.echohaoran.top/skills/', priority: '0.9', changefreq: 'weekly' },
    { loc: 'https://note.echohaoran.top/tools/', priority: '0.9', changefreq: 'weekly' },
    { loc: 'https://note.echohaoran.top/mcps/', priority: '0.9', changefreq: 'weekly' },
    { loc: 'https://note.echohaoran.top/prompts/', priority: '0.9', changefreq: 'weekly' },
    { loc: 'https://note.echohaoran.top/links/', priority: '0.7', changefreq: 'monthly' },
    { loc: 'https://note.echohaoran.top/submit/', priority: '0.6', changefreq: 'monthly' },
    ...toolUrls,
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
