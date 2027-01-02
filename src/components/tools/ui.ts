import { showToast } from '../../scripts/plaza-shared';
import { getLang } from '../../scripts/i18n';

type Attrs = Record<string, string | number | boolean | EventListener | undefined>;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Node | string | null | undefined)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    } else if (k === 'value' && (tag === 'input' || tag === 'textarea' || tag === 'select')) {
      (node as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value = String(v);
    } else if (k === 'checked' && tag === 'input') {
      (node as HTMLInputElement).checked = Boolean(v);
    } else if (k === 'disabled') {
      (node as HTMLButtonElement).disabled = Boolean(v);
    } else if (k === 'html') {
          node.innerHTML = String(v);
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const c of children) {
    if (c === null || c === undefined) continue;
    node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

export function tNode<K extends keyof HTMLElementTagNameMap>(zh: string, en: string, tag: K = 'span' as K, className?: string, attrs: Attrs = {}): HTMLElementTagNameMap[K] {
  const n = el(tag, { ...attrs, 'data-zh': zh, 'data-en': en, ...(className ? { class: className } : {}) });
  n.textContent = getLang() === 'en' ? en : zh;
  return n;
}

export function applyToolLang(root: HTMLElement) {
  const en = getLang() === 'en';
  root.querySelectorAll<HTMLElement>('[data-zh]').forEach((node) => {
    node.textContent = en ? (node.dataset.en || node.dataset.zh || '') : (node.dataset.zh || '');
  });
  root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-zh-ph]').forEach((node) => {
    node.placeholder = en ? (node.dataset.enPh || node.dataset.zhPh || '') : (node.dataset.zhPh || '');
  });
  root.querySelectorAll<HTMLElement>('[data-zh-title]').forEach((node) => {
    node.title = en ? (node.dataset.enTitle || node.dataset.zhTitle || '') : (node.dataset.zhTitle || '');
  });
}

export function bindToolLang(root: HTMLElement, onChange?: () => void): () => void {
  const handler = () => { applyToolLang(root); onChange?.(); };
  window.addEventListener('echo-lang-change', handler);
  return () => window.removeEventListener('echo-lang-change', handler);
}

export async function copyOut(text: string) {
  if (!text) { showToast(getLang() === 'en' ? 'Nothing to copy' : '没有可复制的内容'); return; }
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = el('textarea', { style: 'position:fixed;opacity:0;top:0' });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch { /* ignore */ }
    ta.remove();
  }
  window.dispatchEvent(new CustomEvent('echonote:metric', { detail: { metric_type: 'copy', target_label: location.pathname } }));
  showToast(getLang() === 'en' ? 'Copied to clipboard ✓' : '已复制到剪贴板 ✓');
}

export function btn(zh: string, en: string, onClick: () => void, primary = false, extraClass = ''): HTMLButtonElement {
  const b = tNode(zh, en, 'button', `tl-btn${primary ? ' tl-btn-primary' : ''}${extraClass ? ' ' + extraClass : ''}`, { type: 'button' });
  b.addEventListener('click', () => {
    if (!/复制|清空|下载|示例|导入|交换|互换|Copy|Clear|Download|Sample|Import|Swap/i.test(zh)) {
      window.dispatchEvent(new CustomEvent('echonote:metric', { detail: { metric_type: 'tool_run', target_label: zh } }));
    }
    onClick();
  });
  return b;
}

export function copyBtn(labelZh: string, labelEn: string, getText: () => string): HTMLButtonElement {
  const b = btn(labelZh, labelEn, async () => {
    await copyOut(getText());
    const zh = b.dataset.zh || '', en = b.dataset.en || '';
    b.dataset.zh = '✓ 已复制'; b.dataset.en = '✓ Copied';
    b.textContent = getLang() === 'en' ? '✓ Copied' : '✓ 已复制';
    b.classList.add('copied');
    setTimeout(() => { b.dataset.zh = zh; b.dataset.en = en; b.textContent = getLang() === 'en' ? en : zh; b.classList.remove('copied'); }, 1400);
  });
  return b;
}

export function toolbar(...children: (HTMLElement | null | undefined)[]): HTMLElement {
  return el('div', { class: 'tl-toolbar' }, ...children.filter(Boolean));
}

export function section(titleZh: string, titleEn: string, ...children: (Node | null | undefined)[]): HTMLElement {
  return el('section', { class: 'tl-panel' }, el('h3', { class: 'tl-panel-title' }, tNode(titleZh, titleEn)), ...children.filter(Boolean) as Node[]);
}

export function grid2(...children: Node[]): HTMLElement {
  return el('div', { class: 'tl-grid-2' }, ...children);
}

export function statusLine(): { wrap: HTMLElement; set: (msg: string, kind?: 'error' | 'ok' | 'info') => void; clear: () => void } {
  const wrap = el('div', { class: 'tl-status', role: 'status', 'aria-live': 'polite', hidden: 'hidden' });
  return {
    wrap,
    set(msg: string, kind: 'error' | 'ok' | 'info' = 'info') {
      wrap.hidden = false;
      wrap.className = `tl-status tl-status-${kind}`;
      wrap.textContent = msg;
    },
    clear() { wrap.hidden = true; wrap.textContent = ''; },
  };
}

export function fieldText(labelZh: string, labelEn: string, value = '', placeholderZh = '', placeholderEn = '', type = 'text'): { wrap: HTMLElement; input: HTMLInputElement } {
  const input = el('input', { type, class: 'tl-input', value, placeholder: getLang() === 'en' ? placeholderEn : placeholderZh, 'data-zh-ph': placeholderZh, 'data-en-ph': placeholderEn });
  return { wrap: el('label', { class: 'tl-field' }, tNode(labelZh, labelEn, 'span', 'tl-label'), input), input };
}

export function fieldSelect(labelZh: string, labelEn: string, options: { value: string; zh: string; en?: string }[], initial?: string): { wrap: HTMLElement; select: HTMLSelectElement } {
  const select = el('select', { class: 'tl-select' });
  for (const o of options) {
    const opt = el('option', { value: o.value }, '');
    opt.dataset.zh = o.zh;
    opt.dataset.en = o.en || o.zh;
    opt.textContent = getLang() === 'en' ? opt.dataset.en : opt.dataset.zh;
    if (o.value === initial) opt.selected = true;
    select.appendChild(opt);
  }
  return { wrap: el('label', { class: 'tl-field' }, tNode(labelZh, labelEn, 'span', 'tl-label'), select), select };
}

export function fieldCheck(labelZh: string, labelEn: string, checked = false): { wrap: HTMLElement; input: HTMLInputElement } {
  const input = el('input', { type: 'checkbox', class: 'tl-check', checked });
  return { wrap: el('label', { class: 'tl-check-label' }, input, tNode(labelZh, labelEn)), input };
}

export function fieldArea(labelZh: string, labelEn: string, value = '', placeholderZh = '', rows = 10): { wrap: HTMLElement; area: HTMLTextAreaElement } {
  const area = el('textarea', { class: 'tl-textarea', rows, placeholder: placeholderZh, 'data-zh-ph': placeholderZh, 'data-en-ph': placeholderZh });
  area.value = value;
  return { wrap: el('div', { class: 'tl-field' }, tNode(labelZh, labelEn, 'span', 'tl-label'), area), area };
}

export function fieldRange(labelZh: string, labelEn: string, min: number, max: number, value: number, onInput?: (v: number) => void): { wrap: HTMLElement; input: HTMLInputElement; valLabel: HTMLElement } {
  const valLabel = el('span', { class: 'tl-range-val' }, String(value));
  const input = el('input', { type: 'range', min: String(min), max: String(max), value: String(value), class: 'tl-range' });
  if (onInput) input.addEventListener('input', () => { valLabel.textContent = input.value; onInput(Number(input.value)); });
  const head = el('div', { class: 'tl-range-head' }, tNode(labelZh, labelEn, 'span', 'tl-label'), valLabel);
  return { wrap: el('div', { class: 'tl-field' }, head, input), input, valLabel };
}

export function codeBox(initial = ''): HTMLTextAreaElement {
  return el('textarea', { class: 'tl-textarea tl-code-output', readonly: 'readonly', rows: 10 }) as HTMLTextAreaElement;
}

export function outputPre(text = ''): HTMLElement {
  return el('pre', { class: 'tl-pre' }, text);
}

export function downloadBlob(data: BlobPart | Blob, filename: string, mime?: string): void {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadText(text: string, filename: string, mime = 'text/plain;charset=utf-8'): void {
  downloadBlob(new Blob([text], { type: mime }), filename);
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(new Error('文件读取失败'));
    r.readAsText(file);
  });
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error(`${file.name} 不是图片文件`)); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`${file.name} 图片解码失败（浏览器不支持该格式或文件损坏）`)); };
    img.src = url;
  });
}

export function drawImage(img: HTMLImageElement, w?: number, h?: number, bg?: string): HTMLCanvasElement {
  const canvas = el('canvas');
  canvas.width = w || img.naturalWidth || img.width;
  canvas.height = h || img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建 Canvas 2D 上下文');
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error(`Canvas 导出 ${type} 失败：浏览器可能不支持该格式`)), type, quality);
  });
}

export function fmtBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Local persistent mini-history (never leaves the browser). */
export function loadHistory<T = unknown>(key: string, max = 20): T[] {
  try { const arr = JSON.parse(localStorage.getItem('echonote_tool_hist_' + key) || '[]'); return Array.isArray(arr) ? arr.slice(0, max) : []; } catch { return []; }
}
export function saveHistory<T>(key: string, item: T, max = 20): void {
  try { const arr = loadHistory<T>(key, max); localStorage.setItem('echonote_tool_hist_' + key, JSON.stringify([item, ...arr].slice(0, max))); } catch { /* quota or private mode */ }
}

export function app(parent: HTMLElement, ...nodes: (Node | string | null | undefined)[]): void {
  for (const n of nodes) { if (n === null || n === undefined) continue; parent.appendChild(typeof n === 'string' ? document.createTextNode(n) : n); }
}
