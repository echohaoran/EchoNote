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
];
