import type { PlazaItem } from './seed-items';

export type PromptMediaKind = 'image' | 'video' | '3d';
export type PromptSceneKey = 'acrylic-vinyl' | 'lighthouse-island' | 'gyroscope-core' | 'mobius-knot' | 'magnetic-ferrofluid' | 'origami-lotus';

export interface PromptGalleryItem {
  id: string;
  slug: string;
  code: string;
  type: 'prompt';
  kind: PromptMediaKind;
  group: string;
  title: string;
  title_en: string;
  summary: string;
  summary_en: string;
  promptZh: string;
  promptEn: string;
  tags: string[];
  tagsEn: string[];
  model: string;
  aspect: string;
  params: string[];
  scenario: string;
  scenario_en: string;
  tipsZh: string;
  tipsEn: string;
  media: string;
  poster?: string;
  videoDuration?: string;
  sceneKey?: PromptSceneKey;
  featured?: boolean;
}

const IMG_01_PROMPT_EN = 'Macro commercial product photography of a custom transparent frosted acrylic mechanical keyboard on a matte obsidian black desk, warm amber and subtle gold underglow refracting through beveled glass-like edges, brushed brass rotary knob, crisp minimal geometric keycap legends, soft overhead editorial studio lighting, shallow depth of field, ultra-clean industrial design aesthetic, no watermarks, no UI overlays, 16:9 aspect ratio';
const IMG_02_PROMPT_EN = 'Minimalist Swiss international style editorial poster illustration about AI architecture, crisp matte charcoal black background (#111111), bold ivory paper geometric blocks, precision thin grid lines, one vibrant acid yellow (#facc15) accent circle and diagonal bridge connecting modular cubes, clean screenprint grain texture, museum-quality graphic design composition, no readable text or letters, no watermark';
const IMG_03_PROMPT_EN = 'Cinematic 35mm film street photography of a quiet rainy Tokyo alleyway corner store at midnight, wet asphalt reflecting warm golden amber tungsten light and faint cyan signage, subtle atmospheric mist, natural film grain, moody high-contrast shadows, authentic Kodachrome aesthetic, no readable brands, no people looking at camera, ultra sharp composition';
const IMG_04_PROMPT_EN = 'Charming isometric 3D diorama of a tiny floating eco-island cut out like an architectural model, layered terracotta soil and basalt rock cross-section, miniature pine trees, clear turquoise pond with tiny waterfall cascading off the edge, warm sunlit brass observatory dome on top, soft studio daylight against clean warm slate-charcoal background, matte clay and tactile architectural render style, sharp detail, no text';
const VID_01_PROMPT_EN = 'Macro studio shot of a crystal-clear optical glass cube resting on a matte black slate surface, delicate golden luminous particles and liquid amber ribbons slowly swirling inside the cube, smooth slow 180-degree orbital camera movement around the cube, crisp caustics and soft reflections on the black floor, minimalist luxury commercial lighting, serene slow motion, no text, no watermark';
const VID_02_PROMPT_EN = 'Aerial drone slow push-in shot gliding smoothly above a tranquil sea of morning clouds wrapping around jagged alpine mountain peaks, warm golden sunrise rays breaking across the mist, subtle drifting cloud layers, cinematic calm pacing, high dynamic range natural lighting, no text, no watermark';

const SCENE_01_EN = `Write a complete, self-contained single-file HTML page using Three.js (via ES module import map, version 0.170+) that renders a "Frosted Acrylic Vinyl Stage" (EchoHome style) with OrbitControls. Requirements:
1. Acrylic base: a thick beveled rounded-edge cylinder/box plinth made of frosted clear acrylic using MeshPhysicalMaterial({ transmission: 0.88, thickness: 1.4, roughness: 0.18, ior: 1.49, transparent: true }) with warm amber PointLight underglow (#ff9f1c) beneath it so light refracts through the edges.
2. Vinyl record: a spinning black vinyl disc on top of the plinth using a procedural CanvasTexture for concentric micro-grooves, with MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: 0.24, metalness: 0.2, iridescence: 1.0, iridescenceIOR: 1.45 }) to create a rainbow sheen, plus a circular acid-yellow center label (#facc15) with a small spindle hub.
3. Tonearm & details: a metallic brass/silver tonearm pivoted from the corner with a headshell hovering above the record surface, plus a minimal circular dust-ring and three small control knobs.
4. Studio lighting & environment: use RoomEnvironment with PMREMGenerator for crisp glass reflections, soft key directional light with shadows, cool rim light, and a dark charcoal (#0b0b0d) studio background that switches to warm light gray (#f2f3f5) via a light/dark toggle button.
5. Interaction & UI: OrbitControls with enableDamping, autoRotate (slow), and camera limits; a minimal glassmorphism control bar with buttons for Auto-rotate, Wireframe (toggle material.wireframe on all solid meshes), and Reset Camera. Handle window resize cleanly and dispose geometries/materials on pagehide. No external model or texture URLs — everything procedural.`;

const SCENE_01_ZH = `请写一个可直接保存运行的单文件 HTML，使用 Three.js（ES Module import map，0.170+ 版本）和 OrbitControls 实现「磨砂亚克力唱片舞台」（致敬 EchoHome 的透明声学舞台）。要求如下：
1. 亚克力底座：厚实圆角倒角圆柱/方块底座，使用 MeshPhysicalMaterial({ transmission: 0.88, thickness: 1.4, roughness: 0.18, ior: 1.49, transparent: true }) 呈现磨砂玻璃质感；底座下方布置暖琥珀色 PointLight（#ff9f1c）向上补光，让光在亚克力倒角边缘折射。
2. 黑胶唱片：底座上放一张缓慢自转的黑胶唱片，用 CanvasTexture 程序化生成同心圆细沟槽纹理；材质使用 MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: 0.24, metalness: 0.2, iridescence: 1.0, iridescenceIOR: 1.45 }) 营造彩虹薄膜光泽；中心贴酸性荧光黄圆标（#facc15）和金属主轴。
3. 唱臂与细节：右后侧支点上伸出金属唱臂（黄铜+银灰杆件+唱头壳），悬浮于唱片上方，搭配三个小型旋钮和防尘圈装饰。
4. 灯光与环境：使用 RoomEnvironment + PMREMGenerator 生成真实环境反射，主光开启柔和阴影并配冷色轮廓光；背景默认为深炭黑 #0b0b0d，提供一键切换暗/亮主题（亮色背景 #f2f3f5）。
5. 交互与验收：OrbitControls 开启阻尼、慢速 autoRotate 与相机距离限制；底部悬浮极简控制栏包含「自动旋转」「线框切换（遍历实体网格切换 material.wireframe）」「重置视角」三个按钮；监听 resize 自适应，在 pagehide 时正确 dispose 几何体与材质。严禁引用外部模型或贴图 URL，全部程序化生成。`;

const SCENE_02_EN = `Create a single-file HTML Three.js (0.170+ ES modules) scene called "Low-Poly Floating Lighthouse Island" using OrbitControls. Build a charming stylized low-poly diorama:
1. Floating island: layered inverted ConeGeometry / custom displaced cylinder rock underside in cool slate gray (flatShading: true), warm earthy soil band, and a flat grassy top disc (#5d9c59) with scattered low-poly rocks and bushes (DodecahedronGeometry).
2. Lighthouse: tapered cylinder tower with alternating red (#e63946) and ivory (#f8f5ec) horizontal bands, a black metal balcony ring, glass lantern room, glowing warm yellow lamp core, and a rotating volumetric-looking light beam made of a translucent additive ConeGeometry (#ffe89a, opacity ~0.18, depthWrite: false) sweeping 360 degrees. Animate a tiny PointLight intensity pulse.
3. Trees & clouds: 6-10 miniature pine trees built from stacked low-poly ConeGeometry tiers with brown trunk cylinders; 5 fluffy geometric clouds (merged/grouped white IcosahedronGeometry spheres, flatShading) floating around the island at varying radii, gently bobbing with sine-wave offsets; a few small floating rock fragments orbiting slowly below the island.
4. Lighting & atmosphere: warm sunset-gold DirectionalLight with soft shadows, cool sky HemisphereLight (sky #a8d0ff, ground #4a3b32), subtle exponential fog, dark slate background (#0d1117) with light theme toggle (#e9eef5).
5. Controls & polish: OrbitControls (damping, min/max distance, maxPolarAngle < Math.PI/2 + 0.2), UI bar with Auto-rotate toggle, Wireframe toggle, and Reset View; procedural only (no external models/textures), handle resize and proper dispose.`;

const SCENE_02_ZH = `请生成一个单文件 HTML（Three.js 0.170+ ES Module + OrbitControls），实现低多边形风格的「浮空灯塔岛」微缩景观：
1. 浮空岛地形：倒锥形/自定义顶点位移的多层岩石岛底（冷灰板岩色，flatShading: true），上方一圈赤陶色土壤层与平整草绿地表（#5d9c59），四周点缀 DodecahedronGeometry 小岩石与低矮灌木球。
2. 灯塔主体：圆锥台塔身用交替的红色（#e63946）与米白（#f8f5ec）水平色带堆叠（可用多段 CylinderGeometry 精确拼接），顶部有黑色金属环形观景台、半透明玻璃灯室与发光暖黄灯芯；灯室向外发出两道对称的半透明光束（使用 additive 混合、depthWrite:false、opacity 约 0.18 的细长 ConeGeometry，颜色 #ffe89a），随动画每帧绕 Y 轴旋转 360°，并让一个 PointLight 强度轻微脉动。
3. 松树与云朵：岛上布置 6–10 棵多层圆锥松树（棕色圆柱树干 + 2~3 层绿色 ConeGeometry）；岛周围漂浮 5 朵几何云（多个白色 IcosahedronGeometry 组合，flatShading），各自按不同相位做正弦上下浮动；岛底还有几块小碎石缓慢环绕漂浮。
4. 灯光氛围：暖金色主方向光（开启 PCFSoftShadowMap 阴影）+ 天蓝/大地色 HemisphereLight（#a8d0ff / #4a3b32）+ 轻微指数雾；背景默认深岩灰 #0d1117，提供亮/暗主题切换按钮（亮色背景 #e9eef5）。
5. 交互与工程规范：OrbitControls 开启阻尼、限制最小/最大缩放距离与俯仰角；界面提供「自动旋转」「线框模式（切换所有实体 mesh 材质 wireframe）」「重置视角」按钮；全部几何体程序化生成，不加载任何外部模型或图片；正确处理 window resize 并在销毁时释放资源。`;

const SCENE_03_EN = `Build a complete single-file HTML Three.js (0.170+ ES module) interactive 3D scene: "Astral Gyroscope Core". Spec:
1. Three orthogonal gyroscope rings: three concentric TorusGeometry rings (radii 2.0, 2.55, 3.1, tube ~0.055, 128 radial segments) with brushed brass MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.92, roughness: 0.24 }). Each ring sits inside its own pivot Group tilted on different axes (e.g. X=90°, Z=60°, X+Z=45°) and rotates continuously at distinct angular velocities around local X, Y or Z.
2. Ring details: add small brass rivets/nodes (low-poly spheres or octahedrons) evenly spaced along each torus ring so rotation is visually readable; optionally give each ring a subtle thin wireframe sibling mesh (toggleable).
3. Glowing amber core: at the center place a faceted IcosahedronGeometry (detail 1) with emissive amber MeshStandardMaterial (emissive #f59e0b, emissiveIntensity 2.2, color #ffb703) plus an inner bright core and an outer larger transparent additive glow sphere; add a warm PointLight (#fbbf24, intensity 18, decay 2) inside the core that illuminates the brass rings.
4. Starfield & dust: create a BufferGeometry Points cloud of ~1200 stars on a spherical shell (radius 12–32) with per-vertex warm-white/amber color variation and size attenuation, slowly rotating the whole starfield.
5. Environment & UI: RoomEnvironment via PMREMGenerator for metallic reflections, dark space background #06080f (light theme #eef1f6 with adjusted exposure), OrbitControls with damping and autoRotate, and a minimal HUD control bar with Wireframe toggle, Auto-rotate toggle, and Reset Camera button. Pure procedural code, resize handler, dispose on pagehide.`;

const SCENE_03_ZH = `请编写一个完整的单文件 HTML（Three.js 0.170+ ES Module），实现「星轨陀螺仪核心」三维交互场景，直接用浏览器打开即可运行：
1. 三层正交黄铜轨道环：用 TorusGeometry 创建半径分别为 2.0、2.55、3.1（管径约 0.055，径向分段 128）的三层圆环，材质为拉丝黄铜 MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.92, roughness: 0.24 })。每个圆环放在独立的 Group 枢轴内，初始欧拉角分别设为不同倾角（例如 X=90°、Z=60°、X+Z=45°），在 requestAnimationFrame 中以各自不同的角速度和轴向持续旋转，形成陀螺仪式进动。
2. 刻度铆钉与可读性：沿每个圆环圆周均匀分布 12/18/24 个黄铜小铆钉或小八面体节点（作为圆环子节点一起旋转），让观者能清楚看到每一层环的转速差。
3. 发光琥珀核心：中心放置切面二十面体 IcosahedronGeometry（detail 1），材质为自发光琥珀 MeshStandardMaterial（emissive: #f59e0b, emissiveIntensity: 2.2, color: #ffb703），外层包一层稍大的透明加法混合光晕球；核心内部放一个暖色 PointLight（#fbbf24, intensity 18, decay 2）真实照亮黄铜环内壁。
4. 微粒子星点背景：用 BufferGeometry + Points 生成约 1200 颗恒星组成的球壳点云（半径 12–32，逐顶点赋予暖白/琥珀色颜色属性，开启 sizeAttenuation），整体极缓慢旋转。
5. 环境与控制：使用 RoomEnvironment + PMREMGenerator 提供金属反射环境贴图；背景默认深空黑蓝 #06080f（支持切换亮主题 #eef1f6 并微调曝光）；OrbitControls 开启阻尼和自动旋转；提供控制栏按钮：「线框切换」（同时控制轨道环与核心的 wireframe 或叠加线框层）、「自动旋转开关」、「重置视角」。要求纯程序化、处理 resize、pagehide 时释放资源。`;

const SCENE_04_EN = `Create a single-file HTML page with Three.js (0.170+ ES module) showcasing a "Metallic Mobius / TorusKnot Sculpture" that highlights topology and brushed metal reflections:
1. Two switchable parametric geometries centered at the origin:
   a) Mobius ribbon: build a custom BufferGeometry parametrically with u in [0, 2*PI] (200 segments) and v in [-0.45, 0.45] (24 segments), position = ((R + v*cos(u/2)) * cos(u), v*sin(u/2), (R + v*cos(u/2)) * sin(u)) with R=2.0, closed with DoubleSide material and computed vertex normals (or use ParametricGeometry from three/addons/geometries/ParametricGeometry.js).
   b) Torus knot: TorusKnotGeometry(1.35, 0.38, 260, 48, 2, 3).
   Add a smooth or instant toggle button to switch between "Mobius" and "Torus Knot (2,3)" (and a (3,5) knot option if desired).
2. Material & finish: primary sculpture uses polished metallic MeshStandardMaterial({ color: 0xd8dde6, metalness: 1.0, roughness: 0.16 }) or warm titanium/brass accent; add a second slightly offset or overlaid wireframe mesh (same geometry, wireframe material in acid yellow #facc15 with low opacity, polygonOffset on the solid mesh to avoid z-fighting) that can be toggled independently to reveal the topology mesh lines.
3. Pedestal & studio: minimal dark matte circular plinth below the floating rotating sculpture, subtle ground shadow / contact ring; use RoomEnvironment via PMREMGenerator plus 3 point lights (key warm white, rim cyan, accent acid yellow #facc15 at low intensity) for dramatic studio reflections.
4. Interaction & UI: OrbitControls (damping, zoom limits, autoRotate toggle), animation loop gently rotating and bobbing the sculpture; clean industrial control panel with Geometry switch buttons, Wireframe on/off, Auto-rotate on/off, Reset View, and dark/light background toggle (#08090c vs #f2f3f5). All procedural, handle resize and dispose on pagehide.`;

const SCENE_04_ZH = `请输出一个可直接运行的单文件 HTML（Three.js 0.170+ ES Module），做一个「金属莫比乌斯环 / 扭结雕塑」交互展示页，重点呈现拓扑结构与金属反射之美：
1. 两种可切换的参数化几何体（居中放置）：
   - 莫比乌斯环：使用 ParametricGeometry（从 three/addons/geometries/ParametricGeometry.js 导入）或手写 BufferGeometry 参数方程：u ∈ [0, 2π]（200 分段），v ∈ [-0.45, 0.45]（24 分段），位置公式为 x = (R + v*cos(u/2))*cos(u)，y = v*sin(u/2)，z = (R + v*cos(u/2))*sin(u)，其中 R = 2.0；材质 side 设为 THREE.DoubleSide，并正确 computeVertexNormals()。
   - 三叶扭结：TorusKnotGeometry(1.35, 0.38, 260, 48, 2, 3)。
   提供按钮在「莫比乌斯环」与「(2,3) 三叶扭结」之间实时切换（切换时替换 mesh.geometry 并释放旧几何体）。
2. 金属材质与线框叠加：主体采用高金属度 MeshStandardMaterial({ color: 0xd8dde6, metalness: 1.0, roughness: 0.16 })（也可切换暖黄铜色 #c89b3c）；额外叠一层同几何体的线框网格（MeshBasicMaterial({ color: 0xfacc15, wireframe: true, transparent: true, opacity: 0.35 })），主体材质开启 polygonOffset: true 避免深度闪烁。线框层可通过按钮独立开关，以展示拓扑网格走向。
3. 展台与灯光：雕塑缓慢悬浮自转并做轻微正弦上下浮动，下方配哑光深灰圆形展台与接触阴影；使用 RoomEnvironment + PMREMGenerator 生成高清金属反射，再加暖白主光、冷青轮廓光与微弱荧光黄点缀光（#facc15）。
4. 交互与界面：OrbitControls（阻尼、缩放范围限制、自动旋转开关）；工业风控制面板包含：几何体切换（莫比乌斯 / 扭结）、线框开关、自动旋转开关、重置视角、暗/亮背景切换（#08090c 与 #f2f3f5）。全部程序化生成，处理窗口 resize，离开页面时 dispose。`;

const IMG_05_PROMPT_EN = "Macro fine-art studio still life photography of sculptural translucent optical glass objects: a large cobalt-blue rounded glass prism, a warm coral-orange frosted glass sphere and a small seafoam-green faceted crystal cube stacked and balanced on a pale travertine stone plinth, sunlight passing through the glass casting vivid rainbow caustics and soft colored refractions across a clean warm ivory plaster background, crisp specular highlights, subtle internal bubbles and polished bevels, luxury minimalist material study, shallow depth of field, ultra-sharp focus on glass edges, 3:2 aspect ratio, no text, no logos, no watermark";
const IMG_06_PROMPT_EN = "Surreal luxury 3D product sculpture photography of a blooming metallic tulip made of flowing liquid chrome, mirror-polished mercury petals curling organically with rippling liquid reflections, a thin iridescent oil-slick sheen of violet and teal on the chrome surface, rising from a dark still obsidian pool with concentric liquid ripples, deep emerald-charcoal studio backdrop, dramatic cool silver rim lighting and warm amber accent light, hyper-detailed reflections, cinematic contrast, clean negative space, 3:2 aspect ratio, no text, no watermark";
const IMG_07_PROMPT_EN = "Architectural fine-art photography of an interlocking traditional Chinese mortise-and-tenon timber structure finished in deep cinnabar red lacquer and warm natural zelkova wood, precision joinery beams intersecting without nails at geometric angles, a dramatic diagonal shaft of warm golden sunlight cutting through the lattice and casting crisp geometric shadows onto a smooth matte dark plaster wall, tiny golden dust motes floating in the light beam, glossy lacquer reflections contrasting with fine wood grain, minimalist museum-grade composition, 3:2 aspect ratio, no text, no people, no watermark";

const SCENE_05_EN = "Create a single-file HTML page with Three.js (0.170+ ES module) rendering an interactive \"Magnetic Ferrofluid Resonance Dune\" sculpture using OrbitControls. Build it entirely procedurally (no external models or texture URLs):\n1. Ferrofluid basin: a metallic dark graphite cylindrical basin (CylinderGeometry(4.35, 4.05, 0.42, 96) at y=-0.41, MeshStandardMaterial({ color: 0x1c202b, metalness: 0.85, roughness: 0.26 })) resting on a large matte floor circle at y=-0.62. Add a glowing cyan emissive torus rim (TorusGeometry(4.32, 0.045, 16, 128), #22d3ee emissive) at y=-0.2 and a glossy dark liquid pool surface (CircleGeometry(4.22, 96), MeshPhysicalMaterial({ color: 0x08090d, metalness: 0.92, roughness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.05 })) at y=-0.19.\n2. Instanced ferrofluid spike field: use ONE THREE.InstancedMesh (DynamicDrawUsage, castShadow: false for software-GPU friendliness and receiveShadow: true) of 6-sided cones (ConeGeometry(0.068, 1.0, 6, 1) translated up by 0.5 so its base sits at y=0) on a 37x37 square lattice with spacing 0.112, clipped to a circle of radius 4.05 (~1340 spikes). Material: MeshPhysicalMaterial({ color: 0x232834, metalness: 1.0, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.06, iridescence: 0.65, iridescenceIOR: 1.38 }) for oily liquid-metal sheen.\n3. Three orbiting magnetic poles: compute three moving magnet positions on the basin plane (angles t*(0.55+m*0.17)+m*2.09, radii oscillating around 1.35). For each spike at (x,z), sum Gaussian magnetic field F = sum(exp(-dist^2 * 2.4) * 0.95). Spike height = (0.16 + field*0.85 + radialWave*0.45 + field*0.65) * edgeFalloff (minimum 0.08, where radialWave = 0.5 + 0.5*sin(r*5.2 - t*4.0) and edgeFalloff tapers smoothly over the outer 0.55 units), plus subtle lean (rotation.x/z within ±0.12 rad) responding to the field. Represent the 3 invisible magnets with small floating octahedron markers at y≈2.1 and attach two moving PointLights (#22d3ee intensity 18 and #e879f9 intensity 16) following two of the poles.\n4. Environment & lights: RoomEnvironment via PMREMGenerator, HemisphereLight (0xdce8ff / 0x3a2b1f, intensity 0.9), shadow-casting DirectionalLight key light (0xfff4de, 2.6) and cool rim DirectionalLight (0x88b8ff, 1.2); ACESFilmicToneMapping. Background #0b0c0f (dark) / #f2f3f5 (light) with matching fog and floor colors.\n5. Controls & lifecycle: OrbitControls (enableDamping, dampingFactor 0.07, minDistance 3.2, maxDistance 22, maxPolarAngle Math.PI*0.72, autoRotate true speed 0.85), camera initial position (5.8, 5.2, 7.6) looking at (0, 0.35, 0). Provide controls for: Auto-rotate toggle, Wireframe toggle (set material.wireframe on all entity meshes), Mode switch (toggle between orbital pole motion and standing-wave interference where field factor is replaced by 0.5+0.5*cos(x*3.4+t*1.8)*cos(z*3.4-t*1.4)), Theme toggle (dark/light), and Reset Camera. Handle resize and dispose all geometries, materials, render targets and renderer on cleanup.";
const SCENE_05_ZH = "请编写一个可直接运行的单文件 HTML（Three.js 0.170+ ES Module + OrbitControls），实现「磁流体共振沙丘」实时交互雕塑，所有几何体与材质纯程序化生成（禁止外部模型或贴图 URL）：\n1. 磁流体金属槽：深石墨色金属圆筒盆（CylinderGeometry(4.35, 4.05, 0.42, 96)，位于 y=-0.41，MeshStandardMaterial({ color: 0x1c202b, metalness: 0.85, roughness: 0.26 })）置于 y=-0.62 的哑光圆形地面上；盆口一圈青色自发光圆环（TorusGeometry(4.32, 0.045, 16, 128)，#22d3ee 自发光）在 y=-0.2；液面为镜面级深色圆盘（CircleGeometry(4.22, 96) 位于 y=-0.19，MeshPhysicalMaterial({ color: 0x08090d, metalness: 0.92, roughness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.05 })）。\n2. InstancedMesh 磁流体尖刺阵列：只用一个 THREE.InstancedMesh（DynamicDrawUsage，开启 receiveShadow 接收阴影、关闭 castShadow 以保证软件渲染器下流畅运行）绘制六面圆锥尖刺（ConeGeometry(0.068, 1.0, 6, 1) 向上平移 0.5 使底面落在局部 y=0），按 37×37 方格（间距 0.112）排布并裁切到半径 4.05 圆内（约 1340 根）；材质用 MeshPhysicalMaterial({ color: 0x232834, metalness: 1.0, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.06, iridescence: 0.65, iridescenceIOR: 1.38 }) 呈现油亮液态金属虹彩。\n3. 三颗游走磁极驱动形变：在液面上计算 3 个运动磁极位置（角度 t*(0.55+m*0.17)+m*2.09，半径在 1.35 附近振荡）。每根尖刺 (x,z) 累加高斯磁场 F = Σ exp(-dist² * 2.4) * 0.95；尖刺高度取 (0.16 + field*0.85 + radialWave*0.45 + field*0.65) × 边缘衰减系数（下限 0.08；radialWave = 0.5+0.5*sin(r*5.2-t*4.0)，边缘 0.55 宽度内平滑衰减到 0），并随场强做 ±0.12 弧度以内的倾斜。用 3 个悬浮八面体小标记（y≈2.1）标出磁极位置，并让两盏移动点光（#22d3ee 强度 18 与 #e879f9 强度 16）跟随其中两颗磁极。\n4. 环境反射与灯光：使用 RoomEnvironment + PMREMGenerator 生成环境反射，HemisphereLight（0xdce8ff / 0x3a2b1f，强度 0.9）+ 开启阴影的主方向光（0xfff4de，2.6）+ 冷色轮廓光（0x88b8ff，1.2），色调映射 ACESFilmicToneMapping；暗色背景 #0b0c0f、亮色背景 #f2f3f5 并同步切换雾色与地面色。\n5. 交互与生命周期：OrbitControls 开启阻尼（dampingFactor 0.07）、缩放范围 3.2–22、maxPolarAngle = Math.PI*0.72、慢速 autoRotate（speed 0.85）；相机初始位置 (5.8, 5.2, 7.6)、目标点 (0, 0.35, 0)。提供控制按钮：自动旋转开关、线框开关（遍历实体网格切换 material.wireframe）、形态切换（在「磁极环绕」与「驻波干涉」之间切换，驻波模式将场因子替换为 0.5+0.5*cos(x*3.4+t*1.8)*cos(z*3.4-t*1.4)）、暗/亮主题切换与重置视角；处理 resize 并在销毁时释放全部几何体、材质、渲染目标与 renderer。";
const SCENE_06_EN = "Create a single-file HTML page using Three.js (0.170+ ES module) and OrbitControls to render an interactive \"Origami Mechanical Lotus\" — a faceted paper-and-metal flower that breathes open and closed above a dark water basin. Pure procedural geometry only (no external models or textures):\n1. Pond & stem: a dark reflective water disc cylinder (CylinderGeometry(3.3, 3.4, 0.12, 96), MeshPhysicalMaterial({ color: 0x0e1b26, metalness: 0.55, roughness: 0.12, clearcoat: 1 })) at y=-0.56 on a large matte floor circle at y=-0.62; three thin cyan ripple rings (TorusGeometry at radii 1.9, 2.5, 3.08, tube 0.012, MeshBasicMaterial #67e8f9 opacity 0.28) at y=-0.495; a tapered green stem (CylinderGeometry(0.09, 0.13, 0.75, 16), color 0x3f6b5a) positioned at y=-0.12.\n2. Origami petal geometry: write a custom BufferGeometry builder makePetalGeometry(w, h, fold) with 5 key vertices: base B=(0,0,0), left L=(-w, h*0.46, 0), right R=(w, h*0.46, 0), raised central crease C=(0, h*0.45, fold), and pointed tip T=(0, h, h*0.07). Build 4 triangles (B,C,L), (B,R,C), (L,C,T), (C,R,T) with per-face vertexColors shading multipliers [0.9, 1.0, 1.0, 1.08] (slightly darker left half, brighter right half like folded paper), computeVertexNormals(), and MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.34, metalness: 0.14, flatShading: true }).\n3. Three petal whorls (22 petals total) arranged around a Group at y=0.26 (plus an inverted cone green calyx below):\n   - Outer whorl: 8 petals (w=0.72, h=2.15, fold=0.22, radius=0.3, color 0xe11d48 crimson), full-open hinge rotation.x = 1.42 rad, closed = 0.22 rad.\n   - Middle whorl: 8 petals (w=0.6, h=1.85, fold=0.2, radius=0.2, color 0xf43f5e rose pink, rotated offset Math.PI/8), open = 1.05, closed = 0.18.\n   - Inner whorl: 6 petals (w=0.44, h=1.45, fold=0.16, radius=0.11, color 0xfb7185 coral pink, rotated offset Math.PI/6), open = 0.68, closed = 0.12.\n   Each petal sits inside an azimuth holder Group (rotation.y = azimuth) and a hinge Group positioned at (0, 0, radius) so rotation.x of the hinge folds/unfolds the petal outward from its base cleanly. In 'breathing' mode animate open factor k = 0.14 + 0.86 * (0.5 + 0.5*sin(t*0.85 - tier*0.95 + i*0.13*0.35)) per petal so outer and inner whorls open with phase lag (cascade bloom), using MathUtils.lerp(closedAngle, openAngle, k).\n4. Golden heart & lights: center stamen group with a faceted DodecahedronGeometry(0.28, 0) seed pod and 14 radial golden filaments (CylinderGeometry 0.5 long with SphereGeometry 0.05 glowing tips #ffe8a3) in gold material (#fbbf24, metalness 0.8, roughness 0.25, slight emissive 0xf59e0b); a warm PointLight (0xffb347, intensity 9, distance 8) inside the flower heart plus a cool blue rim PointLight (0x38bdf8, intensity 11) from behind. Standard RoomEnvironment + PMREMGenerator, HemisphereLight + shadow DirectionalLight + ACESFilmicToneMapping, dark bg #0b0c0f / light bg #f2f3f5 theme toggle.\n5. Interaction: OrbitControls with damping (0.07), zoom limits 3.2–22, maxPolarAngle Math.PI*0.72, slow autoRotate 0.85, camera at (0.4, 4.3, 6.9) targeting (0, 1.0, 0). Buttons: Auto-rotate, Wireframe (toggle material.wireframe on all solid meshes), Bloom Mode switch (toggle 'breathing' oscillation vs 'bloomed' fully open k=1 with stamen scale pulsing from 0.86 to 1.0), Reset Camera, and light/dark theme; clean resize handling and full dispose on teardown.";
const SCENE_06_ZH = "请输出一个可直接保存运行的单文件 HTML（Three.js 0.170+ ES Module + OrbitControls），实现「折纸机械莲花」交互三维装置——一朵由几何折面构成的纸感花朵在深色水面上缓慢呼吸开合。全部程序化生成，不引用任何外部模型或贴图：\n1. 水面与花茎：深色反光圆盘水体（CylinderGeometry(3.3, 3.4, 0.12, 96)，位于 y=-0.56，MeshPhysicalMaterial({ color: 0x0e1b26, metalness: 0.55, roughness: 0.12, clearcoat: 1 })），下方垫 y=-0.62 的哑光圆形地面；三道纤细青色涟漪圆环（TorusGeometry 半径 1.9 / 2.5 / 3.08、管径 0.012，MeshBasicMaterial #67e8f9 opacity 0.28）放在 y=-0.495；花茎为绿色圆台（CylinderGeometry(0.09, 0.13, 0.75, 16)，颜色 0x3f6b5a），位于 y=-0.12。\n2. 折纸花瓣几何体：编写自定义 BufferGeometry 构造函数 makePetalGeometry(w, h, fold)，定义 5 个关键点：底点 B=(0,0,0)、左角 L=(-w, h*0.46, 0)、右角 R=(w, h*0.46, 0)、中央折脊 C=(0, h*0.45, fold)、尖端 T=(0, h, h*0.07)；按 4 个三角形 (B,C,L)、(B,R,C)、(L,C,T)、(C,R,T) 构建面片，写入顶点颜色明暗系数 [0.9, 1.0, 1.0, 1.08]（左折面稍暗、右折面稍亮模拟折纸受光差），调用 computeVertexNormals()，材质用 MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.34, metalness: 0.14, flatShading: true })。\n3. 三层花冠共 22 片花瓣（挂在 y=0.26 的花朵 Group 上，底部配一个倒置圆锥绿色花萼）：\n   - 外层：8 片（w=0.72, h=2.15, fold=0.22, radius=0.3，深红 0xe11d48），完全展开时铰链 rotation.x = 1.42 弧度，收拢时 0.22 弧度。\n   - 中层：8 片（w=0.6, h=1.85, fold=0.2, radius=0.2，玫粉红 0xf43f5e，方位角偏移 Math.PI/8），展开 1.05、收拢 0.18。\n   - 内层：6 片（w=0.44, h=1.45, fold=0.16, radius=0.11，珊瑚粉 0xfb7185，方位角偏移 Math.PI/6），展开 0.68、收拢 0.12。\n   每片花瓣放在方位 holder Group（rotation.y = 方位角）内的铰链 hinge Group 中，hinge 位置设为 (0, 0, radius)，这样只改 hinge.rotation.x 就能让花瓣绕底部干净外翻。在「呼吸开合」模式下用 k = 0.14 + 0.86*(0.5+0.5*sin(t*0.85 - tier*0.95 + i*0.13*0.35)) 计算开放度并用 MathUtils.lerp(closedAngle, openAngle, k) 插值，使不同层花瓣按相位差依次绽放。\n4. 金色花蕊与灯光：花心花蕊组包含切面 DodecahedronGeometry(0.28, 0) 莲蓬与 14 根放射状金色花丝（长 0.5 的 CylinderGeometry + 半径 0.05 的 SphereGeometry 发光顶端 #ffe8a3），金色材质（#fbbf24, metalness 0.8, roughness 0.25，自发光 0xf59e0b 较弱）；花心内部放暖色 PointLight（0xffb347, intensity 9, distance 8），后方配冷蓝轮廓点光（0x38bdf8, intensity 11）。使用 RoomEnvironment + PMREMGenerator、HemisphereLight + 开启阴影的主方向光与 ACESFilmicToneMapping；暗背景 #0b0c0f / 亮背景 #f2f3f5 一键切换。\n5. 交互与生命周期：OrbitControls（阻尼 0.07、缩放 3.2–22、maxPolarAngle = Math.PI*0.72、慢速 autoRotate 0.85），相机初始位置 (0.4, 4.3, 6.9) 看向 (0, 1.0, 0)。控制栏按钮包括：自动旋转、线框模式（切换所有实体材质 wireframe）、绽放模式切换（在「呼吸开合」与「完全绽放 k=1」之间切换，完全绽放时花蕊缩放从 0.86 脉冲到 1.0）、重置视角、亮/暗主题切换；正确处理窗口 resize 并在清理时完整 dispose。";

export const PROMPT_GALLERY_ITEMS: PromptGalleryItem[] = [
  {
    id: 'pg-img-01', slug: 'pg-img-acrylic-keyboard', code: 'PG-IMG-01', type: 'prompt', kind: 'image',
    group: '图片生成',
    title: '透明亚克力机械键盘产品摄影', title_en: 'Frosted Acrylic Mechanical Keyboard',
    summary: '微距商业摄影级透光质感：磨砂亚克力外壳、暖琥珀底光与黄铜旋钮在暗调桌面上交织。',
    summary_en: 'Macro commercial product shot of translucent frosted acrylic, warm amber underglow and brushed brass on obsidian.',
    promptZh: '微距商业产品摄影：一把定制透明磨砂亚克力机械键盘置于哑光黑曜石桌面上，温暖的琥珀色与淡金色背光透过倒角玻璃般边缘折射出来，右上角为拉丝黄铜旋钮，键帽印有极简几何字符，柔和的顶光棚拍布光，浅景深虚化背景，极致干净的工业设计风格，无水印、无界面叠加元素，16:9 画幅比例',
    promptEn: IMG_01_PROMPT_EN,
    tags: ['产品摄影', '亚克力', '材质光影', '16:9'], tagsEn: ['Product', 'Acrylic', 'Lighting', '16:9'],
    model: 'Gemini 3 Pro Image / GPT Image / Flux 1.1 Pro', aspect: '16:9',
    params: ['Steps ≥ 30', 'Guidance 4.5–7', 'Film: Clean Commercial'],
    scenario: '客制化键盘 / 数码硬件海报', scenario_en: 'Hardware hero & product visuals',
    tipsZh: '想强化玻璃折射，可追加「edge-lit amber rim lighting」；若键帽字符易乱，可在提示词末尾加 `minimal blank keycaps` 留白。',
    tipsEn: 'Add "edge-lit amber rim lighting" for stronger refraction, or "minimal blank keycaps" if legends look garbled.',
    media: '/prompts-media/img-01-acrylic-keyboard.webp', featured: true,
  },
  {
    id: 'pg-img-02', slug: 'pg-img-swiss-editorial-poster', code: 'PG-IMG-02', type: 'prompt', kind: 'image',
    group: '图片生成',
    title: '瑞士国际主义 AI 建筑海报', title_en: 'Swiss Editorial AI Poster',
    summary: '炭黑与象牙纸色几何块面，一点酸性黄（#facc15）串联模数方块与丝网印刷颗粒。',
    summary_en: 'Charcoal and ivory geometric blocks with one acid-yellow accent and fine screenprint grain.',
    promptZh: '极简瑞士国际主义平面风格编辑海报插画，主题为人工智能架构，干净的哑光炭黑背景（#111111），大胆的象牙白纸感几何块面，精密纤细的网格线，一颗高饱和酸性黄（#facc15）强调圆与一条连接模块化方块的斜向桥梁，干净的丝网版画颗粒肌理，博物馆级平面设计构图，不出现任何可读文字或字母，无水印',
    promptEn: IMG_02_PROMPT_EN,
    tags: ['瑞士风', '平面设计', '几何构成', '3:4'], tagsEn: ['Swiss Design', 'Editorial', 'Geometry', '3:4'],
    model: 'Midjourney v7 / Flux 1.1 Pro / Imagen 4', aspect: '3:4',
    params: ['--style raw', '--ar 3:4', 'Palette: #111111 / #facc15 / ivory'],
    scenario: '技术博客封面 / 演讲海报 / 杂志插画', scenario_en: 'Tech cover art & conference posters',
    tipsZh: '注意瑞士网格与竖版比例：生成后若要加字，建议在 Figma/Canva 中叠加无衬线粗黑标题，避免模型直接生成文字破坏留白。',
    tipsEn: 'Keep typography out of the prompt and add headlines later in Figma to preserve clean Swiss negative space.',
    media: '/prompts-media/img-02-swiss-editorial.webp', featured: true,
  },
  {
    id: 'pg-img-03', slug: 'pg-img-rainy-tokyo-film', code: 'PG-IMG-03', type: 'prompt', kind: 'image',
    group: '图片生成',
    title: '雨夜东京便利店胶片街头', title_en: 'Rainy Tokyo Corner Store on 35mm',
    summary: '35mm Kodachrome 胶片色：湿滑柏油倒映钨丝暖金与微弱青色霓虹，薄雾与颗粒感拉满。',
    summary_en: 'Kodachrome 35mm night street photography with wet-asphalt reflections, amber tungsten and cyan neon.',
    promptZh: '电影感 35mm 胶片街头摄影：午夜东京一条安静的雨夜小巷转角便利店，湿滑柏油路面倒映着温暖的金黄钨丝灯光与若隐若现的青色招牌光，轻微大气薄雾，自然胶片颗粒，情绪浓郁的高对比暗部，地道 Kodachrome 胶片美学，无可读品牌标识，没有直视镜头的人物，超锐利构图',
    promptEn: IMG_03_PROMPT_EN,
    tags: ['胶片摄影', '街头夜景', '霓虹倒影', '35mm'], tagsEn: ['Film Photo', 'Street', 'Neon', '35mm'],
    model: 'Flux 1.1 Pro / Midjourney v7 / GPT Image', aspect: '3:2',
    params: ['Lens: 35mm f/1.4', 'ISO 800 grain', 'Kodachrome tone'],
    scenario: '氛围感头图 / 城市摄影灵感 / 分镜参考', scenario_en: 'Cinematic moodboards & storyboards',
    tipsZh: '想规避文字乱码，提示词中 `no readable brands` 很关键；也可换成 `blurred bokeh signage in the distance` 把招牌推向远景虚化。',
    tipsEn: 'To avoid garbled signage, add "blurred bokeh signage in the distance" and keep "no readable brands".',
    media: '/prompts-media/img-03-rainy-tokyo.webp', featured: false,
  },
  {
    id: 'pg-img-04', slug: 'pg-img-isometric-eco-island', code: 'PG-IMG-04', type: 'prompt', kind: 'image',
    group: '图片生成',
    title: '等距浮空生态微缩岛屿', title_en: 'Isometric Floating Eco-Island Diorama',
    summary: '建筑剖面模型质感：赤陶土层与玄武岩断面、 turquoise 池塘瀑布与黄铜天文台圆顶。',
    summary_en: 'Tactile architectural cutaway with terracotta strata, basalt rock, turquoise waterfall and brass observatory dome.',
    promptZh: '迷人的等距视角 3D 微缩场景：一座切开的浮空生态小岛，像建筑实体模型一样展现分层赤陶土壤与玄武岩岩石剖面， miniature 松树点缀其间，清澈绿松石色池塘边有小瀑布从岛缘倾泻而下，顶部是沐浴暖阳的黄铜天文台圆顶，柔和棚拍日光搭配干净的暖灰岩炭色背景，哑光陶土与细腻可触的建筑模型渲染风格，细节锐利，无文字',
    promptEn: IMG_04_PROMPT_EN,
    tags: ['等距3D', '微缩景观', '黏土渲染', '建筑剖面'], tagsEn: ['Isometric', 'Diorama', 'Clay Render', '3D'],
    model: 'Gemini 3 Pro Image / GPT Image / Flux 1.1 Pro', aspect: '3:2',
    params: ['Isometric 45° camera', 'Tilt-shift softness: low', 'Matte clay shader'],
    scenario: '游戏场景概念 / 独立 App 图标 / 科普插图', scenario_en: 'Game concepts, app art & explainers',
    tipsZh: '做系列小岛时，固定种子或参考图（图生图权重 0.6–0.75），只替换「天文台」为「风车/温泉/港口」等核心地标即可保持统一剖面风格。',
    tipsEn: 'For a matching series, lock the seed or use img2img (0.65 strength) and swap only the landmark noun.',
    media: '/prompts-media/img-04-isometric-island.webp', featured: false,
  },
  {
    id: 'pg-vid-01', slug: 'pg-vid-glass-cube-amber', code: 'PG-VID-01', type: 'prompt', kind: 'video',
    group: '短视频',
    title: '光学玻璃立方体与琥珀流光', title_en: 'Optical Glass Cube & Amber Ribbons',
    summary: '5 秒慢镜头环绕：通透玻璃立方体内金色粒子与琥珀液带缓慢旋流，桌面折射焦散光影。',
    summary_en: '5s slow orbital macro shot: golden particles and liquid amber swirling inside optical glass with crisp caustics.',
    promptZh: '微距影棚镜头：一块晶莹剔透的光学玻璃立方体静置于哑光黑色板岩台面上，精致的金色发光微粒与液态琥珀丝带在立方体内部缓慢旋绕流动，镜头围绕立方体平滑缓慢地做 180 度环绕运动，黑色地面上呈现清晰的光学焦散与柔和倒影，极简奢华商业广告布光，宁静慢动作，无文字，无水印',
    promptEn: VID_01_PROMPT_EN,
    tags: ['玻璃材质', '慢镜头', '环绕运镜', '5s'], tagsEn: ['Glass', 'Slow Motion', 'Orbit Shot', '5s'],
    model: 'Kling 2.x / Runway Gen-4 / Veo 3.1', aspect: '16:9',
    params: ['Duration: 5s', 'Camera: 180° orbit', 'Motion: Slow / Low drift'],
    scenario: '品牌概念片头 / 材质动态壁纸 / 产品 KV 动效', scenario_en: 'Brand idents, loop wallpapers & motion KV',
    tipsZh: '首帧或垫图直接使用本画廊的玻璃立方体截图效果更稳；在负面提示词加上 `warped cube edges, shape morphing, text` 防止立方体结构融化变形。',
    tipsEn: 'Use the first frame as image-to-video anchor and add negative prompts "warped cube edges, morphing, text".',
    media: '/prompts-media/vid-01-glass-cube.mp4',
    poster: '/prompts-media/vid-01-glass-cube-poster.jpg', videoDuration: '5s', featured: true,
  },
  {
    id: 'pg-vid-02', slug: 'pg-vid-alpine-cloud-sunrise', code: 'PG-VID-02', type: 'prompt', kind: 'video',
    group: '短视频',
    title: '高山云海日出航拍推进', title_en: 'Alpine Sea of Clouds Sunrise Drone',
    summary: '5 秒无人机平稳穿云推进：金色晨光线穿过晨雾洒向锯齿状山脊，云层层次自然漂移。',
    summary_en: '5s smooth drone push-in above tranquil cloud seas around jagged peaks, warm golden sunrise breaking through mist.',
    promptZh: '航拍无人机缓慢推进镜头：平稳滑翔在宁静的高山晨云海之上，云海温柔包裹着锯齿状的陡峭山峰，温暖的金色日出光线穿透薄雾向山脊洒下，云层层次细腻缓慢漂移，电影感宁静舒缓节奏，高动态范围自然光影，无文字，无水印',
    promptEn: VID_02_PROMPT_EN,
    tags: ['航拍自然', '日出金光', '推进运镜', '5s'], tagsEn: ['Aerial', 'Sunrise', 'Push-in', '5s'],
    model: 'Kling 2.x / Veo 3.1 / Hailuo 02', aspect: '16:9',
    params: ['Duration: 5s', 'Camera: Slow push-in', 'HDR natural tone'],
    scenario: '旅行 Vlog 空镜 / 冥想壁纸 / 片头过渡', scenario_en: 'Travel B-roll, ambient loops & intros',
    tipsZh: '运镜提示词中 `gliding smoothly` 与 `cinematic calm pacing` 能有效抑制无人机画面常见的抖动和急加速，避免同时写多个方向冲突的运动指令。',
    tipsEn: 'Keep camera verbs singular and calm — conflicting directions ("orbit and tilt and zoom") often cause jerky drone motion.',
    media: '/prompts-media/vid-02-cloud-sunrise.mp4',
    poster: '/prompts-media/vid-02-cloud-sunrise-poster.jpg', videoDuration: '5s', featured: true,
  },
  {
    id: 'pg-3d-01', slug: 'pg-3d-acrylic-vinyl-stage', code: 'PG-3D-01', type: 'prompt', kind: '3d',
    group: '3D 建模 (Three.js)',
    title: '透明亚克力唱片舞台（Three.js）', title_en: 'Acrylic Vinyl Stage (Three.js)',
    summary: '致敬 EchoHome：transmission 磨砂亚克力底座、彩虹虹彩黑胶自转与暖琥珀底光，附完整可运行提示词。',
    summary_en: 'EchoHome homage: physical transmission acrylic plinth, iridescent spinning vinyl and warm underglow. Copy the prompt to rebuild it.',
    promptZh: SCENE_01_ZH, promptEn: SCENE_01_EN,
    tags: ['Three.js', '物理材质', '亚克力', '交互3D'], tagsEn: ['Three.js', 'PBR', 'Acrylic', 'Interactive 3D'],
    model: 'Claude Sonnet 4.6 / GPT-5 / Gemini Pro（写代码）', aspect: '实时 3D',
    params: ['three@0.170+', 'MeshPhysicalMaterial', 'RoomEnvironment'],
    scenario: '产品 3D 展示页 / 音频可视化装置 / Three.js 材质练习', scenario_en: '3D product viewers & WebGL showcase',
    tipsZh: '若本地预览看不到玻璃通透感，先确认模型贴图/背景对比度与 `renderer.toneMapping = ACESFilmicToneMapping`；低配机可把 `transmission` 采样分辨率调低。',
    tipsEn: 'Enable ACESFilmicToneMapping for realistic glass highlights and reduce pixel ratio to ≤ 1.5 on low-power laptops.',
    media: '/prompts-media/3d-poster-acrylic-vinyl.webp', sceneKey: 'acrylic-vinyl', featured: true,
  },
  {
    id: 'pg-3d-02', slug: 'pg-3d-lighthouse-island', code: 'PG-3D-02', type: 'prompt', kind: '3d',
    group: '3D 建模 (Three.js)',
    title: '低多边形浮空灯塔岛（Three.js）', title_en: 'Low-Poly Floating Lighthouse Island',
    summary: '低多边形岩石岛底、层叠松树、360° 旋转半透明灯塔光束与正弦漂浮几何云，氛围感拉满。',
    summary_en: 'Low-poly rock strata, layered pines, sweeping additive lighthouse beams and bobbing geometric clouds.',
    promptZh: SCENE_02_ZH, promptEn: SCENE_02_EN,
    tags: ['Three.js', 'Low Poly', '动画场景', '交互3D'], tagsEn: ['Three.js', 'Low Poly', 'Animation', 'Interactive 3D'],
    model: 'Claude Sonnet 4.6 / GPT-5 / Gemini Pro（写代码）', aspect: '实时 3D',
    params: ['three@0.170+', 'flatShading: true', 'Additive beams'],
    scenario: '独立站欢迎首屏 / 游戏关卡原型 / 节日贺卡', scenario_en: 'Landing hero scenes & game prototypes',
    tipsZh: '光束材质务必设 `depthWrite: false` 与 `blending: THREE.AdditiveBlending`，否则光束与地面/塔身相交处会出现难看的硬切边。',
    tipsEn: 'Always set depthWrite: false and AdditiveBlending on volumetric light cones to avoid harsh intersection seams.',
    media: '/prompts-media/3d-poster-lighthouse-island.webp', sceneKey: 'lighthouse-island', featured: true,
  },
  {
    id: 'pg-3d-03', slug: 'pg-3d-gyroscope-core', code: 'PG-3D-03', type: 'prompt', kind: '3d',
    group: '3D 建模 (Three.js)',
    title: '星轨陀螺仪核心（Three.js）', title_en: 'Astral Gyroscope Core (Three.js)',
    summary: '三层正交黄铜轨道环异速进动、发光琥珀二十面体核心与 1200 颗星点粒子壳，金属感与空间感兼备。',
    summary_en: 'Three orthogonal brass rings precessing at different speeds around an emissive amber icosahedron inside a starfield.',
    promptZh: SCENE_03_ZH, promptEn: SCENE_03_EN,
    tags: ['Three.js', '黄铜金属', '粒子系统', '交互3D'], tagsEn: ['Three.js', 'Brass Metal', 'Particles', 'Interactive 3D'],
    model: 'Claude Sonnet 4.6 / GPT-5 / Gemini Pro（写代码）', aspect: '实时 3D',
    params: ['three@0.170+', 'metalness 0.92', 'Points starfield'],
    scenario: '数据大屏核心视觉 / 加载态 3D 装置 / 科幻 UI 组件', scenario_en: 'Dashboard centerpiece & sci-fi 3D widgets',
    tipsZh: '想让黄铜更亮，把环境贴图强度 `scene.environmentIntensity` 提到 1.2–1.5，并避免主光过曝把琥珀核心的自发光颜色冲淡成纯白。',
    tipsEn: 'Tune scene.environmentIntensity (1.2–1.5) for brighter brass without washing out the emissive amber core.',
    media: '/prompts-media/3d-poster-gyroscope-core.webp', sceneKey: 'gyroscope-core', featured: true,
  },
  {
    id: 'pg-3d-04', slug: 'pg-3d-mobius-torusknot', code: 'PG-3D-04', type: 'prompt', kind: '3d',
    group: '3D 建模 (Three.js)',
    title: '金属莫比乌斯 / 扭结雕塑（Three.js）', title_en: 'Metallic Mobius / TorusKnot Sculpture',
    summary: '参数化莫比乌斯带与 (2,3) 三叶扭结一键切换，高金属度抛光反射搭配独立荧光黄线框层展示拓扑。',
    summary_en: 'Switchable parametric Mobius ribbon and (2,3) torus knot with polished metal reflections and an overlay wireframe.',
    promptZh: SCENE_04_ZH, promptEn: SCENE_04_EN,
    tags: ['Three.js', '参数几何', '拓扑结构', '交互3D'], tagsEn: ['Three.js', 'Parametric', 'Topology', 'Interactive 3D'],
    model: 'Claude Sonnet 4.6 / GPT-5 / Gemini Pro（写代码）', aspect: '实时 3D',
    params: ['ParametricGeometry', 'TorusKnotGeometry', 'polygonOffset'],
    scenario: '数学可视化教学 / 品牌动态雕塑 / 几何材质实验室', scenario_en: 'Math demos, brand sculptures & shader labs',
    tipsZh: '参数方程曲面在闭合边界处要确认 u=0 与 u=2π 的接缝法线一致；莫比乌斯带只有单侧曲面，材质必须 `DoubleSide` 才不会背面消失。',
    tipsEn: 'Mobius surfaces are non-orientable — always set side: THREE.DoubleSide and weld seam vertices cleanly.',
    media: '/prompts-media/3d-poster-mobius-knot.webp', sceneKey: 'mobius-knot', featured: false,
  },
  {
    id: 'pg-img-05', slug: 'pg-img-iridescent-glass-still-life', code: 'PG-IMG-05', type: 'prompt', kind: 'image',
    group: "图片生成",
    title: "彩玻折光微距静物", title_en: "Prismatic Optical Glass Still Life",
    summary: "钴蓝圆角玻璃棱体托起海沫绿切面方块与珊瑚磨砂球，阳光在洞石与灰泥墙上折出彩虹焦散。",
    summary_en: "Cobalt prism, seafoam crystal cube and frosted coral sphere stacked on travertine with vivid rainbow caustics.",
    promptZh: "美术级微距棚拍静物摄影：一组雕塑感半透明光学玻璃摆件——一颗硕大的钴蓝色圆角玻璃棱体、一颗温暖的珊瑚橘色磨砂玻璃球与一颗小巧的海沫绿多切面水晶立方体，相互叠放平衡在浅色洞石台座上；阳光穿透玻璃，在干净的暖象牙白灰泥背景上投下鲜艳夺目的彩虹焦散与柔和彩色折射，高光清亮锐利，玻璃内部有细微气泡与抛光倒角，奢华极简的材质研究美学，浅景深，玻璃边缘超清晰对焦，3:2 画幅比例，无文字、无标识、无水印", promptEn: IMG_05_PROMPT_EN,
    tags: ["玻璃材质","彩虹焦散","静物摄影","光学折射"], tagsEn: ["Glass","Caustics","Still Life","Refraction"],
    model: "GPT Image 2（已实测生图）", aspect: "3:2",
    params: ["Generator: gpt-image-2","Size: 1536x1024","Palette: cobalt / coral / seafoam"],
    scenario: "材质美学海报 / 香薰护肤包装灵感 / 色彩与光影参考", scenario_en: "Material moodboards, beauty packaging & lighting studies",
    tipsZh: "这条提示词已由 gpt-image-2 实机出图（见画廊预览）；想换配色只替换三种玻璃颜色词，保留 `rainbow caustics` 与 `travertine stone plinth` 就能稳住折光质感。",
    tipsEn: "Rendered with gpt-image-2 (see preview). Swap only the three glass color names while keeping \"rainbow caustics\" and \"travertine stone plinth\" to preserve the look.",
    media: '/prompts-media/img-05-glass-caustics.webp', featured: false,
  },
  {
    id: 'pg-img-06', slug: 'pg-img-liquid-chrome-botanical', code: 'PG-IMG-06', type: 'prompt', kind: 'image',
    group: "图片生成",
    title: "液态铬金属郁金香雕塑", title_en: "Liquid Chrome Botanical Sculpture",
    summary: "水银般流动的郁金香花瓣泛起紫青油膜虹彩，金色花蕊从黑曜石水池同心涟漪中生长而出。",
    summary_en: "Mercury-like liquid chrome petals with violet-teal oil-slick iridescence and golden stamens rising from rippling obsidian water.",
    promptZh: "超现实奢华 3D 产品雕塑摄影：一朵由流动液态铬金属绽放而成的郁金香，镜面抛光的水银质感花瓣呈有机卷曲形态并带有液态波纹倒影，铬金属表面覆有一层薄薄的紫罗兰与青绿色油膜虹彩；花茎从幽暗静止的黑曜石水池中升起，水面泛起一圈圈同心液体涟漪；深祖母绿炭色影棚背景，戏剧性的冷银色轮廓光搭配温暖琥珀色点缀光，超精细环境反射，电影级高对比度，画面留有干净负空间，3:2 画幅比例，无文字、无水印", promptEn: IMG_06_PROMPT_EN,
    tags: ["液态金属","铬反射","超现实植物","3D雕塑"], tagsEn: ["Liquid Chrome","Reflection","Botanical","3D Art"],
    model: "GPT Image 2（已实测生图）", aspect: "3:2",
    params: ["Generator: gpt-image-2","Size: 1536x1024","Metalness: mirror chrome"],
    scenario: "音乐专辑封面 / 潮牌视觉 KV / 概念艺术灵感板", scenario_en: "Album covers, fashion KV & concept art boards",
    tipsZh: "已用 gpt-image-2 实测出图。若金属高光太碎，把 `rippling liquid reflections` 改成 `smooth mirror-polished petals`；想要暖金更强可加强 `golden stamens` 描述。",
    tipsEn: "Verified with gpt-image-2. For smoother chrome replace \"rippling liquid reflections\" with \"smooth mirror-polished petals\".",
    media: '/prompts-media/img-06-liquid-chrome-tulip.webp', featured: false,
  },
  {
    id: 'pg-img-07', slug: 'pg-img-lacquer-joinery-light', code: 'PG-IMG-07', type: 'prompt', kind: 'image',
    group: "图片生成",
    title: "朱漆榫卯几何光束", title_en: "Cinnabar Lacquer & Mortise-Tenon Light",
    summary: "朱砂红大漆与天然木纹斗拱穿插咬合，一束斜射金光把窗棂几何影投在哑光墙面上，尘埃微光浮动。",
    summary_en: "Cinnabar-red lacquer and zelkova wood mortise-and-tenon beams intersecting under a diagonal golden sunbeam with crisp lattice shadows.",
    promptZh: "建筑美术摄影：交错咬合的传统中式榫卯木结构，表面髹涂深朱砂红大漆并搭配温暖的天然榉木木色，精密的梁柱无钉榫卯结构以几何角度穿插交汇；一道戏剧性的暖金色斜射阳光穿过窗棂格栅，在光滑的哑光深灰墙面投下锐利清晰的几何光影，光柱中漂浮着细小的金色微尘，漆器镜面高光与细腻木纹肌理形成鲜明对比，博物馆级极简构图，3:2 画幅比例，无文字、无人物、无水印", promptEn: IMG_07_PROMPT_EN,
    tags: ["东方建筑","榫卯结构","大漆质感","光影几何"], tagsEn: ["Architecture","Joinery","Lacquer","Light & Shadow"],
    model: "GPT Image 2（已实测生图）", aspect: "3:2",
    params: ["Generator: gpt-image-2","Size: 1536x1024","Palette: cinnabar / zelkova / charcoal"],
    scenario: "新中式空间概念 / 文化展览主视觉 / 工艺品牌海报", scenario_en: "Cultural exhibition key visuals & heritage craft branding",
    tipsZh: "已用 gpt-image-2 实机生成。想换成深色胡桃木或冷灰石材建筑，只需替换 `cinnabar red lacquer` 与 `zelkova wood`，保留 `diagonal shaft of warm golden sunlight` 维持光束戏剧感。",
    tipsEn: "Rendered with gpt-image-2. Swap \"cinnabar red lacquer\" and \"zelkova wood\" for walnut or stone to re-theme while keeping the diagonal sunbeam.",
    media: '/prompts-media/img-07-lacquer-joinery.webp', featured: false,
  },
  {
    id: 'pg-3d-05', slug: 'pg-3d-magnetic-ferrofluid-dune', code: 'PG-3D-05', type: 'prompt', kind: '3d',
    group: "3D 建模 (Three.js)",
    title: "磁流体共振沙丘（Three.js）", title_en: "Magnetic Ferrofluid Resonance Dune",
    summary: "单 InstancedMesh 驱动千余根油亮虹彩金属尖刺，随三颗游走磁极起伏聚散，支持驻波干涉形态切换。",
    summary_en: "A single InstancedMesh of ~1,340 iridescent chrome spikes driven by three orbiting magnetic poles with a standing-wave mode.",
    promptZh: SCENE_05_ZH, promptEn: SCENE_05_EN,
    tags: ["Three.js","InstancedMesh","磁流体","交互3D"], tagsEn: ["Three.js","InstancedMesh","Ferrofluid","Interactive 3D"],
    model: "Claude Sonnet 4.6 / GPT-5 / Gemini Pro（写代码）", aspect: "实时 3D",
    params: ["InstancedMesh (~1340 cones)","iridescence 0.65","3 Gaussian magnetic poles"],
    scenario: "科幻界面动态背景 / 音频可视化装置 / 材质与物理模拟演示", scenario_en: "Sci-fi hero backdrop, audio-reactive stages & physics demos",
    tipsZh: "预览为本场景在 Chromium WebGL 中的真实渲染截图；把提示词中的磁极数量从 3 改成 1 或 5，或调低金属 roughness 到 0.08，能明显改变尖刺簇的聚散节奏。",
    tipsEn: "Poster is rendered from the live scene. Try changing pole count from 3 to 1 or 5, or dropping roughness to 0.08 for sharper mirror spikes.",
    media: '/prompts-media/3d-poster-magnetic-ferrofluid.webp', sceneKey: 'magnetic-ferrofluid', featured: false,
  },
  {
    id: 'pg-3d-06', slug: 'pg-3d-origami-mechanical-lotus', code: 'PG-3D-06', type: 'prompt', kind: '3d',
    group: "3D 建模 (Three.js)",
    title: "折纸机械莲花（Three.js）", title_en: "Origami Mechanical Lotus",
    summary: "五顶点折脊几何体拼出 22 片折纸花瓣，三层花冠按相位差呼吸绽放，花心金色花蕊随开合同步脉动。",
    summary_en: "22 faceted origami petals with a central ridge across three phase-lagged whorls blooming around a golden stamen heart.",
    promptZh: SCENE_06_ZH, promptEn: SCENE_06_EN,
    tags: ["Three.js","折纸几何","程序化动画","交互3D"], tagsEn: ["Three.js","Origami","Procedural Animation","Interactive 3D"],
    model: "Claude Sonnet 4.6 / GPT-5 / Gemini Pro（写代码）", aspect: "实时 3D",
    params: ["Custom BufferGeometry","22 hinge groups","3 phase-lagged whorls"],
    scenario: "品牌开屏交互装置 / 数字艺术展视觉 / 参数化建模教学", scenario_en: "Brand openers, digital art installations & geometry tutorials",
    tipsZh: "预览图为场景真实 WebGL 截图。把 `openAngle` 改为负数可做出反卷花瓣造型；花瓣只有 4 个三角面，修改 w/h/fold 比例时保持 fold 为正以维持折脊凸起。",
    tipsEn: "Poster is a live WebGL capture. Negative open angles curl petals backward; keep fold positive so the central paper crease stays raised.",
    media: '/prompts-media/3d-poster-origami-lotus.webp', sceneKey: 'origami-lotus', featured: false,
  },
];

export function toPlazaItem(item: PromptGalleryItem, idx: number): PlazaItem {
  const content = [
    `## 中文提示词 / Prompt (Chinese)`,
    item.promptZh,
    '',
    `## English Prompt`,
    item.promptEn,
    '',
    `## 参数与建议 / Specs`,
    `- Recommended Model: ${item.model}`,
    `- Aspect / Format: ${item.aspect}`,
    `- Params: ${item.params.join(' | ')}`,
    `- Preview Media: ${item.media}${item.poster ? ` (poster: ${item.poster})` : ''}`,
    `- Interactive Preview: https://note.echohaoran.top/prompts/?item=${encodeURIComponent(item.slug)}`,
    '',
    `## 使用小贴士 / Tips`,
    `- 中文：${item.tipsZh}`,
    `- EN: ${item.tipsEn}`,
  ].join('\n');
  return {
    id: item.id,
    slug: item.slug,
    type: 'prompt',
    title: item.title,
    title_en: item.title_en,
    summary: item.summary,
    summary_en: item.summary_en,
    content,
    url: item.media,
    tags: item.tags,
    author_login: 'echohaoran',
    status: 'approved',
    featured: Boolean(item.featured),
    code: item.code,
    difficulty: item.kind === '3d' ? 2 : 1,
    scenario: item.scenario,
    scenario_en: item.scenario_en,
    group: item.group,
    prep: item.tipsZh,
    verify: `打开预览核对效果是否与媒体一致；复制提示词到目标模型后检查核心材质/光影关键词是否生效。预览地址：https://note.echohaoran.top/prompts/?item=${encodeURIComponent(item.slug)}`,
    copies: 160 + idx * 17,
  };
}

export const PROMPT_GALLERY_PLAZA_ITEMS: PlazaItem[] = PROMPT_GALLERY_ITEMS.map(toPlazaItem);
