import type { PlazaItem } from '../data/seed-items';
import { TYPE_LABELS, GROUP_META } from '../data/seed-items';
import { t, getLang, localizeItem } from './i18n';
import { generateCardLogoSvg, resolveItemIconSeed, type CardLogoType } from '../lib/card-logo';
import { renderMcpLogoHtml, resolveMcpOfficialIcon } from '../lib/mcp-icons';

export function renderCardLogoInto(el: HTMLElement, item: PlazaItem): void {
  el.classList.add('card-logo-box');
  el.classList.remove('mcp-official-logo');
  const fallback = generateCardLogoSvg(resolveItemIconSeed(item), item.type as CardLogoType);
  if (item.type === 'mcp' && resolveMcpOfficialIcon(item.slug)) {
    el.classList.add('mcp-official-logo');
    el.innerHTML = renderMcpLogoHtml(item.slug, fallback);
  } else {
    el.innerHTML = fallback;
  }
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
  renderCardLogoInto(avatar, item);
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
  const h3Link = document.createElement('a');
  h3Link.href = `/terms/${item.slug}/`;
  h3Link.textContent = loc.title;
  h3Link.style.color = 'inherit';
  h3Link.style.textDecoration = 'none';
  h3Link.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button === 1) return;
    e.preventDefault();
    e.stopPropagation();
    onOpen(item);
  });
  h3Link.addEventListener('mousedown', (e) => e.stopPropagation());
  h3.appendChild(h3Link);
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
  const copyCount = document.createElement('span');
  copyCount.className = 'copy-count-tag';
  copyCount.dataset.copyCount = itemKey(item);
  copyCount.textContent = String(getCopies(item));
  metaLeft.replaceChildren(typeChip, copyCount);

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
  $('meta-type').textContent = typeLabel(it.type);
  $('meta-scenario').textContent = loc.scenario || (it.tags && it.tags[0]) || typeLabel(it.type);
  $('meta-author').textContent = '@' + (it.author_login || 'anonymous');
  $('drawer-prep').textContent = it.prep || '';
  const price = Math.max(0, Math.floor(Number(it.price_points || 0)));
  const unlockPanel = $('drawer-unlock-panel') as HTMLElement | null;
  const unlockErr = $('drawer-unlock-err') as HTMLElement | null;
  if (unlockPanel) unlockPanel.hidden = !it.locked;
  if (unlockErr) unlockErr.hidden = true;
  const unlockBtn = $('drawer-unlock-btn') as HTMLButtonElement | null;
  if (unlockBtn) { unlockBtn.disabled = false; unlockBtn.textContent = '立即解锁'; }
  if (it.locked && unlockPanel) {
    const msgEl = $('drawer-unlock-msg') as HTMLElement;
    msgEl.textContent = `原创项需消耗 ${price} 积分（约 ¥${(price / 100).toFixed(2).replace(/\.00$/, '')}）解锁，首次登录即送 100 积分`;
    const badge = $('drawer-unlock-badge');
    if (badge) badge.textContent = `ORIGINAL · ${price} PTS · BALANCE CHECKING`;
    $('drawer-code').textContent = '🔒 解锁后查看完整正文与复制配置';
  } else {
    $('drawer-code').innerHTML = highlightCode(it.content);
  }
  if (it.locked) {
    fetch(`/api/items/${encodeURIComponent(it.slug)}/unlock`, { credentials: 'same-origin' })
      .then((r) => r.json())
      .then((data: any) => {
        const badge = $('drawer-unlock-badge');
        if (data.unlocked && currentItem && String(currentItem.slug) === String(it.slug) && unlockPanel) {
          unlockPanel.hidden = true;
          currentItem.locked = false;
          currentItem.content = data.item?.content || '';
          currentItem.url = data.item?.url || currentItem.url;
          populateDrawer(currentItem);
        } else if (badge && unlockPanel && !unlockPanel.hidden) {
          const bal = Number(data.balance_points || 0);
          badge.textContent = data.loggedIn
            ? `当前余额 ${bal} 积分 · 需 ${price} 积分`
            : `需 ${price} 积分 · 登录后解锁`;
          if (!data.loggedIn && unlockBtn) {
            unlockBtn.textContent = '使用 GitHub 登录解锁';
            unlockBtn.dataset.action = 'login';
          } else if (unlockBtn) {
            unlockBtn.dataset.action = 'unlock';
          }
        }
      })
      .catch(() => {});
  }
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
  const permalink = $<HTMLAnchorElement>('drawer-permalink');
  if (permalink) permalink.href = `/terms/${it.slug}/`;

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
      window.dispatchEvent(new CustomEvent('echonote:metric', { detail: { metric_type: 'detail_open', target_label: String(it.slug || it.title || '') } }));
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
      if (currentItem && currentItem.locked) return;
      if (currentItem) copyItemText(currentItem, document.getElementById('drawer-copy') as HTMLElement);
    });
    document.getElementById('drawer-unlock-btn')?.addEventListener('click', async () => {
      if (!currentItem) return;
      const btn = document.getElementById('drawer-unlock-btn') as HTMLButtonElement;
      const errEl = document.getElementById('drawer-unlock-err') as HTMLElement;
      if (btn.dataset.action === 'login') {
        window.location.href = '/api/auth/github?next=' + encodeURIComponent(window.location.pathname);
        return;
      }
      btn.disabled = true;
      errEl.hidden = true;
      try {
        const res = await fetch(`/api/items/${encodeURIComponent(currentItem.slug)}/unlock`, {
          method: 'POST', credentials: 'same-origin',
        });
        const data: any = await res.json();
        if (res.ok && data.ok && data.item) {
          currentItem.locked = false;
          currentItem.content = data.item.content || '';
          currentItem.url = data.item.url || currentItem.url;
          populateDrawer(currentItem);
          window.dispatchEvent(new CustomEvent('echonote:points-changed', { detail: { balance: data.balance_points } }));
        } else {
          errEl.textContent = data.error === '请先使用 GitHub 登录'
            ? '请先登录后再解锁（首次登录送 100 积分）'
            : `${data.error || '解锁失败'}${data.message ? ' · ' + data.message : ''}`;
          errEl.hidden = false;
          if (res.status === 401) { btn.dataset.action = 'login'; btn.textContent = '使用 GitHub 登录解锁'; }
        }
      } catch {
        errEl.textContent = '网络异常，请稍后重试';
        errEl.hidden = false;
      } finally {
        btn.disabled = false;
      }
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
