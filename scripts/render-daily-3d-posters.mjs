/**
 * Render real WebGL posters for daily Three.js gallery presets in headless Chromium.
 * Uses local esbuild bundle + Playwright + Chromium with SwiftShader WebGL.
 * Raw screenshots go to /tmp (never committed as PNG in public/), and compressed WebP
 * posters are written to public/prompts-media/. Saves machine-readable proof metrics JSON.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rawDir = process.env.DAILY_RAW_DIR || '/tmp/echonote-daily-20270102/raw';
const renderDir = '/tmp/echonote-daily-20270102/render';
fs.mkdirSync(rawDir, { recursive: true });
fs.mkdirSync(renderDir, { recursive: true });

const home = os.homedir();
const chromePath = process.env.CHROME_BIN || path.join(home, '.cache/ms-playwright/chromium-1260/chrome-linux64/chrome');
const pwCandidates = [
  process.env.PLAYWRIGHT_CORE,
  path.join(home, '.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core'),
  'playwright-core',
].filter(Boolean);
let chromium;
for (const cand of pwCandidates) {
  try {
    chromium = require(cand).chromium;
    break;
  } catch {}
}
if (!chromium) throw new Error('Cannot resolve playwright-core (set PLAYWRIGHT_CORE)');

// 1. Bundle createPromptScene into an IIFE bundle for the browser
const entryPath = path.join(renderDir, 'entry.ts');
fs.writeFileSync(entryPath, `
import { createPromptScene } from '${path.join(root, 'src/scripts/prompt-scenes.ts').replace(/\\/g, '/')}';
window.createPromptScene = createPromptScene;
`);
await esbuild.build({
  entryPoints: [entryPath],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  outfile: path.join(renderDir, 'bundle.js'),
  logLevel: 'warning',
});

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;overflow:hidden;background:#0b0c0f}
#stage{width:1280px;height:800px;position:relative}
</style></head><body><div id="stage"></div><script src="/bundle.js"></script></body></html>`;

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/' || url === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  if (url === '/bundle.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end(fs.readFileSync(path.join(renderDir, 'bundle.js')));
    return;
  }
  res.writeHead(404);
  res.end('not found');
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const browser = await chromium.launch({
  executablePath: chromePath,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });

const webglInfo = await page.evaluate(() => {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return {
    version: gl ? gl.getParameter(gl.VERSION) : 'none',
    vendor: gl ? gl.getParameter(gl.VENDOR) : 'none',
    renderer: gl ? gl.getParameter(gl.RENDERER) : 'none',
    unmaskedRenderer: gl && ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unavailable',
  };
});
const chromiumVersion = browser.version();

const targets = [
  { key: 'magnetic-ferrofluid', slug: 'pg-3d-magnetic-ferrofluid-dune', media: '3d-poster-magnetic-ferrofluid.webp' },
  { key: 'origami-lotus', slug: 'pg-3d-origami-mechanical-lotus', media: '3d-poster-origami-lotus.webp' },
];

const proof = { chromiumVersion, webglInfo, scenes: [] };
for (const t of targets) {
  await page.evaluate((key) => {
    if (window.handle) window.handle.dispose();
    window.handle = window.createPromptScene(document.getElementById('stage'), key, 'dark');
    window.handle.setPaused(true); window.handle.setAutoRotate(false);
    window.handle.setAutoRotate(false);
    window.handle.resetCamera();
  }, t.key);

  // Advance deterministic animation frames via renderOnce so poster composition is well-lit and animated
  await page.evaluate(() => {
    for (let i = 0; i < 4; i++) window.handle.renderOnce();
  });
  await page.waitForTimeout(120);

  const snap = async (outPath) => {
    const t0 = Date.now();
    const dataUrl = await page.evaluate(() => {
      window.handle.renderOnce();
      return window.handle.canvas.toDataURL('image/png');
    });
    fs.writeFileSync(outPath, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log('snapshot', path.basename(outPath), 'ms=', Date.now() - t0);
  };
  const posterPng = path.join(rawDir, `${t.slug}-poster.png`);
  await snap(posterPng);

  // Interaction check 1: wireframe on -> pixel difference
  await page.evaluate(() => window.handle.setWireframe(true));
  const wirePng = path.join(rawDir, `${t.slug}-wireframe.png`);
  await snap(wirePng);
  await page.evaluate(() => window.handle.setWireframe(false));

  // Interaction check 2: toggle shape/mode -> pixel difference
  await page.evaluate(() => window.handle.toggleShape?.());
  const altPng = path.join(rawDir, `${t.slug}-mode-alt.png`);
  await snap(altPng);
  await page.evaluate(() => { window.handle.toggleShape?.(); window.handle.resetCamera(); });

  // Interaction check 3: light theme -> pixel difference
  await page.evaluate(() => window.handle.setTheme('light'));
  const lightPng = path.join(rawDir, `${t.slug}-light.png`);
  await snap(lightPng);
  await page.evaluate(() => window.handle.setTheme('dark'));

  const sha256 = crypto.createHash('sha256').update(fs.readFileSync(posterPng)).digest('hex');
  proof.scenes.push({ key: t.key, slug: t.slug, posterPng, wirePng, altPng, lightPng, rawSha256: sha256, rawBytes: fs.statSync(posterPng).size });
}
await browser.close();
server.close();

if (pageErrors.length) throw new Error('Page errors: ' + pageErrors.join('; '));

// Pixel statistics + WebP compression + pixel-diff verification via Pillow
const pyScript = `
import json, sys
from PIL import Image, ImageStat, ImageChops
p = json.load(open(sys.argv[1]))
for s in p['scenes']:
    im = Image.open(s['posterPng']).convert('RGB')
    stat = ImageStat.Stat(im)
    std = sum(stat.stddev) / 3
    small = im.resize((160, 100))
    colors = len(small.getcolors(maxcolors=16000))
    def diff(a, b):
        d = ImageChops.difference(Image.open(a).convert('RGB'), Image.open(b).convert('RGB'))
        return sum(ImageStat.Stat(d).mean) / 3
    s['pixelStdDev'] = round(std, 3)
    s['uniqueColorsSampled160x100'] = colors
    s['wireframeMeanDiff'] = round(diff(s['posterPng'], s['wirePng']), 3)
    s['modeSwitchMeanDiff'] = round(diff(s['posterPng'], s['altPng']), 3)
    s['lightThemeMeanDiff'] = round(diff(s['posterPng'], s['lightPng']), 3)
    out = 'public/prompts-media/' + ('3d-poster-magnetic-ferrofluid.webp' if s['key'] == 'magnetic-ferrofluid' else '3d-poster-origami-lotus.webp')
    q = 84
    while q >= 65:
        im.save(out, 'WEBP', quality=q, method=6)
        if __import__('os').path.getsize(out) < 200 * 1024:
            break
        q -= 2
    s['webpPath'] = out
    s['webpBytes'] = __import__('os').path.getsize(out)
    s['webpQuality'] = q
    s['webpDimensions'] = list(im.size)
json.dump(p, open(sys.argv[1], 'w'), indent=2)
`;
const proofPath = '/tmp/echonote-daily-20270102/poster-proof.json';
fs.writeFileSync(proofPath, JSON.stringify(proof, null, 2));
execFileSync('python3', ['-c', pyScript, proofPath], { stdio: 'inherit' });
const finalProof = JSON.parse(fs.readFileSync(proofPath, 'utf8'));
fs.writeFileSync(path.join(renderDir, 'poster-proof.json'), JSON.stringify(finalProof, null, 2));
console.log(JSON.stringify(finalProof, null, 2));
