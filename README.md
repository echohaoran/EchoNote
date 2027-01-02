# EchoNote · AI 百科全书（完全开源）

EchoNote（`https://note.echohaoran.top`）是一个开源的 **AI 百科词条与工具目录**：涵盖 Bot 预设、Skill 技能包、MCP 配置、视觉 Prompt 与 23 款纯前端浏览器小工具，并以 **3D 工业立体书** 形式呈现，同时开放免费的远程 MCP 接口（`/mcp`）。

本项目采用 **Astro 5 静态构建 + Cloudflare Pages Functions + D1 (SQLite) + 可选 R2** 架构，支持完全开源自部署，并内置了 **GitHub 最小权限 OAuth 登录、Private 私人资产库、纯整数积分制（1 元 = 100 积分）与邀请返分** 能力。

---

## 1. 核心特性与边界

- **静态百科与 SEO/GEO**：构建期生成 2,124 个中英词条页与 46 个中英工具页，`sitemap.xml` 保持 2,187 个公开 URL（`/admin` 与 `/me/` 绝不进入 sitemap，且带 `noindex`）。
- **公开 vs 私有（Public / Private）**：
  - `Public` 投稿：`visibility = 'public'`, `status = 'pending'` → 进入 `/admin` 审批队列，管理员批准后才对外展示。
  - `Private` 私有资产：`visibility = 'private'`, `status = 'approved'` → **免审核立即可用**。
    - 公开列表 `/api/items`、全局搜索、首页/分类页合并数据、`/mcp` 远程端点、静态构建与 `sitemap.xml` **全部强制过滤 `visibility = 'public'`**，绝不返回私有条目。
    - 私有条目仅能通过 `/api/me/items`（或 `/api/me/items/:id`）在**本人登录 Session** 下查看、编辑、删除或切换为公开（切为公开自动重置 `status = 'pending'` 进入审批）。
- **最小权限 GitHub OAuth**：仅请求 `read:user` scope（只读基本资料），**绝不请求 `repo` 或任何仓库写权限**。
- **纯整数积分制（零浮点数存储）**：汇率 `1 元 = 100 积分`，所有积分字段与账本流水均为 SQLite `INTEGER`：
  - 公开 Skill 与公开 MCP 默认 `price_points = 0` 永久免费，公开 MCP 远程调用不受付费墙影响。
  - 首次通过 GitHub OAuth 登录自动发放 **100 体验积分**（`welcome_granted` 标记 + `point_ledger.ref_key = 'welcome:u<id>'` 双重幂等，老用户重登绝不重复发分）。
  - 邀请拉新：分享 `https://<域名>/?ref=<邀请码>`，好友通过该链接**首次注册登录**时，好友得 100 首登积分，邀请人再获 **+100 积分**（`ref_key = 'referral:u<referrerId>:u<newUserId>'`，防自邀、防重复绑定，绑定关系终身仅一次）。
  - 积分解锁原创付费项：当管理员将原创项 `is_official = 1` 并设置 `price_points > 0`（如 `10` 积分 = ¥0.1）时，未解锁访客仅看到标题、简介、标签与解锁提示；调用 `POST /api/items/:slug/unlock` 原子扣减余额（`ref_key = 'unlock:u<id>:<slug>'` 幂等，重复解锁不重复扣费，管理员、作者本人免扣）。积分充值通过支付宝「即刻收」（NowPay Direct · `alipay.aipay.nowpaydirect.*`）直连完成：在 `/me/` 选择档位 → `POST /api/billing/nowpay/checkout` 获取托管购买链接 → 支付返回 `https://note.echohaoran.top/me/?pay=return` 后自动触发（或手动点击）`POST /api/billing/nowpay/sync`，服务端 `quota.query` 查询剩余积分额度，再以持久化的幂等 `out_request_no` 调用 `quota.verify` 核销（处理中/超时用原请求号 `quota.refresh` 与原参数恢复），确认 `SUCCEEDED` 后通过 `point_ledger.ref_key = 'nowpay:<out_request_no>'` 强幂等写入 `user_wallets` 与 `point_ledger`（`reason = 'recharge_nowpay'`）。未配置支付宝凭据时 `/me/` 清晰提示「即刻收接口已就绪，待配置支付宝应用凭据后即可发起支付」，不影响首登送 100 与邀请返 100 积分。
- **干净 Header 与个人中心**：首页 `/`、`/en/` 与各分类页保持纯粹 3D 立体书与 Header 导航，无顶部气泡条；登录后 Header 内联显示用户头像、积分余额与「我的空间」入口，积分充值在 `/me/` 页面完成。
- **域名锁定的 `/admin` 管理台**：仅官方域名（代码默认 `note.echohaoran.top`，见 `functions/_lib/admin.ts` 的 `OFFICIAL_HOST`）+ `ADMIN_GITHUB_LOGINS` 白名单双重校验；支持访问量/交互量统计、投稿审批、`is_official` / `price_points`（快捷 0/10/50/100 或任意整数）/ `visibility` 单项定价，以及板块默认定价（带「公开采集与 MCP 保持免费」安全护栏）。

---

## 2. 技术栈与目录

```
src/
  data/seed-items.ts        1,062 条内置目录与 PlazaItem 类型
  layouts/BaseLayout.astro  干净 Header 导航 + 登录态头像/积分/我的空间入口 + JSON-LD
  pages/me/index.astro      「我的空间」个人中心（积分、流水、邀请码、私有库 CRUD、已解锁项）
functions/
  _middleware.ts            ?ref=<CODE> 邀请码写入短期 HttpOnly Cookie
  _lib/auth.ts              HMAC-SHA256 Session Cookie 签名与校验
  _lib/points.ts            积分钱包、账本（ref_key 强幂等）、首登送分、邀请返分、原子扣减
  _lib/submissions.ts       /admin 投稿审批与单项定价 PATCH
  admin.ts                  /admin 页面门禁（仅官方域名 + 管理员白名单）
  mcp.ts                    公开免费 Streamable HTTP MCP（仅返回 visibility='public'）
  api/auth/                 GitHub OAuth（scope=read:user）登录、回调、当前用户、退出
  api/me/items.ts           当前用户资产列表/新建（支持 public / private）
  api/me/items/[id].ts      当前用户单条资产读取/编辑/删除/切换公开或私有
  api/me/wallet.ts          余额、邀请码、积分流水、已解锁列表
  api/items/index.ts        公开词条列表（强制 visibility='public'）与投稿
  api/items/[slug]/unlock.ts 词条解锁查询与积分扣减解锁
  api/admin/pricing.ts      板块定价读取/保存及可选批量应用到原创项
  _lib/alipay-nowpay.ts    纯 Web Crypto RSA2 网关客户端（兼容 PKCS#8 / PKCS#1 私钥、自动验签响应）
  _lib/nowpay-billing.ts   即刻收 quota.query / verify / refresh 核销与 D1 幂等入账
  api/billing/nowpay/plans.ts    GET 档位与凭据状态（未配密钥回退默认 4 档）
  api/billing/nowpay/checkout.ts POST 生成真实购买链接（需登录 + 同源 Origin）
  api/billing/nowpay/sync.ts     POST 核销并入账（需登录 + 同源 Origin）
db/migrations/              幂等迁移 SQL（同步副本位于 migrations/）
migrations/                 Wrangler D1 migrations apply 使用的编号迁移
```

---

## 3. 数据库结构

初始表见 `migrations/0001_init.sql`，分析与积分扩展见 `db/migrations/002_admin_metrics.sql` 与 `db/migrations/003_points_privacy_referral.sql`（对应 `migrations/0005_admin_metrics.sql` 与 `migrations/0006_points_privacy_referral.sql`）。

> **SQLite 迁移注意**：`ALTER TABLE ... ADD COLUMN` 不支持 `IF NOT EXISTS`。使用 `npx wrangler d1 migrations apply <DB_NAME> --remote` 按序执行 `migrations/0001..0006` 即可天然幂等（Wrangler 通过 `d1_migrations` 表记录已执行版本）；若手工在已有库执行 SQL，请先运行 `PRAGMA table_info(items)` 与 `PRAGMA table_info(users)`，只补缺失列。

核心表与新增列：
- `items`：新增 `visibility`（`'public'|'private'`，默认 `'public'`）、`is_official`（`0|1`）、`price_points`（整数，默认 `0`）。
- `users`：新增 `referral_code`（8 位大写字母数字唯一短码，登录时懒生成）、`referred_by_user_id`（推荐人 `users.id`，终身仅绑定一次且不能是自己）、`welcome_granted`（`0|1`）。
- `user_wallets`：`user_id` 主键，`balance_points`、`total_earned`、`total_spent`（全 `INTEGER`）。
- `point_ledger`：积分流水，`ref_key TEXT UNIQUE` 保证并发重试或网络重放绝不重复发分/扣费；`reason` 包含 `welcome_bonus` / `referral_reward` / `item_unlock` / `recharge_nowpay` / `admin_adjust`。
- `user_unlocks`：`(user_id, item_slug)` 联合主键记录已购解锁。
- `section_pricing`：`section_key`（`skill`/`bot`/`mcp`/`prompt`/`tool`）默认原创定价策略与 `official_only` 开关。

---

## 4. 一键自部署到个人 Cloudflare Pages + D1 + GitHub OAuth

### 4.1 前置条件
1. Fork 或克隆本仓库到你的 GitHub 账号：`git clone https://github.com/<you>/EchoNote.git && cd EchoNote && npm install`。
2. 本地安装 Wrangler 并登录自己的 Cloudflare 账号：`npx wrangler login`。
3. 打开 GitHub → Settings → Developer settings → OAuth Apps → New OAuth App：
   - **Homepage URL**：`https://<你的自定义域名>/`（或 Pages 分配的 `https://<project>.pages.dev/`）
   - **Authorization callback URL**：`https://<你的自定义域名>/api/auth/callback`
   - **Permissions / Scopes**：应用只申请 `read:user`，无需勾选其他权限。

### 4.2 创建 D1 数据库并绑定
```bash
# 1. 创建你自己的 D1 数据库
npx wrangler d1 create my-echonote-db
```
将命令输出的 `database_id` 填入本地 `wrangler.toml`（可从 `wrangler.toml.example` 复制）：
```bash
cp wrangler.toml.example wrangler.toml
# 编辑 wrangler.toml：把 [[d1_databases]] 的 database_name 改为 my-echonote-db，database_id 改为刚生成的 UUID
```
并在 Cloudflare Dashboard → **Workers & Pages → 你的 Pages 项目 → Settings → Functions → D1 database bindings** 中绑定：
- 变量名：**`DB`**（代码通过 `context.env.DB` 访问）
- 数据库：选择 `my-echonote-db`（Production 与 Preview 均可绑定）

执行 D1 迁移（按序自动建表加列）：
```bash
# 本地预览库迁移
npx wrangler d1 migrations apply my-echonote-db --local

# 远端生产库迁移
npx wrangler d1 migrations apply my-echonote-db --remote
```

（可选）若要支持在投稿页直接上传 Prompt 示例图片/视频到 R2：
- 创建一个 R2 桶，在 Pages → Settings → Functions → R2 bucket bindings 绑定变量名 **`MEDIA_BUCKET`**。不绑定时仍可正常粘贴 `https://` 媒体外链。

### 4.3 创建 Pages 项目与配置环境变量
在 Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git，选择你的仓库：
- Framework preset：`Astro`（或 `None`）
- Build command：`npm run build`
- Build output directory：`dist`

然后在 **Settings → Environment variables** 中配置以下变量（Production 与 Preview，敏感项点 **Encrypt**）：

| 变量名 | 必填 | 说明 |
| --- | --- | --- |
| `GITHUB_CLIENT_ID` | 是 | GitHub OAuth App 的 Client ID |
| `GITHUB_CLIENT_SECRET` | 是 | GitHub OAuth App 的 Client Secret（加密保存） |
| `SESSION_SECRET` | 是 | 随机生成的 ≥32 位长字符串（如 `openssl rand -hex 32`），用于 HMAC-SHA256 签名 Session Cookie |
| `ADMIN_GITHUB_LOGINS` | 是 | 管理员 GitHub 用户名白名单，多个用英文逗号分隔，例如 `your_github_login` |
| `ALIPAY_NOWPAY_PRODUCT_ID` | 否 | 即刻收小程序商品详情页复制的 `out_product_id`（默认 `DIRECT_c9d43845498f381785c4c7a4b221cb37`） |
| `ALIPAY_APP_ID` | 充值必填 | 支付宝开放平台应用 `app_id`（须与即刻收商品所属商户一致，且已开通即刻收接口权限） |
| `ALIPAY_PRIVATE_KEY` | 充值必填 | 应用私钥（支持 PKCS#8 `BEGIN PRIVATE KEY` 或 PKCS#1 `BEGIN RSA PRIVATE KEY`，PEM 或裸 Base64，Encrypt 保存） |
| `ALIPAY_PUBLIC_KEY` | 充值必填 | **支付宝公钥**（开放平台「接口加签方式」中查看，非应用公钥；PEM `BEGIN PUBLIC KEY` 或裸 Base64，Encrypt 保存） |
| `ALIPAY_GATEWAY_URL` | 否 | 网关地址，默认 `https://openapi.alipay.com/gateway.do`（沙箱联调时可覆盖） |

> **自部署注意官方域名**：`/admin` 页面与 `/api/admin/*` 默认强制校验 `OFFICIAL_HOST = note.echohaoran.top`（防止 `*.pages.dev` 绕过）。若你希望在自己的自定义域名上使用 `/admin`，请将 `functions/_lib/admin.ts` 中的 `OFFICIAL_HOST` 改为你的域名；不修改时 `/admin` 返回 403 不影响任何前台功能。改完环境变量后请在 Pages 后台触发一次 **Retry deployment** 使其生效。

本地联调：
```bash
cp .env.example .dev.vars   # 填入本地 OAuth App（回调 http://localhost:8788/api/auth/callback）与 SESSION_SECRET
npm run dev                 # 纯前端预览
npm run dev:pages           # 构建 + wrangler pages dev dist（联调 Functions + D1 + OAuth）
```

---

## 5. 安全与隐私设计

- **Session Cookie**：`HttpOnly; Secure; SameSite=Lax`，HMAC-SHA256 签名，有效期 7 天；OAuth `state` Cookie 严格防 CSRF；`oauth_next` 回跳路径强制限制站内 `/` 前缀防开放重定向。
- **私有资产强隔离**：所有公开 SQL 查询显式带 `COALESCE(visibility, 'public') = 'public'`，私有内容不会在公开列表、搜索、`/api/items` 合并数据、`/mcp` 资源列表或静态 HTML 中出现；`/api/me/items*` 严格校验 `author_id = session.uid`。
- **CSRF 与域名保护**：`/admin` 所有写操作（PATCH/POST/DELETE）要求官方域名 `Origin`/`Referer` 同源校验；`*.pages.dev` 访问 `/admin` 或 `/api/admin/*` 一律返回 403。
- **XSS 防护**：所有 SQL 使用 `.bind()` 参数化绑定；前端渲染用户投稿一律使用 DOM `textContent`。
- **零明文密钥**：`.dev.vars`、`.env`（除 `.env.example`）、`wrangler.toml` 均已加入 `.gitignore`；仓库中的 `.env.example` 仅含占位符。

---

## 6. 测试与上线验证

```bash
npm run check          # tsc --noEmit 类型检查
npm test               # Node 内置 test runner 全量单测（鉴权、积分幂等、邀请防刷、私有隔离、解锁扣费）
npm run build          # Astro 静态构建
npm run verify:seo     # 校验 2,124 词条页 + 46 工具页 + sitemap 2,187 URL + ads.txt + 零外露静态目录
```

## License
MIT — 欢迎 Fork、自部署与贡献。

---

## 7. 支付宝「即刻收」积分包充值联调说明（2027-01-02）

采用官方 **即刻收直连模式**（`https://aipay.alipay.com/docs/vibe-pay/nowpay/direct/nowpay-direct.md`）：

- **官方接口清单**（业务参数全部放入 `biz_content` JSON，公共参数 `charset=UTF-8`、`sign_type=RSA2`、`version=1.0`、`format=json`，`POST application/x-www-form-urlencoded`）：
  - `alipay.aipay.nowpaydirect.charge.query`：入参 `out_product_id`；返回 `capability_status`（仅 `ENABLED` 允许新增购买）、`billing_mode`（积分包为 `QUANTITY`）、`quota_unit`（`POINT`）与 `charging_options[]`（`sku_id` / `display_name` / `price` / `quota_amount`）。
  - `alipay.aipay.nowpaydirect.purchase.create`：入参 `out_request_no`、`out_product_id`、`external_buyer_id`（本站统一为 `echonote_u<user.id>`）、可选 `sku_id`、可选 `callback_url`（HTTPS，本站为 `https://note.echohaoran.top/me/?pay=return`）；返回 `purchase_url`、`purchase_qr_code`、`expire_time`。应用不传价格，价格由即刻收托管购买页校验。
  - `alipay.aipay.nowpaydirect.quota.query`：入参 `out_product_id`、`external_buyer_id`；返回 `quota_unit`、`total`、`used`、`remaining`（`remaining` 已扣除预占，不能直接 `total - used`）。
  - `alipay.aipay.nowpaydirect.quota.verify`：入参 `out_request_no`、`out_product_id`、`external_buyer_id`、显式正整数 `amount`、`consume_reason`（≤256 字符）；只有 `code=10000` 且 `consume_status=SUCCEEDED` 才确认核销成功。
  - `alipay.aipay.nowpaydirect.quota.refresh`：入参原 `out_request_no`、`out_product_id`、`external_buyer_id`；用于超时、`PROCESSING` 或结果未知时恢复原核销结果，绝不换号重扣。
- **安全与幂等保证**：
  - 网关返回必须先通过 `ALIPAY_PUBLIC_KEY` 做 RSA2 验签（按响应原文提取业务 JSON 字符串参与验签），验签失败直接拒绝入账。
  - 核销前先落库 `nowpay_consume_requests`（`CREATE TABLE IF NOT EXISTS` 自动建表，无新增迁移负担）保存原 `out_request_no`、`amount`、`consume_reason`；若服务中断或返回 `pending: true`，下次同步会优先用原请求号和原参数恢复。
  - 确认核销成功后才调用 `creditPoints` 入账，`point_ledger.ref_key = 'nowpay:<out_request_no>'` 唯一约束保证网络重放、双击或并发请求绝不重复加分。
- **Echo 配置步骤**：在 Cloudflare Pages `echonote` → Settings → Environment variables（Production，勾选 Encrypt）填入 `ALIPAY_APP_ID`、`ALIPAY_PRIVATE_KEY`、`ALIPAY_PUBLIC_KEY` 并重新部署（Retry deployment）后，登录 `https://note.echohaoran.top/me/` 购买 ¥1.00 Lite 档（100 积分）测试闭环；管理员也可在 `https://note.echohaoran.top/admin` 的「E · 支付宝『即刻收』充值通道状态」面板确认三项凭据均已配置。
