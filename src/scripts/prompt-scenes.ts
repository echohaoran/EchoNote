import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ParametricGeometry } from 'three/examples/jsm/geometries/ParametricGeometry.js';
import type { PromptSceneKey } from '../data/prompt-gallery';

export interface SceneHandle {
  setWireframe: (on: boolean) => void;
  setAutoRotate: (on: boolean) => void;
  resetCamera: () => void;
  setTheme: (theme: string) => void;
  toggleShape?: () => void;
  setPaused: (paused: boolean) => void;
  renderOnce: () => void;
  dispose: () => void;
  canvas: HTMLCanvasElement;
}

const THEMES = {
  dark: { bg: 0x0b0c0f, floor: 0x121318, env: 0.85, exposure: 1.05, plinth: 0x17181d },
  light: { bg: 0xf2f3f5, floor: 0xe5e7eb, env: 1.0, exposure: 0.95, plinth: 0xe2e5ea },
};

export function createPromptScene(container: HTMLElement, key: PromptSceneKey, theme = 'dark'): SceneHandle | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    console.warn('[prompt-scenes] WebGL unavailable', err);
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 16 / 10, 0.1, 120);
  const initialPos = new THREE.Vector3();
  const targetPos = new THREE.Vector3(0, 0.6, 0);

  if (key === 'acrylic-vinyl') initialPos.set(5.4, 4.6, 7.2);
  else if (key === 'lighthouse-island') { initialPos.set(8.2, 6.2, 10.2); targetPos.set(0, 1.5, 0); }
  else if (key === 'gyroscope-core') initialPos.set(0.8, 2.4, 9.4);
  else if (key === 'magnetic-ferrofluid') { initialPos.set(5.8, 5.2, 7.6); targetPos.set(0, 0.35, 0); }
  else if (key === 'origami-lotus') { initialPos.set(0.4, 4.3, 6.9); targetPos.set(0, 1.0, 0); }
  else { initialPos.set(0, 1.5, 8.8); targetPos.set(0, 0.0, 0); }
  camera.position.copy(initialPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 3.2;
  controls.maxDistance = 22;
  controls.maxPolarAngle = Math.PI * 0.72;
  controls.target.copy(targetPos);
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.85;
  controls.update();

  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  container.replaceChildren(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  roomEnv.dispose();
  pmrem.dispose();

  const ambient = new THREE.HemisphereLight(0xdce8ff, 0x3a2b1f, 0.9);
  scene.add(ambient);
  const keyLight = new THREE.DirectionalLight(0xfff4de, 2.6);
  keyLight.position.set(5, 9, 6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 30;
  keyLight.shadow.camera.left = -7;
  keyLight.shadow.camera.right = 7;
  keyLight.shadow.camera.top = 7;
  keyLight.shadow.camera.bottom = -7;
  keyLight.shadow.bias = -0.0004;
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x88b8ff, 1.2);
  rimLight.position.set(-6, 4, -5);
  scene.add(rimLight);

  const updatables: ((t: number, dt: number) => void)[] = [];
  let shapeToggle: (() => void) | undefined;
  let mobiusWireOverlay: THREE.Mesh | null = null;

  if (key === 'acrylic-vinyl') {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(30, 64),
      new THREE.MeshStandardMaterial({ color: THEMES.dark.floor, roughness: 0.42, metalness: 0.25 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.62;
    floor.receiveShadow = true;
    floor.name = 'floor';
    scene.add(floor);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.65, 2.85, 0.82, 96, 1),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff, transmission: 0.9, thickness: 1.6, roughness: 0.16,
        ior: 1.49, transparent: true, clearcoat: 1, clearcoatRoughness: 0.08,
        attenuationColor: new THREE.Color(0xffdca8), attenuationDistance: 4,
      }),
    );
    plinth.position.y = -0.2;
    scene.add(plinth);

    const innerGlowRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.42, 0.045, 16, 96),
      new THREE.MeshBasicMaterial({ color: 0xffb02e }),
    );
    innerGlowRing.rotation.x = Math.PI / 2;
    innerGlowRing.position.y = -0.46;
    scene.add(innerGlowRing);

    const underLight = new THREE.PointLight(0xff9f1c, 10, 7, 2);
    underLight.position.set(0, -0.45, 0);
    scene.add(underLight);

    const c = document.createElement('canvas');
    c.width = 1024; c.height = 1024;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let r = 205; r < 495; r += 3) {
      ctx.beginPath();
      ctx.arc(512, 512, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 21 < 3 ? 'rgba(120,125,140,0.35)' : 'rgba(65,68,80,0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(512, 512, 172, 0, Math.PI * 2); ctx.fillStyle = '#facc15'; ctx.fill();
    ctx.fillStyle = '#0b0b0d';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ECHOHOME', 512, 460);
    ctx.font = '22px monospace';
    ctx.fillText('ACRYLIC SOUND · 33⅓', 512, 585);
    ctx.beginPath(); ctx.arc(512, 512, 20, 0, Math.PI * 2); ctx.fillStyle = '#0b0b0d'; ctx.fill();
    const labelTex = new THREE.CanvasTexture(c);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    labelTex.anisotropy = 8;

    const platterGroup = new THREE.Group();
    platterGroup.position.y = 0.24;
    scene.add(platterGroup);

    const platter = new THREE.Mesh(
      new THREE.CylinderGeometry(2.26, 2.26, 0.08, 96),
      new THREE.MeshStandardMaterial({ color: 0x25262c, metalness: 0.85, roughness: 0.28 }),
    );
    platterGroup.add(platter);

    const vinylTop = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, map: labelTex, roughness: 0.22, metalness: 0.18,
      iridescence: 1.0, iridescenceIOR: 1.45, iridescenceThicknessRange: [150, 420],
      clearcoat: 0.7, clearcoatRoughness: 0.12,
    });
    const vinylSide = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.35 });
    const vinyl = new THREE.Mesh(new THREE.CylinderGeometry(2.18, 2.18, 0.04, 128), [vinylSide, vinylTop, vinylSide]);
    vinyl.position.y = 0.06;
    vinyl.castShadow = true;
    platterGroup.add(vinyl);

    const spindle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.26, 32),
      new THREE.MeshStandardMaterial({ color: 0xd8b36a, metalness: 1, roughness: 0.2 }),
    );
    spindle.position.y = 0.12;
    platterGroup.add(spindle);

    const armPivot = new THREE.Group();
    armPivot.position.set(2.25, 0.52, -1.55);
    scene.add(armPivot);
    const armBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.34, 0.32, 40),
      new THREE.MeshStandardMaterial({ color: 0xc59b4d, metalness: 0.95, roughness: 0.22 }),
    );
    armBase.position.y = -0.14;
    armPivot.add(armBase);
    const armRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 2.9, 24),
      new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 1, roughness: 0.18 }),
    );
    armRod.position.set(-0.85, 0.05, 0.95);
    armRod.rotation.set(Math.PI / 2.1, 0, Math.PI / 4.2);
    armPivot.add(armRod);
    const headshell = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, 0.46),
      new THREE.MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.9, roughness: 0.26 }),
    );
    headshell.position.set(-1.85, -0.02, 2.05);
    headshell.rotation.y = -0.55;
    armPivot.add(headshell);

    for (const [x, z] of [[-1.75, 1.75], [-2.05, 1.25], [1.9, 1.85]]) {
      const knob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.15, 0.16, 32),
        new THREE.MeshStandardMaterial({ color: 0xc9a056, metalness: 0.95, roughness: 0.24 }),
      );
      knob.position.set(x, 0.26, z);
      scene.add(knob);
    }

    updatables.push((t, dt) => {
      platterGroup.rotation.y -= dt * 1.45;
      armPivot.rotation.y = Math.sin(t * 0.25) * 0.02;
    });
  } else if (key === 'lighthouse-island') {
    const islandRoot = new THREE.Group();
    scene.add(islandRoot);

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x5a6068, roughness: 0.92, flatShading: true });
    const rockDark = new THREE.MeshStandardMaterial({ color: 0x3d424a, roughness: 0.95, flatShading: true });
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x9c5c3b, roughness: 0.9, flatShading: true });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x5d9c59, roughness: 0.85, flatShading: true });

    const lowerRock = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.3, 9, 2), rockDark);
    lowerRock.rotation.x = Math.PI;
    lowerRock.position.y = -1.75;
    lowerRock.castShadow = true;
    islandRoot.add(lowerRock);

    const midRock = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 2.75, 0.9, 10), rockMat);
    midRock.position.y = 0.05;
    midRock.castShadow = true;
    islandRoot.add(midRock);

    const soil = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.25, 0.36, 10), soilMat);
    soil.position.y = 0.62;
    islandRoot.add(soil);

    const grass = new THREE.Mesh(new THREE.CylinderGeometry(3.36, 3.32, 0.22, 10), grassMat);
    grass.position.y = 0.9;
    grass.receiveShadow = true;
    islandRoot.add(grass);

    const tower = new THREE.Group();
    tower.position.set(0.25, 1.0, -0.2);
    islandRoot.add(tower);
    const redMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.65, flatShading: true });
    const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xf8f5ec, roughness: 0.7, flatShading: true });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x242830, metalness: 0.6, roughness: 0.4 });
    for (let i = 0; i < 6; i++) {
      const rBot = 0.92 - i * 0.075;
      const rTop = 0.92 - (i + 1) * 0.075;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 0.5, 16), i % 2 === 0 ? ivoryMat : redMat);
      seg.position.y = 0.25 + i * 0.5;
      seg.castShadow = true;
      tower.add(seg);
    }
    const balcony = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.12, 20), metalMat);
    balcony.position.y = 3.06;
    tower.add(balcony);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.025, 8, 32), metalMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 3.3;
    tower.add(rail);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.72, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xfff5d6, transparent: true, opacity: 0.32, transmission: 0.6, roughness: 0.05 }),
    );
    glass.position.y = 3.48;
    tower.add(glass);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff0a6 }),
    );
    lamp.position.y = 3.48;
    tower.add(lamp);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.62, 16), metalMat);
    roof.position.y = 4.14;
    tower.add(roof);

    const beamPivot = new THREE.Group();
    beamPivot.position.set(0, 3.48, 0);
    tower.add(beamPivot);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe89a, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide,
    });
    for (const dir of [1, -1]) {
      const beam = new THREE.Mesh(new THREE.ConeGeometry(1.45, 7.5, 24, 1, true), beamMat);
      beam.rotation.z = dir * (Math.PI / 2);
      beam.position.x = dir * 3.75;
      beamPivot.add(beam);
    }
    const lampLight = new THREE.PointLight(0xffe08a, 8, 8, 2);
    lampLight.position.set(0, 3.48, 0);
    tower.add(lampLight);

    const pineGreen = new THREE.MeshStandardMaterial({ color: 0x2f6b45, roughness: 0.85, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e4830, roughness: 0.9, flatShading: true });
    const pineSpots: [number, number, number][] = [
      [-1.7, 0.3, 0.9], [-2.1, -0.8, 1.1], [-1.1, 1.6, 0.85], [1.6, -1.6, 1.0],
      [2.2, 0.2, 0.78], [-0.4, -2.1, 1.05], [1.8, 1.55, 0.7], [-2.4, 0.9, 0.68],
    ];
    for (const [x, z, s] of pineSpots) {
      const tree = new THREE.Group();
      tree.position.set(x, 1.0, z);
      tree.scale.setScalar(s);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.5, 7), trunkMat);
      trunk.position.y = 0.25;
      tree.add(trunk);
      for (let j = 0; j < 3; j++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.52 - j * 0.12, 0.72, 7), pineGreen);
        cone.position.y = 0.55 + j * 0.36;
        cone.castShadow = true;
        tree.add(cone);
      }
      islandRoot.add(tree);
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.4;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + (i % 3) * 0.08, 0), rockMat);
      rock.position.set(Math.cos(a) * 2.85, 1.06, Math.sin(a) * 2.85);
      rock.rotation.set(i, i * 0.7, 0);
      islandRoot.add(rock);
    }

    const clouds: { g: THREE.Group; r: number; a: number; speed: number; y: number }[] = [];
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
    for (let i = 0; i < 5; i++) {
      const cg = new THREE.Group();
      for (let b = 0; b < 4; b++) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38 - b * 0.04, 0), cloudMat);
        puff.position.set((b - 1.5) * 0.32, Math.sin(b * 1.7) * 0.08, (b % 2) * 0.12);
        cg.add(puff);
      }
      const angle = (i / 5) * Math.PI * 2 + 0.5;
      const radius = 5.0 + (i % 2) * 1.2;
      cg.position.set(Math.cos(angle) * radius, 1.6 + i * 0.42, Math.sin(angle) * radius);
      scene.add(cg);
      clouds.push({ g: cg, r: radius, a: angle, speed: 0.06 + i * 0.012, y: cg.position.y });
    }
    const orbiters: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), rockDark);
      scene.add(pebble);
      orbiters.push(pebble);
    }
    updatables.push((t) => {
      beamPivot.rotation.y = t * 0.85;
      lampLight.intensity = 7 + Math.sin(t * 4) * 1.5;
      islandRoot.position.y = Math.sin(t * 0.9) * 0.12;
      clouds.forEach((c, idx) => {
        const a = c.a + t * c.speed;
        c.g.position.set(Math.cos(a) * c.r, c.y + Math.sin(t * 0.8 + idx * 1.6) * 0.18, Math.sin(a) * c.r);
      });
      orbiters.forEach((p, idx) => {
        const a = t * 0.18 + idx * ((Math.PI * 2) / 5);
        p.position.set(Math.cos(a) * (3.4 + idx * 0.2), -1.9 + Math.sin(t + idx) * 0.2, Math.sin(a) * (3.4 + idx * 0.2));
        p.rotation.x = t * 0.3 + idx;
      });
    });
  } else if (key === 'gyroscope-core') {
    const spaceBg = new THREE.Mesh(
      new THREE.SphereGeometry(55, 32, 16),
      new THREE.MeshBasicMaterial({ color: 0x06080f, side: THREE.BackSide }),
    );
    spaceBg.name = 'space-bg';
    scene.add(spaceBg);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.92, roughness: 0.24 });
    const rings: { pivot: THREE.Group; axis: string; speed: number }[] = [];
    const configs: [number, number, number, THREE.Euler, string, number][] = [
      [2.0, 0.055, 128, new THREE.Euler(Math.PI / 2, 0, 0), 'x', 0.72],
      [2.55, 0.058, 128, new THREE.Euler(0, 0, Math.PI / 3), 'y', -0.52],
      [3.1, 0.062, 128, new THREE.Euler(Math.PI / 4, Math.PI / 5, 0), 'z', 0.38],
    ];
    configs.forEach(([radius, tube, seg, euler, axis, speed], idx) => {
      const holder = new THREE.Group();
      holder.rotation.copy(euler);
      const pivot = new THREE.Group();
      holder.add(pivot);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 24, seg), brassMat);
      pivot.add(ring);
      const count = 12 + idx * 6;
      const nodeGeo = new THREE.OctahedronGeometry(tube * 2.2, 0);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const node = new THREE.Mesh(nodeGeo, brassMat);
        node.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
        pivot.add(node);
      }
      scene.add(holder);
      rings.push({ pivot, axis, speed });
    });

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffb703, emissive: 0xf59e0b, emissiveIntensity: 2.2, metalness: 0.15, roughness: 0.25, flatShading: true,
    });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.86, 0), coreMat);
    scene.add(core);
    const innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
    core.add(innerCore);
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(1.42, 32, 24),
      new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    core.add(glow);
    const coreLight = new THREE.PointLight(0xfbbf24, 22, 18, 2);
    core.add(coreLight);

    const starCount = 1200;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 12 + Math.random() * 22;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
      const warm = Math.random();
      colors[i * 3] = 1.0;
      colors[i * 3 + 1] = 0.75 + warm * 0.25;
      colors[i * 3 + 2] = 0.5 + warm * 0.5;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, sizeAttenuation: true, transparent: true, opacity: 0.9 }));
    scene.add(stars);

    updatables.push((t, dt) => {
      rings.forEach((r) => {
        if (r.axis === 'x') r.pivot.rotation.x += dt * r.speed;
        else if (r.axis === 'y') r.pivot.rotation.y += dt * r.speed;
        else r.pivot.rotation.z += dt * r.speed;
      });
      core.rotation.y = t * 0.45;
      core.rotation.x = Math.sin(t * 0.6) * 0.35;
      coreMat.emissiveIntensity = 2.0 + Math.sin(t * 2.4) * 0.35;
      stars.rotation.y = t * 0.025;
    });
  } else if (key === 'magnetic-ferrofluid') {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(30, 64),
      new THREE.MeshStandardMaterial({ color: THEMES.dark.floor, roughness: 0.32, metalness: 0.35 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.62;
    floor.receiveShadow = true;
    floor.name = 'floor';
    scene.add(floor);

    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(4.35, 4.05, 0.42, 96, 1),
      new THREE.MeshStandardMaterial({ color: 0x1c202b, metalness: 0.85, roughness: 0.26 }),
    );
    basin.position.y = -0.41;
    basin.receiveShadow = true;
    scene.add(basin);

    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.32, 0.045, 16, 128),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 1.1, metalness: 0.6, roughness: 0.25 }),
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = -0.2;
    scene.add(rimRing);

    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(4.22, 96),
      new THREE.MeshPhysicalMaterial({ color: 0x08090d, metalness: 0.92, roughness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.05 }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = -0.19;
    pool.receiveShadow = true;
    scene.add(pool);

    const spikeGeo = new THREE.ConeGeometry(0.068, 1.0, 6, 1);
    spikeGeo.translate(0, 0.5, 0);
    const spikeMat = new THREE.MeshPhysicalMaterial({
      color: 0x232834, metalness: 1.0, roughness: 0.14,
      clearcoat: 1.0, clearcoatRoughness: 0.06, iridescence: 0.65, iridescenceIOR: 1.38,
    });
    const GRID = 37;
    const offsets: Array<{ x: number; z: number; edge: number }> = [];
    const half = (GRID - 1) / 2;
    for (let i = 0; i < GRID; i++) {
      for (let j = 0; j < GRID; j++) {
        const x = (i - half) * 0.112;
        const z = (j - half) * 0.112;
        const r = Math.hypot(x, z);
        if (r <= 4.05) offsets.push({ x, z, edge: Math.min(1, (4.05 - r) / 0.55) });
      }
    }
    const spikes = new THREE.InstancedMesh(spikeGeo, spikeMat, offsets.length);
    spikes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    spikes.castShadow = false;
    spikes.receiveShadow = true;
    spikes.frustumCulled = false;
    scene.add(spikes);

    const magnetCyan = new THREE.PointLight(0x22d3ee, 18, 14, 2);
    magnetCyan.position.set(2.5, 2.6, 2.0);
    scene.add(magnetCyan);
    const magnetMagenta = new THREE.PointLight(0xe879f9, 16, 14, 2);
    magnetMagenta.position.set(-2.6, 2.4, -1.8);
    scene.add(magnetMagenta);
    const magnetMarkers: THREE.Mesh[] = [];
    const markerGeo = new THREE.OctahedronGeometry(0.11, 0);
    const markerMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
    for (let i = 0; i < 3; i++) {
      const mk = new THREE.Mesh(markerGeo, i === 1 ? new THREE.MeshBasicMaterial({ color: 0xe879f9 }) : markerMat);
      scene.add(mk);
      magnetMarkers.push(mk);
    }

    const dummy = new THREE.Object3D();
    let ferroMode: 'orbital' | 'standing' = 'orbital';
    shapeToggle = () => {
      ferroMode = ferroMode === 'orbital' ? 'standing' : 'orbital';
    };
    updatables.push((t) => {
      const magnets: Array<[number, number]> = [];
      for (let m = 0; m < 3; m++) {
        const a = t * (0.55 + m * 0.17) + m * 2.09;
        const rad = ferroMode === 'orbital' ? 1.35 + 0.35 * Math.sin(t * 0.7 + m) : 1.1 + 0.9 * Math.sin(t * 1.1 + m * 1.3);
        const mx = Math.cos(a) * rad;
        const mz = Math.sin(a) * rad;
        magnets.push([mx, mz]);
        magnetMarkers[m].position.set(mx, 2.1 + Math.sin(t * 2 + m) * 0.18, mz);
        magnetMarkers[m].rotation.y = t * 1.8;
      }
      magnetCyan.position.set(magnets[0][0], 2.6, magnets[0][1]);
      magnetMagenta.position.set(magnets[1][0], 2.4, magnets[1][1]);
      for (let k = 0; k < offsets.length; k++) {
        const { x, z, edge } = offsets[k];
        let field = 0;
        for (let m = 0; m < 3; m++) {
          const dx = x - magnets[m][0];
          const dz = z - magnets[m][1];
          const d2 = dx * dx + dz * dz;
          field += Math.exp(-d2 * 2.4) * 0.95;
        }
        const r = Math.hypot(x, z);
        const wave = Math.sin(r * 5.2 - t * 4.0) * 0.5 + 0.5;
        const interference = ferroMode === 'standing'
          ? (Math.cos(x * 3.4 + t * 1.8) * Math.cos(z * 3.4 - t * 1.4)) * 0.5 + 0.5
          : wave * 0.45 + field * 0.85;
        const h = Math.max(0.08, (0.16 + interference * 1.15 + field * 0.65) * edge);
        dummy.position.set(x, -0.19, z);
        dummy.rotation.set(
          Math.sin(z * 2.1 + t * 1.6) * 0.12 * interference,
          (k % 6) * 0.5,
          Math.cos(x * 2.1 + t * 1.5) * 0.12 * interference,
        );
        dummy.scale.set(0.85 + interference * 0.25, h, 0.85 + interference * 0.25);
        dummy.updateMatrix();
        spikes.setMatrixAt(k, dummy.matrix);
      }
      spikes.instanceMatrix.needsUpdate = true;
    });
  } else if (key === 'origami-lotus') {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(30, 64),
      new THREE.MeshStandardMaterial({ color: THEMES.dark.floor, roughness: 0.38, metalness: 0.2 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.62;
    floor.receiveShadow = true;
    floor.name = 'floor';
    scene.add(floor);

    const pond = new THREE.Mesh(
      new THREE.CylinderGeometry(3.3, 3.4, 0.12, 96),
      new THREE.MeshPhysicalMaterial({ color: 0x0e1b26, metalness: 0.55, roughness: 0.12, clearcoat: 1 }),
    );
    pond.position.y = -0.56;
    pond.receiveShadow = true;
    scene.add(pond);
    const rippleMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.28 });
    for (const rr of [1.9, 2.5, 3.08]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.012, 8, 96), rippleMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.495;
      scene.add(ring);
    }

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.13, 0.75, 16),
      new THREE.MeshStandardMaterial({ color: 0x3f6b5a, roughness: 0.5, metalness: 0.15 }),
    );
    stem.position.y = -0.12;
    scene.add(stem);

    const makePetalGeometry = (w: number, h: number, fold: number): THREE.BufferGeometry => {
      const B: [number, number, number] = [0, 0, 0];
      const L: [number, number, number] = [-w, h * 0.46, 0];
      const R: [number, number, number] = [w, h * 0.46, 0];
      const C: [number, number, number] = [0, h * 0.45, fold];
      const T: [number, number, number] = [0, h, h * 0.07];
      const tris = [
        [B, C, L, 0.9],
        [B, R, C, 1.0],
        [L, C, T, 1.0],
        [C, R, T, 1.08],
      ] as const;
      const pos: number[] = [];
      const col: number[] = [];
      for (const [a, b, c, shade] of tris) {
        for (const p of [a, b, c]) {
          pos.push(p[0], p[1], p[2]);
          col.push(shade, shade, shade);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.computeVertexNormals();
      return geo;
    };

    const lotus = new THREE.Group();
    lotus.position.y = 0.26;
    scene.add(lotus);
    const calyx = new THREE.Mesh(
      new THREE.ConeGeometry(0.48, 0.55, 12),
      new THREE.MeshStandardMaterial({ color: 0x2f6b58, roughness: 0.45, metalness: 0.2, flatShading: true }),
    );
    calyx.rotation.x = Math.PI;
    calyx.position.y = -0.24;
    lotus.add(calyx);

    interface PetalItem { hinge: THREE.Group; openAngle: number; closedAngle: number; phase: number; tier: number; mesh: THREE.Mesh; }
    const petals: PetalItem[] = [];
    const tierSpecs = [
      { count: 8, w: 0.72, h: 2.15, fold: 0.22, radius: 0.3, open: 1.42, closed: 0.22, color: 0xe11d48, offset: 0 },
      { count: 8, w: 0.6, h: 1.85, fold: 0.2, radius: 0.2, open: 1.05, closed: 0.18, color: 0xf43f5e, offset: Math.PI / 8 },
      { count: 6, w: 0.44, h: 1.45, fold: 0.16, radius: 0.11, open: 0.68, closed: 0.12, color: 0xfb7185, offset: Math.PI / 6 },
    ];
    tierSpecs.forEach((spec, tier) => {
      const mat = new THREE.MeshStandardMaterial({
        color: spec.color, vertexColors: true, side: THREE.DoubleSide,
        roughness: 0.34, metalness: 0.14, flatShading: true,
      });
      const geo = makePetalGeometry(spec.w, spec.h, spec.fold);
      for (let i = 0; i < spec.count; i++) {
        const azimuth = spec.offset + (i / spec.count) * Math.PI * 2;
        const holder = new THREE.Group();
        holder.position.set(0, tier * 0.04, 0);
        holder.rotation.y = azimuth;
        const hinge = new THREE.Group();
        hinge.position.z = spec.radius;
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        hinge.add(mesh);
        holder.add(hinge);
        lotus.add(holder);
        petals.push({ hinge, openAngle: spec.open, closedAngle: spec.closed, phase: i * 0.13, tier, mesh });
      }
    });

    const stamenGroup = new THREE.Group();
    lotus.add(stamenGroup);
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.45, metalness: 0.8, roughness: 0.25 });
    const pod = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), goldMat);
    pod.position.y = 0.32;
    stamenGroup.add(pod);
    const filamentGeo = new THREE.CylinderGeometry(0.016, 0.022, 0.5, 6);
    const tipGeo = new THREE.SphereGeometry(0.05, 10, 8);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const fil = new THREE.Mesh(filamentGeo, goldMat);
      fil.position.set(Math.cos(a) * 0.34, 0.34, Math.sin(a) * 0.34);
      fil.rotation.z = -Math.cos(a) * 0.35;
      fil.rotation.x = Math.sin(a) * 0.35;
      const tip = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: 0xffe8a3 }));
      tip.position.set(Math.cos(a) * 0.44, 0.58, Math.sin(a) * 0.44);
      stamenGroup.add(fil, tip);
    }
    const heartLight = new THREE.PointLight(0xffb347, 9, 8, 2);
    heartLight.position.set(0, 0.95, 0);
    lotus.add(heartLight);
    const lotusRim = new THREE.PointLight(0x38bdf8, 11, 16, 2);
    lotusRim.position.set(-4.5, 2.2, -3.5);
    scene.add(lotusRim);

    let lotusMode: 'breathing' | 'bloomed' = 'breathing';
    shapeToggle = () => {
      lotusMode = lotusMode === 'breathing' ? 'bloomed' : 'breathing';
    };
    updatables.push((t, dt) => {
      lotus.rotation.y += dt * 0.12;
      for (const p of petals) {
        const wave = 0.5 + 0.5 * Math.sin(t * 0.85 - p.tier * 0.95 + p.phase * 0.35);
        const k = lotusMode === 'bloomed' ? 1 : 0.14 + 0.86 * wave;
        const angle = THREE.MathUtils.lerp(p.closedAngle, p.openAngle, k);
        p.hinge.rotation.x = angle;
      }
      const budLift = lotusMode === 'bloomed' ? 0.06 : Math.sin(t * 0.85) * 0.08;
      stamenGroup.position.y = budLift;
      stamenGroup.scale.setScalar(0.86 + (lotusMode === 'bloomed' ? 0.14 : 0.14 * (0.5 + 0.5 * Math.sin(t * 0.85))));
    });
  } else {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(30, 64),
      new THREE.MeshStandardMaterial({ color: THEMES.dark.floor, roughness: 0.35, metalness: 0.3 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.75;
    floor.receiveShadow = true;
    floor.name = 'floor';
    scene.add(floor);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 2.45, 0.28, 64),
      new THREE.MeshStandardMaterial({ color: THEMES.dark.plinth, roughness: 0.32, metalness: 0.55 }),
    );
    plinth.position.y = -1.6;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const mobiusGeo = new ParametricGeometry((u, v, target) => {
      const U = u * Math.PI * 2;
      const V = (v - 0.5) * 0.9;
      const R = 1.65;
      target.set((R + V * Math.cos(U / 2)) * Math.cos(U), V * Math.sin(U / 2), (R + V * Math.cos(U / 2)) * Math.sin(U));
    }, 200, 24);
    const knotGeo = new THREE.TorusKnotGeometry(1.32, 0.36, 260, 48, 2, 3);

    const solidMat = new THREE.MeshStandardMaterial({
      color: 0xd8dde6, metalness: 1.0, roughness: 0.16, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true, transparent: true, opacity: 0.45 });

    const sculptureGroup = new THREE.Group();
    scene.add(sculptureGroup);
    let currentKind: 'mobius' | 'knot' = 'mobius';
    const solidMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(mobiusGeo, solidMat);
    const wireMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(mobiusGeo, wireMat);
    mobiusWireOverlay = wireMesh;
    wireMesh.visible = false;
    sculptureGroup.add(solidMesh, wireMesh);

    const accentLight = new THREE.PointLight(0xfacc15, 8, 16, 2);
    accentLight.position.set(-4, 2.5, 3);
    scene.add(accentLight);
    const cyanRim = new THREE.PointLight(0x67e8f9, 12, 18, 2);
    cyanRim.position.set(4.5, 3.5, -4);
    scene.add(cyanRim);

    shapeToggle = () => {
      currentKind = currentKind === 'mobius' ? 'knot' : 'mobius';
      const nextGeo = currentKind === 'mobius' ? mobiusGeo : knotGeo;
      solidMesh.geometry = nextGeo;
      wireMesh.geometry = nextGeo;
      wireMesh.visible = wireMat.opacity > 0 && showWireframe;
      sculptureGroup.rotation.set(0, 0, 0);
    };
    updatables.push((t) => {
      sculptureGroup.position.y = 0.35 + Math.sin(t * 1.1) * 0.14;
      sculptureGroup.rotation.x = Math.sin(t * 0.35) * 0.35 + (currentKind === 'mobius' ? 0.55 : 0);
      sculptureGroup.rotation.z = currentKind === 'mobius' ? 0.25 : 0;
    });
  }

  let showWireframe = false;
  let paused = false;
  let lastTime = performance.now();
  let elapsed = 0;
  let raf = 0;

  const applyTheme = (th: string) => {
    const pal = THEMES[th === 'light' ? 'light' : 'dark'];
    scene.background = new THREE.Color(pal.bg);
    scene.fog = key === 'gyroscope-core' ? null : new THREE.Fog(pal.bg, 12, 32);
    scene.environmentIntensity = pal.env;
    renderer.toneMappingExposure = pal.exposure;
    const fl = scene.getObjectByName('floor') as THREE.Mesh | undefined;
    if (fl && fl.material instanceof THREE.MeshStandardMaterial) fl.material.color.setHex(pal.floor);
    const sb = scene.getObjectByName('space-bg') as THREE.Mesh | undefined;
    if (sb && sb.material instanceof THREE.MeshBasicMaterial) {
      sb.material.color.setHex(pal.bg);
      sb.visible = true;
    }
  };
  applyTheme(theme);

  const resize = () => {
    const w = Math.max(container.clientWidth, 10);
    const h = Math.max(container.clientHeight, 10);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  let lastRender = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (paused || !container.isConnected || document.visibilityState === 'hidden') { lastTime = now; return; }
    if (now - lastRender < 30) return;
    lastRender = now;
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    elapsed += dt;
    for (const fn of updatables) fn(elapsed, dt);
    controls.update();
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(tick);

  const dispose = () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    controls.dispose();
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) geos.add(mesh.geometry);
      if (mesh.material) {
        const arr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        arr.forEach((m) => mats.add(m));
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => {
      const mat = m as THREE.MeshStandardMaterial;
      if (mat.map) mat.map.dispose();
      m.dispose();
    });
    envRT.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };

  return {
    canvas: renderer.domElement,
    setWireframe(on: boolean) {
      showWireframe = on;
      if (key === 'mobius-knot') {
        if (mobiusWireOverlay) mobiusWireOverlay.visible = on;
        return;
      }
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || obj.name === 'floor' || obj.name === 'space-bg') return;
        if (mesh.material instanceof THREE.MeshBasicMaterial && key === 'acrylic-vinyl') return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => { if ('wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = on; });
      });
    },
    setAutoRotate(on: boolean) { controls.autoRotate = on; },
    resetCamera() {
      camera.position.copy(initialPos);
      controls.target.copy(targetPos);
      controls.update();
    },
    setTheme: applyTheme,
    toggleShape: shapeToggle,
    setPaused(p: boolean) { paused = p; },
    renderOnce() {
      elapsed += 0.016;
      for (const fn of updatables) fn(elapsed, 0.016);
      controls.update();
      renderer.render(scene, camera);
    },
    dispose,
  };
}
