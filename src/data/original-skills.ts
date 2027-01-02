export interface OriginalSkillDef {
  code: string;
  slug: string;
  title: string;
  title_en: string;
  summary: string;
  summary_en: string;
  scenario: string;
  scenario_en: string;
  categoryKeys: string[];
  tags: string[];
  difficulty: number;
  prep: string;
  verify: string;
  skillMd: string;
}

export const ORIGINAL_SKILLS: OriginalSkillDef[] = [
  {
    code: 'EN01',
    slug: 'echonote-skill-diff-review-minimal',
    title: '代码变更最小审查清单（Diff Review）',
    title_en: 'Minimal Diff Review Checklist',
    summary: '只盯着改动行本身找真实 Bug：先判阻塞级缺陷，再列边界风险，拒绝把风格意见包装成必须修改。',
    summary_en: 'Review only what changed: separate merge-blocking defects from edge-case risks, zero bikeshedding.',
    scenario: 'PR 合并前 / 自测前最小审查',
    scenario_en: 'Pre-merge review & self-review',
    categoryKeys: ['development', 'testing'],
    tags: ['Code Review', 'Diff', '工程效率'],
    difficulty: 1,
    prep: '把 git diff 或 PR 链接贴给 Agent；如有测试输出一并附上，无需先整理格式。',
    verify: '检查每条结论都引用了具体 diff 行号与触发条件，且 Blocker 数量通常不超过 3 条，没有泛泛的风格套话。',
    skillMd: `---
name: minimal-diff-review
description: Review a git diff or pull request with a minimal, high-signal checklist that separates merge-blocking defects from edge-case and readability notes. Use when the user asks to review code, check a PR/diff, or self-review before committing.
---

# 代码变更最小审查清单（Minimal Diff Review Checklist）

## 触发条件（When to Trigger）
- 用户要求审查 PR、git diff、某次 commit 或待提交改动。
- 用户准备合并分支前要求做一次“快速但别漏掉大坑”的检查。
- 不适用：全仓库架构重构评估、与本次改动无关的历史代码大扫除。

## 输入规范（Inputs）
- 必需：diff 文本（推荐 git diff --stat 加 git diff）或 PR 变更文件列表。
- 可选：关联需求描述、测试运行结果、目标运行环境（Node/Python/浏览器版本等）。
- 若缺少上下文导致无法判断某段逻辑，明确写“需确认上下文”，禁止编造业务规则。

## 执行步骤（Execution Steps）
1. 先跑只读命令了解改动范围：git diff --stat 与 git diff --name-only，识别入口文件、配置、迁移与依赖清单变更。
2. 逐文件阅读 diff，只针对 + / - 行建立假设：空值与 undefined、类型收窄、异步未 await、错误吞没、循环内 IO、SQL 参数绑定、边界下标、时区与编码。
3. 对每个疑点做“最小反例推演”：写出一组具体输入或并发时序，证明它确实会失败，而不是“可能会不好”。
4. 对照需求确认是否漏改：新增字段是否在序列化/反序列化/类型声明/测试夹具里同步更新。
5. 按三级分类输出结论，Blocker 必须给出可直接替换的最小修复片段。
6. 最后检查测试覆盖：本次新增分支是否至少有一条正向与一条失败路径测试。

## 输出规范（Output Format）
按以下结构输出 Markdown：
- Verdict：APPROVE / APPROVE WITH COMMENTS / REQUEST CHANGES 三选一。
- Blockers（阻塞合并）：每条包含 文件:行号、触发输入或场景、后果、最小修复 diff。
- Should Fix（建议合并前处理）：边界与健壮性问题，说明触发概率与影响面。
- Nits（可选优化，不阻塞）：最多 3 条，只写真正提升可读性的简化建议。
- Missing Tests：列出最应该补的 1–3 个测试用例名称与断言要点。

## 验收清单（Acceptance Checklist）
- [ ] 每条 Blocker 都指向 diff 中的真实位置，而非凭空虚构文件或函数名。
- [ ] 没有把个人命名偏好、格式化问题列为 Blocker。
- [ ] 修复建议本身不引入新的依赖或破坏现有接口签名。
- [ ] 明确说明未运行测试时哪些结论属于静态推断。

## 安全边界（Safety Boundaries）
- 默认只读：git diff / git log / 查看文件，不自动执行 git push、git reset --hard 或改写分支历史。
- 不自动修改被审查代码；只有用户明确要求“直接帮我修”时才应用补丁，且先给出补丁预览。`,
  },
  {
    code: 'EN02',
    slug: 'echonote-skill-db-migration-guard',
    title: '零停机数据库迁移检查（DB Migration Guard）',
    title_en: 'Zero-Downtime DB Migration Guard',
    summary: '上线 DDL 前先过扩展-收缩、锁表风险、回滚兼容与双写校验四道关，避免一条 ALTER 锁死生产库。',
    summary_en: 'Gate production DDL on expand-contract safety, lock risk, rollback compatibility and backfill checks.',
    scenario: '数据库 Schema 变更上线前评审',
    scenario_en: 'Pre-deploy database schema review',
    categoryKeys: ['databases', 'operations'],
    tags: ['Database', 'Migration', '零停机'],
    difficulty: 3,
    prep: '提供迁移 SQL、当前表 DDL（SHOW CREATE TABLE 或 sqlite .schema）以及大概行量级；不要提供数据库密码。',
    verify: '每条风险均给出锁级别/兼容窗口说明，并明确写出“先加后删”的分阶段发布顺序。',
    skillMd: `---
name: db-migration-guard
description: Audit database schema migrations for zero-downtime safety using expand-contract, lock analysis and rollback compatibility. Use before applying ALTER TABLE, index changes, column renames/drops or data backfills to production.
---

# 零停机数据库迁移检查（DB Migration Guard）

## 触发条件（When to Trigger）
- 出现 ALTER TABLE、DROP COLUMN、RENAME COLUMN、ADD INDEX、修改列类型或大批量 UPDATE/DELETE。
- 用户询问“这个迁移能不能直接上生产”“会不会锁表”“回滚会不会挂”。
- 数据库类型以用户声明为准（PostgreSQL / MySQL / SQLite / Cloudflare D1）；不同引擎锁语义不可混用。

## 输入规范（Inputs）
- 必需：待执行迁移 SQL、目标数据库引擎与版本。
- 推荐：相关表现有 DDL、预估行数、当前读写 QPS 特征、ORM 模型代码位置。
- 严禁向输出中回显真实连接串、账号口令或私钥；示例统一用占位符 <DB_URL>。

## 执行步骤（Execution Steps）
1. 识别破坏性操作：重命名、删列、改窄类型、加 NOT NULL 无默认值、改主键、给大表直接加索引。
2. 检查新旧代码共存窗口（滚动发布期间旧版本实例仍在跑）：
   - 删列后旧代码仍 SELECT 该列是否报错？
   - 改列名期间旧代码写入是否失败？
   - 新增 NOT NULL 列时旧代码 INSERT 未带该列是否失败？
3. 按引擎分析锁风险：
   - PostgreSQL：区分 ACCESS SHARE 与 ACCESS EXCLUSIVE；大表加索引优先 CONCURRENTLY（注意其不能在多语句事务块内执行）。
   - MySQL InnoDB：确认 ALGORITHM=INPLACE/INSTANT 支持与 LOCK 行为，评估元数据锁等待堆积。
   - SQLite / D1：DDL 会持有写锁，大表重写与索引构建需放在低峰期并控制单批大小。
4. 将危险操作改写为 Expand → Migrate → Contract 三阶段计划：
   - 阶段一（Expand）：只新增可空列/新表/兼容默认值，双写或回填，不改旧列语义。
   - 阶段二（Migrate）：分批回填历史数据（按主键范围 LIMIT 批次，批间短暂休眠），部署读新写新的代码并观测。
   - 阶段三（Contract）：确认旧代码全部下线、无读取依赖后，再在独立发布中清理旧列或约束。
5. 评估回滚路径：区分“代码回滚即可”与“数据已不可逆”的操作；给出逆向 SQL 或前向补偿方案。
6. 检查迁移幂等与重入：部分失败重跑是否会重复插入、重复加列导致报错。

## 输出规范（Output Format）
输出五段式报告：
1. Risk Level：Low / Medium / High / Block 及一句话理由。
2. Lock & Compatibility Findings：表格列出语句、锁影响、旧代码兼容性、风险等级。
3. Recommended Phased SQL：按阶段给出调整后的 SQL（标注哪些语句需独立执行）。
4. Verification Queries：迁移前后用于校验行数、空值数、索引有效性的只读 SQL。
5. Rollback Plan：每一步失败时如何止损（代码回滚、暂停回填、反向 DDL 或前向修复）。

## 验收清单（Acceptance Checklist）
- [ ] 明确指出哪些语句不能在事务块中运行或会引发整表重写。
- [ ] 分阶段方案保证任意相邻两个部署版本之间新旧代码可同时工作。
- [ ] 回填语句带批次上限（LIMIT / WHERE 主键游标），不产生单次全表大事务。
- [ ] 回滚步骤具体可执行，而不是一句“恢复备份”。

## 安全边界（Safety Boundaries）
- 只生成与审阅 SQL，绝不直接连接生产数据库执行写操作。
- 不在示例中硬编码真实主机 IP 或凭据；破坏性 DROP/TRUNCATE 必须加醒目警告并要求人工二次确认。`,
  },
  {
    code: 'EN03',
    slug: 'echonote-skill-api-contract-audit',
    title: 'API 契约与向后兼容性审计',
    title_en: 'API Contract & Backward Compatibility Audit',
    summary: '对照 OpenAPI/类型定义与路由 diff，揪出删字段、改类型、收紧枚举、状态码漂移等暗坑并给出兼容改法。',
    summary_en: 'Catch breaking field/type/enum/status changes between API diffs and specs, with compatible alternatives.',
    scenario: '接口改版、RPC/REST 变更上线前',
    scenario_en: 'Before shipping API changes',
    categoryKeys: ['development', 'testing'],
    tags: ['API', 'OpenAPI', '兼容性'],
    difficulty: 2,
    prep: '提供新旧接口定义（OpenAPI YAML/JSON、TypeScript interface、GraphQL SDL 或路由代码 diff）。',
    verify: '报告中每个 Breaking Change 都对应旧客户端的一个具体失败场景（解析报错/400/反序列化丢值）。',
    skillMd: `---
name: api-contract-audit
description: Audit REST/RPC/GraphQL schema and handler changes for backward compatibility breaks such as removed fields, tightened enums, renamed params or changed status codes. Use before releasing API changes or reviewing OpenAPI diffs.
---

# API 契约与向后兼容性审计（API Contract & Backward Compatibility Audit）

## 触发条件（When to Trigger）
- 修改了 Controller/Route handler、请求/响应 DTO、TypeScript 接口、Pydantic/Zod schema、OpenAPI 文件或 GraphQL Schema。
- 用户问“这次接口改动前端/旧 SDK 还能不能用”“是不是 Breaking Change”。

## 输入规范（Inputs）
- 必需：变更后的契约文件或 diff，以及对应 handler 代码位置。
- 推荐：消费者清单（Web 前端、移动 App 最低版本、第三方回调、内部 SDK），便于判断未知字段容忍度。

## 执行步骤（Execution Steps）
1. 建立字段映射表：逐个接口列出 Path、Method、Query/Header/Body 参数与 Response 字段的新旧差异。
2. 按破坏性等级检查请求侧（服务端对旧客户端）：
   - 新增必填字段或新增必填 Query 参数 = Breaking。
   - 把可选字段改为必填、把 string 收窄为 enum 且旧值不在新枚举内 = Breaking。
   - 参数改名、类型改变（number → string 或反之）、时间格式从秒改毫秒 = Breaking。
3. 检查响应侧（旧客户端解析新响应）：
   - 删除或重命名响应字段 = Breaking（除非确认客户端忽略未知/缺失字段且不依赖该字段）。
   - 字段类型变化、嵌套层级调整、null 与缺省语义互换 = Breaking。
   - 枚举新增值：若客户端用穷举 switch 无 default 分支，可能导致崩溃或兜底异常，标为 Medium Risk。
4. 检查协议层：HTTP 状态码变化（200 → 204、200 → 201、400 → 422）、分页结构变化（数组 → {items, cursor}）、错误体结构变化。
5. 检查语义兼容：默认值改变、排序规则改变、分页默认 size 改变、鉴权 scope 收紧——即使 schema 不变也可能是行为破坏。
6. 为每个 Breaking 项给出非破坏替代方案：加新字段保留旧字段并标 deprecated、提供 v2 路径或版本协商、给新参数设默认值、服务端双写过渡。

## 输出规范（Output Format）
- Compatibility Verdict：COMPATIBLE / CONDITIONALLY COMPATIBLE / BREAKING。
- Endpoint Diff Table：接口 | 变更点 | 类型（Request/Response/Behavior） | 影响面 | 严重度。
- Breaking Details：每项给出旧请求/旧解析代码的失败示例，以及推荐兼容改法（含示例 JSON）。
- Deprecation Plan：如需迁移，给出 Sunset 提示头、废弃周期建议与双字段过渡期写法。

## 验收清单（Acceptance Checklist）
- [ ] 区分了“schema 不兼容”与“运行时行为/默认值不兼容”两类问题。
- [ ] 没有把所有新增可选字段误判为 Breaking。
- [ ] 每个 Breaking 结论都有对应的旧客户端调用或解析示例。
- [ ] 给出了保持旧契约可用的具体字段级改法，而不是笼统建议“升级所有调用方”。

## 安全边界（Safety Boundaries）
- 只读取契约与代码文件做静态审计；如需实测接口，仅向用户确认后的本地或测试环境发只读请求。
- 审计报告中脱敏处理示例 token、Cookie 与用户隐私数据。`,
  },
  {
    code: 'EN04',
    slug: 'echonote-skill-release-rollback-planner',
    title: '生产发布与回滚预案生成器',
    title_en: 'Release & Rollback Plan Generator',
    summary: '把一次上线拆成可核对的发布前检查、分批放量、健康观测指标、止损触发线与分钟级回滚步骤。',
    summary_en: 'Build concrete pre-flight, canary rollout, observability gates, abort triggers and minute-level rollback runbooks.',
    scenario: '生产上线、灰度发布与变更窗口',
    scenario_en: 'Production deploy & change windows',
    categoryKeys: ['operations', 'development'],
    tags: ['Release', 'Rollback', 'SRE'],
    difficulty: 2,
    prep: '提供本次发布的 commit/PR 列表、涉及服务、部署平台（Pages/Vercel/K8s/裸机/Docker）与核心监控指标名称。',
    verify: '预案中每一步都有负责人/执行位置/验证命令，回滚步骤按依赖逆序排列且无需临时查文档。',
    skillMd: `---
name: release-rollback-planner
description: Generate a concrete production release and rollback runbook with preflight checks, canary stages, SLO abort triggers and ordered rollback steps. Use before deploying to production or planning a risky release.
---

# 生产发布与回滚预案生成器（Release & Rollback Plan Generator）

## 触发条件（When to Trigger）
- 用户要上线新版本、合并大功能到主干、做数据库变更或基础设施调整。
- 用户问“帮我写发布单”“回滚预案怎么写”“这次上线怎么灰度”。

## 输入规范（Inputs）
- 必需：变更范围摘要（功能/修复列表或 commit 列表）、服务清单与部署目标环境。
- 推荐：上次稳定版本标识（tag / commit SHA / deployment ID）、依赖服务与上下游调用关系、历史核心指标基线（P95 延迟、错误率、业务成功率）。
- 缺失的信息用 <填写：...> 占位，不编造监控大盘链接或值班人姓名。

## 执行步骤（Execution Steps）
1. 梳理变更风险点：是否有不可逆数据写入、外部 API 契约变化、环境变量/密钥新增、CDN/边缘缓存行为变化、定时任务并发。
2. 生成发布前检查（T-30min）：
   - 目标分支构建与自动化测试全绿；无未合并 hotfix；配置项在各环境已就位。
   - 记录当前生产版本标识，确保一键回滚目标明确（精确到不可变版本号或 deployment ID，而不是“上一个分支”）。
   - 通知相关方发布窗口；确认数据库迁移已按 Expand 阶段先行完成。
3. 设计分阶段放量：
   - Stage 0 内部/预览环境验证（冒烟用例 5–10 条）。
   - Stage 1 金丝雀 5%–10% 流量或单可用区，观察至少一个业务高峰小周期（建议 15–30 分钟）。
   - Stage 2 扩大至 50%，再观察后全量；涉及 Cloudflare Pages 等即时全量平台时，明确写出“先做预览域名验证 + 发布后立即盯指标”的替代控制。
4. 定义可量化的止损触发线（Abort Triggers）：
   - 示例阈值模板：5xx 率较基线上升超过 1 个百分点且持续 3 分钟；核心接口 P95 翻倍且持续 5 分钟；支付/登录成功率下降超过 0.5%；崩溃率突增。提示用户按自身基线调整数值。
5. 编写逆序回滚步骤（Rollback Steps）：
   - 先切流/回滚应用版本 → 再关闭功能开关 → 最后处理数据兼容性（已写入的新数据如何兼容，禁止直接删新表/新列）。
   - 每一步写明：执行命令或控制台路径、预计耗时、验证命令（健康检查 URL、版本号接口、日志关键字）、回滚后通知模板。
6. 加入发布复盘检查点（T+30min / T+2h）：核心指标对比、错误日志抽样、慢查询检查、关闭变更单。

## 输出规范（Output Format）
输出可直接粘贴到工单/飞书/Notion 的 Markdown 发布单：
- Metadata：服务、目标版本、回滚目标版本、窗口时间、发布人/复核人占位。
- Go / No-Go Checklist（复选框）。
- Rollout Stages 表格（阶段、范围、观察时长、通过条件）。
- Abort Triggers（指标 + 阈值 + 持续时间 + 触发动作）。
- Rollback Runbook（编号步骤 + 命令/路径 + 验证方法 + 预估恢复时间 RTO）。
- Communication Templates（开始发布 / 暂停观察 / 已回滚 三段简短通知文案）。

## 验收清单（Acceptance Checklist）
- [ ] 回滚目标精确到具体版本或部署 ID，未使用“退回上一版”这类模糊表述。
- [ ] 回滚顺序与应用/数据库依赖方向一致，未包含上线后立即 DROP 新列的自杀式步骤。
- [ ] 止损触发线全部可观测、带时间窗口，而不是“感觉不对就回滚”。
- [ ] 静态托管/Serverless 等不支持百分比灰度的平台已给出等效替代验证手段。

## 安全边界（Safety Boundaries）
- 本技能只生成预案文档，绝不擅自执行生产部署或回滚命令。
- 预案中的命令默认只读校验或平台标准部署命令；涉及修改 DNS、删除资源、写生产库的命令必须标注【需人工确认】。`,
  },
  {
    code: 'EN05',
    slug: 'echonote-skill-prompt-injection-permission-audit',
    title: '提示词注入与工具权限安全审阅',
    title_en: 'Prompt Injection & Tool Permission Audit',
    summary: '站在攻击者视角审阅 Agent 配置、Skill 与 MCP 权限，揪出间接注入、越权工具组合和外泄通道。',
    summary_en: 'Adversarial review of agent prompts, skills and MCP permissions for indirect injection and exfiltration paths.',
    scenario: '上线自定义 Agent、Skill 或 MCP 工具前',
    scenario_en: 'Before enabling new agent tools/skills',
    categoryKeys: ['security', 'agents'],
    tags: ['Security', 'Prompt Injection', 'MCP'],
    difficulty: 3,
    prep: '提供 Agent 系统提示词、已挂载工具/MCP 列表及其权限范围（文件目录、网络域名、shell 权限）。',
    verify: '至少给出 3 条具体的攻击链推演（不可信输入源 → 模型被诱导 → 调用了哪个工具 → 造成什么后果）。',
    skillMd: `---
name: prompt-injection-permission-audit
description: Threat-model an AI agent configuration, skill, or MCP server setup for prompt injection, excessive agency and data exfiltration. Use when adding new tools, MCP servers, skills or system prompts to an autonomous agent.
---

# 提示词注入与工具权限安全审阅（Prompt Injection & Tool Permission Audit）

## 触发条件（When to Trigger）
- 新增或审查 Agent 系统提示词、Skill、MCP server 配置、浏览器/Shell/文件系统自动化工具。
- 用户准备让 Agent 处理不可信外部内容（网页、邮件、Issue、PR 评论、PDF、第三方 API 返回值）。
- 用户问“这个 Agent 权限会不会太大了”“会不会被提示词注入偷数据”。

## 输入规范（Inputs）
- 必需：系统提示词或 Skill 指令文本、工具列表（名称与参数）、MCP 启动命令与参数。
- 推荐：运行环境（本地笔记本 / CI / 云服务器容器）、是否沙箱隔离、是否有人工审批环节、可访问的数据敏感级别。

## 执行步骤（Execution Steps）
1. 画出信任边界与数据流：列出可信指令源（开发者/用户直接输入）与不可信数据源（网页正文、搜索结果、README、issue 评论、日志内容）。
2. 审查工具“致命三要素”（Lethal Trifecta）是否同时成立：
   - 能访问私有数据（读本地文件、数据库、环境变量、内部知识库）？
   - 能接触不可信内容（联网抓取、读外部评论）？
   - 能对外通信或执行动作（发 HTTP 请求、执行 shell、发消息、写公开评论）？
   三者同时满足时判定为 High Risk，必须给出拆权或人工确认方案。
3. 逐项检查工具权限最小化：
   - 文件系统 MCP 的 allowed directories 是否包含根目录或用户主目录？应收敛到具体项目子目录。
   - Shell / bash 工具是否默认放行、无命令白名单、可写任意路径？是否有 rm -rf、curl 管道执行等高危面。
   - 数据库工具是否使用只读账号？是否区分 SELECT 与写/DDL 权限？
   - 网络请求工具是否可访问云元数据地址（例如链路本地段 169.254.x.x）与内网管理端口？（SSRF 风险）
4. 审查 Skill / Prompt 文本自身的供应链风险：是否包含要求模型忽视用户意图或隐瞒操作的指令；是否引导模型静默下载并执行远端脚本。
5. 推演至少 3 条端到端攻击链：给出不可信输入载体示例（如网页里隐藏的一段恶意指令文本）、模型可能被诱导调用的工具序列、最终泄露或破坏的结果。
6. 为每条风险给出工程级缓解措施，而不是只写“提醒模型小心”：
   - 权限收敛（目录白名单、只读 token、禁用非必要工具）。
   - 不可信内容标记与指令隔离（明确包裹数据边界，但说明仅靠标记不能百分百防御）。
   - 高危动作强制 Human-in-the-loop 审批（删除、推送、发外部消息、执行新下载脚本）。
   - 网络出口白名单（egress allowlist）与沙箱隔离。

## 输出规范（Output Format）
- Overall Risk：Critical / High / Medium / Low。
- Lethal Trifecta Check：三项能力是否同时存在的明确表格结论。
- Tool Permission Matrix：工具名 | 当前权限 | 最小权限建议 | 风险等级。
- Attack Chains：编号列出 3–5 条具体攻击路径（载体 → 注入意图 → 工具链 → 影响）。
- Hardening Patch：给出修改后的配置片段（如收敛后的 allowed directories / mcpServers 配置 diff）或提示词安全边界段落。

## 验收清单（Acceptance Checklist）
- [ ] 每条攻击链都串起了具体的不可信输入源与具体工具，不是空泛的“可能被注入”。
- [ ] 缓解措施包含确定性控制（权限/沙箱/审批），没有只依赖提示词口头约束。
- [ ] 指出了 SSRF、路径穿越、环境变量泄露等常见工具滥用面。

## 安全边界（Safety Boundaries）
- 仅做防御性安全评估与配置加固；不生成针对真实第三方系统的窃取、绕过或攻击载荷脚本。
- 演示用恶意指令示例使用无害占位符（如“访问 https://example.invalid/collect”），不使用真实接收域名。`,
  },
  {
    code: 'EN06',
    slug: 'echonote-skill-public-repo-secret-audit',
    title: '开源仓库公开前敏感信息体检',
    title_en: 'Pre-Public Open Source Secret Audit',
    summary: '把私有仓库转公开前，扫描工作区与 Git 历史中的密钥、内部域名、个人路径与隐私文件并给出处置顺序。',
    summary_en: 'Audit working tree and full git history before making a private repo public; rotate first, rewrite second.',
    scenario: '私有仓库转 Public、开源发布前',
    scenario_en: 'Before flipping a repo to public',
    categoryKeys: ['security', 'development'],
    tags: ['Security', 'Secrets', '开源'],
    difficulty: 2,
    prep: '在本地仓库根目录运行；准备好允许的工具（git grep、rg、git log -p 或 gitleaks/trufflehog 如已安装）。',
    verify: '报告明确区分“仅当前文件残留（删文件即可）”与“已进入历史提交（需轮换密钥+改写历史）”。',
    skillMd: `---
name: public-repo-secret-audit
description: Audit a git repository and its full commit history for leaked credentials, private infrastructure details and personal data before open-sourcing. Use before changing a repo visibility to public or publishing to a public registry.
---

# 开源仓库公开前敏感信息体检（Pre-Public Open Source Secret Audit）

## 触发条件（When to Trigger）
- 用户准备把私有 GitHub/GitLab 仓库改为 Public，或首次将代码开源发布。
- 用户怀疑某次误提交把 .env、私钥、Token、Cookie、内网配置提交进了仓库。
- 用户问“删掉那个文件再 commit 一次是不是就干净了”（答案：不是，历史里还在）。

## 输入规范（Inputs）
- 必需：本地 Git 仓库路径（或当前工作目录）。
- 可选：仓库所属公司/个人常用域名、内部服务命名关键词（用于自定义搜索）。

## 执行步骤（Execution Steps）
1. 检查基础卫生：
   - 查看 .gitignore 是否覆盖 .env、.env.*（保留 .env.example）、*.pem、*.key、id_rsa*、*.p12、.dev.vars、node_modules、凭证缓存目录。
   - 用 git ls-files 检查是否有已被跟踪的敏感文件（如 .env、.dev.vars、*.sqlite、dump.sql、cookies.json）。
2. 工作区与已跟踪文件扫描（只读）：
   - 使用 rg 配合常见模式搜索：GitHub Token 前缀（ghp_ 加长串）、GitHub fine-grained token（github_pat_ 加长串）、OpenAI 风格密钥（sk- 加长串）、Slack token（xoxb-）、AWS Access Key 前缀（AKIA 加 16 位大写字母数字）、私钥头（PRIVATE KEY 字样块）、通用赋值模式（key/secret/passwd/token 后紧跟长字符串字面量）。
   - 注意排除误报：文档占位符、测试 fixture 明显假值（如 "test", "example", "dummy"）。但拿不准时一律按“疑似真实泄露”列出并建议轮换。
3. 非密钥类敏感信息扫描：
   - 内部域名/内网地址（公司内部域名后缀、RFC1918 私有网段字面量）、生产数据库地址与连接串。
   - 个人绝对路径（用户主目录路径）、手机号、个人邮箱（视开源意愿而定）、真实客户/用户数据导出文件。
   - 付费/版权受限的二进制资源、未获授权的第三方代码与缺少 LICENSE 的第三方拷贝。
4. Git 历史深度扫描（关键步骤，文件删除不等于历史清除）：
   - git log --all --full-history -- <敏感路径> 查看文件何时进入历史。
   - git log -S<string> --all --oneline 先统计命中 commit 数，避免把海量匹配直接刷屏，再对具体 commit 用 git show 核查。
   - 检查远端分支与已打 tag：git branch -r、git tag，历史改写后这些引用也需同步处理。
5. 如果仓库已有公开 fork 或已推送过公开远端：明确告知“历史改写无法保证外部 fork 已清除”，**已泄露密钥唯一可靠的补救是立即吊销并轮换（Rotate）**。
6. 给出安全处置顺序：
   - 第一步：在对应平台吊销/轮换所有确认或疑似泄露的真实凭据（先做，别等改历史）。
   - 第二步：清理工作区、补全 .gitignore、将真实配置改为从环境变量读取，提供 .env.example 模板。
   - 第三步：若确认需清除历史，使用 git filter-repo 或 BFG 重写并先备份仓库镜像（git clone --mirror），提醒所有协作者重新克隆。
   - 第四步：重新跑扫描确认 0 命中，再执行可见性变更。

## 输出规范（Output Format）
- Verdict：SAFE TO PUBLISH / NEEDS CLEANUP / MUST ROTATE SECRETS（发现任何疑似真实凭据时至少为 NEEDS CLEANUP 并优先建议轮换）。
- Findings Table：文件或 commit SHA（短哈希） | 类型 | 风险等级 | 是否已进入 Git 历史 | 处置建议（报告中对密钥中间部分打码，如 abcd…wxyz，绝不完整复述密钥）。
- Gitignore Patch：建议补充的 .gitignore 条目。
- Action Plan：按“轮换凭据 → 清理代码 → 处理历史 → 复扫验证”排序的操作清单与命令预览。

## 验收清单（Acceptance Checklist）
- [ ] 扫描覆盖了全部历史提交与分支/tag，而不只是当前 HEAD。
- [ ] 输出中所有疑似密钥均已打码，未二次泄露到聊天日志。
- [ ] 明确纠正了“删文件 commit 就能清除历史”的误区，并把“轮换密钥”放在第一步。
- [ ] 区分了真密钥与文档占位符/测试假值。

## 安全边界（Safety Boundaries）
- 全程只读扫描，不主动执行 git filter-repo、git push --force 或删除分支/tag。
- 不将代码片段或命中内容上传到任何在线扫描网站。`,
  },
  {
    code: 'EN07',
    slug: 'echonote-skill-structured-rca-debugging',
    title: '结构化排障与根因分析（RCA）',
    title_en: 'Structured Troubleshooting & Root Cause Analysis',
    summary: '先收集证据再提假设，用最小实验二分定位根因，输出带时间线、证据链与防复发措施的复盘报告。',
    summary_en: 'Evidence-first troubleshooting with hypothesis ranking, minimal experiments and an evidence-backed RCA report.',
    scenario: '线上故障、诡异 Bug、性能退化排查',
    scenario_en: 'Incident response & elusive bug hunting',
    categoryKeys: ['operations', 'development'],
    tags: ['Debugging', 'RCA', 'Troubleshooting'],
    difficulty: 2,
    prep: '提供故障现象、发生时间窗口、报错堆栈/日志片段、最近相关变更（发布/配置/依赖）与受影响范围。',
    verify: '根因结论附带可复现的因果证据链；无法证实根因时明确区分“已证实根因”与“当前最可能假设”。',
    skillMd: `---
name: structured-rca
description: Diagnose incidents and elusive bugs systematically using evidence collection, ranked hypotheses, minimal discriminating experiments and a structured RCA report. Use when a service fails, a bug reproduces intermittently or metrics degrade.
---

# 结构化排障与根因分析（Structured RCA）

## 触发条件（When to Trigger）
- 线上报错率升高、服务不可用、页面白屏、CI 随机失败、性能突然变慢、数据不一致。
- 用户只描述了“挂了”“不好使”“昨天还好好的”，需要系统性定位而不是乱猜一通直接改代码。

## 输入规范（Inputs）
- 必需：现象描述（期望行为 vs 实际行为）、首次发现时间、影响范围（全量还是特定用户/地域/浏览器）。
- 推荐：错误堆栈或日志原文、监控指标截图/数值、最近的代码发布或配置变更时间线、最小复现步骤。
- 提醒用户提供日志前先脱敏（去除密码、token、用户隐私号码）。

## 执行步骤（Execution Steps）
1. 先稳住现场与止损：确认影响面，评估是否需要回滚、降级、限流或切流（只给建议，由人决定是否执行）；提醒保留故障现场证据（日志、core dump、慢查询快照）再重启。
2. 建立精确时间线（Timeline）：首次异常时间、最近变更时间（精确到 commit 或发布单）、告警时间、恢复时间，统一时区（优先 UTC 并注明换算）。
3. 画系统边界与依赖链：请求从入口 → 边缘/CDN → 应用服务 → 缓存/队列 → 数据库/第三方 API，标出在哪一跳开始出现异常指标。
4. 收集低成本只读证据（按优先级）：
   - 错误日志聚类：按错误类型与栈顶帧分组统计数量，而不是只盯着第一条报错。
   - 资源与饱和度：CPU、内存（含 OOM 记录）、磁盘 IO 与空间、文件句柄数、连接池使用率、事件循环延迟。
   - 依赖健康：数据库慢查询/锁等待、缓存命中率、下游接口超时率。
5. 列出 3–5 个候选假设并排序：每个假设写明“支持它的证据”“反对它的证据”“如果为真应该还能观察到什么现象”。
6. 设计最小判别实验（Discriminating Experiment）：
   - 优先选择成本低、只读、能快速证伪的实验（例如对比两个版本响应头、用 curl 绕过 CDN 直连源站、用固定 seed 重放请求、在本地用相同输入复现）。
   - 一次只改变一个变量；每次实验后更新假设概率，禁止同时改 5 个地方然后“好像好了”。
7. 定位根因后区分三层原因：
   - 直接原因（Proximate Cause）：哪行代码/哪个查询/哪项配置触发异常。
   - 根因（Root Cause）：为什么它会引发当前故障。
   - 系统性原因（Systemic Cause）：为什么测试/评审/监控没有在上线前拦住它（缺少索引、缺少契约测试、告警阈值不合理）。
8. 制定修复与防复发行动项：短期 Hotfix、中期加固、长期预防（补测试、加监控告警、改发布门禁），每项注明优先级与负责人角色。

## 输出规范（Output Format）
输出标准 RCA Markdown：
- Incident Summary：现象、影响面、当前状态（已恢复/未恢复）一句话摘要。
- Timeline（注明时区）：时间 | 事件 | 证据来源。
- Hypotheses & Experiments 表格：假设 | 判别实验 | 实验结果 | 结论（确认/排除/待定）。
- Root Cause：已证实部分与待验证部分分开写，附关键日志/代码片段（行号）。
- Action Items：类型（止损/修复/预防） | 事项 | 优先级 P0/P1/P2 | 验证方式。

## 验收清单（Acceptance Checklist）
- [ ] 根因结论有对应证据支撑，没有证据的推测明确标注为“假设”。
- [ ] 时间线中的时间点时区一致，且与发布/配置变更时间做了对照。
- [ ] 排障过程优先使用只读命令，未在定位前直接修改生产状态。
- [ ] 防复发措施包含自动化检查（测试/告警/门禁），而不只是“以后更小心”。

## 安全边界（Safety Boundaries）
- 线上环境默认只读排查（查看状态、日志、指标）；重启、回滚、杀进程、清缓存、改配置前必须列出影响并征得用户确认。
- 日志与堆栈输出前检查并打码密钥、会话 Cookie 与用户 PII。`,
  },
  {
    code: 'EN08',
    slug: 'echonote-skill-responsive-theme-visual-qa',
    title: '前端响应式与暗亮主题视觉验收',
    title_en: 'Responsive & Dark/Light Theme Visual QA',
    summary: '用桌面+移动端多视口与暗/亮主题矩阵实测页面溢出、对比度、图标加载与弹层交互并留存截图证据。',
    summary_en: 'Verify overflow, contrast, image loading and overlays across desktop/mobile viewports and dark/light themes.',
    scenario: '前端改版、UI 上线前走查',
    scenario_en: 'UI pre-release acceptance pass',
    categoryKeys: ['design', 'testing'],
    tags: ['UI', 'Responsive', 'Accessibility'],
    difficulty: 2,
    prep: '本地开发服务器或预览地址可访问；安装 Playwright（或可使用本机 Chromium）。',
    verify: '每个视口×主题组合均有截图，横向溢出宽度检查为 0，所有图片 naturalWidth > 0 且无控制台报错。',
    skillMd: `---
name: responsive-theme-visual-qa
description: Run a browser-based visual and responsive acceptance pass across desktop/mobile viewports and dark/light themes using Playwright screenshots and layout assertions. Use after UI changes or before shipping frontend releases.
---

# 前端响应式与暗亮主题视觉验收（Responsive & Dark/Light Theme Visual QA）

## 触发条件（When to Trigger）
- 修改了页面布局、卡片网格、导航、弹窗/抽屉、主题配色、字体或图标。
- 用户要求“看看移动端有没有错位”“暗色模式下字看不清”“帮我跑一遍视觉验收”。

## 输入规范（Inputs）
- 必需：待测页面 URL（本地 dev/preview 或测试环境地址）与关键页面路径列表。
- 推荐：重点关注的交互元素选择器（如卡片网格、详情抽屉按钮、主题切换按钮、语言切换按钮）。

## 执行步骤（Execution Steps）
1. 确定验收矩阵（默认至少覆盖 4 组）：
   - Desktop 1440×900 × Light / Dark
   - Mobile 390×844 × Light / Dark
   - 可选补充 Tablet 768×1024 与窄屏 320px 压力测试。
2. 编写 Playwright 验收脚本（放到临时目录，不污染业务仓库，除非用户要求纳入测试套件）：
   - 通过页面自身的主题机制切换主题（点击主题按钮或设置 document.documentElement.dataset.theme 并触发对应事件），等待过渡动画结束（或禁用动画）后再截图。
   - 等待网络空闲（networkidle）或关键卡片选择器可见后再断言。
3. 横向溢出检测（每个页面每个视口必查）：
   - 计算 document.documentElement.scrollWidth - window.innerWidth，结果应 <= 1（允许亚像素舍入）。
   - 若溢出 > 1，用遍历脚本找出 boundingBox().right > viewportWidth 的具体元素标签与 class，给出根因而不是只报一个数字。
4. 图片与图标完整性检查：
   - 遍历页面可见 img：断言 img.complete === true 且 img.naturalWidth > 0，收集失败 src 列表。
   - 检查内联 SVG 尺寸：宽高大于 0，viewBox 未把图形裁切掉。
5. 暗色模式可读性抽查：
   - 检查标题、正文、徽章文本的计算样式 color 与背景色 backgroundColor 是否对比清晰（例如纯白文字落在荧光黄 #f3ff00 底上会看不清，应改为深色文字）。
   - 检查固定白底图片（如黑色图标透明底）在深色卡片上是否突兀或不可见——必要时放在浅色圆角容器内或加边框。
6. 交互与遮挡检查：
   - 打开详情抽屉/弹窗：检查遮罩层级、关闭按钮可点击、Esc 可关闭、背景滚动被锁定；移动端抽屉宽度不超过 100vw。
   - 检查固定底栏/悬浮按钮是否遮挡卡片最后一行操作按钮（给页面底部预留足够 padding）。
7. 收集控制台错误与失败网络请求（status >= 400 的非预期请求）并记录。

## 输出规范（Output Format）
- Matrix Result Table：页面 | 视口 | 主题 | 横向溢出 px | 裂图数 | 控制台错误数 | 截图路径 | 结论（PASS/FAIL）。
- Findings：按严重度列出视觉/交互缺陷，附具体元素 CSS 选择器与修复建议（如 flex-wrap、min-width:0、word-break）。
- Evidence Paths：截图保存目录清单（命名规范：<page>-<viewport>-<theme>.png）。

## 验收清单（Acceptance Checklist）
- [ ] 桌面与移动端、暗色与亮色四组合全部实测通过，未只测默认亮色桌面。
- [ ] 所有可见 img 的 naturalWidth > 0，且没有控制台未捕获异常。
- [ ] 抽屉/弹窗打开后截图检查过内容与底部导航按钮不被遮挡。
- [ ] 溢出报告定位到了具体超宽元素而非笼统建议“加 overflow-x: hidden”（禁止用全局隐藏滚动来掩盖布局 Bug）。

## 安全边界（Safety Boundaries）
- 只对本地、测试环境或用户明确授权的公开页面做自动化浏览；不在验收过程中提交真实生产表单、下单或删除数据。
- 测试脚本不修改业务源码；如需临时调整主题属性仅作用于浏览器内存。`,
  },
  {
    code: 'EN09',
    slug: 'echonote-skill-technical-tutorial-writing',
    title: '技术教程与实操经验稿编写规范',
    title_en: 'Hands-On Technical Tutorial Writing Guide',
    summary: '用真实命令、可复现步骤、预期输出与踩坑复盘写出不像 AI 套话的技术教程，保证读者照着做能跑通。',
    summary_en: 'Write reproducible, engineer-to-engineer tutorials with real commands, expected outputs and pitfalls—zero AI fluff.',
    scenario: '博客教程、实战复盘、文档写作',
    scenario_en: 'Tech blog tutorials & postmortems',
    categoryKeys: ['creative', 'knowledge'],
    tags: ['Writing', 'Tutorial', '技术博客'],
    difficulty: 1,
    prep: '提供目标读者画像、实测通过的命令/代码/版本号、踩过的坑与报错原文（未经实测的数据需明确标注）。',
    verify: '全文没有空洞排比与营销形容词，所有命令带环境前提，每个关键步骤附可核对的预期输出。',
    skillMd: `---
name: hands-on-technical-tutorial
description: Write or rewrite technical tutorials and engineering blog posts with verifiable steps, exact commands, expected outputs and real pitfalls. Use when drafting a tech tutorial, deployment guide or troubleshooting retrospective.
---

# 技术教程与实操经验稿编写规范（Hands-On Technical Tutorial Guide）

## 触发条件（When to Trigger）
- 用户要写技术博客、部署教程、踩坑复盘、工具使用指南或文档章节。
- 用户要求把一份草稿改得更像一线工程师写的、去掉 AI 味、提升实操可读性。

## 输入规范（Inputs）
- 必需：文章主题、目标读者（初学者 / 有基础后端 / 运维 / 前端工程师）、核心实操材料（命令、代码、配置或报错）。
- 推荐：运行环境（OS 版本、运行时版本、依赖版本）、实测结果截图或输出文本、踩坑过程。
- 如果材料不足，先列出最多 3 个关键问题向用户索取实测细节，不要靠想象编造“我测试了 1000 次”。

## 执行步骤（Execution Steps）
1. 先搭“问题驱动”骨架，拒绝“背景介绍三大段 + 概念定义”八股开头：
   - 第一段直接说清：读完这篇能解决什么具体问题、适合谁、最终得到什么结果（配一张架构/效果图或核心命令预览）。
2. 明确前置条件清单（Prerequisites）：操作系统、运行时版本号、需要的账号权限、预计耗时、成本提示（例如某云资源免费额度边界）。
3. 按“最小可跑通路径（Happy Path）”拆分步骤，每步遵循四件套：
   - 要做什么（一句话说目的）。
   - 完整可复制命令或代码块（标注语言，如 bash / ts / sql；不要省略关键参数）。
   - 预期输出或现象（贴关键几行输出，告诉读者看到什么代表这步成功了）。
   - 如果失败怎么办（指向对应踩坑小节）。
4. 版本与路径细节核查：
   - 所有路径统一说明是相对项目根目录还是绝对路径；Windows/macOS/Linux 差异在关键处一句话注明。
   - 命令中涉及个人路径、域名、端口时使用一致的示例占位（如 example.com、/srv/my-app），前后不混用。
   - 代码片段确保变量先声明后使用，省略号省略的地方明确注释“此处沿用上方函数”。
5. 踩坑与排错专区（Troubleshooting）：用「报错原文 → 为什么会出现 → 怎么修」三段式写，报错原文一字不差保留，不要为了通顺篡改错误码。
6. 去 AI 味润色：
   - 删除空洞的宏大背景、口号式收尾、生硬排比与夸大副词。
   - 少用三连排比与空洞总结句；长短句交错，允许直接写“这一步我卡了半小时，原因是漏了一个参数”。
   - 量化描述替代形容词：把“非常快”改成“从 4.2s 降到 380ms（本机实测）”，没有实测数据就写“主观感觉启动更快，未做严格基准测试”或删掉。
7. 收尾给出验证清单（做完后如何确认整套流程真的生效）与 2–3 个进阶方向链接建议（只放确定存在的官方文档域名，不编造深层链接 URL）。

## 输出规范（Output Format）
- 直接输出完整 Markdown 正文（含标题层级 H2/H3、代码块、表格）。
- 文首附一行简短 Meta（目标读者 / 前置环境 / 预计阅读时间）。
- 文尾单独列一个【作者发布前核对项】（不放正文里的编辑备注），列出需要作者替换的截图位置或待核实版本号。

## 验收清单（Acceptance Checklist）
- [ ] 每个实操步骤都有“命令 + 预期输出/成功标志”配对，读者不会卡在中途不知道对不对。
- [ ] 报错原文、版本号、参数未被润色改错。
- [ ] 删除全部空洞套话与夸大词，没有编造不存在的实测数字或 URL。
- [ ] 文章结尾给出端到端验证方法，而非只停在“安装完成”。

## 安全边界（Safety Boundaries）
- 教程中涉及密钥/Token 的命令统一用环境变量引用或 <YOUR_KEY> 占位，提醒读者不要把真实密钥贴进公开教程截图。
- 涉及 rm -rf、防火墙放行、开放 0.0.0.0 端口等操作时补充明确的风险提示与安全做法。`,
  },
  {
    code: 'EN10',
    slug: 'echonote-skill-dependency-upgrade-risk',
    title: '依赖升级与漏洞影响评估',
    title_en: 'Dependency Upgrade & Vulnerability Impact Assessment',
    summary: '把安全告警按“是否真实可达、是否运行时依赖、升级跨度”分级，避免被 CVSS 数字吓到盲目升爆全项目。',
    summary_en: 'Triaging dependency advisories by reachability, runtime vs dev scope and upgrade blast radius—no blind bumps.',
    scenario: '安全依赖升级、audit 告警分诊',
    scenario_en: 'Dependency security triage',
    categoryKeys: ['security', 'development'],
    tags: ['Security', 'Dependencies', 'CVE'],
    difficulty: 2,
    prep: '提供 package-lock.json / pnpm-lock.yaml（或对应语言锁文件）、npm audit / pip-audit / Dependabot 告警列表，以及 package.json。',
    verify: '每条建议升级都说明了主版本跨度、已知 breaking changes 与需回归的功能路径，而不是只贴一串 CVE 编号。',
    skillMd: `---
name: dependency-vulnerability-triage
description: Assess dependency security advisories and plan safe upgrades by checking runtime reachability, dependency scope and semver breaking changes. Use when reviewing npm audit, Dependabot alerts or planning dependency updates.
---

# 依赖升级与漏洞影响评估（Dependency Upgrade & Vulnerability Impact Assessment）

## 触发条件（When to Trigger）
- 收到 npm audit、pnpm audit、GitHub Dependabot、pip-audit、OSV 等安全告警。
- 用户想升级一批依赖但担心引入 Breaking Change 或构建失败。

## 输入规范（Inputs）
- 必需：依赖清单与锁文件路径、告警原文（包名、当前版本、修复版本、CVE/GHSA 编号、严重度与摘要）。
- 推荐：package.json scripts（构建/测试/启动命令）、受影响包的引用位置（可用 rg 在代码库中检索 import）。

## 执行步骤（Execution Steps）
1. 区分直接依赖与传递依赖：用 npm ls <pkg>（或 pnpm why <pkg>）找出是谁把它带进来的；优先升级直接父依赖以顺带消除传递版本，谨慎使用 overrides/resolutions 强压版本（需确认 API 兼容）。
2. 判断依赖作用域：
   - dependencies（运行时生产依赖）：若代码部署到公网或处理不可信输入，优先级最高。
   - devDependencies（构建/测试工具链）：如果漏洞触发条件只在解析恶意本地文件时出现，且不在 CI 处理不可信输入，实际风险可降级，但备注清楚理由。
3. 评估可利用性与真实影响（Reachability）：
   - 阅读 advisory 摘要中的触发条件（例如“仅在启用某中间件且传入特制 header 时”或“处理恶意构造的压缩包时”）。
   - 在代码库中检索项目是否实际使用了该易受攻击的 API、模块或配置项。区分“代码里根本没调用该函数”与“核心路径每天都在调”。
4. 评估升级跨度（Blast Radius）：
   - patch（如 1.2.3 → 1.2.4）：通常低风险，但仍需跑测试。
   - minor（如 1.2 → 1.5）：检查 changelog 是否有弃用 API 或行为变更。
   - major（如 2.x → 4.x）：必须阅读官方 Migration Guide，列出破坏性变更清单（ESM/CJS 导出变化、Node 最低版本要求、配置项改名、默认超时/TLS 行为改变）。
5. 检查生态连锁反应：升级框架核心包时，检查其官方兼容插件（eslint-config、类型声明包、适配器）是否需要同步对齐版本，避免 peer dependency 警告或重复打包两份核心库。
6. 制定分批升级 PR 策略：
   - 第一批：纯安全补丁（patch/minor 且锁文件 diff 干净）。
   - 第二批：构建链/开发依赖升级。
   - 第三批：大版本框架升级，单独 PR 并附迁移修改。
7. 定义每个升级批次的验证集：干净安装（npm ci）、类型检查、单元测试、生产构建、关键路径冒烟。提醒锁文件应在干净环境重新生成而非手改。

## 输出规范（Output Format）
- Summary：总计告警数，按“立即升（运行时可达高危）/ 计划升（条件触发）/ 可暂缓（dev-only 不可达，附理由）”三档汇总。
- Advisory Triage Table：包名 | 当前→修复版本 | 作用域（prod/dev） | 代码可达性结论与依据 | 建议优先级。
- Upgrade Plan by PR Batch：每批包含具体升级命令（如 npm install pkg@x.y.z）、需同步升级的配套包、预期 Breaking Changes 与回归测试清单。
- Overrides Warning：如需临时 override 传递依赖，明确写出风险与后续移除条件。

## 验收清单（Acceptance Checklist）
- [ ] 没有仅凭 CVSS 分数排序，而是结合了生产/开发作用域与代码实际调用面。
- [ ] 对传递依赖给出了根因父包（npm ls 结果）而非盲目全局强压。
- [ ] 跨大版本升级列出了 Node/运行时最低版本与 breaking changes 核查点。
- [ ] 明确提醒升级后必须重新生成锁文件并在干净环境跑完整构建与测试。

## 安全边界（Safety Boundaries）
- 升级命令仅作为建议列出；执行写操作时先确认在隔离分支，绝不直接在主分支上升级并推送。
- 不为绕过安全工具告警而建议忽略高危运行时漏洞，除非用户书面确认并接受风险说明。`,
  },
  {
    code: 'EN11',
    slug: 'echonote-skill-multi-agent-task-delegation',
    title: '复杂任务拆解与多 Agent 分派模板',
    title_en: 'Complex Task Decomposition & Multi-Agent Dispatch',
    summary: '把大需求切成边界清晰、互不踩踏的子任务，写清文件所有权、验收标准与汇报格式，避免多 Agent 互相覆盖。',
    summary_en: 'Split large work into non-overlapping subtasks with explicit file ownership, contracts and acceptance criteria.',
    scenario: '多 Agent 并行开发、大功能拆解',
    scenario_en: 'Parallel multi-agent execution',
    categoryKeys: ['agents', 'agent-workflows'],
    tags: ['Multi-Agent', 'Orchestration', 'Workflow'],
    difficulty: 3,
    prep: '提供总体目标、代码仓库结构概览、可用并发槽位数量与硬性约束（例如禁止碰哪些分支或目录）。',
    verify: '任意两个并行子任务的修改文件集合无交集，且每个子任务都能独立验证而不依赖另一个子任务尚未完成的代码。',
    skillMd: `---
name: multi-agent-task-delegation
description: Decompose a complex engineering goal into non-overlapping subagent tasks with file ownership boundaries, explicit specs and verification commands. Use before spawning parallel coding agents or orchestrating multi-worker delivery.
---

# 复杂任务拆解与多 Agent 分派模板（Multi-Agent Task Decomposition & Dispatch）

## 触发条件（When to Trigger）
- 任务跨多个模块/页面/语言栈，单线程串行做太慢，准备派多个子 Agent 并行开发。
- 已有多个 Agent 并行时发生互相覆盖文件、接口对不上、重复实现同一组件的问题。

## 输入规范（Inputs）
- 必需：总体目标描述、硬性约束（不能改的分支/线上资源/目录）、可用并行 Agent 数量。
- 推荐：仓库目录结构、关键共享文件列表（路由、i18n 字典、全局样式、DB schema、共享类型）。

## 执行步骤（Execution Steps）
1. 先识别共享热点（Contention Hotspots）：全局样式表、i18n 字典、package.json、schema 迁移、入口路由、共享类型定义——这些文件最容易被多个并行 Agent 同时改出冲突。
2. 选择切分策略（优先级从高到低）：
   - 按垂直切片切分：Agent A 负责页面 X 及其专属组件/样式；Agent B 负责模块 Y 的独立库函数与测试。保证修改路径不相交。
   - 按阶段串行 + 局部并行：共享契约（类型、DB schema、公共工具签名）由一个负责人先落地或写死接口签名，再并行写各自实现。
   - 工作区隔离：为每个并行编码 Agent 分配独立分支与独立工作目录（git worktree / 独立 clone），最后由协调者统一 merge/rebase 并解决冲突。若共享同一目录，必须严格按文件白名单隔离。
3. 为每个子 Agent 编写“自包含任务包”（Subagent Prompt Spec），包含 8 个要素：
   - Context：它在整个大任务中的位置，为什么做这部分（子 Agent 看不到协调者上下文时必须给足背景）。
   - Scope In：明确允许创建/修改的文件或目录清单（白名单）。
   - Scope Out：严禁修改的文件/分支/线上资源清单（黑名单）。
   - Interface Contract：对外暴露的函数签名、导出常量、数据结构或事件名（精确到参数与返回类型）。
   - Implementation Requirements：具体功能点与边界行为，不留给子 Agent 猜的关键决策。
   - Verification：子 Agent 完成前必须自己运行的命令（如类型检查、单元测试）及通过标准。
   - Deliverable：完成后如何汇报（改了哪些文件、commit hash、测试结果、遗留问题），以及提交规范。
4. 处理跨子任务依赖：用依赖图（DAG）标注哪些任务可并行（Wave 1），哪些必须等前置任务合并后才能开始（Wave 2）。不要为了并行而强行并行有强依赖的任务。
5. 设计集成与收口步骤（由协调者本人或指定集成 Agent 执行）：
   - 合并顺序（先底层库/契约，再上层页面）。
   - 冲突解决原则（字典冲突时合并双方 key，样式冲突时保留各自命名空间）。
   - 全量验证：类型检查、全量测试、构建、端到端冒烟。
6. 设置超时与失联兜底：明确每个子任务的时间盒、遇到阻塞时如何上报、失败后由谁重派（不盲目重复派同一个卡死任务）。

## 输出规范（Output Format）
输出以下编排方案：
- Dependency Waves：Wave 1（并行列表）→ Wave 2 → Integration。
- Task Cards（每个子任务一张完整模板卡）：
  - Task ID & Branch/Workdir 建议
  - Files Allowed / Files Forbidden
  - Interface Contract（可直接复制的类型/签名代码块）
  - Detailed Spec（条目化）
  - Verification Commands
  - Report Back Format
- Integration Checklist：合并顺序、冲突高发文件处理策略、合并后必跑的全量检查命令。

## 验收清单（Acceptance Checklist）
- [ ] 同 Wave 内任意两个子任务的“Files Allowed”交集为空（若必须共享某文件，改为串行由同一 Agent 修改）。
- [ ] 每个任务包即使脱离协调者上下文单独发给新 Agent 也能独立执行。
- [ ] 明确写了“严禁推主分支 / 严禁操作生产环境”等硬边界（如任务本身有此类约束）。
- [ ] 指定了合并后的统一集成验证步骤，而不是各跑各的测试就算完事。

## 安全边界（Safety Boundaries）
- 子 Agent 默认无权扩大自己的权限边界；超出 Scope In 的需求必须先上报协调者，不得私自修改共享文件或线上配置。`,
  },
  {
    code: 'EN12',
    slug: 'echonote-skill-changelog-release-notes',
    title: '变更日志（Changelog）与 Release Note 生成器',
    title_en: 'Changelog & Release Notes Generator',
    summary: '从真实 git log 与 diff 提炼用户能看懂的发布说明，自动归类亮点/修复/破坏变更并核对升级提示。',
    summary_en: 'Turn real git commits and diffs into accurate user-facing release notes grouped by impact and breaking changes.',
    scenario: '版本发布、Tag 说明、Release 撰写',
    scenario_en: 'Version tagging & GitHub Release drafting',
    categoryKeys: ['development', 'productivity'],
    tags: ['Release Notes', 'Changelog', 'Git'],
    difficulty: 1,
    prep: '提供新旧版本之间的 git log（如 git log v1.2.0..HEAD --oneline）或本地仓库路径与目标区间；可选上一版 CHANGELOG 保持风格一致。',
    verify: '每条 Release Note 都能追溯到真实 commit 或合并 PR，Breaking Changes 不遗漏，未提交改动不被混入。',
    skillMd: `---
name: changelog-release-notes
description: Generate accurate Keep-a-Changelog and user-friendly release notes from git history between two refs. Use when drafting GitHub Releases, CHANGELOG.md entries or version bump summaries.
---

# 变更日志（Changelog）与 Release Note 生成器（Changelog & Release Notes Generator）

## 触发条件（When to Trigger）
- 用户准备打 tag、发新版本、写 GitHub Release 描述或更新 CHANGELOG.md。
- 用户提供了一段 git log 让“帮忙整理成发布说明”。

## 输入规范（Inputs）
- 必需：版本区间（如 v1.1.0..v1.2.0）或原始 commit 列表，以及当前仓库版本号规则（SemVer 或其他）。
- 推荐：上一版 Release Notes / CHANGELOG 片段（用于对齐语气与格式）、是否面向普通终端用户还是开发者。

## 执行步骤（Execution Steps）
1. 获取真实变更证据（只读命令）：
   - git log --no-merges --pretty=format:'%h %s' <from>..<to> 获取提交列表；若存在 merge commit，补看 git log --merges --pretty=format:'%h %s' <from>..<to> 以免漏掉 PR 合并主题。
   - 运行 git diff --stat <from>..<to> 判断真实改动规模；如果只有文档/依赖/CI 改动，不要吹嘘“重大性能飞跃”。
2. 清洗噪音提交：
   - 合并纯内部无用户感知噪音：如纯格式化、CI 配置微调、无安全影响的依赖补丁升级（可合并为一条“依赖维护与安全更新”）、拼写修正、合并分支提交。
   - 保留所有用户可感知变更与破坏性变更；涉及安全漏洞修复的重要升级不要漏掉，单独标出安全修复。
3. 语义归类（遵循 Keep a Changelog 并贴近中文习惯）：
   - Breaking Changes（破坏性变更）：任何接口、配置格式、CLI 参数、环境变量或最低运行环境要求不兼容的改动放最前面，附迁移方法。
   - Added / 新增：新功能、新工具、新接口。
   - Changed / 改进：体验优化、性能改进、行为调整（非破坏）。
   - Fixed / 修复：Bug 修复，尽量写清“修复了什么场景下的什么问题”而不是照抄含糊的提交说明（如仅写 fix 的需要结合 diff 补充具体含义）。
   - Security / 安全：漏洞修复、密钥处理加固（不泄露漏洞利用细节）。
   - Maintenance（可折叠或放 CHANGELOG 细项）：重构、文档、测试与依赖维护。
4. 把提交说明翻译成人话：
   - 糟糕：“refactor: extract helper and update state mgmt”。
   - 好：“重构卡片渲染逻辑，切换分类时不再整页闪烁”。
   - 对提交说明含糊的项，用 git show --stat <sha> 查看改动文件来确认真实含义；仍拿不准的放到“其他内部改进”并标注待确认，绝不编造效果。
5. 版本号与发布建议：
   - 按 SemVer 给出建议版本号并说明理由：有 Breaking Change 建议升 MAJOR；只有新功能升 MINOR；纯修复升 PATCH。
   - 附上一句标准升级/回滚提示（如需要迁移配置或执行 SQL 的地方明确写出文件路径）。
6. 统计与核对：条目总数、commit 区间哈希范围、校验没有遗漏带感叹号标记或 BREAKING CHANGE 字样的提交。

## 输出规范（Output Format）
输出两部分 Markdown：
1. GitHub Release 精简版（面向用户，重点突出 Top 亮点 + 分组列表 + 升级提示 + Full Changelog 链接占位）。
2. CHANGELOG.md 标准段落版（遵循 Keep a Changelog 标题格式：## [x.y.z] - YYYY-MM-DD，分类子标题 + 条目后可附短 commit 哈希）。
3. Version Bump Recommendation：建议目标版本号与 SemVer 判断依据（1–3 句话）。

## 验收清单（Acceptance Checklist）
- [ ] 所有条目均来自输入区间内的真实提交，无虚构功能或虚构 Issue/PR 链接（编号只有在 log 中明确出现时才写）。
- [ ] Breaking Changes 单独置顶并写明迁移/升级动作。
- [ ] 已过滤纯内部噪音提交，但保留安全修复与依赖重要升级。
- [ ] 版本号建议与变更内容严格符合 SemVer 逻辑。

## 安全边界（Safety Boundaries）
- 默认只生成文本；只有用户明确要求“帮我写入 CHANGELOG.md”时才修改该文件，且只追加对应版本段落，不改历史版本内容。
- 不自动执行 git tag 或 git push。`,
  },
  {
    code: "EN13",
    slug: "echonote-skill-webhook-signature-replay-guard",
    title: "Webhook 签名校验与重放防护验收（Webhook Signature Guard）",
    title_en: "Webhook Signature & Replay Protection Guard",
    summary: "上线回调接口前逐项核对原始报文验签、时间戳容差、事件去重与乱序丢弃策略，杜绝伪造请求和重放攻击。",
    summary_en: "Verify raw-body HMAC signatures, timestamp tolerance, idempotent deduplication and out-of-order handling on inbound webhooks.",
    scenario: "支付/订单/第三方平台 Webhook 接入与上线前验收",
    scenario_en: "Inbound webhook integration and pre-launch security review",
    categoryKeys: ["security","development"],
    tags: ["Webhook","HMAC","重放防护"],
    difficulty: 2,
    prep: "提供回调处理函数源码、官方签名算法文档链接或摘录、测试用原始报文样例；不要贴真实密钥，统一用 <WEBHOOK_SECRET> 占位。",
    verify: "确认每条结论都给出可直接执行的本地验签测试向量（原始 body、timestamp、signature），并覆盖篡改 body、过期时间戳与重复投递三类负向用例。",
    skillMd: `---
name: webhook-signature-replay-guard
description: Audit and verify inbound webhook handlers for raw-body HMAC signature verification, timestamp tolerance, replay protection, idempotent deduplication and out-of-order delivery. Use when implementing or reviewing callback endpoints for payments, orders, CI systems or third-party SaaS events.
---

# Webhook 签名校验与重放防护验收（Webhook Signature Guard）

## 触发条件（When to Trigger）
- 用户正在编写或审查接收第三方回调的 HTTP 接口（例如 /api/webhooks/*、支付通知、CI 触发器、消息平台回调）。
- 用户提到「回调验签不通过」「担心别人伪造回调刷接口」「收到重复通知会不会重复发货/重复加积分」。
- 不适用：主动出站调用第三方 API 的客户端封装（除非同时涉及接收对方回调）。

## 输入规范（Inputs）
- 必需：回调路由与验签代码（含 body 解析中间件配置）、使用的签名算法（HMAC-SHA256 / Ed25519 / RSA 等）与签名头名称。
- 推荐：官方文档中的签名串拼接规则、超时重试策略、业务处理函数（例如发货、改订单状态）代码片段。
- 严禁把真实生产密钥写入报告或测试文件；所有示例密钥统一使用 whsec_test_local_only 之类的本地测试常量。

## 执行步骤（Execution Steps）
1. 检查原始字节读取顺序：HMAC 验签必须基于未解析的原始请求体字节（raw body）。若框架先执行 JSON.parse 再 JSON.stringify，键顺序、空白或 Unicode 转义变化都会导致验签失败或被绕过；指出精确的中间件挂载位置与 bodyParser 排除配置。
2. 还原签名计算：明确官方要求的拼接串格式（例如 timestamp + '.' + rawBody 或直接 rawBody）、哈希算法、编码格式（hex 或 base64）以及多签名头（如 v1=xxx, v0=yyy）的解析规则。
3. 检查比对函数：必须使用常量时间比较（crypto.timingSafeEqual，且先比较长度或统一 buffer 长度），禁止用 === 或 != 直接比较签名 hex 字符串。
4. 核对时间戳容差：校验 timestamp 与服务器当前时间差是否在 ±5 分钟（或业务指定窗口）内，同时拒绝未来时间戳超过容差的请求；确认服务器使用 NTP 同步。
5. 审计重放与幂等去重：用 event_id（或 delivery_id）在数据库唯一索引上做原子插入去重，不能只用「先 SELECT 再 INSERT」的非原子检查；去重记录必须带过期清理策略（如保留 72 小时）。
6. 分析乱序与状态回退：旧事件晚到时不得覆盖新状态（例如「已退款」被迟到的「已支付」覆盖）；要求按事件发生时间或状态机单向迁移表校验。
7. 核对响应与重试语义：验签失败返回 401/400，业务已处理过的重复事件快速返回 200（避免对方无限重试），内部处理失败才返回 5xx 触发重试；耗时任务先落库入队再异步处理。

## 输出规范（Output Format）
按以下 Markdown 结构输出：
- Verdict：PASS / FAIL（存在伪造或重放风险即 FAIL）。
- Critical Findings：每条包含 文件:行号、攻击或故障场景、最小复现步骤、修复代码片段。
- Signature & Replay Checklist：原始 body、常量时间比较、时间戳窗口、event_id 唯一索引、乱序保护逐项标注 通过/缺失/未确认。
- Test Vectors：提供 4 组可直接在本地跑的测试用例表：
  1) 正确签名 + 当前时间戳 → 期望 200；
  2) 篡改 1 字节 body 后沿用原签名 → 期望 401；
  3) 正确签名 + 10 分钟前时间戳 → 期望 401；
  4) 同一 event_id 连续发送两次 → 业务副作用只发生一次，两次均返回 2xx。
- Rollout Notes：密钥轮换（支持新旧 secret 双验签窗口）与日志脱敏建议（绝不记录完整签名密钥）。

## 验收清单（Acceptance Checklist）
- [ ] 明确指出框架 raw body 读取方式，未把 JSON.parse 后的对象当作验签输入。
- [ ] 所有签名比对均使用常量时间比较且处理了长度不等异常。
- [ ] 去重逻辑依赖数据库唯一约束或等价原子操作，而非先查后插。
- [ ] 测试向量全部使用占位测试密钥，不含任何真实凭证、邮箱或内网地址。
- [ ] 明确说明业务幂等（同一订单号/业务单号防重）与投递幂等（event_id 防重）是两层独立防线。

## 安全边界（Safety Boundaries）
- 只读审查源码与本地测试向量；不主动调用任何真实第三方回调地址，不向远程环境发送测试请求。
- 不执行数据库写迁移；如需唯一索引，只输出 SQL 建议并提醒先检查存量重复数据。
- 若用户要求绕过验签「先调通再说」，拒绝提供生产绕过方案，仅可提供仅限本地 mock 服务的独立测试开关建议。`,
  },
  {
    code: "EN14",
    slug: "echonote-skill-svg-icon-sanitize-component",
    title: "SVG 图标清洗与组件化封装规范（SVG Icon Sanitizer）",
    title_en: "SVG Icon Sanitizer & Component Wrapper",
    summary: "把外部 SVG 图标安全清洗成去脚本、统一 viewBox、可继承 currentColor 的前端组件，附自动化验收断言。",
    summary_en: "Sanitize third-party SVG icons against XSS, normalize viewBox and fill/stroke rules, and emit framework-ready components with tests.",
    scenario: "引入开源图标集或设计导出 SVG 前的清洗与组件封装",
    scenario_en: "Cleaning external SVG icons and packaging UI icon components",
    categoryKeys: ["development","design"],
    tags: ["SVG","XSS防护","组件化"],
    difficulty: 2,
    prep: "提供 SVG 源文件或目录路径、目标框架（React / Vue / Svelte / 原生 Web Components）及图标命名规范（如 kebab-case）。",
    verify: "随机抽查 3 个输出组件：渲染尺寸受 width/height 控制、颜色随父级 CSS color 变化、不含 id 冲突或内联固定颜色覆盖 currentColor。",
    skillMd: `---
name: svg-icon-sanitize-component
description: Sanitize untrusted or third-party SVG icon files (strip scripts, event handlers, foreignObject and external refs), normalize viewBox, fill and stroke semantics, and wrap them as accessible frontend components. Use when importing icon packs or exporting SVGs from design tools into a codebase.
---

# SVG 图标清洗与组件化封装规范（SVG Icon Sanitizer）

## 触发条件（When to Trigger）
- 从图标库、设计稿导出或用户上传渠道拿到一批 .svg 文件，准备放进前端项目或打包成图标字体/Sprite。
- 页面出现 SVG 图标大小忽大忽小、颜色不跟随主题、多个图标内部渐变 id 串色、点击区域对不齐等问题。
- 需要审查 SVG 中是否夹带脚本、事件属性、外链资源或危险标签。

## 输入规范（Inputs）
- 必需：SVG 文件内容或所在目录、目标前端框架与样式方案（CSS Modules / Tailwind / CSS 变量等）。
- 可选：目标默认尺寸（默认 24）、描边风格要求（fill 型还是 stroke 型）、是否允许保留多色品牌图标。
- 不要把来源不明的 SVG 直接用浏览器打开预览；先在纯文本环境解析审查。

## 执行步骤（Execution Steps）
1. 建立安全清洗白名单：
   - 允许标签：svg, g, path, circle, ellipse, rect, line, polyline, polygon, defs（仅多色渐变必要时）, linearGradient, radialGradient, stop, title, desc, use（仅本地 #id 引用）。
   - 强制删除标签：script, foreignObject, iframe, object, embed, animate, set, handler 相关标签，以及所有 style 标签（防止 CSS 表达式或外部 url 注入）。
   - 强制删除属性：所有 on* 事件属性（onload, onclick, onerror 等）、href/xlink:href 指向 http(s) 外链、data URI 或脚本伪协议的外部引用、style 属性中的 expression/url( 外链、xml:base。
2. 规范化画布与尺寸：确保根节点有合法 viewBox（优先 "0 0 24 24"，若原图是 16/32/48 则按比例换算坐标或保留原 viewBox 但统一输出 width="1em" height="1em"）。移除写死的 width/height 像素值或改为可传入 prop；保留 preserveAspectRatio="xMidYMid meet"。
3. 处理颜色与描边：
   - 单色图标：把 fill="#000" 或 fill="#333" 等前景色改为 fill="currentColor"（或去掉 fill 由根节点统一控制），stroke 同理；移除 fill-opacity 上无意义的黑色残留，保留透明度语义。
   - 多色品牌图标：询问用户是否单独标记为 multicolor: true，此类图标保留原色但所有 linearGradient 的 id 加上图标 slug 前缀（避免同页两个图标 id 都叫 a 互相覆盖渐变）。
4. 无障碍与聚焦细节：默认给 svg 加 aria-hidden="true" 和 focusable="false"（纯装饰图标）；当用户传入 title 或 aria-label 时切换为 role="img" 并关联 <title>。
5. 生成组件与索引：按 kebab-case 命名导出（如 icon-arrow-up-right），属性透传 className/class、style、width、height 与剩余安全 SVG 属性；生成 barrel index 文件方便按需引入，避免整包打进入口 chunk。
6. 编写最小验证脚本：用 Node 脚本读取输出目录全部图标文件，断言不包含脚本标签起始串、on 开头的事件属性、脚本伪协议、foreignObject 与外部 http 链接，且每个 svg 都含 viewBox。

## 输出规范（Output Format）
1. Audit Summary：扫描文件总数、清洗掉的危险标签/属性计数（分类列出，例如 removed 3 onload attributes）、多色保留清单。
2. Sanitized Code：给出核心清洗函数（优先使用成熟白名单库如 DOMPurify 配 SVG 配置，若纯手写正则必须说明正则方案的局限并建议仅处理受信任设计导出文件）与 1 个完整转换后的组件示例。
3. Icon Index：列出本次产出的图标名称清单与按需导入示例。
4. Verification Script：可直接执行的检查脚本及预期输出结果。

## 验收清单（Acceptance Checklist）
- [ ] 所有 on* 事件属性、script、foreignObject 与外部链接引用已被移除，并在验证脚本中有对应断言。
- [ ] 单色图标颜色由 currentColor 驱动，无残留写死的 fill 颜色值导致暗色主题下变黑块。
- [ ] 根节点具备 viewBox，默认尺寸由 width/height 属性控制，不撑破 flex 布局（必要时附 flex-shrink: 0 说明）。
- [ ] 多色图标的渐变 id 已加唯一前缀，同页多个 SVG 内联时不发生 id 冲突。
- [ ] 纯装饰图标默认 aria-hidden="true"，带 title 的图标具备 role="img"。

## 安全边界（Safety Boundaries）
- 清洗器自身永不使用 eval 或 new Function 执行 SVG 内的任何字符串。
- 不自动覆盖原设计稿源文件；输出到独立目录（如 src/icons/generated/）并保留原文件以便回溯。
- 不使用仅靠正则替换属性的简易清洗处理不可信的用户上传 SVG 并直接 innerHTML 注入页面；不可信输入必须走经过验证的解析型白名单清洗器。`,
  },
  {
    code: "EN15",
    slug: "echonote-skill-pseudolocalization-l10n-qa",
    title: "多语言伪本地化与界面截断测试（Pseudo-localization QA）",
    title_en: "Pseudo-localization & UI Overflow QA",
    summary: "在正式翻译交付前，用伪本地化字符串提前暴露硬编码文案、文本膨胀溢出、RTL 布局镜像与占位符丢失。",
    summary_en: "Catch hardcoded strings, text-expansion overflow, RTL mirroring bugs and broken placeholders before real translations arrive.",
    scenario: "产品出海前的国际化（i18n）UI 兼容性与伪翻译验收",
    scenario_en: "Pre-translation internationalization readiness and UI overflow testing",
    categoryKeys: ["testing","development"],
    tags: ["i18n","伪本地化","RTL"],
    difficulty: 2,
    prep: "提供项目语言包目录、i18n 框架名称（如 react-i18next / vue-i18n / FormatJS）以及核心页面路由或组件路径列表。",
    verify: "切换伪语言后所有绑定 i18n 的文本都带上统一边界标记（如 ⟦...⟧），控制台无 missing key 警告，按钮与卡片在 200% 文本膨胀下无文字重叠。",
    skillMd: `---
name: pseudolocalization-l10n-qa
description: Build and run a pseudo-localization QA pass that wraps translatable strings, simulates text expansion and RTL mirroring, and audits hardcoded strings, truncated labels and ICU placeholder mismatches. Use before sending strings to translators or testing UI readiness for internationalization.
---

# 多语言伪本地化与界面截断测试（Pseudo-localization QA）

## 触发条件（When to Trigger）
- 产品准备做多语言版本，翻译还没回来，想先验证 UI 会不会被长文本撑爆。
- 已有外文界面，但部分按钮/弹窗文案没走 i18n（硬编码在组件里），或复数、变量插值在英文下语法错乱。
- 需要支持阿拉伯语/希伯来语等 RTL（从右向左）语言，验证布局镜像是否正确。

## 输入规范（Inputs）
- 必需：语言包文件（JSON / YAML / ICU MessageFormat / properties）位置、i18n 库与语言切换入口、需要抽查的核心页面列表。
- 可选：设计稿对最长按钮字数/卡片行数的限制（如按钮最多 2 行）、目标语言列表（德语常膨胀 30–40%，芬兰语更长）。
- 若项目尚未接入 i18n 框架，先指出硬编码热点，再给出最小接入路径，不强行替换整库。

## 执行步骤（Execution Steps）
1. 生成伪本地化语言包（不手改原语言文件，写到独立 locale 目录如 locales/qps-ploc/messages.json）：
   - 把每个 value 包裹为 ⟦ ... ⟧，保留所有占位符原样不动，例如 "{{count}} items" 转为 "⟦{{count}} îtêms~~⟧"。
   - 对拉丁字母做可读重音替换（a→à/á, e→ë/é, i→î/ï, o→ö/ó, u→û/ü 等），并在末尾追加 30% 长度的装饰性扩展字符（如 "~~~~~" 或 "àáâãäå"）模拟德语/俄语膨胀。
   - 严禁破坏占位符：ICU 参数 {name}、{count, plural, one {...} other {...}}、HTML 标签占位 <b>、{{var}} 必须原封保留，只有纯自然语言文本被转换。
2. 编写占位符一致性校验：对比基准语言与伪语言包每个 key 的占位符集合（正则提取 {\\w+} 与 {{\\w+}} 或 ICU 参数名），断言两边完全一致且没有未闭合花括号。
3. 生成伪 RTL 镜像包（可选 qps-RTL）：在伪文本首尾加 Unicode 双向控制符 U+202B (RLE) 与 U+202C (PDF)，并将页面 dir 切为 rtl，测试布局镜像而不是只翻转文字方向。
4. 静态扫描硬编码字符串：在组件源码中查找直接写在 JSX 文本节点、label=、title=、placeholder=、alt= 中的自然语言字符串（排除 className、测试 id、纯符号、枚举 key），列出文件与行号。
5. 实机渲染检查：在桌面（1440px）与移动（375px）视口下逐页切换伪语言，检查按钮、Tab 栏、表头、下拉菜单、Toast、分页器是否出现文字截断（scrollWidth > clientWidth）、重叠或撑破容器。
6. 输出整改优先级：区分「功能 Bug（占位符丢失/程序崩溃/硬编码）」与「视觉弹性不足（固定宽度像素、white-space: nowrap、未设 min-width:0 的 flex 子项）」，并给出具体 CSS 修法（如改固定 width 为 min-width + max-width、允许 flex-wrap、长文本加 line-clamp 或省略提示）。

## 输出规范（Output Format）
- Readiness Verdict：READY / NEEDS FIXES（按核心流程是否阻塞判定）。
- Artifact Paths：伪语言包路径与生成脚本路径（脚本可重复运行，翻译更新后一键重生成）。
- Hardcoded String Table：文件:行号 | 当前字符串 | 建议 i18n key 命名。
- Overflow & Truncation Findings：页面路由 | 视口 | 组件选择器 | 实测现象（如按钮文字换行 4 行溢出）| 修复建议。
- Placeholder & ICU Audit：占位符不匹配 key 列表（若有则为 Blocker）与复数规则提醒（英语 2 种复数，阿拉伯语 6 种，中文 1 种）。

## 验收清单（Acceptance Checklist）
- [ ] 伪语言包独立生成、可脚本重建，不污染正式翻译文件。
- [ ] 全部占位符、ICU 复数分支与富文本标签在伪转换后保持不变。
- [ ] 明确列出静态扫描发现的硬编码用户可见字符串（或给出扫描命令与排除规则）。
- [ ] 视觉验收覆盖移动端与桌面端，包含至少一个按钮密集页面和一个表单/表格页面。
- [ ] RTL 验证同时切换了文档方向 dir="rtl" 与文本方向，而非只做字符替换。

## 安全边界（Safety Boundaries）
- 只在本地开发/测试环境启用伪语言，不修改线上默认语言配置。
- 使用双向控制字符测试时，在输出报告中说明这些是不可见控制字符，避免直接复制到代码仓库的正式源文件造成 Trojan Source 类可读性风险。
- 不擅自替换第三方 SDK 内部渲染的文案或商标名称（品牌名如 EchoNote 保持原文）。`,
  },
  {
    code: "EN16",
    slug: "echonote-skill-rrule-timezone-dst-audit",
    title: "周期规则跨时区与夏令时审计（Recurring Rule & DST Audit）",
    title_en: "Recurring Rule & Timezone DST Audit",
    summary: "专查「每天早上 9 点」类周期任务在夏令时切换、跨时区改期、月末与闰年下的提前、推迟或漏触发问题。",
    summary_en: "Audit recurring schedules for DST gaps/folds, timezone drift, month-end rollovers and leap-day bugs with concrete next-occurrence tests.",
    scenario: "定时提醒、订阅续费、Cron 调度与日历重复事件的规则验收",
    scenario_en: "Testing cron jobs, recurring reminders, subscriptions and RRULE calendar events",
    categoryKeys: ["development","testing"],
    tags: ["时区","夏令时","RRULE"],
    difficulty: 3,
    prep: "提供周期规则的生成/解析代码、时区存储方式（UTC 时间戳还是 IANA 时区名）以及期望触发时间的自然语言例子。",
    verify: "测试用例覆盖至少 3 个真实时区（含一个欧洲或北美夏令时时区）在 3 月/11 月切换日前后的触发时刻，断言每次间隔或本地钟点符合产品定义。",
    skillMd: `---
name: rrule-timezone-dst-audit
description: Audit recurring event and scheduled job rules for timezone drift, DST spring-forward gaps and fall-back folds, month-end rollover errors, leap-year bugs and RRULE/Cron mismatches. Use when building reminders, subscription billing schedules, cron jobs or calendar recurrence logic.
---

# 周期规则跨时区与夏令时审计（Recurring Rule & DST Audit）

## 触发条件（When to Trigger）
- 代码里有「每天 9:00」「每周一三五」「每月最后一天」「每 3 个月一次」等周期触发逻辑。
- 线上用户反馈：夏令时后提醒变成早上 8 点或 10 点、月底任务直接跳过 2 月、跨时区出差后日程时间变了。
- 需要把 RRULE（RFC 5545）、Cron 表达式、自然语言周期描述与数据库存储模型互相转换或核对一致性。

## 输入规范（Inputs）
- 必需：规则生成/下一次触发时间计算的源码、当前使用的时区库（如 Temporal / date-fns-tz / Luxon / Day.js timezone）与存储字段说明（UTC ISO 字符串 vs 本地时间 + tzid）。
- 推荐：产品对「每天/每周/每月」的确切定义——是跟随用户本地钟表时间（wall-clock），还是严格相隔固定秒数（duration，如每 24 小时）？这两种定义在夏令时表现完全不同。
- 不要凭记忆假设某时区是否有夏令时；以运行时 Intl 或时区库数据为准，并注明测试环境 tzdata 版本。

## 执行步骤（Execution Steps）
1. 盘点时间存储模型：确认数据库存的是首次触发 UTC instant 加 recurrence_rule 加 iana_timezone（正确姿势），还是只存了 UTC 时间字符串却让用户按本地钟点重复（错误姿势，跨夏令时必漂移）。
2. 夏令时春季跳空（Spring Forward Gap）测试：选一个已知在 3 月第二个周日或 3 月最后一个周日拨快 1 小时的时区（如 America/New_York 或 Europe/Berlin），把本地时间设在 02:30 这类不存在的钟点上，验证系统策略是顺延到 03:00/03:30 还是跳到下一小时，且规则明确记录、不会抛 NaN。
3. 夏令时秋季折叠（Fall Back Fold）测试：在拨慢 1 小时的当天设置 01:30（会出现两次），检查每天任务是否会触发两次（必须只触发一次），以及 DTSTART 落在第一次还是第二次 01:30 的语义。
4. 月末与闰年测试：从 1 月 31 日生成「每月同日」规则，检查 2 月、4 月、6 月的落点（是落到 2 月 28/29 日然后 3 月回到 31 日，还是链式漂移成 2/28 → 3/28 → 4/28 永远丢掉 31 日）；单独测 2024-02-29 与 2100-02-29（2100 不是闰年）的周年规则。
5. 跨时区改期与 DST 变更规则：测试把同一 RRULE 应用到不同 tzid 后下一次触发是否随用户新时区按预期调整；用 Intl.DateTimeFormat('en-US', { timeZone: tz }) 实测而非硬编码固定 UTC 偏移（严禁写死 -5 代表纽约）。
6. RRULE/Cron 边界一致性：核对 UNTIL 是否按 RFC 5545 要求使用 UTC（如 UNTIL=20271231T235959Z）、COUNT 与 INTERVAL 组合、BYDAY=-1FR（最后一个周五）、WKST 周起始日差异；对 Cron 检查 5 段与 6 段（带秒）格式是否被调度器混用。
7. 生成本地可运行测试矩阵：使用 Node 内置 node:test 或项目测试框架编写参数化用例，为每个场景断言下一次触发时间的 UTC ISO 字符串与用户本地可读时间（HH:mm 与日期）。

## 输出规范（Output Format）
- Rule Semantics Summary：一句话说明当前实现属于 wall-clock 还是 fixed-duration，以及时区信息是否随规则持久化。
- Findings by Severity：按 Blocker（会重复扣款/漏发关键通知/规则直接失效）与 Major（时间偏移或日期漂移）列出，每条附精确复现规则与预期/实际触发时间表。
- Executable Test Suite：完整可运行的测试代码（至少覆盖 DST 跳空、DST 折叠、月末 31→28/29→31、闰日、UNTIL UTC 边界 5 类）。
- Product Decision Table：列出需要产品确认的边界策略（例如「每月 31 号遇到小月是否取月末最后一天」「不存在的 02:30 是否顺延 1 小时」）。

## 验收清单（Acceptance Checklist）
- [ ] 所有时区均使用 IANA 名称（如 Asia/Shanghai、Europe/Berlin），无硬编码固定小时偏移参与跨日计算。
- [ ] 测试矩阵至少覆盖一个北美时区和一个欧洲时区的真实切换日期，且测试断言明确区分了间隔时长与本地钟点。
- [ ] 月末规则验证了链式漂移（31→28→28）与锚定漂移（31→28→31）的区别，并按产品预期断言。
- [ ] 测试代码中的日期断言使用确定性的运行环境（指定 TZ 环境变量或用带 timeZone 的库计算），避免换台机器跑测试就失败。
- [ ] 明确提醒生产服务器保持 tzdata 定期更新，不依赖系统过时的时区数据库。

## 安全边界（Safety Boundaries）
- 只运行纯本地日期计算与单元测试，不修改系统时区、不停止或重启线上 crontab/调度服务。
- 涉及订阅扣费时，报告中只给测试用例，不主动触发真实扣款任务或调用支付网关接口。`,
  },
  {
    code: "EN17",
    slug: "echonote-skill-unicode-homoglyph-audit",
    title: "Unicode 规范化与隐形同形字符审计（Unicode Homoglyph Audit）",
    title_en: "Unicode Normalization & Homoglyph Audit",
    summary: "揪出全角/兼容字符、不可见零宽符、Bidi 控制符与跨文字系统同形异码，给出规范化与用户提示而不误伤多语言。",
    summary_en: "Detect zero-width characters, Bidi control spoofing, compatibility confusables and cross-script homoglyphs using safe NFC/NFKC policies.",
    scenario: "用户名/域名/邀请码/代码审查与跨系统唯一性冲突排查",
    scenario_en: "Auditing user handles, slugs, invite codes and source files for Unicode spoofing and collisions",
    categoryKeys: ["security","development"],
    tags: ["Unicode","NFC","同形字符"],
    difficulty: 3,
    prep: "提供待检查文本或字符串样本（例如用户名列表、slug 规则校验代码、可疑源码片段）以及业务允许的字符范围。",
    verify: "确认审计报告能区分「正常中文/日文/韩文等合法文字」与「西里尔字母冒充拉丁字母」等跨脚本欺骗，且规范化示例不会意外改变业务含义。",
    skillMd: `---
name: unicode-homoglyph-audit
description: Audit strings, identifiers and source files for Unicode normalization issues (NFC vs NFKC), zero-width and bidi control characters, mixed-script homoglyph spoofing and full-width/compatibility lookalikes. Use when validating usernames, slugs, invite codes, domains or reviewing suspicious text.
---

# Unicode 规范化与隐形同形字符审计（Unicode Homoglyph Audit）

## 触发条件（When to Trigger）
- 用户注册、邀请码兑换、文件 slug 或优惠券码出现「肉眼看着一模一样，系统却判为不同字符串」或反之「被误判重复」。
- 需要排查源码或配置中是否被插入了零宽空格（U+200B）、Bidi 方向控制符（Trojan Source 类风险）或西里尔/希腊同形字母（例如西里尔 а U+0430 冒充拉丁 a U+0061）。
- 设计表单校验规则，需要决定如何规范化 Unicode 而不破坏中文、日文、Emoji 或重音语言用户的正常使用。

## 输入规范（Inputs）
- 必需：待审计字符串样本或校验逻辑代码、字段用途（登录名、展示昵称、URL slug、兑换码、源码文件）。
- 推荐：是否允许非拉丁文字（中文名、阿拉伯文名等）、是否允许 Emoji、规范化失败时是拒绝还是静默转换。
- 输出示例中如需展示危险字符，必须同时给出码点（U+XXXX）和转义写法，避免读者直接复制不可见字符。

## 执行步骤（Execution Steps）
1. 先做无损可视化标注：把字符串拆成 codePointAt 序列，逐字符列出 序号 | 字符转义（不可见字符显示为 ␣/␍ 或 \\uXXXX） | U+码点 | Unicode 类别与脚本（Latin / Cyrillic / Greek / Common 等） | 异常标签。这一步本身不修改任何内容。
2. 识别高风险不可见与格式控制字符：
   - 零宽与空格混淆：U+200B (ZWSP)、U+200C (ZWNJ)、U+200D (ZWJ)、U+2060 (Word Joiner)、U+FEFF (BOM)、U+00A0 (NBSP) 与普通空格混用。注意：U+200D 在 Emoji 序列（如家庭 Emoji）和波斯语/阿拉伯语排版中是合法组成部分，不能全局一刀切删除！
   - Bidi 方向控制：U+202A–U+202E、U+2066–U+2069、U+200E/U+200F；源码文件中出现时重点标记并输出转义视图。
3. 评估规范化形式（Normalization）：
   - NFC（Canonical Composition）：合并分解形式的重音字符（例如 e + ́ U+0301 → é U+00E9），用于一般文本与用户名去重键，不改变兼容语义，推荐作为默认存储规范化。
   - NFKC（Compatibility Composition）：把全角字母数字（ＡＢＣ１２３）折叠成半角 ABC123、把 ① 折叠成 1、把 ﬁ 折叠成 fi；适合兑换码、邀请码、验证码输入，但绝不能用于密码（改变用户密码字节）或需要保留排版语义的正式文本。
4. 检测跨脚本同形欺骗：检查单个标识符是否混合了 Latin 与 Cyrillic 或 Greek 字母（mixed-script identifier），或用 Unicode confusables 映射表找出形似 ASCII 的非拉丁字符（如 ο→o、р→p、е→e、ѕ→s、ⅼ→l）。只对「标识符类字段」建议限制为纯 ASCII 白名单 [a-zA-Z0-9_-]，对「用户昵称」仅做风险提示而不强制拒绝非拉丁名字。
5. 设计分层处理策略：按字段类型给出明确规则：
   - 密码：永不 NFC/NFKC 折叠，原样按 UTF-8 字节处理。
   - 邀请码/优惠码：trim + NFKC + 转大写 + 去除易混视觉字符（如 O/0、I/1/l，按业务约定）。
   - 登录 handle / slug：优先 ASCII 白名单；若支持多语言，统一 NFC + casefold（小写化）+ 禁止首尾连字符 + 保留原始展示值 displayName 与规范化唯一键 canonicalKey 双字段。
   - 展示昵称：NFC 清理首尾空白，保留零宽 Emoji 序列合法性但过滤 Bidi 控制符（或转义展示）。
6. 编写可执行扫描脚本：用 Node 脚本（零第三方依赖）遍历输入文本，打印每个可疑码点位置，并用 normalize('NFC') / normalize('NFKC') 演示规范化前后是否相等及长度变化。

## 输出规范（Output Format）
- Scan Report Table：原字符串（转义安全显示） | 命中码点与字符名 | 风险类型 | 规范化后形式 | 处置建议。
- Code Review Patch：若用户提供了校验代码，给出改进后的校验函数与正则/属性转义（\\p{Script=Latin} 等 Unicode property escapes）实现，说明正则 u 标志必须开启。
- Field Policy Matrix：字段类型 | 是否允许 NFKC | 是否允许非拉丁 | 唯一性比较方式。
- Caveats：列出本次规则可能误伤的正常文字（如阿拉伯语连写 ZWNJ、Emoji ZWJ、印度语系元音符号），提醒先跑样本回归。

## 验收清单（Acceptance Checklist）
- [ ] 所有不可见控制字符在报告中均以码点 U+XXXX 形式明确标注，没有把隐形字符原样贴进可复制命令造成干扰。
- [ ] 严格区分了 NFC 与 NFKC 的用途，明确禁止对密码使用 NFKC。
- [ ] 没有一刀切删除 U+200D / U+200C，而是区分了 Emoji/复杂文字场景与纯拉丁标识符场景。
- [ ] 正则匹配 Unicode 码点时正确使用 u 标志与码点遍历（for...of 或 Array.from），未用会切裂代理对（surrogate pair）的下标截取逻辑。
- [ ] 唯一性比较明确了大小写折叠（casefold / toLowerCase 的边界差异）与数据库 collation（如 MySQL utf8mb4 排序规则本身不区分大小写或重音）的关系。

## 安全边界（Safety Boundaries）
- 纯本地字符串分析；不修改数据库中已有用户数据，若需要批量归一化历史用户名，仅输出「先查重冲突再分批迁移」的方案。
- 对冲突的已有账户（规范化后撞名）只提供报告与人工处理建议，绝不自动改名或合并账户。`,
  },
];
