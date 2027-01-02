import type { PromptGalleryItem, PromptSceneKey } from '../data/prompt-gallery';
import type { SceneHandle } from './prompt-scenes';
import { getLang, applyLanguage } from './i18n';
import { recordCopy, showToast } from './plaza-shared';
import {
  aspectRatioValueForCss,
  classifyAspect,
  classifyAspectRatio,
  detectNearestAspectLabel,
  layoutFromDimensions,
  parseAspectValue,
  portraitTier,
  type PromptLayoutMode,
} from '../lib/prompt-layout';

export interface PromptPreviewStrings {
  close: string;
  copy: string;
  copied: string;
  copyZh: string;
  copyEn: string;
  labelZh: string;
  model: string;
  ratio: string;
  params: string;
  tips: string;
  viewDetail: string;
  copyShort: string;
  playHint: string;
  threeHint: string;
  threeBadge: string;
  dragHint: string;
  autoRotate: string;
  wireframe: string;
  reset: string;
  shape: string;
  mode: string;
  webglFallback: string;
  directLink: string;
  previewTitle: string;
  layoutNames: Record<PromptLayoutMode, string>;
}

export const PREVIEW_STRINGS: Record<'zh' | 'en', PromptPreviewStrings> = {
  zh: {
    close: '关闭',
    copy: '复制',
    copied: '✓ 已复制',
    copyZh: '复制中文',
    copyEn: '复制英文',
    labelZh: '中文提示词',
    model: '推荐模型',
    ratio: '比例 / 画幅',
    params: '推荐参数',
    tips: '使用小贴士',
    viewDetail: '查看详情',
    copyShort: '复制',
    playHint: '悬停预览 · 点击打开完整播放器',
    threeHint: 'WEBGL · 实时程序化场景',
    threeBadge: '3D · INTERACTIVE',
    dragHint: '左键拖拽旋转 · 滚轮缩放 · 右键平移',
    autoRotate: '自动旋转',
    wireframe: '线框模式',
    reset: '重置视角',
    shape: '切换几何体',
    mode: '切换形态',
    webglFallback: '当前浏览器未开启 WebGL 或 GPU 上下文不可用，已自动降级展示静态预览。你仍可完整复制中英文提示词在本地运行。',
    directLink: '直达此条目 ↗',
    previewTitle: '效果预览',
    layoutNames: { landscape: '横屏排版', square: '方形排版', portrait: '竖屏排版' },
  },
  en: {
    close: 'Close',
    copy: 'Copy',
    copied: '✓ Copied',
    copyZh: '复制中文',
    copyEn: 'Copy EN',
    labelZh: '中文提示词 (Chinese)',
    model: 'Model',
    ratio: 'Aspect',
    params: 'Parameters',
    tips: 'Pro Tips',
    viewDetail: 'View details',
    copyShort: 'Copy',
    playHint: 'Hover to play · Click for full player',
    threeHint: 'WEBGL · Procedural 3D scene',
    threeBadge: '3D · INTERACTIVE',
    dragHint: 'Drag to rotate · Scroll to zoom · Right-click to pan',
    autoRotate: 'Auto-rotate',
    wireframe: 'Wireframe',
    reset: 'Reset view',
    shape: 'Switch shape',
    mode: 'Switch mode',
    webglFallback: 'WebGL is unavailable in this browser or GPU context was lost. Showing a static fallback preview — you can still copy and run the prompts locally.',
    directLink: 'Direct link ↗',
    previewTitle: 'Visual Preview',
    layoutNames: { landscape: 'Landscape layout', square: 'Square layout', portrait: 'Portrait layout' },
  },
};

export const previewStrings = () => PREVIEW_STRINGS[getLang()];
const isEn = () => getLang() === 'en';
const tagsOf = (it: PromptGalleryItem) => (isEn() ? it.tagsEn : it.tags);

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}

function flashBtn(btn: HTMLElement, labelDone: string, labelBack: string) {
  btn.textContent = labelDone;
  btn.classList.add('copied');
  window.setTimeout(() => { btn.textContent = labelBack; btn.classList.remove('copied'); }, 1500);
}

function recordItemCopy(it: PromptGalleryItem) {
  try {
    recordCopy({ slug: it.slug } as Parameters<typeof recordCopy>[0]);
  } catch {}
}

function setAttrLayout(stageEl: HTMLElement, mode: PromptLayoutMode, ratioValue: number | null, aspectText?: string) {
  stageEl.dataset.layout = mode;
  const ratioCss = ratioValue && ratioValue > 0 ? String(ratioValue.toFixed(5)) : aspectRatioValueForCss(aspectText);
  stageEl.style.setProperty('--pg-ratio', ratioCss);
  if (mode === 'portrait') {
    stageEl.dataset.portraitTier = portraitTier(aspectText, ratioValue);
  } else {
    delete stageEl.dataset.portraitTier;
  }
}

export function initialLayoutInfo(it: PromptGalleryItem): { mode: PromptLayoutMode; ratio: number } {
  const parsed = parseAspectValue(it.aspect);
  const ratio = parsed && parsed > 0 ? parsed : (it.kind === '3d' ? 16 / 9 : 16 / 9);
  return { mode: classifyAspect(it.aspect), ratio };
}

export function buildPromptCardElement(
  it: PromptGalleryItem,
  opts: { onOpen?: () => void; onFilterTag?: (tag: string, index: number) => void } = {},
): HTMLElement {
  const card = document.createElement('article');
  card.className = 'pg-card';
  card.dataset.code = it.code;
  card.dataset.kind = it.kind;

  const mediaBtn = document.createElement('div');
  mediaBtn.className = 'pg-media';
  mediaBtn.dataset.cardMedia = it.code;
  mediaBtn.setAttribute('role', 'button');
  mediaBtn.tabIndex = 0;
  const initial = initialLayoutInfo(it);
  mediaBtn.style.setProperty('--pg-ratio', String(initial.ratio.toFixed(5)));

  const addAmbience = () => {
    const amb = document.createElement('div');
    amb.className = 'pg-ambience';
    amb.setAttribute('aria-hidden', 'true');
    const bg = document.createElement('img');
    bg.className = 'pg-ambience-img';
    bg.src = it.kind === 'video' && it.poster ? it.poster : it.media;
    bg.alt = '';
    bg.loading = 'lazy';
    bg.addEventListener('error', () => { bg.style.opacity = '0'; }, { once: true });
    const scrim = document.createElement('div');
    scrim.className = 'pg-ambience-scrim';
    amb.appendChild(bg);
amb.appendChild(scrim);
    mediaBtn.appendChild(amb);
  };
  addAmbience();

  const leftLabel = it.kind === 'image' ? 'IMAGE' : it.kind === 'video' ? 'VIDEO' : previewStrings().threeBadge;
  const badges = document.createElement('div');
  badges.className = 'pg-media-badges';
  const left = document.createElement('span');
  left.className = 'pg-badge accent';
  left.textContent = it.kind === 'video' && it.videoDuration ? `VIDEO · ${it.videoDuration}` : leftLabel;
  const mid = document.createElement('span');
  mid.className = 'pg-badge pg-ratio-badge';
  mid.dataset.role = 'ratio-badge';
  mid.textContent = it.aspect;
  const right = document.createElement('span');
  right.className = 'pg-badge';
  right.textContent = it.code;
  const badgesLeft = document.createElement('div');
  badgesLeft.className = 'pg-media-badges-left';
  badgesLeft.appendChild(left);
badgesLeft.appendChild(mid);
  badges.appendChild(badgesLeft);
badges.appendChild(right);

  if (it.kind === 'video') {
    const img = document.createElement('img');
    img.src = it.poster || it.media;
    img.alt = isEn() ? it.title_en : it.title;
    img.loading = 'lazy';
    img.className = 'pg-cover';
    img.addEventListener('load', () => {
      const label = detectNearestAspectLabel(img.naturalWidth, img.naturalHeight);
      if (label) mid.textContent = label;
    });
    const vid = document.createElement('video');
    vid.src = it.media;
    vid.poster = it.poster || '';
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.preload = 'none';
    vid.setAttribute('muted', '');
    mediaBtn.appendChild(img);
mediaBtn.appendChild(vid);
    mediaBtn.addEventListener('mouseenter', () => {
      document.querySelectorAll<HTMLVideoElement>('.pg-media video').forEach((other) => {
        if (other !== vid) { other.pause(); other.closest('.pg-media')?.classList.remove('is-playing'); }
      });
      vid.play().then(() => mediaBtn.classList.add('is-playing')).catch(() => {});
    });
    mediaBtn.addEventListener('mouseleave', () => {
      vid.pause();
      mediaBtn.classList.remove('is-playing');
    });
  } else {
    const img = document.createElement('img');
    img.src = it.media;
    img.alt = isEn() ? it.title_en : it.title;
    img.loading = 'lazy';
    img.className = 'pg-cover';
    img.addEventListener('load', () => {
      const label = detectNearestAspectLabel(img.naturalWidth, img.naturalHeight);
      if (label) mid.textContent = label;
    });
    mediaBtn.appendChild(img);
  }

  mediaBtn.appendChild(badges);
  const shade = document.createElement('div');
  shade.className = 'pg-media-shade';
  mediaBtn.appendChild(shade);
  const hint = document.createElement('div');
  hint.className = 'pg-card-caption-hint';
  hint.textContent = it.kind === 'video' ? previewStrings().playHint : (it.kind === '3d' ? previewStrings().threeHint : previewStrings().viewDetail);
  mediaBtn.appendChild(hint);
  if (it.kind === '3d') {
    const cta = document.createElement('span');
    cta.className = 'pg-3d-cta';
    cta.textContent = '3D';
    mediaBtn.appendChild(cta);
  }

  const s = previewStrings();
  mediaBtn.setAttribute('aria-label', `${s.viewDetail}: ${isEn() ? it.title_en : it.title}`);
  mediaBtn.addEventListener('click', () => opts.onOpen?.());
  mediaBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); opts.onOpen?.(); }
  });

  const body = document.createElement('div');
  body.className = 'pg-card-body';
  const codeRow = document.createElement('div');
  codeRow.className = 'pg-code-row';
  const codeL = document.createElement('span');
  codeL.className = 'pg-code';
  codeL.textContent = it.code;
  const codeR = document.createElement('span');
  codeR.textContent = it.aspect;
  codeRow.appendChild(codeL);
codeRow.appendChild(codeR);

  const h3 = document.createElement('h3');
  h3.className = 'pg-card-title';
  h3.textContent = isEn() ? it.title_en : it.title;
  h3.addEventListener('click', () => opts.onOpen?.());
  const titleWrap = document.createElement('div');
  titleWrap.appendChild(h3);
  if (it.title_en && it.title_en !== it.title) {
    const enSub = document.createElement('div');
    enSub.className = 'pg-card-title-en';
    enSub.textContent = isEn() ? it.title : it.title_en;
    titleWrap.appendChild(enSub);
  }

  const p = document.createElement('p');
  p.className = 'pg-card-summary';
  p.textContent = isEn() ? it.summary_en : it.summary;
  const tagBox = document.createElement('div');
  tagBox.className = 'pg-card-tags';
  tagsOf(it).forEach((tag, idx) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'pg-card-tag';
    chip.style.cssText = 'cursor:pointer;background:transparent;font-family:inherit';
    chip.textContent = `#${tag}`;
    chip.addEventListener('click', (e) => {
      e.stopPropagation();
      const original = it.tags[idx] || tag;
      opts.onFilterTag?.(original, idx);
    });
    tagBox.appendChild(chip);
  });
  body.appendChild(codeRow);
body.appendChild(titleWrap);
body.appendChild(p);
body.appendChild(tagBox);

  const foot = document.createElement('div');
  foot.className = 'pg-card-foot';
  const modelEl = document.createElement('span');
  modelEl.className = 'pg-foot-model';
  modelEl.textContent = it.model;
  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;gap:8px';
  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'pg-btn';
  copyBtn.textContent = s.copyShort;
  copyBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const ss = previewStrings();
    await copyText(isEn() ? it.promptEn : it.promptZh);
    recordItemCopy(it);
    flashBtn(copyBtn, ss.copied, ss.copyShort);
    showToast(ss.copied);
  });
  const detailBtn = document.createElement('button');
  detailBtn.type = 'button';
  detailBtn.className = 'pg-btn primary';
  detailBtn.textContent = s.viewDetail;
  detailBtn.addEventListener('click', (e) => { e.stopPropagation(); opts.onOpen?.(); });
  actions.appendChild(copyBtn);
actions.appendChild(detailBtn);
  foot.appendChild(modelEl);
foot.appendChild(actions);
  card.appendChild(mediaBtn);
card.appendChild(body);
card.appendChild(foot);
  return card;
}

export function mountPromptStage(
  stageMedia: HTMLElement,
  toolbar: HTMLElement | null,
  foot: HTMLElement | null,
  it: PromptGalleryItem,
  ctx: {
    sceneModulesPromise?: { current: Promise<typeof import('./prompt-scenes')> | null };
    controlsRef?: { current: { sceneHandle: SceneHandle | null; autoRotate: boolean; wireframe: boolean } | null };
  } = {},
): () => void {
  const cleanups: Array<() => void> = [];
  stageMedia.replaceChildren();

  const dialog = stageMedia.closest<HTMLElement>('.pg-dialog');
  const stageWrap = stageMedia.closest<HTMLElement>('.pg-stage') || stageMedia;
  const initial = initialLayoutInfo(it);
  if (dialog) {
    dialog.dataset.layout = initial.mode;
    dialog.style.setProperty('--pg-ratio', aspectRatioValueForCss(it.aspect, initial.ratio));
  }
  setAttrLayout(stageWrap, initial.mode, initial.ratio, it.aspect);
  if (dialog) {
    if (initial.mode === 'portrait') dialog.dataset.portraitTier = portraitTier(it.aspect, initial.ratio);
    else delete dialog.dataset.portraitTier;
  }

  const amb = document.createElement('div');
  amb.className = 'pg-stage-ambience';
  amb.setAttribute('aria-hidden', 'true');
  const ambImg = document.createElement('img');
  ambImg.className = 'pg-ambience-img';
  ambImg.src = it.kind === 'video' && it.poster ? it.poster : it.media;
  ambImg.alt = '';
  ambImg.addEventListener('error', () => { ambImg.style.opacity = '0'; }, { once: true });
  const ambScrim = document.createElement('div');
  ambScrim.className = 'pg-ambience-scrim';
  amb.appendChild(ambImg);
amb.appendChild(ambScrim);
  stageMedia.appendChild(amb);

  const applyDetected = (w: number, h: number) => {
    if (!w || !h) return;
    const ratio = w / h;
    const mode = layoutFromDimensions(w, h, it.aspect);
    setAttrLayout(stageWrap, mode, ratio, it.aspect);
    if (dialog) {
      dialog.dataset.layout = mode;
      dialog.style.setProperty('--pg-ratio', String(ratio.toFixed(5)));
      if (mode === 'portrait') dialog.dataset.portraitTier = portraitTier(it.aspect, ratio);
      else delete dialog.dataset.portraitTier;
    }
    const ratioLabel = detectNearestAspectLabel(w, h);
    if (ratioLabel && foot) {
      foot.dataset.measuredRatio = ratioLabel;
      const span = foot.querySelector<HTMLElement>('[data-pg-foot-hint]');
      if (span && (it.aspect === '实时 3D' || !parseAspectValue(it.aspect))) {
        span.textContent = `${it.model} · ${ratioLabel}`;
      }
    }
  };

  if (toolbar) toolbar.hidden = it.kind !== '3d';

  let sceneHandle: SceneHandle | null = null;
  let sceneLoadingToken = 0;
  const disposeScene = () => {
    sceneLoadingToken++;
    if (sceneHandle) { sceneHandle.dispose(); sceneHandle = null; }
  };
  cleanups.push(disposeScene);
  if (ctx.controlsRef) ctx.controlsRef.current = { sceneHandle: null, autoRotate: true, wireframe: false };

  const autoRotateOn = ctx.controlsRef?.current?.autoRotate ?? true;
  const wireOn = ctx.controlsRef?.current?.wireframe ?? false;
  if (it.kind === 'image') {
    const img = document.createElement('img');
    img.src = it.media;
    img.alt = it.title;
    img.className = 'pg-full-img pg-fg-media';
    img.addEventListener('load', () => applyDetected(img.naturalWidth, img.naturalHeight));
    if (img.complete && img.naturalWidth) applyDetected(img.naturalWidth, img.naturalHeight);
    stageMedia.appendChild(img);
  } else if (it.kind === 'video') {
    const video = document.createElement('video');
    video.src = it.media;
    video.poster = it.poster || '';
    video.className = 'pg-full-video pg-fg-media';
    video.controls = true;
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.setAttribute('muted', '');
    video.addEventListener('loadedmetadata', () => applyDetected(video.videoWidth, video.videoHeight));
    const modalEl = stageMedia.closest('.pg-modal, [data-pg-preview-modal]');
    video.addEventListener('canplay', () => { if (video.isConnected && (!modalEl || !(modalEl as HTMLElement).hidden)) video.play().catch(() => {}); });
    cleanups.push(() => { try { video.pause(); video.removeAttribute('src'); video.load(); } catch {} });
    stageMedia.appendChild(video);
    if (video.readyState >= 3) video.play().catch(() => {});
  } else {
    const img = document.createElement('img');
    img.src = it.media;
    img.alt = it.title;
    img.className = 'pg-full-img pg-fg-media';
    img.style.transition = 'opacity .2s';
    img.addEventListener('load', () => applyDetected(img.naturalWidth, img.naturalHeight));
    stageMedia.appendChild(img);
    const fallback = document.createElement('div');
    fallback.className = 'pg-webgl-fallback';
    fallback.hidden = true;
    const p = document.createElement('p');
    p.textContent = previewStrings().webglFallback;
    fallback.appendChild(p);
    stageMedia.appendChild(fallback);

    if (it.sceneKey) {
      const token = ++sceneLoadingToken;
      const loadMod = ctx.sceneModulesPromise
        ? (ctx.sceneModulesPromise.current ||= import('./prompt-scenes'))
        : import('./prompt-scenes');
      loadMod.then((mod) => {
        if (token !== sceneLoadingToken || !stageMedia.isConnected) return;
        let box = stageMedia.querySelector<HTMLElement>('.pg-canvas-box');
        if (!box) {
          box = document.createElement('div');
          box.className = 'pg-canvas-box';
          box.dataset.sceneBox = it.sceneKey!;
          stageMedia.appendChild(box);
        }
        sceneHandle = mod.createPromptScene(box, it.sceneKey as PromptSceneKey, document.documentElement.dataset.theme || 'dark');
        if (!sceneHandle) {
          fallback.hidden = false;
          if (toolbar) toolbar.hidden = true;
          return;
        }
        sceneHandle.setAutoRotate(autoRotateOn);
        sceneHandle.setWireframe(wireOn);
        if (ctx.controlsRef && ctx.controlsRef.current) {
          ctx.controlsRef.current.sceneHandle = sceneHandle;
          ctx.controlsRef.current.autoRotate = autoRotateOn;
          ctx.controlsRef.current.wireframe = wireOn;
        }
        img.style.opacity = '0';
        applyDetected(box.clientWidth || 16, box.clientHeight || 9);
      }).catch(() => { fallback.hidden = false; });
    }
  }

  if (foot) {
    foot.replaceChildren();
    const hintSpan = document.createElement('span');
    hintSpan.dataset.pgFootHint = '1';
    hintSpan.textContent = it.kind === '3d' ? previewStrings().dragHint : (it.kind === 'video' ? `${it.model} · ${it.aspect}` : `${it.aspect}`);
    const aLink = document.createElement('a');
  aLink.href = `/terms/${it.slug}/`;
    aLink.textContent = previewStrings().directLink;
    foot.appendChild(hintSpan);
foot.appendChild(aLink);
  }

  return () => { cleanups.forEach((fn) => fn()); };
}

export interface PromptPreviewModalController {
  open: (item: PromptGalleryItem, list?: PromptGalleryItem[]) => void;
  close: () => void;
  isOpen: () => boolean;
  destroy: () => void;
}

export function createPromptPreviewModal(opts: { baseUrlPath?: string } = {}): PromptPreviewModalController {
  const ac = new AbortController();
  let list: PromptGalleryItem[] = [];
  let current: PromptGalleryItem | null = null;
  let cleanupStage: (() => void) | null = null;
  const sceneModulesPromise: { current: Promise<typeof import('./prompt-scenes')> | null } = { current: null };

  const modal = document.createElement('div');
  modal.className = 'pg-modal pg-shared-modal';
  modal.setAttribute('data-pg-preview-modal', '1');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.hidden = true;

  const backdrop = document.createElement('div');
  backdrop.className = 'pg-modal-backdrop';
  backdrop.dataset.pgRole = 'backdrop';
  const dialog = document.createElement('div');
  dialog.className = 'pg-dialog';

  const head = document.createElement('div');
  head.className = 'pg-dialog-head';
  const codeSpan = document.createElement('span');
  codeSpan.className = 'pg-dialog-code';
  codeSpan.dataset.pgRole = 'code';
  const headActions = document.createElement('div');
  headActions.className = 'pg-dialog-head-actions';

  const langGroup = document.createElement('span');
  langGroup.className = 'pg-lang-mini';
  const btnZh = document.createElement('button');
  btnZh.type = 'button';
  btnZh.textContent = '中';
  btnZh.dataset.pgLang = 'zh';
  const btnEn = document.createElement('button');
  btnEn.type = 'button';
  btnEn.textContent = 'EN';
  btnEn.dataset.pgLang = 'en';
  langGroup.appendChild(btnZh);
langGroup.appendChild(btnEn);

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'pg-icon-btn';
  prevBtn.textContent = '←';
  prevBtn.dataset.pgRole = 'prev';
  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'pg-icon-btn';
  nextBtn.textContent = '→';
  nextBtn.dataset.pgRole = 'next';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'pg-icon-btn';
  closeBtn.dataset.pgRole = 'close';
  headActions.appendChild(langGroup);
headActions.appendChild(prevBtn);
headActions.appendChild(nextBtn);
headActions.appendChild(closeBtn);
  head.appendChild(codeSpan);
head.appendChild(headActions);

  const body = document.createElement('div');
  body.className = 'pg-dialog-body';
  const stage = document.createElement('div');
  stage.className = 'pg-stage';
  const stageMedia = document.createElement('div');
  stageMedia.className = 'pg-stage-media';
  stageMedia.dataset.pgRole = 'stage-media';
  const toolbar = document.createElement('div');
  toolbar.className = 'pg-3d-toolbar';
  toolbar.hidden = true;
  const mkBtn = (cls: string, role: string) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `pg-btn ${cls}`;
    b.dataset.pgRole = role;
    return b;
  };
  toolbar.appendChild(mkBtn('', 'rotate'));
toolbar.appendChild(mkBtn('', 'wire'));
toolbar.appendChild(mkBtn('', 'reset'));
toolbar.appendChild(mkBtn('', 'shape'));
  const stageFoot = document.createElement('div');
  stageFoot.className = 'pg-stage-foot';
  stageFoot.dataset.pgRole = 'stage-foot';
  stage.appendChild(stageMedia);
stage.appendChild(toolbar);
stage.appendChild(stageFoot);

  const info = document.createElement('div');
  info.className = 'pg-info';
  const titleWrap = document.createElement('div');
  const h2 = document.createElement('h2');
  h2.dataset.pgRole = 'title';
  const enDiv = document.createElement('div');
  enDiv.className = 'pg-info-title-en';
  enDiv.dataset.pgRole = 'title-en';
  titleWrap.appendChild(h2);
titleWrap.appendChild(enDiv);
  const summaryP = document.createElement('p');
  summaryP.className = 'pg-info-summary';
  summaryP.dataset.pgRole = 'summary';
  const metaGrid = document.createElement('div');
  metaGrid.className = 'pg-meta-grid';
  metaGrid.dataset.pgRole = 'meta';

  const mkPromptBlock = (labelRole: string, preClass: string, preRole: string, copyRole: string) => {
    const wrap = document.createElement('div');
    wrap.className = 'pg-prompt-block';
    const pHead = document.createElement('div');
    pHead.className = 'pg-prompt-head';
    const lab = document.createElement('span');
    lab.dataset.pgRole = labelRole;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pg-btn';
    btn.dataset.pgRole = copyRole;
    pHead.appendChild(lab);
pHead.appendChild(btn);
    const pre = document.createElement('pre');
    pre.className = `pg-prompt-pre ${preClass}`.trim();
    pre.dataset.pgRole = preRole;
    wrap.appendChild(pHead);
wrap.appendChild(pre);
    return wrap;
  };
  const promptZhBlock = mkPromptBlock('label-zh', '', 'prompt-zh', 'copy-zh');
  const promptEnBlock = mkPromptBlock('label-en', 'mono-en', 'prompt-en', 'copy-en');
  const tips = document.createElement('div');
  tips.className = 'pg-tips';
  tips.dataset.pgRole = 'tips';
  info.appendChild(titleWrap);
info.appendChild(summaryP);
info.appendChild(metaGrid);
info.appendChild(promptZhBlock);
info.appendChild(promptEnBlock);
info.appendChild(tips);
  body.appendChild(stage);
body.appendChild(info);
  dialog.appendChild(head);
dialog.appendChild(body);
  modal.appendChild(backdrop);
modal.appendChild(dialog);
  document.body.appendChild(modal);

  const q = <T extends HTMLElement = HTMLElement>(role: string): T => dialog.querySelector(`[data-pg-role="${role}"]`) as T;
  const all = (role: string) => Array.from(dialog.querySelectorAll(`[data-pg-role="${role}"]`));

  const controlsRef: { current: { sceneHandle: SceneHandle | null; autoRotate: boolean; wireframe: boolean } | null } = { current: null };

  function render() {
    if (!current) return;
    const it = current;
    const s = previewStrings();
    const en = isEn();
    cleanupStage?.();
    cleanupStage = null;
    if (controlsRef.current) { controlsRef.current.autoRotate = true; controlsRef.current.wireframe = false; }

    q('code').textContent = `${it.code} // ${it.kind === 'image' ? 'IMAGE PRESET' : it.kind === 'video' ? 'VIDEO PRESET' : 'THREE.JS SCENE'}`;
    closeBtn.textContent = `✕ ${s.close}`;
    btnZh.classList.toggle('active', !en);
    btnEn.classList.toggle('active', en);
    q('title').textContent = en ? it.title_en : it.title;
    q('title-en').textContent = en ? it.title : it.title_en;
    q('summary').textContent = en ? it.summary_en : it.summary;
    q('summary').hidden = !(en ? it.summary_en : it.summary);

    const meta = q('meta');
    meta.replaceChildren();
    const entries: Array<[string, string]> = [
      [s.model, it.model],
      [s.ratio, it.aspect],
      [s.params, it.params.join(' · ')],
      ['TAGS', tagsOf(it).join(' / ')],
    ].filter((entry): entry is [string, string] => Boolean(entry[1]));
    for (const [k, v] of entries) {
      const box = document.createElement('div');
      box.className = 'pg-meta-box';
      const lab = document.createElement('div');
      lab.className = 'pg-meta-label';
      lab.textContent = k;
      const val = document.createElement('div');
      val.className = 'pg-meta-val';
      val.textContent = v;
      box.appendChild(lab);
box.appendChild(val);
      meta.appendChild(box);
    }

    q('label-zh').textContent = s.labelZh;
    q<HTMLButtonElement>('copy-zh').textContent = s.copyZh;
    q('label-en').textContent = 'English Prompt';
    q<HTMLButtonElement>('copy-en').textContent = s.copyEn;
    q('prompt-zh').textContent = it.promptZh;
    q('prompt-en').textContent = it.promptEn || it.promptZh;
    q('prompt-en').parentElement!.hidden = !it.promptEn && !it.promptZh;
    tips.replaceChildren();
    const strong = document.createElement('strong');
    strong.textContent = `💡 ${s.tips}`;
    const span = document.createElement('span');
    span.textContent = en ? (it.tipsEn || it.tipsZh) : (it.tipsZh || it.tipsEn);
    tips.appendChild(strong);
tips.appendChild(span);
    tips.hidden = !(en ? (it.tipsEn || it.tipsZh) : (it.tipsZh || it.tipsEn));

    const rotBtn = q<HTMLButtonElement>('rotate');
    rotBtn.textContent = s.autoRotate;
    rotBtn.classList.toggle('active', controlsRef.current?.autoRotate ?? true);
    q('wire').textContent = s.wireframe;
    q('reset').textContent = s.reset;
    q('shape').textContent = it.sceneKey === 'mobius-knot' ? s.shape : s.mode;

    cleanupStage = mountPromptStage(stageMedia, toolbar, stageFoot, it, { sceneModulesPromise, controlsRef });
    const shapeBtn = q<HTMLButtonElement>('shape');
    shapeBtn.style.display = it.sceneKey === 'mobius-knot' || it.sceneKey === 'magnetic-ferrofluid' || it.sceneKey === 'origami-lotus' ? '' : 'none';

    const prevIdx = list.findIndex((x) => x.id === it.id);
    prevBtn.hidden = list.length < 2;
    nextBtn.hidden = list.length < 2;
    prevBtn.disabled = prevIdx < 0;
  }

  function open(item: PromptGalleryItem, nextList?: PromptGalleryItem[]) {
    list = nextList && nextList.length ? nextList : [item];
    current = item;
    render();
    modal.hidden = false;
    document.body.classList.add('pg-modal-open');
    closeBtn.focus();
  }

  function close() {
    cleanupStage?.();
    cleanupStage = null;
    if (!modal.hidden) {
      modal.hidden = true;
      current = null;
      document.body.classList.remove('pg-modal-open');
    }
  }

  function step(dir: number) {
    if (!current || !list.length) return;
    const idx = list.findIndex((x) => x.id === current!.id);
    const next = list[(idx + dir + list.length) % list.length];
    if (next) { current = next; render(); }
  }

  backdrop.addEventListener('click', close, { signal: ac.signal });
  closeBtn.addEventListener('click', close, { signal: ac.signal });
  prevBtn.addEventListener('click', () => step(-1), { signal: ac.signal });
  nextBtn.addEventListener('click', () => step(1), { signal: ac.signal });
  btnZh.addEventListener('click', () => applyLanguage('zh'), { signal: ac.signal });
  btnEn.addEventListener('click', () => applyLanguage('en'), { signal: ac.signal });
  q('copy-zh').addEventListener('click', async () => {
    if (!current) return;
    const s = previewStrings();
    await copyText(current.promptZh);
    flashBtn(q('copy-zh'), s.copied, s.copyZh);
    recordItemCopy(current);
  }, { signal: ac.signal });
  q('copy-en').addEventListener('click', async () => {
    if (!current) return;
    const s = previewStrings();
    await copyText(current.promptEn || current.promptZh);
    flashBtn(q('copy-en'), s.copied, s.copyEn);
    recordItemCopy(current);
  }, { signal: ac.signal });
  q('rotate').addEventListener('click', (e) => {
    const next = !(controlsRef.current?.autoRotate ?? true);
    if (controlsRef.current) controlsRef.current.autoRotate = next;
    controlsRef.current?.sceneHandle?.setAutoRotate(next);
    (e.currentTarget as HTMLElement).classList.toggle('active', next);
  }, { signal: ac.signal });
  q('wire').addEventListener('click', (e) => {
    const next = !(controlsRef.current?.wireframe ?? false);
    if (controlsRef.current) controlsRef.current.wireframe = next;
    controlsRef.current?.sceneHandle?.setWireframe(next);
    (e.currentTarget as HTMLElement).classList.toggle('active', next);
  }, { signal: ac.signal });
  q('reset').addEventListener('click', () => { controlsRef.current?.sceneHandle?.resetCamera(); }, { signal: ac.signal });
  q('shape').addEventListener('click', () => { controlsRef.current?.sceneHandle?.toggleShape?.(); }, { signal: ac.signal });
  window.addEventListener('echo-theme-change', () => {
    controlsRef.current?.sceneHandle?.setTheme(document.documentElement.dataset.theme || 'dark');
  }, { signal: ac.signal });

  window.addEventListener('echo-lang-change', () => {
    if (!modal.hidden && current) render();
  }, { signal: ac.signal });
  document.addEventListener('keydown', (e) => {
    if (modal.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  }, { signal: ac.signal });

  return {
    open,
    close,
    isOpen: () => !modal.hidden,
    destroy: () => {
      close();
      ac.abort();
      modal.remove();
    },
  };
}
