# `/skills/` 外部技能索引同步说明（分支 `feat/skills-sh-clawhub`）

## 1. 域名核实结论（2026-12-30 实测）

| 来源 | 实际入口 | 说明 |
| --- | --- | --- |
| `skill.sh` | **不可用 / 停放待售** | 经代理返回跳转 `/lander` 的壳页，直连 `/lander` 307 跳转到 `https://www.afternic.com/forsale/skill.sh`（域名挂牌出售）。**未采用**。 |
| `skills.sh` | `https://www.skills.sh/`（`skills.sh` 308 跳转至此） | Vercel 出品的 Agent Skills Directory（页面标题 `The Agent Skills Directory`）。**已采用此域名**。 |
| ClawHub | `https://clawhub.ai/`（`clawhub.com` / `www.clawhub.ai` 307 跳转至此） | OpenClaw 官方技能市场（`llms.txt` 声明为 OpenClaw skills and plugins public registry，源码 `github.com/openclaw/clawhub`）。**已采用 `clawhub.ai`**。 |

## 2. 抓取接口、库存量与限制

### skills.sh
- **公开库存**：`https://www.skills.sh/sitemap.xml` 指向 `sitemap-skills-1.xml` 与 `sitemap-skills-2.xml`，各 10,000 个 URL，**共 20,000 个技能详情页 URL**（另有 `sitemap-owners.xml` 15,191 个作者页）。
- **REST API 限制**：`/api/v1/skills` 系列接口均返回 `401 authentication_required`（需 Vercel OIDC Token），未使用任何凭据、未绕过认证。
- **本次抓取方式与数量**：抓取公开首页内嵌热榜 `initialSkills`（600 条，`source` / `skillId` / `installs` / `isOfficial`）以及公开 8 个主题页（`react`、`nextjs`、`design`、`mobile`、`agent-workflows`、`databases`、`testing`、`marketing`）中的技能链接，去重后得到 **628 个候选**；逐页请求公开详情 HTML 提取 `application/ld+json` 描述、安装命令、GitHub Stars、First Seen、Security Audits 与主题标签，**成功收录 628 条，0 失败**。
- **未抓全原因**：剩余约 19,372 条不在首页热榜或精选主题页前 20–24 名中；因公开 API 需 OIDC 认证且任务要求优先覆盖热门/精选/主要分类，故未对全部 2 万个详情页做全站遍历。

### ClawHub
- **合规约束**：`https://clawhub.ai/robots.txt` 明确声明 `Disallow: /api/`，同时 `Allow: /v1/feeds/skills`。因此**全程未抓取 `/api/` 路径**（早期接口探测仅只读验证响应结构，正式数据同步脚本完全遵守 robots 规则）。
- **抓取方式**：
  1. 官方开放订阅源 `/v1/feeds/skills`：返回 1,000 条官方验证发布者（verified / official publisher）技能快照（按 `@owner/pkg` 字典序排列，本脚本取前 250 条用于补全官方作者标记与基线描述）。
  2. 公开网页分类浏览 `https://clawhub.ai/skills?category=<slug>`：遍历官方 14 个分类 slug，SSR HTML 每页最多展示 20 条推荐排序卡片（页面分页使用客户端 Convex RPC，未通过 HTML query 暴露游标翻页），共采集 190 个卡片节点。
  3. 合并去重得到 **414 个候选**，逐个请求公开详情页 `https://clawhub.ai/{owner}/{slug}`，读取页面内嵌序列化元数据与 `Security check` 状态。
- **安全过滤**：
  - 跳过 `isSuspicious: true`（55 条）；
  - 跳过 `Security check` 非 `Clean` 的条目（例如显示 `Review` 需要人工复核的条目，137 条）；
  - 最终收录 **231 条**（后续重跑验证候选数会因推荐页实时变化在 414–429 之间浮动）（详情页请求全部成功，部分命中本地缓存）。
- **未抓全原因**：ClawHub 全站真实技能库存远大于 237（例如 `self-improving` 单分类下非推荐序的长尾条目、官方 feed 第 251–1000 名未做全量详情核验）；受 robots 对 `/api/` 的禁止约束，未使用分页 API 遍历全库。

## 3. 版权与安全处理

- **只索引公开元数据**：标题、简介（截断至 220 字符）、作者/仓库、分类标签、安装命令、版本/许可证、安装量/Stars/更新时间，以及**原始平台名称 + 原始 URL + 作者/仓库**。不复制第三方 `SKILL.md` 正文，避免版权与隐藏恶意指令扩散。
- **仅第三方社区目录**：原 `S01`–`S04` 原创示例已移除，第三方社区目录共 859 条（skills.sh 628 + ClawHub 231），另有 EchoNote 原创 `EN01`–`EN12` 12 条，全站 Skill 共 871 条，使用编码 `X001+`（skills.sh）与 `C001+`（ClawHub）。
- **敏感信息扫描**：同步前自动剔除包含疑似密钥（`sk-*`、`ghp_*`、`AKIA*`）、私钥、内网 IP（`10.*`、`192.168.*`、`172.16-31.*`）、`<script>` 或 `javascript:` 的内容，并在提交前做了全量二次正则扫描（0 命中）。
- **D1 SQL 刻意放在非自动迁移目录**：`scripts/output/skills-d1-sync.sql` 采用 `INSERT ... ON CONFLICT(slug) DO UPDATE` 幂等写法，仅操作 `type='skill'` 行。**未经 Echo 明确批准，切勿执行远端 D1 写入。**

## 4. 如何重新同步

本机通过代理访问外网时，Node.js fetch 需开启环境代理：

```bash
NODE_USE_ENV_PROXY=1 node scripts/sync-skills-index.mjs
```

产物：
- `src/data/skills-external.json`（前端与 MCP 共用的本地数据源）
- `scripts/output/skills-d1-sync.sql`（离线审阅用幂等 SQL）
- `scripts/skills-sync-report.json`（抓取统计）
