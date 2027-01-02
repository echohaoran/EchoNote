import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GROUP_META, type ItemType, type PlazaItem } from '../data/seed-items';
import { getLang, localizeItem } from './i18n';

export interface BookCallbacks {
  onZoomChange: (zoomed: boolean, type: ItemType) => void;
  onPageChange: (type: ItemType) => void;
}

type NavBtn = 'more' | 'prev' | 'next';
type Rect = { left: number; top: number; width: number; height: number };
type OverlayFrame = { rows: Rect[]; moreRect: Rect; prevRect: Rect; nextRect: Rect; settled: boolean };

interface ChapterDef { type: ItemType; num: string; shortEn: string; }
const CHAPTERS: ChapterDef[] = [
  { type: 'bot', num: '01', shortEn: 'BOT' },
  { type: 'skill', num: '02', shortEn: 'SKILL' },
  { type: 'tool', num: '03', shortEn: 'TOOLS' },
  { type: 'mcp', num: '04', shortEn: 'MCP' },
  { type: 'prompt', num: '05', shortEn: 'PROMPT' },
];

const PW = 3.3;
const PD = 4.5;
const CW = 1024;
const CH = 1384;

// 右页印刷按钮在 CanvasTexture 上的精确绘制区域（px）
const BTN_BOX: Record<NavBtn, { x0: number; x1: number; y0: number; y1: number }> = {
  more: { x0: CW - 272, x1: CW - 64, y0: 70, y1: 124 },
  prev: { x0: 64, x1: 264, y0: CH - 86, y1: CH - 22 },
  next: { x0: CW - 264, x1: CW - 64, y0: CH - 86, y1: CH - 22 },
};

function archY(u: number): number {
  const k = Math.max(0, Math.min(1, u));
  return 0.24 + 0.22 * Math.sin(Math.PI * Math.pow(k, 0.52)) - 0.015 * k;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const c of Array.from(text)) {
    if (ctx.measureText(line + c).width > maxW && line) {
      out.push(line); line = c;
      if (out.length >= maxLines) break;
    } else line += c;
  }
  if (line && out.length < maxLines) out.push(line);
  return out.slice(0, maxLines);
}

function makeLinenBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const px = (i / 4) % 128, py = Math.floor(i / 4 / 128);
    const v = 120 + (px % 3 === 0 ? 18 : 0) + (py % 3 === 0 ? 18 : 0) + (Math.random() * 26 - 13);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function makeCurvedPageGeo(side: 'left' | 'right', segX = 28, segZ = 6): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(PW, PD, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(side === 'right' ? PW / 2 : -PW / 2, 0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const u = side === 'right' ? x / PW : -x / PW;
    pos.setY(i, archY(u));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function isoPt(x: number, y: number, z: number, cx: number, cy: number, s: number): [number, number] {
  return [cx + (x - z) * 0.866 * s, cy + (x + z) * 0.5 * s - y * s];
}

function drawIsoBox(ctx: CanvasRenderingContext2D, bx: number, by: number, bz: number, sx: number, sy: number, sz: number, cx: number, cy: number, scale: number, stroke: string, fill?: string) {
  const P = (dx: number, dy: number, dz: number) => isoPt(bx + dx, by + dy, bz + dz, cx, cy, scale);
  const faces: [number, number][][] = [
    [P(0, sy, 0), P(sx, sy, 0), P(sx, sy, sz), P(0, sy, sz)],
    [P(sx, 0, 0), P(sx, sy, 0), P(sx, sy, sz), P(sx, 0, sz)],
    [P(0, 0, sz), P(sx, 0, sz), P(sx, sy, sz), P(0, sy, sz)],
  ];
  for (const f of faces) {
    ctx.beginPath(); ctx.moveTo(f[0][0], f[0][1]);
    for (let i = 1; i < f.length; i++) ctx.lineTo(f[i][0], f[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.strokeStyle = stroke; ctx.stroke();
  }
}

export function initBook(
  container: HTMLElement,
  tabsLayer: HTMLElement,
  tooltip: HTMLElement,
  callbacks: BookCallbacks,
) {
  const ac = new AbortController();
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'pan-y';
  container.insertBefore(renderer.domElement, container.firstChild);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1.4, 0.1, 100);

  const OVERVIEW_DIR = new THREE.Vector3(3.1, 10.4, 12.4);
  const camPosOverview = new THREE.Vector3().add(OVERVIEW_DIR).add(new THREE.Vector3(0, 0.2, 0));
  const camPosZoom = new THREE.Vector3(0.42, 13.8, 6.6);
  const lookOverview = new THREE.Vector3(0, 0.2, 0);
  const lookZoom = new THREE.Vector3(0.42, 0.22, 0);
  const camPosCurrent = camPosOverview.clone();
  const lookCurrent = lookOverview.clone();
  camera.position.copy(camPosCurrent);
  camera.lookAt(lookCurrent);

  const ambient = new THREE.AmbientLight(0xffffff, 0.72);
  scene.add(ambient);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x15171c, 0.8);
  scene.add(hemi);
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.05);
  keyLight.position.set(6, 14, 7);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -11; keyLight.shadow.camera.right = 11;
  keyLight.shadow.camera.top = 11; keyLight.shadow.camera.bottom = -11;
  keyLight.shadow.radius = 5; keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xdbe6ff, 1.0);
  rimLight.position.set(-8, 7, -6);
  scene.add(rimLight);

  const groundMat = new THREE.ShadowMaterial({ opacity: 0.4 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.45;
  ground.receiveShadow = true;
  scene.add(ground);

  const bookGroup = new THREE.Group();
  scene.add(bookGroup);

  const linenBump = makeLinenBumpTexture();
  const coverMat = new THREE.MeshStandardMaterial({ color: 0x1c1d21, roughness: 0.68, metalness: 0.18, bumpMap: linenBump, bumpScale: 0.016 });
  const coverEdgeMat = new THREE.MeshStandardMaterial({ color: 0x2a2c32, roughness: 0.5, metalness: 0.3, bumpMap: linenBump, bumpScale: 0.01 });
  const spineMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.78, metalness: 0.08, bumpMap: linenBump, bumpScale: 0.014 });
  const paperEdgeMats = [
    new THREE.MeshStandardMaterial({ color: 0xd2d0c6, roughness: 0.9, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0xbdbbb2, roughness: 0.92, side: THREE.DoubleSide }),
  ];

  function addBox(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, rz = 0) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.02), mat);
    m.position.set(x, y, z);
    m.rotation.z = rz;
    m.castShadow = true; m.receiveShadow = true;
    bookGroup.add(m);
    return m;
  }

  // 左右硬壳之间留 0.05 中缝避免重合；书脊底座与上方装饰条拉开 >=0.02 净距杜绝 Z-fighting
  const COVER_OFF = PW / 2 + 0.06;
  addBox(PW + 0.26, 0.1, PD + 0.3, -COVER_OFF, 0.03, 0, coverMat, -0.018);
  addBox(PW + 0.26, 0.1, PD + 0.3, COVER_OFF, 0.03, 0, coverMat, 0.018);
  addBox(PW + 0.27, 0.02, PD + 0.31, -COVER_OFF, 0.092, 0, coverEdgeMat, -0.018);
  addBox(PW + 0.27, 0.02, PD + 0.31, COVER_OFF, 0.092, 0, coverEdgeMat, 0.018);
  addBox(0.34, 0.12, PD + 0.3, 0, 0.03, 0, spineMat); // 书脊底座顶面 y=0.09

  // 深色装订内衬条：底面 y=0.125，与书脊底座顶面保持 0.035 净距；顶面 y=0.165，低于页纸谷底 0.24 有 0.075 净距
  const gutterLiner = addBox(0.16, 0.04, PD - 0.02, 0, 0.145, 0, spineMat);
  gutterLiner.castShadow = false;
  // 荧光黄细烫金压条放在中缝最下沿外侧（独立高度 y=0.17，宽 0.028，不与其他面共面）
  const accentBasic = new THREE.MeshBasicMaterial({ color: 0xf3ff00 });
  const spineFoil = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.03, PD + 0.31), accentBasic);
  spineFoil.position.set(0, 0.172, 0);
  bookGroup.add(spineFoil);

  // 匹配拱形的叠层纸页块
  for (const side of ['left', 'right'] as const) {
    for (let layer = 0; layer < 7; layer++) {
      const g = new THREE.PlaneGeometry(PW, PD, 24, 2);
      g.rotateX(-Math.PI / 2);
      g.translate(side === 'right' ? PW / 2 : -PW / 2, 0, 0);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = side === 'right' ? pos.getX(i) / PW : -pos.getX(i) / PW;
        pos.setY(i, archY(u) - 0.012 - layer * 0.022);
      }
      pos.needsUpdate = true; g.computeVertexNormals();
      const m = new THREE.Mesh(g, paperEdgeMats[layer % 2]);
      m.receiveShadow = true; m.castShadow = layer === 6;
      bookGroup.add(m);
    }
  }

  // ─── 薄扁平丝带：书内贴面净距 >= +0.034，越过下书沿封壳边后 +0.045 再垂落 + polygonOffset ───
  const RIBBON_W = 0.05;
  const RIBBON_SEGS = 76;
  const RIBBON_LIFT = 0.034;
  const coverEdgeZ = PD / 2 + 0.155;
  const zClear = coverEdgeZ + 0.048; // 必须到达此处才开始向下垂落
  const zTailEnd = coverEdgeZ + 0.56;
  const INNER_FRAC = 0.78;
  const ribbonPts: THREE.Vector3[] = [];
  for (let i = 0; i <= RIBBON_SEGS; i++) {
    const s = i / RIBBON_SEGS;
    const zStart = -PD / 2 + 0.32;
    let y = 0.27, z = zStart;
    if (s < INNER_FRAC) {
      const t = s / INNER_FRAC;
      z = zStart + (zClear - zStart) * t;
      y = archY(0) + RIBBON_LIFT + 0.004; // 严格高于书脊谷底 +0.038
    } else {
      const t = (s - INNER_FRAC) / (1 - INNER_FRAC);
      z = zClear + (zTailEnd - zClear) * Math.sin(t * Math.PI * 0.5);
      y = (archY(0) + RIBBON_LIFT + 0.004) - 0.5 * t * t; // 垂尾末端约 y=0.278-0.5=-0.22，高于地面
    }
    ribbonPts.push(new THREE.Vector3(0, y, z));
  }
  void ribbonPts[0];
  const ribbonGeo = new THREE.BufferGeometry();
  const rPos = new Float32Array((RIBBON_SEGS + 1) * 2 * 3);
  const rUv = new Float32Array((RIBBON_SEGS + 1) * 2 * 2);
  const rIdx: number[] = [];
  for (let i = 0; i <= RIBBON_SEGS; i++) {
    for (let side = 0; side < 2; side++) {
      const vi = i * 2 + side;
      rPos[vi * 3] = side === 0 ? -RIBBON_W / 2 : RIBBON_W / 2;
      rUv[vi * 2] = side; rUv[vi * 2 + 1] = i / RIBBON_SEGS;
    }
    if (i < RIBBON_SEGS) rIdx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  ribbonGeo.setAttribute('uv', new THREE.BufferAttribute(rUv, 2));
  ribbonGeo.setIndex(rIdx);

  let ribbonSway = 0, ribbonVel = 0;
  function updateRibbonPhysics(dt: number, targetSway: number) {
    ribbonVel += ((targetSway - ribbonSway) * 140 - ribbonVel * 24) * dt;
    ribbonSway += ribbonVel * dt;
    if (targetSway === 0 && Math.abs(ribbonSway) < 1e-4 && Math.abs(ribbonVel) < 1e-4) { ribbonSway = 0; ribbonVel = 0; }
  }
  function updateRibbonPositions() {
    const posAttr = ribbonGeo.attributes.position;
    const edgeZ = zClear;
    const edgeY = archY(0) + RIBBON_LIFT + 0.004;
    for (let i = 0; i <= RIBBON_SEGS; i++) {
      const pt = ribbonPts[i];
      let x = 0, y = pt.y;
      if (i / RIBBON_SEGS < INNER_FRAC) {
        for (const side of [-1, 1]) y = Math.max(y, archY(Math.abs(side * RIBBON_W / 2) / PW) + RIBBON_LIFT);
      } else {
        const rawK = Math.max(0, Math.min(1, (pt.z - edgeZ) / (zTailEnd - edgeZ)));
        const w = rawK * rawK * (3 - 2 * rawK); // smoothstep 保证边界处 C1 连续
        x = ribbonSway * w;
        y = edgeY + (pt.y - edgeY) - Math.abs(ribbonSway) * 0.12 * w;
      }
      posAttr.setXYZ(i * 2, x - RIBBON_W / 2, y, pt.z);
      posAttr.setXYZ(i * 2 + 1, x + RIBBON_W / 2, y, pt.z);
    }
    posAttr.needsUpdate = true;
    ribbonGeo.computeVertexNormals();
  }
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xf3ff00, roughness: 0.34, metalness: 0.1, emissive: 0xf3ff00, emissiveIntensity: 0.12,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.renderOrder = 8;
  ribbonMesh.receiveShadow = true;
  bookGroup.add(ribbonMesh);
  updateRibbonPositions();

  // 书页与翻动页纹理表面
  function makeTexSurface() {
    const cv = document.createElement('canvas');
    cv.width = CW; cv.height = CH;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return { cv, tex };
  }
  const leftSurface = makeTexSurface();
  const rightSurface = makeTexSurface();
  const flipFrontSurface = makeTexSurface();
  const flipBackSurface = makeTexSurface();

  const leftMesh = new THREE.Mesh(makeCurvedPageGeo('left'), new THREE.MeshStandardMaterial({ map: leftSurface.tex, roughness: 0.86, metalness: 0.02 }));
  leftMesh.receiveShadow = true; bookGroup.add(leftMesh);
  const rightMesh = new THREE.Mesh(makeCurvedPageGeo('right'), new THREE.MeshStandardMaterial({ map: rightSurface.tex, roughness: 0.86, metalness: 0.02 }));
  rightMesh.receiveShadow = true; bookGroup.add(rightMesh);

  const turnPivot = new THREE.Group();
  turnPivot.position.set(0, 0.002, 0);
  turnPivot.visible = false;
  bookGroup.add(turnPivot);
  const flipGeo = makeCurvedPageGeo('right', 28, 8);
  const flipBasePos = new Float32Array(flipGeo.attributes.position.array as ArrayLike<number>);
  const flipMeshA = new THREE.Mesh(flipGeo, new THREE.MeshStandardMaterial({ map: flipFrontSurface.tex, roughness: 0.86, side: THREE.FrontSide }));
  const flipMeshB = new THREE.Mesh(flipGeo, new THREE.MeshStandardMaterial({ map: flipBackSurface.tex, roughness: 0.86, side: THREE.BackSide }));
  flipMeshA.castShadow = true;
  turnPivot.add(flipMeshA, flipMeshB);

  const shadowCv = document.createElement('canvas');
  shadowCv.width = 128; shadowCv.height = 128;
  const sctx = shadowCv.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.85)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad; sctx.fillRect(0, 0, 128, 128);
  const shadowSweepMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCv), transparent: true, opacity: 0, depthWrite: false });
  const shadowSweep = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 6.5), shadowSweepMat);
  shadowSweep.rotation.x = -Math.PI / 2; shadowSweep.position.set(0, 0.48, 0);
  bookGroup.add(shadowSweep);

  // 5 枚真实粘在页面外缘底下的索引便签薄片
  const TAB_W = 0.78;
  const tabMeshes: THREE.Mesh[] = [];
  const tabMats: THREE.MeshStandardMaterial[] = [];
  const tabProxies: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const mat = new THREE.MeshStandardMaterial({ color: 0x2c2f36, roughness: 0.66, metalness: 0.05, transparent: true, opacity: 0.98 });
    tabMats.push(mat);
    const m = new THREE.Mesh(new RoundedBoxGeometry(TAB_W, 0.022, 0.54, 2, 0.008), mat);
    m.castShadow = true; m.receiveShadow = true;
    m.userData = { kind: 'bookmark', index: i };
    bookGroup.add(m); tabMeshes.push(m);
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.4, 0.8), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.userData = { kind: 'bookmark', index: i };
    bookGroup.add(proxy); tabProxies.push(proxy);
  }

  function staticTabPose(i: number, activeIdx: number, out: THREE.Vector3) {
    const isLeft = i < activeIdx;
    const slot = isLeft ? i : i - activeIdx;
    const z = -1.68 + slot * 0.83;
    const centerDist = PW + TAB_W / 2 - 0.17; // 内端塞入页面外缘内侧 0.17 处，零悬空缝隙
    out.set(isLeft ? -centerDist : centerDist, archY(1) - 0.012, z);
  }

  // ─── 纸面绘制（含印刷按钮与悬停荧光笔重绘） ───
  const ZH_TITLES: Record<ItemType, string> = { bot: 'BOT 机器人', skill: 'Skill 技能包', tool: '实用工具', mcp: 'MCP 服务', prompt: 'Prompt 提示词' };
  const ZH_TAGS: Record<ItemType, string> = { bot: '有边界、有验收标准的智能体预设', skill: '流程规范与自检清单 SOP 技能', tool: '23 个纯本地浏览器交互工具', mcp: '开箱即用的模型上下文服务', prompt: '15 条视觉提示词与交互 3D 场景' };
  const EN_TAGS: Record<ItemType, string> = { bot: 'Bounded, verifiable agent presets', skill: 'Reusable SOP skills & checklists', tool: '23 local browser tools', mcp: 'Plug-and-play MCP servers', prompt: '15 visual prompt & interactive 3D presets' };

  let allItems: PlazaItem[] = [];
  let currentIndex = 0;
  let isDark = document.documentElement.dataset.theme !== 'light';
  let hoverRow = -1;
  let hoverBtn: NavBtn | null = null;

  function drawBlueprintFrame(ctx: CanvasRenderingContext2D, dark: boolean) {
    ctx.fillStyle = dark ? '#17181d' : '#f6f4ee';
    ctx.fillRect(0, 0, CW, CH);
    ctx.strokeStyle = dark ? 'rgba(235,240,255,0.04)' : 'rgba(20,24,30,0.055)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < CW; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke(); }
    for (let y = 0; y < CH; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke(); }
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.18)' : 'rgba(12,12,14,0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, CW - 68, CH - 68);
  }

  function drawGutterShade(ctx: CanvasRenderingContext2D, side: 'left' | 'right', dark: boolean) {
    const x0 = side === 'right' ? 0 : CW;
    const g = ctx.createLinearGradient(x0, 0, x0 + (side === 'right' ? 120 : -120), 0);
    g.addColorStop(0, dark ? 'rgba(0,0,0,0.55)' : 'rgba(30,25,15,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(side === 'right' ? 0 : CW - 120, 0, 120, CH);
  }

  function drawIsoSketch(ctx: CanvasRenderingContext2D, type: ItemType, cx: number, cy: number, scale: number, dark: boolean) {
    const stroke = dark ? 'rgba(235,238,245,0.78)' : 'rgba(20,24,30,0.75)';
    ctx.save();
    ctx.strokeStyle = dark ? 'rgba(235,238,245,0.24)' : 'rgba(20,24,30,0.22)';
    ctx.lineWidth = 1.5;
    for (let g = -2; g <= 2; g++) {
      const a1 = isoPt(g, 0, -2.5, cx, cy, scale * 0.55), a2 = isoPt(g, 0, 2.5, cx, cy, scale * 0.55);
      ctx.beginPath(); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]); ctx.stroke();
      const b1 = isoPt(-2.5, 0, g, cx, cy, scale * 0.55), b2 = isoPt(2.5, 0, g, cx, cy, scale * 0.55);
      ctx.beginPath(); ctx.moveTo(b1[0], b1[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke();
    }
    ctx.lineWidth = 3; ctx.strokeStyle = stroke;
    const fill = dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.75)';
    if (type === 'bot') {
      drawIsoBox(ctx, -0.95, 0, -0.95, 1.9, 1.5, 1.9, cx, cy, scale, stroke, fill);
      drawIsoBox(ctx, -0.55, 1.5, -0.55, 1.1, 0.75, 1.1, cx, cy, scale, stroke, fill);
      const p1 = isoPt(0, 2.25, 0, cx, cy, scale), p2 = isoPt(0, 3.1, 0, cx, cy, scale);
      ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
    } else if (type === 'skill') {
      for (let k = 0; k < 4; k++) drawIsoBox(ctx, -1.1 + k * 0.18, k * 0.58, -1.1 + k * 0.18, 2.2, 0.22, 2.2, cx, cy, scale, stroke, fill);
    } else if (type === 'tool') {
      const r = 1.35;
      for (const y of [0, 1.1]) {
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3; const p = isoPt(Math.cos(a) * r, y, Math.sin(a) * r, cx, cy, scale); if (!i) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); }
        ctx.stroke();
      }
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const p1 = isoPt(Math.cos(a) * r, 0, Math.sin(a) * r, cx, cy, scale), p2 = isoPt(Math.cos(a) * r, 1.1, Math.sin(a) * r, cx, cy, scale); ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke(); }
    } else if (type === 'mcp') {
      drawIsoBox(ctx, -0.7, 0, -0.7, 1.4, 1.4, 1.4, cx, cy, scale, stroke, fill);
      drawIsoBox(ctx, -2.1, 0, 0.9, 1.1, 0.85, 1.1, cx, cy, scale, stroke, fill);
      drawIsoBox(ctx, 1.0, 0, -2.0, 1.1, 0.85, 1.1, cx, cy, scale, stroke, fill);
    } else {
      drawIsoBox(ctx, -1.5, 0, -1.0, 3.0, 0.12, 2.0, cx, cy, scale, stroke, fill);
      drawIsoBox(ctx, -1.5, 0.12, -1.0, 3.0, 1.8, 0.12, cx, cy, scale, stroke, fill);
    }
    ctx.fillStyle = '#f3ff00';
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, 1.5]]) {
      const p = isoPt(dx, 0, dz, cx, cy, scale * 0.7);
      ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawNavBtnCanvas(ctx: CanvasRenderingContext2D, btn: NavBtn, chIdx: number, dark: boolean, en: boolean, isHov: boolean) {
    const box = BTN_BOX[btn];
    const disabled = (btn === 'prev' && chIdx === 0) || (btn === 'next' && chIdx === 4);
    const label = btn === 'more' ? (en ? 'View More →' : '查看更多 →') : btn === 'prev' ? (en ? '‹ Prev' : '‹ 上一页') : (en ? 'Next ›' : '下一页 ›');
    const font = btn === 'more' ? '700 23px "PingFang SC", sans-serif' : '700 26px "PingFang SC", sans-serif';
    ctx.save();
    ctx.font = font;
    ctx.textAlign = btn === 'prev' ? 'left' : 'right';
    const tx = btn === 'prev' ? 78 : CW - 78;
    const ty = btn === 'more' ? 103 : CH - 42;
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(label).width;
    if (disabled) {
      ctx.fillStyle = dark ? 'rgba(140,146,160,0.42)' : 'rgba(90,95,105,0.38)';
      ctx.fillText(label, tx, ty);
    } else if (isHov) {
      if (!dark) {
        ctx.fillStyle = 'rgba(243,255,0,0.88)';
        const lx = btn === 'prev' ? tx - 6 : tx - tw - 8;
        ctx.beginPath();
        ctx.moveTo(lx, ty - 15); ctx.lineTo(lx + tw + 14, ty - 17); ctx.lineTo(lx + tw + 16, ty + 15); ctx.lineTo(lx + 2, ty + 17);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#0c0e12';
      } else ctx.fillStyle = '#f3ff00';
      ctx.fillText(label, tx, ty);
      ctx.fillStyle = dark ? '#f3ff00' : '#111216';
      ctx.fillRect(btn === 'prev' ? tx : tx - tw, ty + 19, tw, 3);
    } else {
      ctx.fillStyle = dark ? '#e6eaf2' : '#15171c';
      ctx.fillText(label, tx, ty);
      ctx.fillStyle = dark ? 'rgba(243,255,0,0.55)' : 'rgba(20,22,28,0.3)';
      ctx.fillRect(btn === 'prev' ? tx : tx - tw, ty + 19, tw, 2);
    }
    ctx.restore();
    void box;
  }

  function renderPageTo(cv: HTMLCanvasElement, side: 'left' | 'right', chIdx: number, items: PlazaItem[], hoverIdx = -1, hovBtn: NavBtn | null = null) {
    const ch = CHAPTERS[chIdx];
    const dark = isDark, en = getLang() === 'en';
    const ctx = cv.getContext('2d')!;
    drawBlueprintFrame(ctx, dark);
    const ink = dark ? '#f3f5f9' : '#111216', muted = dark ? '#8f95a1' : '#5c6066', line = dark ? 'rgba(255,255,255,0.13)' : 'rgba(12,12,14,0.16)';
    const margin = 86;

    if (side === 'left') {
      ctx.fillStyle = muted; ctx.font = '600 23px monospace';
      ctx.fillText(en ? `AI ENCYCLOPEDIA  //  ${ch.num}` : `AI 百科全书  //  ${ch.num}`, margin, 112);
      ctx.fillStyle = ink; ctx.font = '800 214px monospace'; ctx.fillText(ch.num, margin - 10, 334);
      ctx.fillStyle = '#f3ff00'; ctx.fillRect(margin, 372, 96, 7);
      ctx.fillStyle = ink; ctx.font = '900 56px "PingFang SC", sans-serif';
      ctx.fillText(en ? GROUP_META[ch.type].title_en : ZH_TITLES[ch.type], margin, 470);
      ctx.fillStyle = muted; ctx.font = '700 24px monospace';
      ctx.fillText(GROUP_META[ch.type].title_en.toUpperCase(), margin, 518);
      ctx.fillStyle = ink; ctx.font = '400 28px "PingFang SC", sans-serif';
      wrapText(ctx, en ? EN_TAGS[ch.type] : ZH_TAGS[ch.type], CW - margin * 2, 1).forEach((l) => ctx.fillText(l, margin, 580));
      drawIsoSketch(ctx, ch.type, CW * 0.5, 900, 145, dark);
      ctx.fillStyle = muted; ctx.font = '500 23px "PingFang SC", sans-serif';
      ctx.fillText(en ? 'Click page to zoom in & explore  →' : '点击书页缩进浏览交互目录', margin, CH - 92);
      ctx.fillStyle = line; ctx.fillRect(margin, CH - 66, CW - margin * 2, 2);
      drawGutterShade(ctx, 'left', dark);
    } else {
      ctx.fillStyle = ink; ctx.font = '700 25px monospace';
      ctx.fillText(`ECHONOTE  //  ${ch.num} ${ch.shortEn}`, margin, 102);
      ctx.fillStyle = '#f3ff00'; ctx.fillRect(margin, 140, CW - margin * 2, 5);

      const catItems = items.filter((i) => i.type === ch.type).slice(0, 4);
      const startY = 198, rowH = 268;
      if (!catItems.length) {
        ctx.fillStyle = muted; ctx.font = '700 34px "PingFang SC", sans-serif';
        ctx.fillText(en ? 'No built-in entries yet' : '暂无内置条目', margin, 300);
        ctx.font = '400 28px "PingFang SC", sans-serif';
        wrapText(ctx, en ? 'Open the section below to contribute your own.' : '点击下方「查看更多」前往专区投稿补充。', CW - margin * 2, 2).forEach((l, li) => ctx.fillText(l, margin, 360 + li * 40));
      }
      catItems.forEach((it, idx) => {
        const y = startY + idx * rowH, loc = localizeItem(it), isRowHover = idx === hoverIdx;
        const codeTxt = `${it.code || ''}  //  0${idx + 1}`;
        const titleTxt = wrapText(ctx, loc.title, CW - margin * 2, 1)[0] || loc.title;
        if (isRowHover && !dark) {
          ctx.save(); ctx.font = '800 33px "PingFang SC", sans-serif';
          const tw = Math.min(CW - margin * 2, ctx.measureText(titleTxt).width + 12);
          ctx.fillStyle = 'rgba(243,255,0,0.85)';
          ctx.beginPath(); ctx.moveTo(margin - 6, y + 58); ctx.lineTo(margin + tw, y + 55); ctx.lineTo(margin + tw + 4, y + 94); ctx.lineTo(margin - 4, y + 95); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = isRowHover && dark ? '#f3ff00' : (isRowHover ? '#0b0c0e' : muted);
        ctx.font = '700 24px monospace'; ctx.fillText(codeTxt, margin, y + 32);
        ctx.fillStyle = isRowHover && dark ? '#f3ff00' : ink;
        ctx.font = '800 33px "PingFang SC", sans-serif'; ctx.fillText(titleTxt, margin, y + 88);
        ctx.fillStyle = isRowHover ? (dark ? '#ffffff' : '#111216') : muted;
        ctx.font = '400 24px "PingFang SC", sans-serif';
        wrapText(ctx, loc.summary, CW - margin * 2, 2).forEach((l, li) => ctx.fillText(l, margin, y + 136 + li * 37));
        ctx.fillStyle = line; ctx.fillRect(margin, y + rowH - 46, CW - margin * 2, 2);
      });

      // 直接印刷进右页贴图的导航按钮（跟随 3D 曲面、透视与翻转）
      drawNavBtnCanvas(ctx, 'more', chIdx, dark, en, hovBtn === 'more');
      drawNavBtnCanvas(ctx, 'prev', chIdx, dark, en, hovBtn === 'prev');
      drawNavBtnCanvas(ctx, 'next', chIdx, dark, en, hovBtn === 'next');
      drawGutterShade(ctx, 'right', dark);
    }
  }

  function refreshSurface(s: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture }, side: 'left' | 'right', chIdx: number, isStaticRight = false) {
    renderPageTo(s.cv, side, chIdx, allItems, isStaticRight ? hoverRow : -1, isStaticRight ? hoverBtn : null);
    s.tex.needsUpdate = true;
  }
  let leftRenderedIdx = 0, rightRenderedIdx = 0;
  function setStaticLeft(idx: number) { refreshSurface(leftSurface, 'left', idx); leftRenderedIdx = idx; }
  function setStaticRight(idx: number, keepHover = true) { refreshSurface(rightSurface, 'right', idx, keepHover); rightRenderedIdx = idx; }
  function refreshSpread(idx: number) { hoverRow = -1; setStaticLeft(idx); setStaticRight(idx, false); }

  // HTML 书签标签按钮
  const tabButtons: HTMLButtonElement[] = [];
  CHAPTERS.forEach((ch, i) => {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'book-tab-btn'; btn.dataset.tabIndex = String(i);
    btn.textContent = `${ch.num} ${ch.shortEn}`;
    btn.addEventListener('click', (e) => { e.stopPropagation(); turnTo(i); }, { signal: ac.signal });
    btn.addEventListener('pointerenter', () => { hoverTabIdx = i; }, { signal: ac.signal });
    btn.addEventListener('pointerleave', () => { hoverTabIdx = -1; }, { signal: ac.signal });
    tabsLayer.appendChild(btn); tabButtons.push(btn);
  });

  function updateTabColors() {
    tabMats.forEach((m, i) => {
      if (i === currentIndex) { m.color.set(0xf3ff00); m.emissive.set(0xf3ff00); m.emissiveIntensity = isDark ? 0.2 : 0.1; m.opacity = 1; }
      else { m.color.set(isDark ? 0x33363e : 0xdfe2e8); m.emissive.set(0x000000); m.emissiveIntensity = 0; m.opacity = 0.96; }
    });
    tabButtons.forEach((b, i) => { b.classList.toggle('active', i === currentIndex); b.setAttribute('aria-current', i === currentIndex ? 'true' : 'false'); });
  }

  // 翻页状态机
  let turning = false, lastEaseP = 1, turnStart = 0, turnFromIdx = 0, turnDir = 1;
  const TURN_MS = 650;
  const tabStartZ = [0, 0, 0, 0, 0], tabEndZ = [0, 0, 0, 0, 0];

  function recordTurnTabSlots(fromIdx: number, toIdx: number) {
    for (let i = 0; i < 5; i++) {
      tabStartZ[i] = -1.68 + (i >= fromIdx ? i - fromIdx : i) * 0.83;
      tabEndZ[i] = -1.68 + (i >= toIdx ? i - toIdx : i) * 0.83;
    }
  }

  function turnTo(targetIdx: number) {
    if (targetIdx < 0 || targetIdx >= CHAPTERS.length) return;
    if (turning) { finishTurnNow(); if (targetIdx === currentIndex) return; }
    if (targetIdx === currentIndex) return;

    const fromIdx = currentIndex;
    turnFromIdx = fromIdx;
    recordTurnTabSlots(fromIdx, targetIdx);
    currentIndex = targetIdx;
    turning = true; lastEaseP = 0;
    hoverRow = -1; hoverBtn = null;
    turnStart = performance.now();
    turnPivot.visible = true;

    if (targetIdx > fromIdx) {
      turnDir = 1;
      refreshSurface(flipFrontSurface, 'right', fromIdx);
      renderBackMirrored(flipBackSurface, 'left', targetIdx);
      setStaticLeft(fromIdx);
      setStaticRight(targetIdx, false);
    } else {
      turnDir = -1;
      renderBackMirrored(flipBackSurface, 'left', fromIdx);
      refreshSurface(flipFrontSurface, 'right', targetIdx);
      setStaticLeft(targetIdx);
      setStaticRight(fromIdx, false);
    }
    turnPivot.rotation.set(0, 0, 0);
    turnPivot.position.y = 0.002;
    updateFlipVertices(0);
    updateTabColors();
    callbacks.onPageChange(CHAPTERS[currentIndex].type);
  }

  function renderBackMirrored(s: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture }, side: 'left' | 'right', chIdx: number) {
    const tmp = document.createElement('canvas');
    tmp.width = CW; tmp.height = CH;
    renderPageTo(tmp, side, chIdx, allItems, -1, null);
    const ctx = s.cv.getContext('2d')!;
    ctx.save(); ctx.translate(CW, 0); ctx.scale(-1, 1); ctx.drawImage(tmp, 0, 0); ctx.restore();
    s.tex.needsUpdate = true;
  }

  function snapTabsToSettled() {
    for (let i = 0; i < 5; i++) {
      staticTabPose(i, currentIndex, tabMeshes[i].position);
      tabMeshes[i].rotation.z = 0;
      tabProxies[i].position.copy(tabMeshes[i].position);
      tabProxies[i].rotation.z = 0;
    }
  }

  function finishTurnNow() {
    turning = false; lastEaseP = 1;
    refreshSpread(currentIndex);
    turnPivot.visible = false;
    turnPivot.rotation.set(0, 0, 0);
    turnPivot.position.y = 0.002;
    shadowSweepMat.opacity = 0;
    snapTabsToSettled();
  }

  // 相机与缩放
  let zoomed = false, overviewZoom = 1.1, zoomInTarget = 1.5, targetZoom = 1.1;
  function camAt(look: THREE.Vector3, dir: THREE.Vector3, aspect: number) {
    const c = new THREE.PerspectiveCamera(30, aspect, 0.1, 100);
    c.position.copy(look).add(dir); c.lookAt(look);
    c.updateMatrixWorld(); c.updateProjectionMatrix();
    return c;
  }
  function computeFittedZooms() {
    const w = container.clientWidth || 700, h = container.clientHeight || 500;
    const aspect = w / h;
    const wrapRect = container.getBoundingClientRect();
    const heroCopyEl = document.getElementById('hero-copy');
    const copyRect = heroCopyEl ? heroCopyEl.getBoundingClientRect() : null;
    let boxL: number, boxR: number, boxT: number, boxB: number;
    if (w >= 1024 && copyRect && copyRect.width > 0) {
      boxL = Math.min(w * 0.48, Math.max(w * 0.34, copyRect.right - wrapRect.left + 30));
      boxR = w - 116; // 给右侧书签 HTML 标签留足空间不越屏
      boxT = h * 0.12; boxB = h * 0.88;
    } else {
      boxL = w * 0.04; boxR = w * 0.96;
      const copyBottomLocal = copyRect ? copyRect.bottom - wrapRect.top : h * 0.4;
      boxT = Math.min(h * 0.6, copyBottomLocal + 20); boxB = h * 0.94;
    }
    // 平移 lookOverview 使书大致落在右侧目标框中心
    lookOverview.set(0, 0.2, 0);
    for (let k = 0; k < 5; k++) {
      const c = camAt(lookOverview, OVERVIEW_DIR, aspect);
      const v = new THREE.Vector3(0.4, 0.25, 0).project(c);
      const pxPerX = ((new THREE.Vector3(0.9, 0.25, 0).project(c).x - v.x) * 0.5) * w || 60;
      const pxPerZ = ((-new THREE.Vector3(0.4, 0.25, 0.5).project(c).y + v.y) * 0.5) * h || 50;
      lookOverview.x += (v.x * 0.5 + 0.5) * w - ((boxL + boxR) / 2);
      lookOverview.x = 0;
      // 直接在屏幕空间解算偏移量（避免上面来回覆盖）
      lookOverview.z = 0;
      break;
    }
    // 精确线性解算：先测量 look=(0,0.2,0) 下书中心屏幕位置，再计算目标偏移对应的世界平移量
    const c0 = camAt(new THREE.Vector3(0, 0.2, 0), OVERVIEW_DIR, aspect);
    const v0 = new THREE.Vector3(0.4, 0.25, 0).project(c0);
    const vx = new THREE.Vector3(0.4 + 0.5, 0.25, 0).project(c0), vz = new THREE.Vector3(0.4, 0.25, 0.5).project(c0);
    const jxx = ((vx.x - v0.x) * 0.5) * w, jxy = (-(vx.y - v0.y) * 0.5) * h;
    const jzx = ((vz.x - v0.x) * 0.5) * w, jzy = (-(vz.y - v0.y) * 0.5) * h;
    const curCx = (v0.x * 0.5 + 0.5) * w, curCy = (-v0.y * 0.5 + 0.5) * h;
    const wantCx = (boxL + boxR) / 2, wantCy = (boxT + boxB) / 2;
    const dx = wantCx - curCx, dy = wantCy - curCy;
    // 相机 look 移动 (dlx, dlz) 会导致书屏幕位置向反方向偏移，所以取负号
    const det = jxx * jzy - jzx * jxy;
    if (Math.abs(det) > 1e-6) {
      const dlx = (dx * jzy - jzx * dy) / det, dlz = (jxx * dy - dx * jxy) / det;
      lookOverview.set(-dlx, 0.2, -dlz);
    }
    const probe = camAt(lookOverview, OVERVIEW_DIR, aspect);
    const xs: number[] = [], ys: number[] = [];
    for (const x of [-PW - 1.0, PW + 1.05]) for (const y of [0, 0.5]) for (const z of [-2.5, 2.7]) {
      const v = new THREE.Vector3(x, y, z).project(probe);
      xs.push((v.x * 0.5 + 0.5) * w); ys.push((-v.y * 0.5 + 0.5) * h);
    }
    overviewZoom = Math.min((boxR - boxL) / (Math.max(...xs) - Math.min(...xs)), (boxB - boxT) / (Math.max(...ys) - Math.min(...ys)));

    // 放大态：完整摊开书（含左右两侧便签伸出）四边零裁剪落入首屏
    const ix: number[] = [], iy: number[] = [];
    const tcZ = new THREE.PerspectiveCamera(30, aspect, 0.1, 100);
    tcZ.position.copy(camPosZoom); tcZ.lookAt(lookZoom);
    tcZ.updateMatrixWorld(); tcZ.updateProjectionMatrix();
    for (const x of [-PW - 1.05, PW + 1.1]) for (const z of [-2.45, 3.05]) {
      const v = new THREE.Vector3(x, 0.3, z).project(tcZ);
      ix.push((v.x * 0.5 + 0.5) * w); iy.push((-v.y * 0.5 + 0.5) * h);
    }
    zoomInTarget = Math.min((w * 0.84) / (Math.max(...ix) - Math.min(...ix)), (h * 0.82) / (Math.max(...iy) - Math.min(...iy)));
    if (!zoomed) targetZoom = overviewZoom;
  }

  function zoomIn() {
    if (zoomed) return;
    computeFittedZooms();
    zoomed = true; targetZoom = zoomInTarget;
    tooltip.style.opacity = '0';
    callbacks.onZoomChange(true, CHAPTERS[currentIndex].type);
  }
  function zoomOut() {
    if (!zoomed) return;
    zoomed = false; targetZoom = overviewZoom;
    hoverRow = -1; hoverBtn = null;
    setStaticRight(rightRenderedIdx, true);
    callbacks.onZoomChange(false, CHAPTERS[currentIndex].type);
  }

  // 鼠标与射线
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerX = 0, pointerY = 0, isDown = false, downX = 0, downY = 0;
  let hoverTabIdx = -1;

  function pickAt(clientX: number, clientY: number) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([...tabProxies, leftMesh, rightMesh], false);
    return hits.length ? hits[0].object : null;
  }

  container.addEventListener('pointerdown', (e) => { isDown = true; downX = e.clientX; downY = e.clientY; }, { signal: ac.signal });
  window.addEventListener('pointermove', (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
    pointerX = inside ? ((e.clientX - rect.left) / rect.width) * 2 - 1 : 0;
    pointerY = inside ? ((e.clientY - rect.top) / rect.height) * 2 - 1 : 0;
    if (!inside || isDown) { tooltip.style.opacity = '0'; return; }
    const hit = pickAt(e.clientX, e.clientY);
    if (hit && hit.userData.kind === 'bookmark') { container.style.cursor = 'pointer'; tooltip.style.opacity = '0'; }
    else { container.style.cursor = hit && !zoomed ? 'zoom-in' : 'default'; tooltip.style.opacity = '0'; }
  }, { signal: ac.signal });

  window.addEventListener('pointerup', (e) => {
    if (!isDown || document.getElementById('detail-drawer')?.classList.contains('open')) { isDown = false; return; }
    isDown = false;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
    const rect = renderer.domElement.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;
    const hit = pickAt(e.clientX, e.clientY);
    if (hit && hit.userData.kind === 'bookmark') turnTo(hit.userData.index as number);
    else if (hit && (hit === leftMesh || hit === rightMesh)) { if (!zoomed) zoomIn(); }
    else if (!hit && zoomed) zoomOut();
  }, { signal: ac.signal });

  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (document.getElementById('detail-drawer')?.classList.contains('open') || document.getElementById('gs-modal')?.hidden === false) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); turnTo(Math.min(4, currentIndex + 1)); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); turnTo(Math.max(0, currentIndex - 1)); }
  }, { signal: ac.signal });

  function applyTheme() {
    isDark = document.documentElement.dataset.theme !== 'light';
    coverMat.color.set(isDark ? 0x1c1d21 : 0xdadce2);
    spineMat.color.set(isDark ? 0x0b0c0f : 0x24262c);
    paperEdgeMats[0].color.set(isDark ? 0xd2d0c6 : 0xefece2);
    paperEdgeMats[1].color.set(isDark ? 0xbdbbb2 : 0xe2dfd5);
    ambient.intensity = isDark ? 0.72 : 0.52;
    hemi.intensity = isDark ? 0.8 : 0.48;
    keyLight.intensity = isDark ? 2.05 : 1.35;
    rimLight.intensity = isDark ? 1.0 : 0.35;
    groundMat.opacity = isDark ? 0.42 : 0.18;
    refreshSpread(currentIndex);
    updateTabColors();
  }
  applyTheme();
  snapTabsToSettled();
  const onThemeEvent = () => applyTheme();
  window.addEventListener('echo-theme-change', onThemeEvent, { signal: ac.signal });
  const onLangEvent = () => refreshSpread(currentIndex);
  window.addEventListener('echo-lang-change', onLangEvent, { signal: ac.signal });

  function resize() {
    const w = container.clientWidth || 700, h = container.clientHeight || 500;
    renderer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    computeFittedZooms();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();
  targetZoom = overviewZoom; camera.zoom = overviewZoom;
  camera.updateProjectionMatrix();

  const tmpV = new THREE.Vector3();
  let overlayCb: ((r: OverlayFrame | null) => void) | null = null;
  let bookRx = 0, bookRz = 0;

  function computeFlipPoint(x0: number, z0: number, easedP: number, out: THREE.Vector3) {
    const u = Math.max(0, Math.min(1, x0 / PW));
    const angle = turnDir === 1 ? easedP * Math.PI : Math.PI - easedP * Math.PI;
    const H0 = 0.24, flexAmp = Math.sin(easedP * Math.PI);
    const curl = flexAmp * (0.62 * Math.sin(u * Math.PI * 0.85) + 0.2 * u);
    out.set(x0 * Math.cos(angle), H0 + x0 * Math.sin(angle) + (archY(u) - H0) + curl, z0);
  }

  function updateFlipVertices(easedP: number) {
    const pos = flipGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      computeFlipPoint(flipBasePos[i * 3], flipBasePos[i * 3 + 2], easedP, tmpV);
      pos.setXYZ(i, tmpV.x, tmpV.y, tmpV.z);
    }
    pos.needsUpdate = true; flipGeo.computeVertexNormals();
  }

  function isTabFlying(i: number): boolean {
    if (!turning) return false;
    return turnDir === 1 ? (i >= turnFromIdx && i < currentIndex) : (i >= currentIndex && i < turnFromIdx);
  }

  function updateTabs(easedP: number) {
    for (let i = 0; i < 5; i++) {
      const m = tabMeshes[i];
      if (isTabFlying(i)) {
        // 跟随翻动页外缘绕书脊翻转：锚点距书脊 = 静态书页便签中心距，保证起落点与静态位完全重合
        const anchorDist = PW + TAB_W / 2 - 0.17;
        computeFlipPoint(anchorDist, 0, easedP, tmpV);
        let z = tabStartZ[i] + (tabEndZ[i] - tabStartZ[i]) * easedP;
        // 多页连翻时便签批沿书页纵向微扇形展开，避免飞行途中重叠
        const fanRank = turnDir === 1 ? (i - turnFromIdx) - (currentIndex - turnFromIdx - 1) / 2 : (i - currentIndex) - (turnFromIdx - currentIndex - 1) / 2;
        z += fanRank * Math.sin(easedP * Math.PI) * 0.11;
        m.position.set(tmpV.x, tmpV.y, z);
        m.rotation.z = turnDir === 1 ? easedP * Math.PI : (1 - easedP) * Math.PI;
      } else {
        staticTabPose(i, currentIndex, tmpV);
        m.position.lerp(tmpV, turning ? 0.25 : 1);
        m.rotation.z = 0;
      }
      tabProxies[i].position.copy(m.position);
      tabProxies[i].rotation.z = m.rotation.z;
    }
  }

  function projectCanvasBox(x0: number, y0: number, x1: number, y1: number): Rect {
    const p = (px: number, py: number) => {
      const lx = (px / CW) * PW;
      const lz = -PD / 2 + (py / CH) * PD;
      tmpV.set(lx, archY(Math.max(0, Math.min(1, lx / PW))) + 0.006, lz).applyMatrix4(bookGroup.matrixWorld).project(camera);
      return [(tmpV.x * 0.5 + 0.5) * (container.clientWidth || 1), (-tmpV.y * 0.5 + 0.5) * (container.clientHeight || 1)];
    };
    const a = p(x0, y0), b = p(x1, y0), c = p(x0, y1), d = p(x1, y1);
    const left = Math.min(a[0], c[0]), right = Math.max(b[0], d[0]);
    const top = Math.min(a[1], b[1]), bottom = Math.max(c[1], d[1]);
    return { left, top, width: right - left, height: bottom - top };
  }

  let rafId = 0, prevT = 0;
  function animate(tNow: number) {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.033, Math.max(0.001, (tNow - (prevT || tNow - 16)) / 1000));
    prevT = tNow;

    if (turning) {
      const p = Math.min(1, (tNow - turnStart) / TURN_MS);
      const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      lastEaseP = ease;
      updateFlipVertices(ease);
      shadowSweep.position.x = turnDir === 1 ? (0.5 - ease) * 5.5 : (ease - 0.5) * 5.5;
      shadowSweepMat.opacity = Math.sin(p * Math.PI) * 0.3;
      if (p >= 1) {
        refreshSpread(currentIndex); // 同帧先切底页
        turning = false;
        turnPivot.visible = false; // 同帧隐藏翻动页
        shadowSweepMat.opacity = 0;
        snapTabsToSettled(); // 同帧吸附便签到精确终态位
      }
    }

    updateTabs(turning ? lastEaseP : 1);

    // 悬停书签微发光
    tabMats.forEach((m, i) => {
      if (i !== currentIndex) m.emissiveIntensity = (hoverTabIdx === i) ? 0.22 : 0;
      if (i !== currentIndex && hoverTabIdx === i) m.emissive.set(0xf3ff00);
    });

    const hoverAmt = zoomed ? 0 : 1;
    bookRx += ((-pointerY * 0.06 * hoverAmt) - bookRx) * 0.055;
    bookRz += ((-pointerX * 0.045 * hoverAmt) - bookRz) * 0.055;
    bookGroup.rotation.x = bookRx; bookGroup.rotation.z = bookRz;
    bookGroup.position.y = zoomed ? -0.1 : Math.sin(tNow * 0.0011) * 0.05;

    const turnProg = turning ? Math.min(1, (tNow - turnStart) / TURN_MS) : 0;
    const targetSway = turning ? Math.sin(turnProg * Math.PI) * (turnDir === 1 ? -0.035 : 0.035) : 0;
    updateRibbonPhysics(dt, targetSway);
    updateRibbonPositions();

    camPosCurrent.lerp(zoomed ? camPosZoom : camPosOverview, 0.075);
    lookCurrent.lerp(zoomed ? lookZoom : lookOverview, 0.075);
    camera.position.copy(camPosCurrent); camera.lookAt(lookCurrent);
    camera.zoom += (targetZoom - camera.zoom) * 0.08;
    camera.updateProjectionMatrix();

    const w = container.clientWidth, h = container.clientHeight;
    for (let i = 0; i < 5; i++) {
      const m = tabMeshes[i];
      const outwardLocal = m.position.x < 0 ? -0.27 : 0.25;
      tmpV.set(outwardLocal, 0.018, 0);
      m.localToWorld(tmpV); tmpV.project(camera);
      const sx = (tmpV.x * 0.5 + 0.5) * w, sy = (-tmpV.y * 0.5 + 0.5) * h;
      const btn = tabButtons[i];
      if (w < 560) {
        btn.style.left = `${Math.round(i * (w / 5) + 3)}px`;
        btn.style.top = '8px';
        btn.style.width = `${Math.round(w / 5 - 7)}px`;
        btn.classList.add('top-rail-tab');
      } else {
        btn.style.left = `${Math.round(Math.max(44, Math.min(w - 46, sx)))}px`;
        btn.style.top = `${sy}px`;
        btn.style.width = '';
        btn.classList.remove('top-rail-tab');
      }
    }

    if (overlayCb) {
      if (!zoomed) overlayCb(null);
      else {
        bookGroup.updateMatrixWorld();
        const rows: Rect[] = [];
        for (let i = 0; i < 4; i++) {
          rows.push(projectCanvasBox(74, 198 + i * 268 - 6, CW - 72, 198 + i * 268 + 268 - 36));
        }
        const mb = BTN_BOX.more, pb = BTN_BOX.prev, nb = BTN_BOX.next;
        const settled = Math.abs(camera.zoom - targetZoom) < targetZoom * 0.08 && camPosCurrent.distanceTo(camPosZoom) < 1.1;
        overlayCb({
          rows,
          moreRect: projectCanvasBox(mb.x0, mb.y0, mb.x1, mb.y1),
          prevRect: projectCanvasBox(pb.x0, pb.y0, pb.x1, pb.y1),
          nextRect: projectCanvasBox(nb.x0, nb.y0, nb.x1, nb.y1),
          settled,
        });
      }
    }

    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(animate);

  return {
    setItems(items: PlazaItem[]) { allItems = items; refreshSpread(currentIndex); },
    turnTo, zoomIn, zoomOut,
    setHoverRow(row: number) {
      const next = row >= 0 && row < 4 && !turning ? row : -1;
      if (next !== hoverRow) { hoverRow = next; setStaticRight(rightRenderedIdx, true); }
    },
    getHoverRow: () => hoverRow,
    setHoverBtn(btn: NavBtn | null) {
      const next = btn && !turning ? btn : null;
      if (next !== hoverBtn) { hoverBtn = next; setStaticRight(rightRenderedIdx, true); }
    },
    getHoverBtn: () => hoverBtn,
    isZoomed: () => zoomed,
    getIndex: () => currentIndex,
    getTabDebug: () => tabMeshes.map((m, i) => ({ i, x: m.position.x, y: m.position.y, z: m.position.z, flying: isTabFlying(i), left: m.position.x < 0, innerX: Math.abs(m.position.x) - TAB_W / 2 })),
    getTurnDebug: () => ({ turning, currentIndex, leftRenderedIdx, rightRenderedIdx, sheetVisible: turnPivot.visible, progressRaw: turning ? Math.min(1, (performance.now() - turnStart) / TURN_MS) : 1, ribbonSway }),
    onOverlayRect(cb: typeof overlayCb) { overlayCb = cb; },
    dispose() {
      ac.abort();
      cancelAnimationFrame(rafId); ro.disconnect();
      window.removeEventListener('echo-theme-change', onThemeEvent);
      window.removeEventListener('echo-lang-change', onLangEvent);
      renderer.dispose(); tabButtons.forEach((b) => b.remove());
      renderer.domElement.remove();
    },
  };
}
