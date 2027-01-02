# EchoNote 2027-01-02 每日原创内容产出与实机验证报告

日期：2027-01-02 ｜ 分支：`feat/daily-content-20270102` ｜ 基线提交：`cf33ea8134212105487b72ce08872d0ab5b4a354`

## 1. 去重核查（基线 1062 条 + 本地索引）

- 远程目录基线：`/tmp/echonote-daily-20270102/catalog-items.json`，共 **1062** 条（bot 112、skill 871、prompt 10、mcp 69）。
- 本地交叉比对：对照 `src/data/bot-items.ts`（112 Bots）、`src/data/original-skills.ts`（EN01–EN12）、`src/data/skills-external.json`（859 条第三方 Skill）与 `src/data/prompt-gallery.ts`（10 条画廊预设）。
- 新增 15 个 slug 与基线 1062 条 slug **零重合**。
- 远程 MCP `search_items` 补充查重（带浏览器 UA 调用，避免默认 Python UA 被 403 拒绝）结果：

| 查询关键词 | 命中数 | 说明 |
| --- | ---: | --- |
| webhook signature / svg icon / pseudolocalization / rrule timezone / unicode normalization | 各 0 | EN13–EN17 英文核心词在远程目录均无直接命中 |
| 需求歧义 / 指标口径 / 微文案 / 决策记录 | 各 0 | U005、U006、U008、U009 核心定位无同名同定位 Bot |
| 逐字稿 | 5 | 命中灵感成稿、课程答疑、微信捕手、直播复盘、lark-meeting；均非播客逐字稿保真精校工作流，定位明显不同 |
| ferrofluid / origami lotus / liquid chrome / caustics glass / mortise tenon lacquer | 各 0 | 3 个视觉方向与 2 个 3D 场景在远程目录无重题 |

- 外部 859 条 Skill 单独关键词扫描：EN13（webhook）仅见 `clerk-webhooks`（Clerk 平台接入包装，非通用 HMAC 重放验签审计）；EN15（pseudolocalization / l10n）与 EN17（unicode / homoglyph / bidi）零命中；EN16（rrule / dst）零命中，日历类仅见飞书/Google/CalDAV 操作封装（读写日程工具而非周期规则时区与夏令时测试审计）。

## 2. 15 条新增清单

### 原创 Skill（EN13–EN17，追加至 `src/data/original-skills.ts`）
| Code | Slug | 标题 | skillMd 长度 |
| --- | --- | --- | ---: |
| EN13 | `echonote-skill-webhook-signature-replay-guard` | Webhook 签名校验与重放防护验收（Webhook Signature Guard） | 2419 |
| EN14 | `echonote-skill-svg-icon-sanitize-component` | SVG 图标清洗与组件化封装规范（SVG Icon Sanitizer） | 2861 |
| EN15 | `echonote-skill-pseudolocalization-l10n-qa` | 多语言伪本地化与界面截断测试（Pseudo-localization QA） | 2553 |
| EN16 | `echonote-skill-rrule-timezone-dst-audit` | 周期规则跨时区与夏令时审计（Recurring Rule & DST Audit） | 2690 |
| EN17 | `echonote-skill-unicode-homoglyph-audit` | Unicode 规范化与隐形同形字符审计（Unicode Homoglyph Audit） | 3020 |

### 平台无关 Bot（U005–U009，新增 `src/data/daily-bots-20270102.ts`）
| Code | Slug | 分组 | 标题 | content 长度 |
| --- | --- | --- | --- | ---: |
| U005 | `ambiguity-detective-bot` | 打工人 | 需求歧义侦探 Bot | 1598 |
| U006 | `metric-definition-translator-bot` | 打工人 | 指标口径对齐 Bot | 1761 |
| U007 | `podcast-transcript-editor-bot` | 自媒体 | 逐字稿精校 Bot | 1721 |
| U008 | `ux-microcopy-designer-bot` | 设计 | 体验微文案设计 Bot | 2059 |
| U009 | `decision-log-steward-bot` | 底座 | 关键决策记录官 Bot | 1934 |

### 视觉 Prompt（PG-IMG-05..07、PG-3D-05..06）
| Code | Slug | 类型 | 标题 | 媒体路径 |
| --- | --- | --- | --- | --- |
| PG-IMG-05 | `pg-img-iridescent-glass-still-life` | image | 彩玻折光微距静物 | `/prompts-media/img-05-glass-caustics.webp` |
| PG-IMG-06 | `pg-img-liquid-chrome-botanical` | image | 液态铬金属郁金香雕塑 | `/prompts-media/img-06-liquid-chrome-tulip.webp` |
| PG-IMG-07 | `pg-img-lacquer-joinery-light` | image | 朱漆榫卯几何光束 | `/prompts-media/img-07-lacquer-joinery.webp` |
| PG-3D-05 | `pg-3d-magnetic-ferrofluid-dune` | 3d | 磁流体共振沙丘（Three.js） | `/prompts-media/3d-poster-magnetic-ferrofluid.webp` |
| PG-3D-06 | `pg-3d-origami-mechanical-lotus` | 3d | 折纸机械莲花（Three.js） | `/prompts-media/3d-poster-origami-lotus.webp` |

## 3. AI 生图实跑证明（gpt-image-2）

- 生成方式：本地 Magpie OpenAI 兼容网关 `gpt-image-2`（OpenAI `/v1/images/generations` 接口，size `1536x1024`），未使用任何 SVG 转换或占位图。
- 一致性校验：3 条 `promptEn` 与生成请求发送的 prompt **逐字符完全相等**（脚本比对 `true/true/true`）。
- 3 张图均已用 `view_image` 目视检查：画面与提示词一致、无水印、无乱码文字堆叠。
- 原始 PNG 只保存在 `/tmp/echonote-daily-20270102/raw/`（不进仓库）；压缩 WebP 放入 `public/prompts-media/`。

| Code | 原始 PNG 路径 | 原图尺寸/字节 | 原始 PNG SHA256 | WebP 路径与字节 | WebP 尺寸 |
| --- | --- | --- | --- | --- | --- |
| PG-IMG-05 | `/tmp/echonote-daily-20270102/raw/pg-img-iridescent-glass-still-life.png` | 1536x1024 / 2579091 B | `ae62bb3ffdd1b4c2b79c30325bdb3c966a3451e59e8b2c60f15bd46c8c68f40b` | `/prompts-media/img-05-glass-caustics.webp` (128938 B, q=82) | 1280x854 |
| PG-IMG-06 | `/tmp/echonote-daily-20270102/raw/pg-img-liquid-chrome-botanical.png` | 1536x1024 / 2083181 B | `57ef798645230afe2997141e5b2462c0004d9c4fe784d61fcf372723e732b2ec` | `/prompts-media/img-06-liquid-chrome-tulip.webp` (98676 B, q=82) | 1280x854 |
| PG-IMG-07 | `/tmp/echonote-daily-20270102/raw/pg-img-lacquer-joinery-light.png` | 1536x1024 / 2639427 B | `d5a9569c18874fa84a5c77dd5f30afb315b7dbf1cd72ea60b514cb278fa576d8` | `/prompts-media/img-07-lacquer-joinery.webp` (125272 B, q=82) | 1280x854 |

媒体总预算：`public/prompts-media` 目录全部文件合计 **2,755,384 B**（< 3 MiB = 3,145,728 B）；15 条画廊 `media` 引用文件合计 **2,642,059 B**（< 3 MiB）；目录内 **0 个 .png 文件**。

## 4. Three.js 3D 场景与 Chromium 实机渲染证明

- 新增场景键：`'magnetic-ferrofluid'`（磁流体共振沙丘）与 `'origami-lotus'`（折纸机械莲花），已实现于 `src/scripts/prompt-scenes.ts`，加入 `PromptSceneKey` 联合类型与 `src/lib/prompt-gallery-map.ts` 的 `SCENE_KEYS`（线上 D1 映射同样支持）。
- 场景遵循现有模式：ACESFilmicToneMapping、RoomEnvironment + PMREMGenerator、OrbitControls 阻尼与距离/极角限制、自动旋转、线框遍历、亮暗主题、重置视角、`toggleShape`（形态切换，弹窗按钮显示为「切换形态」）、`setPaused` / `renderOnce` / `dispose` 完整生命周期。
- 渲染脚本：`scripts/render-daily-3d-posters.mjs`（esbuild 打包真实 `createPromptScene` → 本地临时 HTTP 服务 → Playwright + Chromium 实机 WebGL 渲染）。
- Chromium 版本：**161.0.8219.4**；WebGL：**WebGL 2.0 (OpenGL ES 3.0 Chromium)**；Renderer：**ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)**。

| 场景 | 原始海报 PNG（/tmp） | 原始 PNG SHA256 | 像素标准差 | 160×100 采样颜色数 | 线框切换像素均差 | 形态切换像素均差 | 亮主题切换像素均差 | 输出 WebP |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| magnetic-ferrofluid | `/tmp/echonote-daily-20270102/raw/pg-3d-magnetic-ferrofluid-dune-poster.png` | `545c550e0e41b3392d809c799fa3931c77a82f8956bfe22706b3d2b727f04bac` | 47.697 | 5272 | 19.089 | 5.387 | 100.686 | `public/prompts-media/3d-poster-magnetic-ferrofluid.webp` (48692 B, 1280x800) |
| origami-lotus | `/tmp/echonote-daily-20270102/raw/pg-3d-origami-mechanical-lotus-poster.png` | `f735d373aa9dfe82078162ad81f174762462f82e86610e5f697312280d7408dd` | 53.604 | 4463 | 18.704 | 11.214 | 100.298 | `public/prompts-media/3d-poster-origami-lotus.webp` (21316 B, 1280x800) |

额外实机页面验证：在 `npm run build` 产物上用 `astro preview` + Playwright 打开 `/prompts/`，搜索并点击 `PG-3D-06`，弹窗正常打开、挂载 `1216x352` WebGL canvas、形态切换按钮可见，截图保存在 `/tmp/echonote-daily-20270102/raw/live-gallery-PG-3D-06.png`。

## 5. D1 SQL 与 SQLite 预演

- 生成器：`scripts/generate-daily-content-sql.mjs`；输出：`scripts/d1/seed-daily-content-20270102.sql`（15 条 upsert，102,737 B，SHA256 `7d39427556aa681956ebc1105bce646a742b580cc4233bf0fcfe51e0830a23a4`）。
- 列均来自迁移 0001–0006 真实存在的 `items` 列（注意 `items` 表无 `code` 列，`code` 由静态种子在 API 层合并；`prompt_meta` 中完整包含 `title_en`、`summary_en`、`params`、`tagsEn`、`tipsZh`、`tipsEn`、`scenario`、`scenario_en`、`group`、`sceneKey`）。
- 全文（含注释）不含 BEGIN / COMMIT / DELETE FROM / DROP；15 条均为 `INSERT ... ON CONFLICT(slug) DO UPDATE ... WHERE items.type = '<type>'`。
- 预演脚本：`scripts/verify-daily-content-20270102.mjs`（`node:sqlite` `DatabaseSync(':memory:')` 加载 0001、0003、0004、0006）：
  - 两遍执行后全表快照 `deepEqual` 完全一致；15 行恰为 skill/bot/prompt 各 5，`status='approved'`、`visibility='public'`、`is_official=1`、`price_points=0`。
  - 将其中 1 个 slug 改为 `type='tool'` 干扰行后重放 SQL，该干扰行未被篡改、未新增重复行，验证 `WHERE items.type = ...` 生效。
- 仓库既有生成器 `generate-original-skills-sql.mjs`（17 行）与 `generate-prompt-gallery-sql.mjs`（15 行）保持原有列结构并已重新运行同步 SQL；0002 种子迁移未改动。

## 6. 安全审计与验证命令结果

- `node scripts/audit-bot-data.mjs`：PASS。117 个 Bot（含 U005–U009）全部通过 SENSITIVE 正则集扫描，0002 SQL 内存重放仍为 112 行。
- `node scripts/audit-daily-content-20270102.mjs`：PASS。扫描当日 15 条全部字段 + 新 SQL + 媒体大小与哈希，无 API 密钥、Token、邮箱、手机号、非回环 IPv4、个人目录绝对路径、平台绑定敏感品牌词或禁用的难度与评级符号。
- `npx tsc --noEmit`：PASS。
- `npm test`：PASS（50/50）。
- `npm run build` / `npm run build:seo`（含 `npm run verify:seo`）：PASS（中文词条页 1077、英文词条页 1077、sitemap 2217 URL、dist 文件总数 2336 < 5000）。
- `node scripts/verify-delete-legacy-20.mjs`：已同步新基线数量并通过。

机器可读版完整数据见 `docs/daily-content-20270102-proof.json`。
