import { el, tNode, btn, copyBtn, toolbar, section, grid2, statusLine, fieldText, fieldSelect, fieldCheck, fieldArea, fieldRange, codeBox, outputPre, downloadBlob, downloadText, loadImageFromFile, drawImage, canvasToBlob, fmtBytes, app } from './ui';
import { getLang } from '../../scripts/i18n';
import { showToast } from '../../scripts/plaza-shared';
import { buildIco, rgbaToBmp, wifiQrPayload } from '../../lib/tools/image-codec';
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';

interface ProcessedImage {
  name: string;
  origSize: number;
  blob: Blob;
  url: string;
  w: number;
  h: number;
}

function setupDropZone(acceptTextZh: string, onFiles: (files: File[]) => void): { zone: HTMLElement; input: HTMLInputElement } {
  const input = el('input', { type: 'file', accept: 'image/*', multiple: 'multiple', hidden: 'hidden' });
  const zone = el('div', { class: 'drop-zone', role: 'button', tabindex: '0' },
    el('div', { style: 'font-size:22px;margin-bottom:6px' }, '▣'),
    tNode('点击选择图片，或将图片拖拽到这里（支持批量）', 'Click to select images or drag & drop (batch supported)', 'div'),
    el('small', { style: 'opacity:.75;display:block;margin-top:4px' }, acceptTextZh),
  );
  zone.addEventListener('click', () => input.click());
  zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => { onFiles(Array.from(input.files || [])); input.value = ''; });
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('dragover'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault(); zone.classList.remove('dragover');
    const files = Array.from(e.dataTransfer?.files || []).filter((f) => f.type.startsWith('image/'));
    if (files.length) onFiles(files);
  });
  return { zone, input };
}

export function mountImageCompressor(root: HTMLElement) {
  const items: ProcessedImage[] = [];
  let quality = 0.78;
  let maxWidth = 1920;
  let format = 'image/webp';
  const qualityRange = fieldRange('压缩质量 Quality', 'Quality', 20, 100, 78);
  const sizeSelect = fieldSelect('最大边尺寸', 'Max Dimension', [
    { value: '0', zh: '保持原始尺寸', en: 'Original size' }, { value: '1920', zh: '最大 1920px（高清）' }, { value: '1280', zh: '最大 1280px（网页）' }, { value: '800', zh: '最大 800px（缩略图）' },
  ], '0');
  const fmtSelect = fieldSelect('输出格式', 'Output Format', [
    { value: 'image/webp', zh: 'WebP（体积最小，推荐）' }, { value: 'image/jpeg', zh: 'JPEG（通用兼容）' }, { value: 'image/png', zh: 'PNG（无损/透明通道）' },
  ], 'image/webp');
  const status = statusLine();
  const summaryBox = el('div', { class: 'tl-kv-grid' });
  const previewGrid = el('div', { class: 'img-preview-grid' });

  function renderPreviews() {
    previewGrid.replaceChildren();
    items.forEach((it) => {
      const saved = Math.max(0, (1 - it.blob.size / it.origSize) * 100);
      previewGrid.appendChild(el('div', { class: 'img-card' },
        el('img', { src: it.url, alt: it.name }),
        el('div', { style: 'font-weight:700;word-break:break-all' }, it.name),
        el('div', { class: 'img-card-meta' }, `原始：${fmtBytes(it.origSize)} → 压缩后：${fmtBytes(it.blob.size)}\n尺寸：${it.w} × ${it.h}\n节省：${saved.toFixed(1)}%`),
        toolbar(btn('下载', 'Download', () => downloadBlob(it.blob, it.name.replace(/\.[^.]+$/, '') + '-min.' + extFor(format))), btn('移除', 'Remove', () => {
          const idx = items.indexOf(it); if (idx >= 0) { URL.revokeObjectURL(it.url); items.splice(idx, 1); } renderPreviews(); renderSummary();
        })),
      ));
    });
  }
  function renderSummary() {
    const origTotal = items.reduce((s, i) => s + i.origSize, 0);
    const newTotal = items.reduce((s, i) => s + i.blob.size, 0);
    summaryBox.replaceChildren(...[
      [getLang() === 'en' ? 'Images' : '图片数量', String(items.length)],
      [getLang() === 'en' ? 'Original Total' : '原始总体积', fmtBytes(origTotal)],
      [getLang() === 'en' ? 'Compressed Total' : '压缩后体积', fmtBytes(newTotal)],
      [getLang() === 'en' ? 'Saved' : '总体积减少', origTotal ? `${((1 - newTotal / origTotal) * 100).toFixed(1)}%` : '0%'],
    ].map(([k, v]) => el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, String(k)), el('div', { class: 'tl-kv-v' }, String(v)))));
  }

  async function processFiles(files: File[]) {
    status.set(getLang() === 'en' ? 'Compressing locally…' : '正在本地压缩处理…');
    for (const f of files) {
      try {
        const img = await loadImageFromFile(f);
        const maxDim = Number(sizeSelect.select.value);
        let w = img.naturalWidth, h = img.naturalHeight;
        if (maxDim > 0 && Math.max(w, h) > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale); h = Math.round(h * scale);
        }
        const canvas = drawImage(img, w, h, format === 'image/jpeg' ? '#ffffff' : undefined);
        const blob = await canvasToBlob(canvas, format, format === 'image/png' ? undefined : quality);
        items.push({ name: f.name, origSize: f.size, blob, url: URL.createObjectURL(blob), w, h });
      } catch (e) {
        status.set(e instanceof Error ? e.message : String(e), 'error');
      }
    }
    status.set(getLang() === 'en' ? `Processed ${files.length} image(s) — 100% in browser memory.` : `已完成 ${files.length} 张图片压缩（100% 浏览器本地内存处理）✓`, 'ok');
    renderPreviews(); renderSummary();
  }

  const drop = setupDropZone('支持 JPG / PNG / WebP / BMP / GIF 等浏览器可解码格式，图片不会上传到任何服务器', processFiles);

  app(root, 
    section('智能图片压缩（Canvas 本地处理）', 'Local Image Compressor',
      drop.zone, drop.input,
      el('div', { class: 'tl-grid-3' }, qualityRange.wrap, sizeSelect.wrap, fmtSelect.wrap),
      tNode('快速预设', 'Quick Presets', 'span', 'tl-label'),
      toolbar(
        btn('高质量', 'High Quality', () => { qualityRange.input.value = '90'; quality = 0.9; qualityRange.valLabel.textContent = '90'; }, false, 'tl-btn-sm'),
        btn('标准均衡', 'Balanced', () => { qualityRange.input.value = '78'; quality = 0.78; qualityRange.valLabel.textContent = '78'; }, false, 'tl-btn-sm'),
        btn('小体积优先', 'Small Size', () => { qualityRange.input.value = '55'; quality = 0.55; qualityRange.valLabel.textContent = '55'; }, false, 'tl-btn-sm'),
        btn('极限压缩', 'Extreme', () => { qualityRange.input.value = '35'; quality = 0.35; qualityRange.valLabel.textContent = '35'; }, false, 'tl-btn-sm'),
        btn('网页优化 (WebP 1280px)', 'Web Optimized', () => { qualityRange.input.value = '80'; quality = 0.8; qualityRange.valLabel.textContent = '80'; sizeSelect.select.value = '1280'; fmtSelect.select.value = 'image/webp'; }, false, 'tl-btn-sm'),
      ),
      toolbar(btn('清空列表', 'Clear All', () => { items.forEach((i) => URL.revokeObjectURL(i.url)); items.length = 0; renderPreviews(); renderSummary(); })),
      status.wrap, summaryBox, previewGrid,
    ),
  );
  qualityRange.input.addEventListener('input', () => { quality = Number(qualityRange.input.value) / 100; });
  sizeSelect.select.addEventListener('change', () => { maxWidth = Number(sizeSelect.select.value); });
  fmtSelect.select.addEventListener('change', () => { format = fmtSelect.select.value; });
  void maxWidth;
  renderSummary();
}

function extFor(mime: string): string {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/bmp') return 'bmp';
  if (mime === 'image/x-icon') return 'ico';
  return 'png';
}

export function mountImageConverter(root: HTMLElement) {
  const items: ProcessedImage[] = [];
  const fmtSel = fieldSelect('目标图片格式', 'Target Format', [
    { value: 'image/png', zh: 'PNG（无损、支持透明）' },
    { value: 'image/jpeg', zh: 'JPEG（通用照片格式）' },
    { value: 'image/webp', zh: 'WebP（现代高压缩率）' },
    { value: 'image/bmp', zh: 'BMP（24 位位图，纯前端编码）' },
  ], 'image/png');
  const qRange = fieldRange('输出质量（JPEG / WebP）', 'Quality (JPEG / WebP)', 10, 100, 90);
  const bgColor = fieldText('透明背景填充色（转 JPG/BMP 时生效）', 'Background Fill Color', '#ffffff', '', '', 'color');
  const maxDimSel = fieldSelect('缩放尺寸', 'Resize', [
    { value: '0', zh: '不缩放（保持原尺寸）' }, { value: '2048', zh: '最大 2048px' }, { value: '1024', zh: '最大 1024px' }, { value: '512', zh: '最大 512px' },
  ], '0');
  const status = statusLine();
  const previewGrid = el('div', { class: 'img-preview-grid' });

  function render() {
    previewGrid.replaceChildren();
    items.forEach((it) => {
      previewGrid.appendChild(el('div', { class: 'img-card' },
        el('img', { src: it.url, alt: it.name }),
        el('div', { style: 'font-weight:700;word-break:break-all' }, it.name),
        el('div', { class: 'img-card-meta' }, `${it.w} × ${it.h} · ${fmtBytes(it.blob.size)}`),
        toolbar(btn('下载转换结果', 'Download', () => downloadBlob(it.blob, it.name.replace(/\.[^.]+$/, '') + '.' + extFor(it.blob.type || 'image/png')))),
      ));
    });
  }

  async function convertFiles(files: File[]) {
    for (const f of files) {
      try {
        const img = await loadImageFromFile(f);
        const maxDim = Number(maxDimSel.select.value);
        let w = img.naturalWidth, h = img.naturalHeight;
        if (maxDim > 0 && Math.max(w, h) > maxDim) { const sc = maxDim / Math.max(w, h); w = Math.round(w * sc); h = Math.round(h * sc); }
        const mime = fmtSel.select.value;
        const q = Number(qRange.input.value) / 100;
        let blob: Blob;
        let outW = w, outH = h;
        if (mime === 'image/bmp') {
          const canvas = drawImage(img, w, h, bgColor.input.value || '#ffffff');
          const ctx = canvas.getContext('2d')!;
          const imgData = ctx.getImageData(0, 0, w, h);
          const bmpBytes = rgbaToBmp(imgData.data, w, h);
          blob = new Blob([bmpBytes as BlobPart], { type: 'image/bmp' });
          outW = w; outH = h;
        } else {
          const canvas = drawImage(img, w, h, mime === 'image/jpeg' ? (bgColor.input.value || '#ffffff') : undefined);
          try { blob = await canvasToBlob(canvas, mime, mime === 'image/png' ? undefined : q); }
          catch { blob = await canvasToBlob(canvas, 'image/png'); }
        }
        items.push({ name: f.name, origSize: f.size, blob, url: URL.createObjectURL(blob), w: outW, h: outH });
      } catch (e) { status.set(e instanceof Error ? e.message : String(e), 'error'); }
    }
    status.set(getLang() === 'en' ? `Converted ${files.length} image(s) to ${fmtSel.select.selectedOptions[0]?.textContent} ✓` : `已将 ${files.length} 张图片转换为 ${fmtSel.select.selectedOptions[0]?.textContent} ✓`, 'ok');
    render();
  }
  const drop = setupDropZone('支持 PNG / JPG / WebP 等输入，支持 BMP 原生导出（原站 BMP 仅回退 PNG，本站提供真实 BMP 字节）', convertFiles);

  app(root, 
    section('图片格式批量转换', 'Batch Image Format Converter',
      drop.zone, drop.input,
      el('div', { class: 'tl-grid-3' }, fmtSel.wrap, qRange.wrap, maxDimSel.wrap),
      bgColor.wrap,
      toolbar(btn('清空列表', 'Clear All', () => { items.forEach((i) => URL.revokeObjectURL(i.url)); items.length = 0; render(); })),
      status.wrap, previewGrid,
    ),
  );
}

export function mountImageToIco(root: HTMLElement) {
  const sizeChecks = [16, 32, 48, 64, 128, 256].map((s) => ({ size: s, chk: fieldCheck(`${s}×${s}`, `${s}×${s}`, s === 16 || s === 32 || s === 48 || s === 64 || s === 256) }));
  const status = statusLine();
  const previewWrap = el('div', { style: 'display:flex;gap:16px;flex-wrap:wrap;align-items:center' });
  const previewBox = el('div', { style: 'padding:14px;border:1px solid var(--m-line);display:flex;align-items:center;justify-content:center;background:repeating-conic-gradient(rgba(128,128,128,.12) 0% 25%, transparent 0% 50%) 50% / 16px 16px' });
  let previewCanvas: HTMLCanvasElement | null = null;
  let sourceImg: HTMLImageElement | null = null;
  let icoBytes: Uint8Array | null = null;

  async function onFiles(files: File[]) {
    if (!files[0]) return;
    try {
      sourceImg = await loadImageFromFile(files[0]);
      previewBox.replaceChildren();
      previewCanvas = drawImage(sourceImg, 128, 128);
      previewCanvas.style.width = '128px'; previewCanvas.style.height = '128px';
      previewBox.appendChild(previewCanvas);
      previewWrap.replaceChildren(previewBox, el('div', { class: 'tl-note' }, `${files[0].name}\n原始尺寸：${sourceImg.naturalWidth} × ${sourceImg.naturalHeight}`));
      generateIco();
    } catch (e) { status.set(e instanceof Error ? e.message : String(e), 'error'); }
  }
  const drop = setupDropZone('选择一张正方形效果最佳的图片（PNG 透明底 / JPG 均可），自动等比居中嵌入正方形画布', onFiles);

  async function generateIco() {
    if (!sourceImg) { status.set(getLang() === 'en' ? 'Please choose an image first.' : '请先上传一张图片。', 'info'); return; }
    const selected = sizeChecks.filter((s) => s.chk.input.checked).map((s) => s.size);
    if (!selected.length) { status.set('请至少勾选一个输出尺寸', 'error'); return; }
    try {
      const entries = [] as { width: number; height: number; pngBytes: Uint8Array }[];
      for (const size of selected) {
        const canvas = el('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d')!;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const sw = sourceImg.naturalWidth, sh = sourceImg.naturalHeight;
        const scale = Math.min(size / sw, size / sh);
        const dw = sw * scale, dh = sh * scale;
        ctx.drawImage(sourceImg, (size - dw) / 2, (size - dh) / 2, dw, dh);
        const blob = await canvasToBlob(canvas, 'image/png');
        entries.push({ width: size, height: size, pngBytes: new Uint8Array(await blob.arrayBuffer()) });
      }
      icoBytes = buildIco(entries);
      status.set(getLang() === 'en' ? `ICO generated ✓ ${entries.length} sizes embedded (${fmtBytes(icoBytes.length)}). This tool works on EchoNote (broken with HTTP 500 on tools.zpiss.com).` : `ICO 生成成功 ✓ 内含 ${entries.length} 种尺寸（${fmtBytes(icoBytes.length)}）。原站此功能报错 500，EchoNote 已修复并可正常使用。`, 'ok');
    } catch (e) { status.set(String(e), 'error'); }
  }

  app(root, 
    section('图片转 ICO 多尺寸图标生成器', 'Image to Multi-Resolution ICO',
      el('p', { class: 'tl-note', style: 'border-left:3px solid #f3ff00;padding-left:10px' }, tNode('原站 tools.zpiss.com/tools/image-to-ico 因打包错误（./types/bmp）直接报 500 不可用；EchoNote 使用纯 TypeScript 原生 ICO 二进制封装 + Canvas PNG 编码完整实现。', 'tools.zpiss.com/tools/image-to-ico crashes with HTTP 500 due to a bundler error (./types/bmp). EchoNote implements a complete native ICO binary packer + Canvas PNG encoder.')),
      drop.zone, drop.input,
      tNode('选择要打包进 ICO 的尺寸', 'Select Embedded Resolutions', 'span', 'tl-label'),
      el('div', { class: 'tl-chip-row', style: 'gap:14px' }, ...sizeChecks.map((s) => s.chk.wrap)),
      toolbar(
        btn('生成 ICO 预览', 'Generate Preview', generateIco, true),
        btn('下载 .ico 文件', 'Download .ico', () => { if (icoBytes) downloadBlob(new Blob([icoBytes as BlobPart], { type: 'image/x-icon' }), 'favicon.ico'); }),
        btn('下载 favicon-32.png', 'Download PNG', () => {
          if (!sourceImg) return;
          const c = drawImage(sourceImg, 32, 32);
          c.toBlob((b) => { if (b) downloadBlob(b, 'favicon-32.png'); }, 'image/png');
        }),
      ),
      status.wrap, previewWrap,
    ),
  );
  sizeChecks.forEach((s) => s.chk.input.addEventListener('change', generateIco));
}

export function mountQrGenerator(root: HTMLElement) {
  let mode: 'text' | 'wifi' = 'text';
  const tabText = btn('普通文本 / 链接', 'Text / URL', () => switchMode('text'), true);
  const tabWifi = btn('WiFi 二维码', 'WiFi QR', () => switchMode('wifi'));
  const textArea = fieldArea('二维码内容', 'QR Content', 'https://note.echohaoran.top/tools/', '输入文本、网址或其他内容…', 4);
  const wifiSsid = fieldText('WiFi 名称 (SSID)', 'WiFi SSID', 'EchoHome-WiFi', '', '');
  const wifiPass = fieldText('WiFi 密码', 'WiFi Password', '12345678', '', '', 'password');
  const wifiEnc = fieldSelect('加密方式', 'Encryption', [{ value: 'WPA', zh: 'WPA / WPA2 / WPA3（家用推荐）' }, { value: 'WEP', zh: 'WEP' }, { value: 'nopass', zh: '无密码开放网络 (nopass)' }], 'WPA');
  const wifiHidden = fieldCheck('隐藏 SSID 网络', 'Hidden SSID', false);

  const eccSel = fieldSelect('容错级别', 'Error Correction', [
    { value: 'L', zh: 'L（7%，容量最大）' }, { value: 'M', zh: 'M（15%，均衡推荐）' }, { value: 'Q', zh: 'Q（25%，中等）' }, { value: 'H', zh: 'H（30%，高容错）' },
  ], 'M');
  const sizeRange = fieldRange('图片尺寸 (px)', 'Image Size', 160, 800, 360);
  const darkColor = fieldText('前景颜色', 'Dark Color', '#0a0a0a', '', '', 'color');
  const lightColor = fieldText('背景颜色', 'Light Color', '#ffffff', '', '', 'color');

  const qrCanvas = el('canvas');
  const qrPreviewImg = el('img', { alt: 'QR Preview' });
  const qrStage = el('div', { class: 'qr-stage' });
  const status = statusLine();

  const textPane = el('div', {}, textArea.wrap);
  const wifiPane = el('div', { class: 'tl-workbench' }, wifiSsid.wrap, wifiPass.wrap, wifiEnc.wrap, wifiHidden.wrap);
  function switchMode(m: 'text' | 'wifi') {
    mode = m;
    if (!textPane.parentElement) { /* attached below */ }
    textPane.style.display = m === 'text' ? '' : 'none';
    wifiPane.style.display = m === 'wifi' ? '' : 'none';
    tabText.classList.toggle('active', m === 'text');
    tabWifi.classList.toggle('active', m === 'wifi');
    renderQr();
  }

  function renderQr(): string | null {
    try {
      status.clear();
      const content = mode === 'wifi' ? wifiQrPayload(wifiSsid.input.value, wifiPass.input.value, wifiEnc.select.value as 'WPA' | 'WEP' | 'nopass', wifiHidden.input.checked) : textArea.area.value;
      if (!content.trim()) { qrStage.replaceChildren(); return null; }
      const qr = qrcode(0, eccSel.select.value as 'L' | 'M' | 'Q' | 'H');
      qr.addData(content);
      qr.make();
      const count = qr.getModuleCount();
      const px = Number(sizeRange.input.value);
      qrCanvas.width = qrCanvas.height = px;
      const ctx = qrCanvas.getContext('2d')!;
      ctx.fillStyle = lightColor.input.value;
      ctx.fillRect(0, 0, px, px);
      ctx.fillStyle = darkColor.input.value;
      const cell = px / (count + 4); // 2-module quiet zone
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) ctx.fillRect(Math.floor((c + 2) * cell), Math.floor((r + 2) * cell), Math.ceil(cell), Math.ceil(cell));
        }
      }
      qrPreviewImg.src = qrCanvas.toDataURL('image/png');
      qrStage.replaceChildren(qrPreviewImg);
      status.set(getLang() === 'en' ? `QR Code generated (${count}×${count} modules) ✓` : `二维码已生成（${count}×${count} 模块）✓`, 'ok');
      return content;
    } catch (e) {
      qrStage.replaceChildren();
      status.set('二维码生成失败：' + (e instanceof Error ? e.message : String(e)), 'error');
      return null;
    }
  }

  function downloadSvg() {
    const content = mode === 'wifi' ? wifiQrPayload(wifiSsid.input.value, wifiPass.input.value, wifiEnc.select.value as 'WPA' | 'WEP' | 'nopass', wifiHidden.input.checked) : textArea.area.value;
    try {
      const qr = qrcode(0, eccSel.select.value as 'L' | 'M' | 'Q' | 'H');
      qr.addData(content); qr.make();
      const n = qr.getModuleCount(), m = n + 8;
      const cells: string[] = [];
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) cells.push(`<rect x="${c + 4}" y="${r + 4}" width="1" height="1"/>`);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${m} ${m}" width="512" height="512" shape-rendering="crispEdges"><rect width="${m}" height="${m}" fill="${lightColor.input.value}"/><g fill="${darkColor.input.value}">${cells.join('')}</g></svg>`;
      downloadText(svg, 'qrcode.svg', 'image/svg+xml');
    } catch (e) { status.set(String(e), 'error'); }
  }

  [textArea.area, wifiSsid.input, wifiPass.input, darkColor.input, lightColor.input].forEach((n) => n.addEventListener('input', renderQr));
  [wifiEnc.select, eccSel.select, sizeRange.input].forEach((n) => n.addEventListener('change', renderQr));
  wifiHidden.input.addEventListener('change', renderQr);

  // Decode QR from uploaded image (local canvas + jsQR — no WASM network fetch!)
  const decodeStatus = statusLine();
  const decodeOut = codeBox(); decodeOut.rows = 4;
  const decodeFile = el('input', { type: 'file', accept: 'image/*', hidden: 'hidden' });
  decodeFile.addEventListener('change', async () => {
    const f = decodeFile.files?.[0];
    decodeFile.value = '';
    if (!f) return;
    try {
      const img = await loadImageFromFile(f);
      // Try native resolution first, then scaled variants for better robustness
      const sizes = [Math.max(img.naturalWidth, img.naturalHeight), 800, 500];
      let found: ReturnType<typeof jsQR> = null;
      for (const target of sizes) {
        const scale = target / Math.max(img.naturalWidth, img.naturalHeight);
        const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = drawImage(img, w, h, '#ffffff');
        const ctx = canvas.getContext('2d')!;
        const imgData = ctx.getImageData(0, 0, w, h);
        found = jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
        if (found) break;
      }
      if (found) { decodeOut.value = found.data; decodeStatus.set(getLang() === 'en' ? 'QR code decoded locally ✓' : '二维码图片本地解码成功 ✓', 'ok'); }
      else { decodeStatus.set(getLang() === 'en' ? 'No QR code detected in this image. Try a clearer, higher-contrast crop.' : '未在该图片中识别到二维码，请尝试更清晰或对比度更高的图片。', 'error'); decodeOut.value = ''; }
    } catch (e) { decodeStatus.set(String(e), 'error'); }
  });

  app(root, 
    section('二维码生成器', 'QR Code Generator',
      toolbar(tabText, tabWifi),
      el('div', { class: 'tl-grid-2' },
        el('div', { class: 'tl-workbench' },
          textPane, wifiPane,
          el('div', { class: 'tl-grid-2' }, eccSel.wrap, sizeRange.wrap),
          el('div', { class: 'tl-grid-2' }, darkColor.wrap, lightColor.wrap),
          toolbar(btn('生成二维码', 'Generate QR', renderQr, true), btn('下载 PNG', 'Download PNG', () => { renderQr(); qrCanvas.toBlob((b) => { if (b) downloadBlob(b, 'qrcode.png'); }, 'image/png'); }), btn('下载矢量 SVG', 'Download SVG', downloadSvg), copyBtn('复制内容', 'Copy Content', () => textArea.area.value)),
        ),
        el('div', {}, qrStage, status.wrap),
      ),
    ),
    section('二维码图片解码（本地 Canvas + jsQR，无需联网加载 WASM）', 'Decode QR from Image (100% Local)',
      toolbar(btn('选择二维码图片解码', 'Select QR Image to Decode', () => decodeFile.click(), true)),
      decodeFile, decodeStatus.wrap, decodeOut,
    ),
  );
  switchMode('text');
}

export function mountMemeGenerator(root: HTMLElement) {
  let img: HTMLImageElement | null = null;
  const topInput = fieldText('顶部文字', 'Top Text', '这是', '', '');
  const bottomInput = fieldText('底部文字', 'Bottom Text', '我做的', '', '');
  const fontRange = fieldRange('字号比例', 'Font Scale (%)', 4, 20, 10);
  const strokeRange = fieldRange('描边粗细', 'Outline Width', 0, 12, 5);
  const fillColor = fieldText('文字颜色', 'Text Color', '#ffffff', '', '', 'color');
  const strokeColor = fieldText('描边颜色', 'Outline Color', '#000000', '', '', 'color');
  const fontFamily = fieldSelect('字体风格', 'Font Style', [
    { value: 'impact', zh: 'Impact 经典粗体', en: 'Impact Bold' },
    { value: 'bold-cn', zh: '黑体加粗（中文推荐）', en: 'Bold Sans (CJK)' },
  ], 'bold-cn');
  const canvas = el('canvas', { style: 'max-width:100%;height:auto;display:block;border:1px solid var(--m-line)' });
  const status = statusLine();

  function render() {
    if (!img) return;
    const w = img.naturalWidth, h = img.naturalHeight;
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, w, h);
    const fontSize = Math.max(12, Math.round((w * Number(fontRange.input.value)) / 100));
    ctx.font = fontFamily.select.value === 'impact'
      ? `900 ${fontSize}px Impact, "Arial Black", sans-serif`
      : `900 ${fontSize}px "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    const linesOf = (s: string) => s.split(/\n/).map((l) => l.trim()).filter(Boolean);
    const topLines = linesOf(topInput.input.value);
    const botLines = linesOf(bottomInput.input.value);
    const lineH = fontSize * 1.18;
    const strokeW = Number(strokeRange.input.value);
    ctx.fillStyle = fillColor.input.value;
    ctx.strokeStyle = strokeColor.input.value;
    ctx.lineWidth = strokeW;
    topLines.forEach((line, i) => {
      const y = fontSize * 1.05 + i * lineH;
      if (strokeW > 0) ctx.strokeText(line, w / 2, y, w * 0.94);
      ctx.fillText(line, w / 2, y, w * 0.94);
    });
    botLines.forEach((line, i) => {
      const y = h - fontSize * 0.45 - (botLines.length - 1 - i) * lineH;
      if (strokeW > 0) ctx.strokeText(line, w / 2, y, w * 0.94);
      ctx.fillText(line, w / 2, y, w * 0.94);
    });
  }

  async function onFiles(files: File[]) {
    if (!files[0]) return;
    try { img = await loadImageFromFile(files[0]); render(); status.set(getLang() === 'en' ? `Loaded ${files[0].name} — adjust text and export PNG.` : `已载入 ${files[0].name}，可调整文字并导出 PNG。`, 'ok'); }
    catch (e) { status.set(String(e), 'error'); }
  }
  const drop = setupDropZone('上传本地图片制作表情包（也可先用下方内置色块模板快速体验）', onFiles);

  [topInput.input, bottomInput.input, fontRange.input, strokeRange.input, fillColor.input, strokeColor.input].forEach((n) => n.addEventListener('input', render));
  fontFamily.select.addEventListener('change', render);

  function builtinTemplate(label: string, bg: string) {
    const c = el('canvas');
    c.width = 500; c.height = 500;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 500, 500);
    ctx.fillStyle = 'rgba(255,255,255,.15)';
    ctx.beginPath(); ctx.arc(250, 250, 150, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a1a'; ctx.font = 'bold 44px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, 250, 265);
    const i = new Image();
    i.onload = () => { img = i; render(); };
    i.src = c.toDataURL('image/png');
  }

  app(root, 
    section('表情包图片生成器', 'Meme Image Generator',
      drop.zone, drop.input,
      toolbar(...(['这是', '我', '你说的对', '本周状态'].map((t, i) => {
        const colors = ['#f3ff00', '#fda4af', '#93c5fd', '#86efac'];
        return btn(t, t, () => builtinTemplate(t, colors[i]), false, 'tl-btn-sm');
      }))),
      el('div', { class: 'tl-grid-2' }, topInput.wrap, bottomInput.wrap),
      el('div', { class: 'tl-grid-3' }, fontRange.wrap, strokeRange.wrap, fontFamily.wrap),
      el('div', { class: 'tl-grid-2' }, fillColor.wrap, strokeColor.wrap),
      toolbar(
        btn('下载 PNG', 'Download PNG', () => { if (!canvas.width) { status.set('请先选择或点击模板图片', 'info'); return; } canvas.toBlob((b) => { if (b) downloadBlob(b, 'meme.png'); }, 'image/png'); }, true),
        copyBtn('复制顶部文字', 'Copy Top Text', () => topInput.input.value),
      ),
      status.wrap,
      el('div', { style: 'overflow:auto;max-width:100%' }, canvas),
    ),
  );
  builtinTemplate('这是', '#f3ff00');
}
