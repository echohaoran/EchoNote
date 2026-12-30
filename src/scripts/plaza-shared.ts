import type { PlazaItem } from '../data/seed-items';
import { TYPE_LABELS, GROUP_META } from '../data/seed-items';
import { t, getLang, localizeItem } from './i18n';
import { generateCardLogoSvg, resolveItemIconSeed, type CardLogoType } from '../lib/card-logo';

export function renderCardLogoInto(el: HTMLElement, item: PlazaItem): void {
  el.classList.add('card-logo-box');
  el.innerHTML = generateCardLogoSvg(resolveItemIconSeed(item), item.type as CardLogoType);
}

export const AVATAR_LABEL: Record<string, string> = { prompt: '●', tool: '▬', mcp: '◆', bot: '■', skill: '✦' };

const COPY_KEY = 'meowai_' + 'copy_deltas_v1';
let copyDeltas: Record<string, number> = {};
try { copyDeltas = JSON.parse(localStorage.getItem(COPY_KEY) || '{}') || {}; } catch {}

export const itemKey = (it: PlazaItem) => String(it.slug || it.id);
export function getCopies(it: PlazaItem): number {
  return (Number(it.copies) || 120) + (copyDeltas[itemKey(it)] || 0);
}

let toastTimer = 0;
export function showToast(msg: string) {
  const toastEl = document.getElementById('toast');
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2100);
}

export function recordCopy(it: PlazaItem) {
  const k = itemKey(it);
  copyDeltas[k] = (copyDeltas[k] || 0) + 1;
  try { localStorage.setItem(COPY_KEY, JSON.stringify(copyDeltas)); } catch {}
  document.querySelectorAll(`[data-copy-count="${CSS.escape(k)}"]`).forEach((el) => { el.textContent = String(getCopies(it)); });
  const drawerCounter = document.getElementById('drawer-copies-num');
  if (drawerCounter && currentItem && itemKey(currentItem) === k) drawerCounter.textContent = String(getCopies(it));
  window.dispatchEvent(new CustomEvent('echo-copy-recorded', { detail: { slug: it.slug, copies: getCopies(it) } }));
}

export async function copyItemText(it: PlazaItem, btn?: HTMLElement) {
  try {
    await navigator.clipboard.writeText(it.content);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = it.content;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  recordCopy(it);
  showToast(t('toast.copied'));
  if (btn) {
    btn.classList.add('copied');
    btn.textContent = t('btn.copied');
    setTimeout(() => {
      btn.classList.remove('copied');
      btn.textContent = btn.dataset.copyLabel || t('btn.copy');
    }, 1500);
  }
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function highlightCode(text: string) {
  return escapeHtml(text).replace(/\{\{([^{}\n]+)\}\}/g, '<span class="var-chip">{{$1}}</span>');
}
function diffHtml(n: number) {
  const d = Math.min(3, Math.max(1, n || 2));
  return '●'.repeat(d) + `<span class="dim">${'●'.repeat(3 - d)}</span>`;
}

export function typeLabel(type: PlazaItem['type']) {
  return getLang() === 'en' ? GROUP_META[type]?.short_en || TYPE_LABELS[type] : TYPE_LABELS[type];
}

export function renderItemCard(item: PlazaItem, onOpen: (it: PlazaItem) => void): HTMLElement {
  const loc = localizeItem(item);
  const card = document.createElement('article');
  card.className = 'plaza-card';
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', loc.title);

  const head = document.createElement('div');
  head.className = 'card-head';
  const avatar = document.createElement('div');
  avatar.className = `avatar-shape avatar-${item.type} card-logo-box`;
  avatar.innerHTML = generateCardLogoSvg(resolveItemIconSeed(item), item.type);
  const headText = document.createElement('div');
  headText.className = 'card-head-text';
  const codeRow = document.createElement('div');
  codeRow.className = 'card-code-row';
  codeRow.textContent = `${item.code || ''} // ${(item.type === 'skill' ? 'SKILL' : item.type.toUpperCase())}`;
  if (item.featured) {
    const fb = document.createElement('span');
    fb.className = 'feat-badge';
    fb.textContent = t('badge.featured');
    codeRow.appendChild(fb);
  }
  const h3 = document.createElement('h3');
  h3.className = 'card-title';
  h3.textContent = loc.title;
  headText.replaceChildren(codeRow, h3);
  head.replaceChildren(avatar, headText);

  const p = document.createElement('p');
  p.className = 'card-summary';
  p.textContent = loc.summary;

  const foot = document.createElement('div');
  foot.className = 'card-foot';
  const metaLeft = document.createElement('div');
  metaLeft.className = 'card-meta-left';
  const typeChip = document.createElement('span');
  typeChip.className = `type-chip type-chip-${item.type}`;
  typeChip.textContent = typeLabel(item.type);
  const dots = document.createElement('span');
  dots.className = 'diff-dots';
  dots.innerHTML = diffHtml(Number(item.difficulty) || 2);
  const copyCount = document.createElement('span');
  copyCount.className = 'copy-count-tag';
  copyCount.dataset.copyCount = itemKey(item);
  copyCount.textContent = String(getCopies(item));
  metaLeft.replaceChildren(typeChip, dots, copyCount);

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'copy-pill';
  copyBtn.dataset.copyLabel = t('btn.copy');
  copyBtn.textContent = t('btn.copy');
  copyBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    copyItemText(item, copyBtn);
  });

  foot.replaceChildren(metaLeft, copyBtn);
  card.replaceChildren(head, p, foot);
  card.addEventListener('click', () => onOpen(item));
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') onOpen(item);
  });
  return card;
}

let lastClosedAt = 0;
let currentItem: PlazaItem | null = null;
let navList: PlazaItem[] = [];
let navIndex = 0;
let drawerInitialized = false;

function populateDrawer(it: PlazaItem) {
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  currentItem = it;
  const loc = localizeItem(it);
  renderCardLogoInto($('drawer-avatar'), it);
  $('drawer-avatar').classList.add(`avatar-${it.type}`);
  $('drawer-eyebrow').textContent = `${it.code || ''} · ${GROUP_META[it.type].emoji} ${typeLabel(it.type)}${it.featured ? ' · ' + t('badge.featured') : ''}`;
  $('drawer-title').textContent = loc.title;
  $('drawer-summary').textContent = loc.summary;
  const d = Math.min(3, Math.max(1, Number(it.difficulty) || 2));
  $('meta-diff').textContent = `${'●'.repeat(d)}${'○'.repeat(3 - d)}`;
  $('meta-type').textContent = typeLabel(it.type);
  $('meta-scenario').textContent = loc.scenario || (it.tags && it.tags[0]) || typeLabel(it.type);
  $('meta-author').textContent = '@' + (it.author_login || 'anonymous');
  $('drawer-prep').textContent = it.prep || '';
  $('drawer-code').innerHTML = highlightCode(it.content);
  $('drawer-verify').textContent = it.verify || '';
  $('drawer-copies-num').textContent = String(getCopies(it));

  const btn = $<HTMLButtonElement>('drawer-copy');
  btn.dataset.copyLabel = t('btn.copy');
  btn.classList.remove('copied');
  btn.textContent = t('btn.copy');

  const urlEl = $<HTMLAnchorElement>('drawer-url');
  if (it.url && /^https?:\/\//.test(it.url)) {
    urlEl.href = it.url;
    urlEl.hidden = false;
  } else {
    urlEl.hidden = true;
  }

  const pos = navList.findIndex((x) => x.id === it.id);
  navIndex = pos >= 0 ? pos : 0;
  if (!navList.length) navList = [it];
  $('drawer-pos').textContent = `${navIndex + 1} / ${navList.length}`;
  const drawerScroll = document.querySelector('.drawer-scroll');
  if (drawerScroll) drawerScroll.scrollTop = 0;
}

export interface DrawerApi {
  openDrawer: (it: PlazaItem, list?: PlazaItem[]) => void;
  closeDrawer: () => void;
  isOpen: () => boolean;
  readonly lastClosedAt: number;
}

export function initDetailDrawer(): DrawerApi {
  const drawerEl = document.getElementById('detail-drawer') as HTMLElement;
  const backdropEl = document.getElementById('drawer-backdrop') as HTMLElement;
  const api: DrawerApi = {
    openDrawer(it, list) {
      navList = list && list.length ? list : [it];
      populateDrawer(it);
      backdropEl?.classList.add('open');
      drawerEl?.classList.add('open');
      drawerEl?.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    },
    closeDrawer() {
      if (drawerEl?.classList.contains('open')) lastClosedAt = Date.now();
      backdropEl?.classList.remove('open');
      drawerEl?.classList.remove('open');
      drawerEl?.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    },
    isOpen: () => Boolean(drawerEl?.classList.contains('open')),
    get lastClosedAt() { return lastClosedAt; },
  };
  if (!drawerInitialized) {
    drawerInitialized = true;
    const step = (d: number) => {
      if (!navList.length) return;
      navIndex = (navIndex + d + navList.length) % navList.length;
      populateDrawer(navList[navIndex]);
    };
    document.getElementById('drawer-close')?.addEventListener('click', api.closeDrawer);
    backdropEl?.addEventListener('click', (e) => { e.stopPropagation(); api.closeDrawer(); });
    document.getElementById('drawer-prev')?.addEventListener('click', () => step(-1));
    document.getElementById('drawer-next')?.addEventListener('click', () => step(1));
    document.getElementById('drawer-copy')?.addEventListener('click', () => {
      if (currentItem) copyItemText(currentItem, document.getElementById('drawer-copy') as HTMLElement);
    });
    document.addEventListener('keydown', (e) => {
      if (!api.isOpen()) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); api.closeDrawer(); }
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    });
    window.addEventListener('echo-lang-change', () => {
      if (api.isOpen() && currentItem) populateDrawer(currentItem);
    });
  }
  return api;
}
