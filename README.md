# MeowAI 精选广场（note.echohaoran.top）

投放 **Prompt / 小工具 / MCP / Bot 预设提示词** 的精选站。不做论坛、评论楼或社区动态，只提供 **GitHub OAuth 登录 + 用户投稿 + 极简审核**。

## 技术栈与目录

- **前端**：Astro 5（`output: 'static'` 纯静态构建）+ 原生 TypeScript + CSS Custom Properties
- **API**：Cloudflare Pages Functions（`functions/api/`），不依赖 Node `crypto`，全部使用 Web Crypto API
- **数据库**：Cloudflare D1（SQLite），无 D1 绑定时自动回退到 `src/data/seed-items.ts` 内置示例数据

```
src/
  data/seed-items.ts        1,062 条内置目录（bot 112 / skill 871（含 EN01–EN12 原创 12 条）/ mcp 69 / prompt 10 / tool 0；另有 23 个本地交互工具页）
  layouts/BaseLayout.astro  跨站统一导航 + 登录状态 + 黑底页脚 + 设计 Tokens
  pages/index.astro         广场首页（筛选、搜索、一键复制、详情弹层）
  pages/submit.astro        投稿页（GitHub 登录引导 + 表单 + 我的投稿）
  pages/admin/index.astro   极简审核页（仅管理员可见可操作）
migrations/0004_prompt_gallery_fields.sql  新增 kind/prompt_en/media_url/poster_url/model/aspect/prompt_meta 支持 Prompt 成果示例画廊
migrations/    _lib/                     HMAC-SHA256 Session 签名/验证、Cookie、JSON 响应与校验
  api/auth/github.ts        发起 GitHub OAuth（带 CSRF state Cookie）
  api/auth/callback.ts      换 token、upsert users、签发 HttpOnly Session Cookie
  api/auth/me.ts            当前登录用户信息（含 is_admin）
  api/auth/logout.ts        清除 Session Cookie
  api/items/index.ts        GET 已审核列表（支持 type/q，D1 不可用时回退种子）/ POST 登录投稿（写入 pending）
  api/items/mine.ts         GET 当前用户自己的投稿及审核状态
  api/admin/items/index.ts  GET 管理员按状态查看投稿列表
  api/admin/items/[id].ts   PATCH 管理员通过 / 驳回投稿
migrations/0001_init.sql    users 与 items 建表 SQL
```

## 数据库表摘要

- `users`：`id`, `github_id` (UNIQUE), `login`, `name`, `avatar_url`, `is_admin`, `created_at`
- `items`：`id`, `slug` (UNIQUE), `type` (`prompt|skill|tool|mcp|bot`), `title`, `summary`, `content`, `url`, `tags` (JSON 字符串), `author_id`, `author_login`, `status` (`pending|approved|rejected`), `featured`, `created_at`, `updated_at`

## 本地开发

```bash
npm install

# 纯前端预览（/api/* 不可用时前端自动回退到种子数据，完整展示/搜索/复制）
npm run dev

# 构建 + 用 Wrangler 本地运行 Pages Functions（含 D1 模拟）
cp wrangler.toml.example wrangler.toml   # 填入本地占位的 database_id
cp .dev.vars.example .dev.vars           # 填入真实 OAuth 配置（.dev.vars 已被 gitignore）
npx wrangler d1 migrations apply meowai-plaza --local
npm run build
npx wrangler pages dev dist
```

## 部署到 Cloudflare Pages（上线前需配置）

1. **推送仓库**（由站长手动执行 `git push`），在 Cloudflare Dashboard → Workers & Pages 创建 **Pages** 项目并关联仓库：
   - Framework preset：`Astro`（或 None）
   - Build command：`npm run build`
   - Build output directory：`dist`
2. **创建 D1 数据库并执行迁移**：
   ```bash
   npx wrangler d1 create meowai-plaza
   # 将返回的 database_id 填入 Pages 项目绑定或本地 wrangler.toml
   npx wrangler d1 migrations apply meowai-plaza --remote
   ```
3. **绑定 D1**：Cloudflare Pages 项目 → Settings → Functions → D1 database bindings → 变量名填 **`DB`**，选择刚创建的数据库（Production 和 Preview 都建议绑定）。
4. **填写 4 个环境变量**（Pages 项目 → Settings → Environment variables，勾选 Production / Preview 后点 **Encrypt**）：

   | 变量名 | 说明 |
   | --- | --- |
   | `GITHUB_CLIENT_ID` | GitHub OAuth App 的 Client ID |
   | `GITHUB_CLIENT_SECRET` | GitHub OAuth App 的 Client Secret（加密保存） |
   | `SESSION_SECRET` | 随机生成的 ≥32 位长密钥，用于 HMAC-SHA256 签名 Session Cookie（可用 `openssl rand -hex 32` 生成） |
   | `ADMIN_GITHUB_LOGINS` | 有审核权限的 GitHub 登录名，多个用英文逗号分隔，例如 `echohaoran` |

   环境变量改完后需 **重新部署（Retry deployment）** 才会生效。

## GitHub OAuth App 配置

在 GitHub → Settings → Developer settings → OAuth Apps → New OAuth App：

- **Application name**：`MeowAI 精选广场`（自定义）
- **Homepage URL**：`https://note.echohaoran.top/`
- **Authorization callback URL**：`https://note.echohaoran.top/api/auth/callback`（必须与线上域名完全一致）

本地联调 OAuth 时可额外建一个开发用 OAuth App，回调填 `http://localhost:8788/api/auth/callback`（对应 `wrangler pages dev dist` 的端口）。

## 安全说明

- Session Cookie 带 `HttpOnly; Secure; SameSite=Lax`，HMAC-SHA256 签名并校验过期时间（7 天）。
- OAuth 回调强制校验 `state` Cookie（防 CSRF）。
- 所有 SQL 均使用 `.bind()` 参数化绑定，不拼接用户输入。
- 前端渲染用户投稿一律使用 `textContent` / DOM API，不拼接 HTML，避免存储型 XSS。
- `.env`、`.dev.vars`、`wrangler.toml` 均已加入 `.gitignore`，仓库内不提交任何真实密钥。


## Prompt 成果示例投稿与画廊展示（2026-12-31 更新）

- **绑定与存储**：
  - 数据库：D1 `echonote-db`（绑定名 `DB`），新增列 `kind`（`image|video|3d`）、`prompt_en`、`media_url`、`poster_url`、`model`、`aspect`、`prompt_meta`（JSON 存 `title_en/summary_en/params/tagsEn/tipsZh/tipsEn/...`）。
  - R2：Pages 绑定桶 `bucket` 到变量名 `MEDIA_BUCKET`；上传接口 `POST /api/upload-media`（需 GitHub 登录，白名单 MIME + 魔数校验，图片 ≤8MB、MP4 ≤50MB）写入独立前缀 `echonote/prompts/<userId>/<uuid>.<ext>`，公网 URL 为 `https://images.echohaoran.top/<key>`。未绑定 R2 时返回 503，前端仍支持粘贴外链 URL。
- **投稿 `/submit/`**：选择「提示词」（`nav.z.prompt`）后隐藏卡片图标选择，改为填写提示词成果示例（文件直传 R2 或外链 URL、可选封面、13 种标准比例或自动识别、推荐模型、中文与英文提示词等），右侧实时显示与画廊一致的预览卡片和完整弹窗。
- **审核与展示**：新投稿仍为 `pending`；管理员在 `https://note.echohaoran.top/admin` 审批工作台审核通过后状态改为 `approved`。`/prompts/` 页面会将静态 `PROMPT_GALLERY_ITEMS` 与 `GET /api/items?type=prompt` 返回的已审核 D1 数据按 `slug` 合并展示。
- **自适应排版与毛玻璃**：弹窗统一根据 `aspect` 元数据与媒体实测尺寸（`naturalWidth` / `videoWidth`）自动判定 `landscape`（6 种横屏）、`square`（1:1）或 `portrait`（6 种竖屏）布局，并采用作品模糊放大铺底 + 毛玻璃遮罩替代纯黑留白。


## 静态 SEO 页、互链与联盟配置（2027-01-01 更新）

- **全站词条静态详情页**：构建期为 `SEED_ITEMS` 全部 1,062 条词条生成中文 `/terms/<slug>/` 与独立英文 `/en/terms/<slug>/` 静态 HTML（共 2,124 个词条页）。每页无需执行 JS 即可读取完整 `<h1>`、中英摘要、分类/标签、完整正文/提示词/配置、使用前准备、验收标准、5 条相关词条内链、`DefinedTerm` + `BreadcrumbList` JSON-LD，以及成对真实存在的 `hreflang`（`zh-CN` / `en` / `x-default`）。
- **23 个工具页 SEO**：保留原交互工作台 `/tools/<slug>/`，补全 `SoftwareApplication` + `BreadcrumbList` JSON-LD、无 JS 可见功能说明，并新增 `/en/tools/` 与 `/en/tools/<slug>/` 英文静态页。
- **3D 立体书与静态索引并存**：首页 `/` 与 `/en/` 保留 Three.js 3D 立体书体验，首屏 HTML 同时输出工具直达 `<a>` 与可展开的词条 `<a>` 索引；`/terms-index/`、`/en/terms-index/` 汇总全部静态词条与工具 URL；抽屉内新增「打开独立详情页」链接。
- **Cloudflare Web Analytics**：`BaseLayout.astro` 全站 `<head>` 注入 `beacon.min.js`（`spa: true`，无 Cookie 弹窗）。
- **三站互链与联盟插槽**：`CrossSitePromo.astro` 按词条/工具分类匹配 EchoBlog 已验证的真实长文 URL（带 `utm_source=echonote`）与 EchoHome 入口；`ToolResourceSlots.astro` 读取 `src/data/affiliate-links.json` 配置联盟链接（无配置时自动隐藏，仅展示官方直链并标注 `rel="sponsored"` 规则），严禁填写未核实的联盟 ID。`/privacy/` 提供 Cookie、Cloudflare Analytics、未来 AdSense 与联盟推广合规说明。
- **Sitemap 与验证**：`sitemap.xml` 覆盖全部 2,187 个静态 URL（首页、`/en/`、5 个中文分类、5 个英文分类、索引页、工具页、词条页、隐私页等）。
  - `npm run check && npm test`
  - `npm run build:seo`（构建并运行 `scripts/verify-seo-build.mjs` 全量核查 `dist/` 内 2,170 个词条/工具页 HTML 标签、JSON-LD、beacon、内链与 sitemap 覆盖，确保 `dist/` 总文件数 < 5,000）。


## 管理台 `/admin` 与访问/交互统计（2027-01-02 更新）

- **入口与访问控制**：仅支持手动访问 `https://note.echohaoran.top/admin`（无前台导航/页脚链接，不进 `sitemap.xml` / `llms.txt`）。`functions/admin.ts` 在服务端强制校验 `hostname === 'note.echohaoran.top'`（`*.pages.dev`、localhost 等直接返回 403），校验 HMAC Session 与 `ADMIN_GITHUB_LOGINS`（空值 fail-closed）。未登录返回极简 401 门禁页，非白名单账号返回带退出按钮的 403 页，绝不输出控制台 HTML 或业务数据。
- **登录回跳**：`GET /api/auth/github?next=/admin` 将安全站内路径写入 `oauth_next` Cookie，OAuth 回调完成后跳回 `/admin`（拒绝 `//evil.com` 等开放重定向）。
- **统计**：D1 表 `analytics_daily` 按 `(day, metric_type, target_path)` 天级 upsert（Asia/Shanghai 时区，不存 IP/PII），迁移文件 `db/migrations/002_admin_metrics.sql`（同步副本 `migrations/0005_admin_metrics.sql`）。公开上报接口 `POST /api/metrics/track`（仅正式域名、白名单事件、长度/频率限制、忽略 bot UA 与 `/admin`）。
- **管理 API**：`/api/admin/overview`、`/api/admin/submissions`、`/api/admin/submissions/:id`（以及兼容的 `/api/admin/items*`），全部强制域名校验 + 管理员 Session + 写操作同源 `Origin/Referer` 防 CSRF。审批通过后前台 `/api/items` 立即对外展示。
- **无广告与隐身**：`/admin` 完全由 Function 输出（不生成 `dist/admin/index.html` 静态页以防绕过鉴权），不加载 AdSense、Cloudflare Web Analytics 或前台统计脚本；`robots.txt` 明确 `Disallow: /admin` 与 `Disallow: /api/admin/`。
