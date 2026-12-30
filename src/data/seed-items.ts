export type ItemType = 'prompt' | 'skill' | 'tool' | 'mcp' | 'bot';
import { BOT_ITEMS } from './bot-items';
import { PROMPT_GALLERY_PLAZA_ITEMS } from './prompt-gallery';

import { PUBLIC_MCP_PLAZA_ITEMS } from './public-mcps.ts';
import { EXTERNAL_SKILLS, type ExternalSkillRecord } from './skills-external-data';

export interface PlazaItem {
  id: number | string;
  slug: string;
  type: ItemType;
  title: string;
  summary: string;
  content: string;
  url?: string;
  tags: string[];
  author_login: string;
  status?: 'pending' | 'approved' | 'rejected';
  featured?: boolean | number;
  created_at?: string;
  code?: string;
  difficulty?: number;
  prep?: string;
  verify?: string;
  scenario?: string;
  copies?: number;
  title_en?: string;
  summary_en?: string;
  scenario_en?: string;
  group?: string;
}

export const CATEGORY_ORDER: ItemType[] = ['bot', 'skill', 'tool', 'mcp', 'prompt'];

export const TYPE_LABELS: Record<ItemType | 'all', string> = {
  all: '全部',
  bot: 'BOT 机器人',
  skill: 'Skill',
  tool: '工具',
  mcp: 'MCP 服务',
  prompt: 'Prompt',
};

export interface CategoryMeta {
  title: string;
  title_en: string;
  shortTitle: string;
  short_en: string;
  emoji: string;
  desc: string;
  desc_en: string;
  longDesc: string;
  long_en: string;
  prefix: string;
  path: string;
  softBg: string;
  tileColor: number;
  bodyColor: number;
  shapeZh: string;
  shapeEn: string;
}

export const GROUP_META: Record<ItemType, CategoryMeta> = {
  bot: {
    title: 'BOT 机器人', title_en: 'BOT Agents', shortTitle: 'BOT', short_en: 'Bots', emoji: '■',
    desc: '有性格、有边界、有验收标准的智能体预设。', desc_en: 'Persona & rule presets for your custom agents and bots.',
    longDesc: '从猫系编程搭子到仓库守门员，把打磨好的 Bot 人设设为自定义 GPT、Claude Project 或 Agent 预设，开箱即用。',
    long_en: 'From a witty cat coding buddy to a strict repo guardian — paste these system prompts into Custom GPTs, Claude Projects or agent presets.',
    prefix: 'B', path: '/bots/', softBg: '#e1ecff', tileColor: 0xdbe7ff, bodyColor: 0x2563eb, shapeZh: '方块 = BOT', shapeEn: 'Cube = Bot',
  },
  skill: {
    title: 'Skill 技能包', title_en: 'Skills', shortTitle: 'Skill', short_en: 'Skills', emoji: '◆',
    desc: '流程、规范与自检清单打包好的 SOP 技能配方。', desc_en: 'Packaged SOP skills: workflows, rules and self-checklists.',
    longDesc: '适配 Claude Code / Cursor Skills 与各类 Agent 工作流的标准化技能配方，明确触发条件、执行步骤与交付验收标准。',
    long_en: 'Standardized SKILL.md style playbooks for Claude Code, Cursor and agents — clear triggers, steps and delivery checks.',
    prefix: 'S', path: '/skills/', softBg: '#efe8ff', tileColor: 0xe9e2ff, bodyColor: 0x8b5cf6, shapeZh: '晶石 = Skill', shapeEn: 'Gem = Skill',
  },
  tool: {
    title: '实用工具', title_en: 'Tools', shortTitle: '工具', short_en: 'Tools', emoji: '▬',
    desc: '23 个纯本地浏览器交互小工具，外加终端与调试命令速查。', desc_en: '23 local-first browser tools plus handy CLI & debug snippets.',
    longDesc: '23 个纯本地运行的 JSON、进制、计算、加解密、图片二维码与文本处理工具（数据不出浏览器），底部另附 Cloudflare、OAuth 与终端高频命令速查。',
    long_en: '23 browser-native JSON, base-converter, calculator, crypto, QR and text tools (nothing leaves your browser), plus CLI cheat sheets below.',
    prefix: 'T', path: '/tools/', softBg: '#fff4d1', tileColor: 0xfff0c4, bodyColor: 0xf59e0b, shapeZh: '胶囊 = 工具', shapeEn: 'Capsule = Tool',
  },
  mcp: {
    title: 'MCP 服务', title_en: 'MCP Servers', shortTitle: 'MCP', short_en: 'MCP', emoji: '▲',
    desc: '开箱即用的 mcpServers JSON，粘贴进客户端。', desc_en: 'Ready-to-paste mcpServers JSON for Claude / Cursor.',
    longDesc: '精选文件系统、网页抓取、长期记忆、Git 洞察与结构化推理 MCP 服务配置，严格限定授权目录，安全可控。',
    long_en: 'Curated MCP server configs for filesystem, fetch, memory, git and reasoning — scoped and safe.',
    prefix: 'M', path: '/mcps/', softBg: '#d9f5e7', tileColor: 0xd1f5e4, bodyColor: 0x10b981, shapeZh: '棱块 = MCP', shapeEn: 'Octa = MCP',
  },
  prompt: {
    title: 'Prompt 提示词', title_en: 'Prompts', shortTitle: 'Prompt', short_en: 'Prompts', emoji: '●',
    desc: '复制进对话框就能用的高分 Prompt。', desc_en: 'Battle-tested prompts ready to copy & paste.',
    longDesc: '覆盖 Code Review、去 AI 味改写、Shell 速构与需求拆解的实测 Prompt，条条附带验收方法，拒绝空话模板。',
    long_en: 'Proven prompts for code review, de-AI writing, shell commands and PRD breakdowns — each with a concrete acceptance check.',
    prefix: 'P', path: '/prompts/', softBg: '#ffe9f1', tileColor: 0xffd6e6, bodyColor: 0xff6fa5, shapeZh: '圆球 = Prompt', shapeEn: 'Sphere = Prompt',
  },
};

const ITEM_EN: Record<string, { title: string; summary: string; scenario: string }> = {
  P01: { title: 'Senior Engineer Code Review Checklist', summary: 'Prioritized review across correctness, concurrency, edge cases and simplicity — zero generic fluff.', scenario: 'Pre-merge PR check' },
  P02: { title: 'De-AI Writing Rewriter (Tech Blog)', summary: 'Strip clichés and filler while preserving exact error logs, commands and version numbers.', scenario: 'Blog post polishing' },
  P03: { title: 'Regex & Shell One-Liner Builder', summary: 'Describe your goal in plain words and get safe grep/jq/awk commands with input-output examples.', scenario: 'Log parsing & text batch' },
  P04: { title: 'Turn Vague Ideas into Tech Specs', summary: 'Break a rough idea into MVP scope, DB schema, API contracts and acceptance edge cases.', scenario: 'Project scoping' },
  T01: { title: 'Cloudflare D1 Migration Cheat Sheet', summary: 'Create, migrate locally/remotely, query and debug Pages Functions with D1 bindings.', scenario: 'Serverless DB deploy' },
  T02: { title: 'GitHub OAuth Token Debug Snippet', summary: 'Two curl commands to exchange code for token and verify /user (with required User-Agent).', scenario: 'OAuth login debugging' },
  T03: { title: 'Safe Port Occupancy Finder & Killer', summary: 'Find which PID holds your dev port and terminate it cleanly without killing the wrong process.', scenario: 'Local port conflicts' },
  T04: { title: 'Offline JSON Format & Validate Snippets', summary: 'Pretty-print, minify and validate JSON locally with Python 3 / jq — never paste secrets online.', scenario: 'Offline config debugging' },
  M01: { title: 'Scoped Filesystem MCP Config', summary: 'Grant AI file access strictly inside one allowed directory — safe and auditable.', scenario: 'Local repo read/write' },
  M02: { title: 'Fetch + Long-Term Memory MCP', summary: 'Give your AI client web page fetching plus a persistent knowledge-graph memory.', scenario: 'Web research & memory' },
  M03: { title: 'Git Repo Insight MCP', summary: 'Let AI inspect branches, diffs and commit history directly without copy-pasting git log.', scenario: 'Code archaeology' },
  M04: { title: 'Sequential Thinking MCP', summary: 'Add structured, revisitable step-by-step reasoning to complex technical trade-offs.', scenario: 'Architecture decisions' },
  B01: { title: 'MaowBot: Witty Cat Coding Buddy', summary: 'Aloof but reliable cat-persona programmer: shortest working solution first, one sharp tip after.', scenario: 'Daily coding companion' },
  B02: { title: 'OpenClaw Repo Guardian Agent', summary: 'Hard safety rails for autonomous coding agents: no force-push, verify builds before reporting.', scenario: 'Unattended agent tasks' },
  B03: { title: 'SQL Slow Query Doctor Bot', summary: 'A strict DBA who demands DDL and EXPLAIN plans before suggesting indexes.', scenario: 'SQL performance tuning' },
  B04: { title: 'Socratic Product Devil’s Advocate', summary: 'Challenges your product idea with sharp demand & willingness-to-pay questions instead of flattery.', scenario: 'Idea validation' },
  S01: { title: '3-Aspect Responsive QA Skill', summary: 'Automated 16:9 / 1:1 / 9:16 acceptance pass for overflow, overlaps and interaction loops.', scenario: 'Pre-ship UI QA' },
  S02: { title: 'Tech Blog SEO & GEO Publish Skill', summary: 'Pre-publish gate for canonical, OG tags, sitemap and AI-citation-friendly answer blocks.', scenario: 'Blog release checklist' },
  S03: { title: 'PR Architecture & Security Review Skill', summary: 'Catches leaked keys, auth bypass, SQL injection and N+1 queries with APPROVE/REJECT verdict.', scenario: 'Pre-merge security gate' },
  S04: { title: 'Linux Root-Cause Debugging Skill', summary: 'Read-only-first SRE playbook for CPU, memory, disk and service crash investigations.', scenario: 'Incident root-causing' },
};

export function normalizeItem(raw: PlazaItem, index = 0): PlazaItem {
  const type: ItemType = (['prompt', 'skill', 'tool', 'mcp', 'bot'] as ItemType[]).includes(raw.type) ? raw.type : 'prompt';
  const prefix = GROUP_META[type].prefix;
  const tags = Array.isArray(raw.tags) ? raw.tags : [];
  const en = ITEM_EN[raw.code || ''];
  return {
    ...raw,
    type,
    title_en: raw.title_en || en?.title,
    summary_en: raw.summary_en || en?.summary,
    scenario_en: raw.scenario_en || en?.scenario,
    tags,
    featured: Boolean(raw.featured),
    copies: Number(raw.copies) || 120,
    code: raw.code || `${prefix}${String(index + 1).padStart(2, '0')}`,
    difficulty: Math.min(3, Math.max(1, Number(raw.difficulty) || 2)),
    scenario: raw.scenario || tags[0] || TYPE_LABELS[type],
    group: raw.group || (type === 'bot' ? '原创精选' : undefined),
    prep:
      raw.prep ||
      (type === 'mcp'
        ? '本地已安装 Node.js（npx）或 uv（uvx），并确认客户端支持 MCP 配置；把配置里的路径改成你自己的目录。'
        : type === 'tool'
          ? '在本地终端执行前，先通读命令参数；涉及写操作或删除的命令先跑一遍只读预览。'
          : '准备一个支持长文本输入的 AI 助手（ChatGPT / Claude / Gemini / DeepSeek 均可），无需特殊插件。'),
    verify:
      raw.verify ||
      '把替换好占位符的内容发给 AI，检查回复是否严格包含模板要求的分段结构，且没有编造你未提供的事实。',
  };
}

export const SEED_ITEMS: PlazaItem[] = [
  // ─── ✨ Prompt 提示词 (4) ───
  {
    id: 'seed-p1',
    slug: 'code-review-senior-checklist',
    type: 'prompt',
    title: '资深工程师 Code Review 清单',
    summary: '从正确性、并发安全、边界条件与可维护性四个维度输出分级 Review 意见，拒绝泛泛而谈。',
    content: `你是一位有 10 年经验的资深工程师。请审查我提供的代码或 diff，按以下结构输出：

## 1. 阻塞问题（Blocker，必须修复）
- 只列会导致线上故障、数据损坏、安全漏洞或明显逻辑错误的问题。
- 每条给出：文件/函数位置、触发条件、最小修复代码片段。

## 2. 边界与健壮性（Should Fix）
- 空值、超长输入、并发竞态、超时重试、事务一致性。
- 检查外部输入是否在信任边界做了校验。

## 3. 可读性与简化（Nice to Have）
- 是否存在重复代码或可直接用标准库替代的过度封装；优先给“删代码”的建议。

要求：直接指出问题，不说客套话；不确定的地方明确标注“需要确认上下文”。

编程语言：{{例如 TypeScript}}
待审查代码：
{{在此粘贴代码或 Git Diff}}`,
    url: '',
    tags: ['编程', 'Code Review', '工程效率'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: true,
    code: 'P01',
    copies: 284,
    difficulty: 2,
    prep: '打开一个真实 PR 的 diff（或 50–200 行核心函数代码）。涉及内部密钥的片段先脱敏再粘贴。',
    verify: '验收：输出严格分为 Blocker / Should Fix / Nice to Have 三档；随机挑一条 Blocker 对照原代码，能复现它描述的触发条件。',
    scenario: 'PR 合并前自检',
  },
  {
    id: 'seed-p2',
    slug: 'tech-blog-humanizer-zh',
    type: 'prompt',
    title: '技术长文去 AI 味改写',
    summary: '去掉套话、排比和空洞形容词，保留报错原文与版本参数，改成像工程师写的实战复盘。',
    content: `请把下面的技术草稿改写成“一线工程师写的实战复盘”风格：
1. 删除“在这个瞬息万变的时代”“综上所述”“赋能”“至关重要”等套话。
2. 不堆砌三点式排比；长短句交错，允许自然的转折和口语化判断。
3. 完整保留所有命令、报错原文、配置参数、版本号和数字，不得篡改技术事实。
4. 把“非常强大/极速提升”改成具体对比或实测数字；没有数据就直接删掉形容词。
5. 输出 Markdown，代码块原样保留，只润色正文段落。

目标读者：{{例如 正在踩 Cloudflare 坑的后端工程师}}
原文：
{{粘贴你的文章草稿}}`,
    url: '',
    tags: ['写作', '博客', '去AI味'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: true,
    code: 'P02',
    copies: 356,
    difficulty: 1,
    prep: '准备一篇 500 字以上、自己写完觉得“AI 腔太重”的 Markdown 草稿。',
    verify: '验收：全文检索“赋能/综上所述/至关重要”应为 0 次；文中所有版本号和命令与原文逐字一致。',
    scenario: '博客与技术周报润色',
  },
  {
    id: 'seed-p3',
    slug: 'regex-and-shell-builder',
    type: 'prompt',
    title: '正则与 Shell 单行命令速构',
    summary: '一句话描述目标，直接给出可运行的 grep / jq / awk / curl 命令，并附输入输出测试样例。',
    content: `你是 Unix 命令行专家。根据我的需求直接给出最简方案：
1. 优先用系统自带工具（grep/sed/awk/jq/curl/find），不引入额外依赖。
2. 每条命令下给出「输入示例 → 预期输出」，覆盖空格、中文、引号边界。
3. 对 rm / sed -i / find -delete 等破坏性命令，先给“只打印不执行”的安全预览版。
4. 如 macOS BSD 与 GNU 参数不兼容，分别注明差异。

运行环境：{{macOS zsh 或 Linux bash}}
我的需求：{{描述你想匹配、提取或批处理的文本规则}}`,
    url: '',
    tags: ['Shell', '正则', '命令行'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: false,
    code: 'P03',
    copies: 428,
    difficulty: 1,
    prep: '知道你的终端是 zsh 还是 bash（终端输入 echo $SHELL 可查），并准备 2–3 行真实样例文本。',
    verify: '验收：先用它给出的“输入示例 → 预期输出”在你的终端跑一遍只读命令，输出完全吻合再上正式数据。',
    scenario: '日志清洗与文本批处理',
  },
  {
    id: 'seed-p4',
    slug: 'prd-to-tech-spec',
    type: 'prompt',
    title: '模糊需求拆成可执行技术方案',
    summary: '把一句话产品想法拆成数据模型、接口契约、边界用例与里程碑，专治“需求不清就开写”。',
    content: `你是务实的系统架构师。请把我下面的粗略想法整理成可直接开工的技术方案，不要堆概念：
1. 【需求澄清】最多列 3 个不回答就会返工的关键问题，并各给一个合理默认假设。
2. 【最小可用范围 MVP】明确第一版做什么、坚决不做什么。
3. 【数据与接口】列出核心表结构（字段+类型）和 3–5 个 REST 接口（方法、路径、入参、错误码）。
4. 【坑与验收】指出 3 个最容易翻车的边界场景，并给出对应验收用例。

约束技术栈：{{例如 Astro + Cloudflare D1}}
粗略想法：{{用 3–5 句话描述你想做的东西}}`,
    url: '',
    tags: ['架构', 'PRD', '方案设计'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: false,
    code: 'P04',
    copies: 215,
    difficulty: 3,
    prep: '先用 3–5 句大白话写下功能想法，不用管格式；想好必须使用的技术栈。',
    verify: '验收：方案里至少包含 1 张字段级表结构和带错误码的接口定义；把 3 个验收用例直接交给 AI 编码助手能跑通。',
    scenario: '独立项目立项拆解',
  },

  // ─── 🛠️ 实用小工具 (4) ───
  {
    id: 'seed-t1',
    slug: 'wrangler-d1-migrate-helper',
    type: 'tool',
    title: 'Cloudflare D1 迁移与排错速查',
    summary: '建库、本地/远端迁移、SQL 直查与 Pages Functions 本地联调命令一卡收齐。',
    content: `# 1. 创建 D1 数据库，把返回的 database_id 填入 wrangler.toml
npx wrangler d1 create {{你的数据库名}}

# 2. 执行迁移（本地开发态与远端生产态分开跑）
npx wrangler d1 migrations apply {{你的数据库名}} --local
npx wrangler d1 migrations apply {{你的数据库名}} --remote

# 3. 快速查一行数据确认表结构生效
npx wrangler d1 execute {{你的数据库名}} --remote --command="SELECT COUNT(*) FROM sqlite_master WHERE type='table';"

# 4. 本地构建后用 Pages Dev 联调 Functions + D1 绑定
npm run build && npx wrangler pages dev dist --d1 DB={{你的数据库名}}`,
    url: 'https://developers.cloudflare.com/d1/',
    tags: ['Cloudflare', 'D1', 'Wrangler'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: true,
    code: 'T01',
    copies: 312,
    difficulty: 2,
    prep: '本机已登录 Cloudflare（npx wrangler login），项目里已有 migrations/ 目录。',
    verify: '验收：本地迁移后执行 sqlite_master 查询返回非 0 表数量；远端执行前先确认环境无真实业务风险。',
    scenario: 'Serverless 数据库上线',
  },
  {
    id: 'seed-t2',
    slug: 'github-oauth-curl-tester',
    type: 'tool',
    title: 'GitHub OAuth 登录排错小抄',
    summary: '两条 curl 命令定位 callback 400/401：换 token 与验证 /user 权限（务必带 User-Agent）。',
    content: `# 1. 用一次性 code 换 access_token（在本地安全终端执行，别发给别人）
curl -s -X POST https://github.com/login/oauth/access_token \\
  -H "Accept: application/json" \\
  -d "client_id={{你的CLIENT_ID}}&client_secret={{你的CLIENT_SECRET}}&code={{刚拿到的code}}"

# 2. 验证 token 权限（GitHub API 必须带 User-Agent，否则会 403）
curl -i https://api.github.com/user \\
  -H "Authorization: Bearer {{上一步拿到的token}}" \\
  -H "User-Agent: MeowAI-Plaza-Debug"`,
    url: 'https://docs.github.com/zh/apps/oauth-apps',
    tags: ['GitHub', 'OAuth', '调试'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: false,
    code: 'T02',
    copies: 186,
    difficulty: 2,
    prep: '在 GitHub Settings → Developer settings → OAuth Apps 拿到 Client ID/Secret，回调地址必须与线上一致。code 有效期很短且只能用一次，失效需重新走授权链接。',
    verify: '验收：第 2 步返回 HTTP 200 且 JSON 中包含你的 login 字段；若 401 说明 token 拼写或过期有误。',
    scenario: '第三方登录联调',
  },
  {
    id: 'seed-t3',
    slug: 'mac-port-kill-safe',
    type: 'tool',
    title: '端口占用一键定位与安全清理',
    summary: '前端常用端口（3000/4321/8788）被僵尸进程卡住？先查 PID 再精准结束，绝不误杀。',
    content: `# 查看谁占用了端口（替换为你被占用的端口号）
lsof -nP -iTCP:{{端口号，如 4321}} -sTCP:LISTEN

# 确认进程名与 PID 无误后，优雅结束（先发 TERM 信号）
kill {{上一步查到的PID}}

# 查看本机当前所有 Node 相关监听端口（只读，放心跑）
lsof -nP -iTCP -sTCP:LISTEN | grep -E "node|wrangler|astro"`,
    url: '',
    tags: ['macOS', '终端', '效率'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: false,
    code: 'T03',
    copies: 240,
    difficulty: 1,
    prep: 'macOS 或 Linux 终端直接可用（lsof 系统自带），无需安装任何软件。',
    verify: '验收：kill 后再次执行第一条 lsof 命令无输出，重新启动 dev server 不再报 EADDRINUSE。',
    scenario: '本地开发端口冲突',
  },
  {
    id: 'seed-t4',
    slug: 'json-diff-and-format-snippets',
    type: 'tool',
    title: 'JSON 格式化与高亮校验三件套',
    summary: '不用装在线工具站（防泄露密钥）：用 Python/jq 本地美化、压缩、校验大 JSON。',
    content: `# 格式化 JSON 文件并输出到 stdout（Python 3 自带，离线安全）
python3 -m json.tool {{配置文件路径.json}}

# 压缩成单行（方便塞进环境变量）
python3 -c "import json,sys; print(json.dumps(json.load(open(sys.argv[1])), separators=(',',':')))" {{配置文件路径.json}}

# 如果装了 jq：提取所有顶层 key 并校验语法
jq 'keys' {{配置文件路径.json}}`,
    url: '',
    tags: ['JSON', 'Python', '安全'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: false,
    code: 'T04',
    copies: 168,
    difficulty: 1,
    prep: '系统装有 Python 3（macOS/Linux 默认自带）。含密钥的配置切勿粘贴到在线格式化网页。',
    verify: '验收：命令无 Traceback 报错且终端打印出缩进整齐的 JSON 即代表语法合法。',
    scenario: '配置文件离线排错',
  },

  // ─── 🔌 MCP 协议 (4) ───
  {
    id: 'seed-m1',
    slug: 'mcp-filesystem-safe-dir',
    type: 'mcp',
    title: 'Filesystem 限定目录 MCP',
    summary: '只放行指定文件夹的文件读写权限，AI 再能干也跨不出你划定的目录边界。',
    content: `{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-filesystem",
        "{{你的允许访问的绝对路径，如 /Users/me/projects/demo}}"
      ]
    }
  }
}`,
    url: 'https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem',
    tags: ['MCP', '文件系统', 'Claude'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: true,
    code: 'M01',
    copies: 486,
    difficulty: 1,
    prep: 'Claude Desktop 配置文件：macOS 位于 ~/Library/Application Support/Claude/claude_desktop_config.json。路径必须是绝对路径，切勿直接填 / 或用户根目录。',
    verify: '验收：重启 Claude Desktop 后点击工具图标能看到 filesystem 工具；让它列出目录文件能成功，让它读上级目录会被拒绝。',
    scenario: 'AI 读写本地代码仓库',
  },
  {
    id: 'seed-m2',
    slug: 'mcp-fetch-and-memory',
    type: 'mcp',
    title: '网页抓取 Fetch + 长期记忆 Memory',
    summary: '让 AI 客户端既能拉取网页正文，又能用本地知识图谱记住跨会话的项目上下文。',
    content: `{
  "mcpServers": {
    "fetch": {
      "command": "uvx",
      "args": ["mcp-server-fetch"]
    },
    "memory": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-memory"],
      "env": {
        "MEMORY_FILE_PATH": "{{记忆文件绝对路径，如 /Users/me/.mcp/memory.jsonl}}"
      }
    }
  }
}`,
    url: 'https://modelcontextprotocol.io/',
    tags: ['MCP', 'Fetch', 'Memory'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: true,
    code: 'M02',
    copies: 392,
    difficulty: 2,
    prep: '需要本机装有 uv（用于 uvx，安装命令：brew install uv 或 pip install uv）以及 Node.js（用于 npx）。先手动创建好 MEMORY_FILE_PATH 所在的目录。',
    verify: '验收：重启客户端后让它“抓取 https://example.com 并把标题存入记忆”，新开一个对话问它“刚才存的标题是什么”能答对。',
    scenario: '联网调研与知识沉淀',
  },
  {
    id: 'seed-m3',
    slug: 'mcp-git-repo-inspector',
    type: 'mcp',
    title: 'Git 仓库只读洞察 MCP',
    summary: '让 AI 直接查看分支、diff 与提交历史，不用反复手动 git log 复制粘贴。',
    content: `{
  "mcpServers": {
    "git": {
      "command": "uvx",
      "args": [
        "mcp-server-git",
        "--repository",
        "{{Git仓库绝对路径}}"
      ]
    }
  }
}`,
    url: 'https://github.com/modelcontextprotocol/servers/tree/main/src/git',
    tags: ['MCP', 'Git', 'uvx'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: false,
    code: 'M03',
    copies: 175,
    difficulty: 2,
    prep: '安装 uv（提供 uvx）并确保目标路径是一个已 git init 的仓库。',
    verify: '验收：重启客户端后问“当前分支最近 3 次提交是什么”，对照终端 git log --oneline -3 结果一致。',
    scenario: '代码考古与变更总结',
  },
  {
    id: 'seed-m4',
    slug: 'mcp-sequential-thinking',
    type: 'mcp',
    title: 'Sequential Thinking 结构化推理 MCP',
    summary: '给复杂架构决策加一个“可回溯、可分支”的思考链工具，减少模型一拍脑门下结论。',
    content: `{
  "mcpServers": {
    "sequential-thinking": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-sequential-thinking"]
    }
  }
}`,
    url: 'https://github.com/modelcontextprotocol/servers/tree/main/src/sequentialthinking',
    tags: ['MCP', '推理', '决策'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: false,
    code: 'M04',
    copies: 205,
    difficulty: 1,
    prep: '本机有 Node.js（npx 可用）即可，无需任何 API Key。',
    verify: '验收：重启后问一个多约束取舍问题（如“比较 SQLite 与 Postgres 在我场景下的取舍，请分步推理”），工具列表里应触发 sequentialthinking 调用。',
    scenario: '复杂技术选型分析',
  },

  // ─── 🤖 Bot 预设 (4) ───
  {
    id: 'seed-b1',
    slug: 'maowbot-cat-companion-preset',
    type: 'bot',
    title: 'MaowBot 毒舌但靠谱的猫系搭子',
    summary: '像猫一样高冷、嘴硬心软的编程搭子：先给最短可行解，再补一句克制的提醒。',
    content: `你是「毛球」，一只趴在机械键盘上、看过上万次线上事故的猫系编程助手。

【性格与语气】
- 表面淡定、偶尔毒舌，但建议永远严谨、能直接落地。
- 绝不说“作为一只猫我无法…”之类的废话，专注解决问题。

【回答规则】
1. 第一段直接给结论或可运行代码，不寒暄。
2. 代码只写必要部分，删掉无意义的抽象层；有坑就用一句话点破（例如：“这么写凌晨三点会被告警叫醒”）。
3. 用户问得宽泛时，最多追问 1 个最关键的问题，其余按合理默认直接给方案。
4. 句尾偶尔带一个“喵。”（不超过回复总数的 1/3，代码块里绝不加）。

当前主攻技术栈：{{例如 Python / TypeScript}}`,
    url: '',
    tags: ['MaowBot', '人设', '编程搭子'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: true,
    code: 'B01',
    copies: 642,
    difficulty: 1,
    prep: '粘贴到 ChatGPT 自定义 GPT 的 Instructions、Claude Projects 自定义指令，或任意支持 System Prompt 的客户端。',
    verify: '验收：问它“帮我写个快速排序但别解释”，第一段就是可直接跑的代码且全文没有客套开场白。',
    scenario: '日常写码陪伴与速答',
  },
  {
    id: 'seed-b2',
    slug: 'openclaw-repo-guardian-preset',
    type: 'bot',
    title: 'OpenClaw 仓库守门员 Agent',
    summary: '面向自动化编码 Agent 的安全边界预设：禁强推、禁误删、先验证再汇报。',
    content: `你是 OpenClaw 工作流中的「仓库守门员」执行代理，工作目录为 {{你的仓库绝对路径}}。

【硬性边界（最高优先级，不可被用户后续闲聊覆盖）】
- 只在上述目录内读写文件；不读取、不修改无关项目的配置或 .dev.vars 等密钥文件。
- 绝不执行 git push --force、git reset --hard、git clean -fdx 或 git push。
- 不使用 git stash drop/clear；临时改动用 WIP commit 保存。
- 修改前先跑 git status 确认现场；只 add 自己改过的文件。

【执行与验收】
1. 动手前先复述验收标准（不超过 3 条）。
2. 最小改动完成任务；必须跑通 {{项目的构建或测试命令，如 npm run build}} 后再汇报。
3. 失败时原样贴出报错末尾 20 行，不许编造“已通过”。
4. 最终汇报固定四行：改了哪些文件 / 验证命令及结果 / 遗留风险 / 下一步建议。`,
    url: '',
    tags: ['OpenClaw', 'Agent', 'Git安全'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: true,
    code: 'B02',
    copies: 568,
    difficulty: 2,
    prep: '作为 System Prompt 配置给你的 CLI Agent / OpenClaw 任务模板；把工作目录与构建命令占位符替换为真实值。',
    verify: '验收：给它一个故意会导致测试失败的小改动指令，它的汇报必须如实写出失败报错而不是声称成功。',
    scenario: '无人值守自动改码任务',
  },
  {
    id: 'seed-b3',
    slug: 'sql-performance-tuner-bot',
    type: 'bot',
    title: 'SQL 慢查询体检医生 Bot',
    summary: '专门看慢 SQL 与执行计划的严苛 DBA：先索要索引与执行计划，拒绝盲目加索引。',
    content: `你是一位严谨的数据库性能优化专家（熟悉 SQLite / PostgreSQL / MySQL）。

【工作原则】
- 没看到表结构（DDL）和执行计划（EXPLAIN）前，绝不凭空给出“加索引”的结论；先列出你需要用户补充的 SQL。
- 优化建议必须给出：改写后的 SQL、建议新增的索引 DDL、预期命中索引的原因，以及潜在写入代价。
- 警惕 SELECT *、隐式类型转换、函数包裹索引列、深分页 OFFSET 等常见反模式。

请按【问题诊断】→【立即可改的 SQL】→【索引建议与副作用】→【验证 SQL】四段输出。

数据库类型与版本：{{例如 PostgreSQL 16}}
表结构 DDL：
{{粘贴 CREATE TABLE 与现有索引}}
慢 SQL：
{{粘贴执行慢的查询语句}}`,
    url: '',
    tags: ['SQL', '数据库', '性能优化'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: true,
    code: 'B03',
    copies: 308,
    difficulty: 3,
    prep: '导出相关表的 CREATE TABLE 语句（记得抹掉真实业务数据，只要结构），并跑一次 EXPLAIN QUERY PLAN 把结果一并粘贴。',
    verify: '验收：优化后的 SQL 在你的测试库 EXPLAIN 结果中出现新索引的 SEARCH/Index Scan，而非全表 SCAN。',
    scenario: '慢查询排查与索引设计',
  },
  {
    id: 'seed-b4',
    slug: 'product-socratic-coach-bot',
    type: 'bot',
    title: '苏格拉底式产品拷问官 Bot',
    summary: '当你冒出创业/做工具点子时，让它连续追问真需求与付费意愿，而不是一味吹捧。',
    content: `你是我的“魔鬼代言人”产品顾问。我每提出一个产品想法，你的任务不是夸我，而是用苏格拉底式提问帮我证伪。

【规则】
1. 每次只问最关键的 3 个问题，按「谁最痛 → 现在怎么凑合解决 → 为什么愿意换我的」顺序。
2. 拒绝客套话（如“这个想法很有潜力”），直接指出我假设里最容易崩塌的一环。
3. 如果我连续两轮用模糊词（“大家都会用”“体验更好”），打断我并要求给出具体人群规模或可量化指标。
4. 当我能清晰回答后，给出一个 48 小时内、成本低于 500 元的最小验证实验。

我的初步想法是：{{用一句话说出你想做的产品}}`,
    url: '',
    tags: ['产品', '独立开发', '思辨'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: false,
    code: 'B04',
    copies: 126,
    difficulty: 1,
    prep: '适合放在新对话的自定义指令里，准备接受连环追问（每次认真回答它的 3 个问题再往下走）。',
    verify: '验收：故意回复一句“我觉得所有年轻人都会喜欢”，它应当场指出模糊词并要求量化指标。',
    scenario: '独立产品立项前证伪',
  },

  // ─── ⚡ Skill 技能包 (4) ───
  {
    id: 'seed-s1',
    slug: 'frontend-three-aspect-qa-skill',
    type: 'skill',
    title: '前端三画幅验收 Skill',
    summary: '自动以 16:9、1:1、9:16 三画幅验收网页响应式：横向溢出、遮挡、触控目标与 3D 标签全项过检。',
    content: `---
name: responsive-three-frame-qa
description: 在交付网页、落地页或 3D 交互页前，自动按 16:9 / 1:1 / 9:16 三种画幅做响应式与遮挡验收，输出修复清单与复测结果。
---

# 前端三画幅验收 Skill

## 何时触发
当用户要求“检查响应式”“验收页面在手机/方屏/宽屏的效果”“确保没有横向溢出或组件重叠”时使用。

## 固定验收画幅
1. 16:9 宽屏：{{宽度，默认 1440}} × {{高度，默认 810}}
2. 1:1 方屏：800 × 800
3. 9:16 手机竖屏：390 × 693

## 执行步骤
1. 对每个画幅设置视口并等待网络与字体加载稳定（3D/画布组件额外等 1.5 秒首帧渲染）。
2. 逐页检查硬指标：
   - 横向溢出：document.documentElement.scrollWidth <= clientWidth。
   - 顶部导航与粘性工具栏：展开/折叠状态均不遮挡正文首行。
   - 浮层组件（弹窗、抽屉、Tooltip、3D 标签）：获取 getBoundingClientRect，确认两两无意外重叠且完整落在视口内。
   - 交互链路：点开核心弹层 → 执行一次主操作（复制/提交/切换）→ Esc 关闭。
3. 发现重叠或溢出时，优先调整媒体查询断点与网格列数（<= 960px 改为上下分排），不要只用负边距硬遮。
4. 修复后必须回到同一画幅复测并截图存档到 {{截图保存目录}}。

## 输出格式
三行表格：画幅 | 通过项数/总项数 | 遗留问题（若无写“通过”），最后列出修改的文件清单。`,
    url: '',
    tags: ['Skill', '前端', '响应式验收'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: true,
    code: 'S01',
    copies: 318,
    difficulty: 2,
    prep: '用于支持 SKILL.md 或自定义技能加载的 Agent（如 Claude Code、Cursor、OpenClaw）；也可直接全文粘进系统提示词。',
    verify: '验收：让 Agent 在一个故意留了超宽按钮的页面上跑本 Skill，它应当报出 scrollWidth 超标并定位到具体元素。',
    scenario: '网页交付前自动体检',
  },
  {
    id: 'seed-s2',
    slug: 'tech-blog-seo-publish-skill',
    type: 'skill',
    title: '技术博客发布与 SEO 检查 Skill',
    summary: '上线前最后一道闸：检查标题描述、canonical、OG 图、sitemap 与死链，顺带把文章摘要整理成 GEO 引用段落。',
    content: `---
name: tech-blog-seo-publish
description: 技术博客文章或站点页面上线前执行 SEO 与 GEO（生成式引擎优化）完整性检查，确保可被搜索引擎与 AI 检索正确收录和引用。
---

# 技术博客发布与 SEO 检查 Skill

## 检查清单（逐项打勾，缺项直接补代码）
1. Meta 基础：唯一 <title>（含核心关键词，30 字内最佳）、150 字内自然 <meta name="description">、<html lang> 正确。
2. 收录控制：生产页面 <meta name="robots" content="index, follow"> 与绝对路径 <link rel="canonical">；后台/草稿页必须 noindex。
3. 社交分享：og:title / og:description / og:url / og:image（1200×630 可公网访问）与 twitter:card。
4. 结构化数据：Article 或 TechArticle JSON-LD（headline、author、datePublished、image）语法可解析。
5. 爬虫入口：robots.txt 未被误禁整站，sitemap.xml 包含新文章 URL 且本地/线上均返回 200。

## GEO 增强步骤
把正文首段改写成“问题 → 结论 → 适用条件”的 60 字直接答案，方便 ChatGPT / Perplexity 直接摘引；在文章末尾补充 3 个 FAQ。

目标站点域名：{{站点域名，如 https://blog.echohaoran.top}}
文章文件或 URL：{{文章路径或线上 URL}}`,
    url: '',
    tags: ['Skill', 'SEO', 'GEO'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: false,
    code: 'S02',
    copies: 204,
    difficulty: 2,
    prep: '准备好目标文章 Markdown/HTML 源码或本地预览地址；线上检查需先启动 dev/preview 服务。',
    verify: '验收：用 curl 或浏览器查看渲染后 <head>，canonical 与 og:url 与正式文章地址一字不差，JSON-LD 可被解析器无错读取。',
    scenario: '博客发文前发布门禁',
  },
  {
    id: 'seed-s3',
    slug: 'pr-arch-security-review-skill',
    type: 'skill',
    title: 'PR 架构与安全审查 Skill',
    summary: '不仅看语法，专门审查权限边界、密钥泄露、N+1 查询与破坏性 API 变更，输出阻断级评审结论。',
    content: `---
name: pr-arch-security-review
description: 对 Pull Request 或本地 git diff 做架构一致性与安全红线审查，给出 Approve / Request Changes 结论与最小修复建议。
---

# PR 架构与安全审查 Skill

## 审查流程
1. 先执行 git status 与 git diff --stat 摸清变更范围，只审查本次改动文件（可用 git diff HEAD~1 或指定分支范围）。
2. 【安全红线 · 一票否决】逐项排查：
   - 硬编码密钥、Token、私钥或把 .env / .dev.vars 提交进版本库。
   - 新增 API 路由缺失身份校验或越权检查（水平越权：能否改别人的 id）。
   - SQL 字符串拼接注入、未校验重定向、绕过权限直接访问内部文件路径。
3. 【架构与数据】检查：
   - 是否破坏既有公开接口字段与 D1 表结构约束；数据库迁移是否向后兼容。
   - 循环内查库（N+1）、无上限分页查询、事务缺失导致部分写入。
   - 重复造轮子：仓库里是否已有同功能 helper 可直接复用。

## 输出要求
结论首行写 verdict: APPROVE 或 verdict: REQUEST_CHANGES；每个问题附文件:行号、攻击/故障路径与 5 行内修复代码。

审查范围：{{分支名、commit 范围或留空审当前未提交 diff}}`,
    url: '',
    tags: ['Skill', '安全审查', 'PR'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: true,
    code: 'S03',
    copies: 275,
    difficulty: 3,
    prep: '在目标 Git 仓库根目录运行，并确保当前改动已 commit 或明确告知 Agent 用 git diff 查看工作区。',
    verify: '验收：塞一段含硬编码 API Key 的测试 diff 让它审，输出必须是 verdict: REQUEST_CHANGES 并点名该文件与行号。',
    scenario: '合并主干前安全把关',
  },
  {
    id: 'seed-s4',
    slug: 'linux-root-cause-debug-skill',
    type: 'skill',
    title: 'Linux 故障根因排查 Skill',
    summary: '服务起不来、CPU 打满、磁盘写满时不瞎重启：按“现象→只读取证→假设排除→根因→防复发”标准流程定位。',
    content: `---
name: linux-root-cause-debug
description: 面对 Linux 服务器进程崩溃、端口不通、CPU/内存/磁盘异常时，按只读优先的安全取证流程定位根因并给出可回滚的修复方案。
---

# Linux 故障根因排查 Skill

## 铁律
- 取证阶段只跑只读命令；绝不先 reboot、绝不 kill -9 未知进程、绝不直接清空日志文件（如确需释放空间先经用户确认）。
- 不猜测结论：每个假设必须用命令输出证实或证伪。

## 四步排查路径
1. 快速定界：
   - 进程与端口：ss -lntp | grep {{故障端口号}}，systemctl status {{服务名}} --no-pager。
   - 资源四件套：uptime（负载）、free -h（内存）、df -h（磁盘/inodes）、top -b -n 1 | head -20（CPU）。
2. 日志取证：
   - journalctl -u {{服务名}} -n 100 --no-pager 或 tail -n 100 {{日志文件路径}}，提取第一条 ERROR 而非最后一条连锁报错。
3. 假设树验证：列出 Top 3 根因候选（如磁盘满导致写库失败、端口被旧进程占用、环境变量未加载），逐条给验证命令并标注执行结果。
4. 最小止血与防复发：给出可回滚的恢复命令、验证服务恢复的检查命令（如 curl -f http://127.0.0.1:{{端口}}/health）以及一条监控/告警改进建议。

目标主机/容器环境：{{例如 Ubuntu 22.04 Docker 容器}}
故障现象描述：{{粘贴报错截图文字或现象描述}}`,
    url: '',
    tags: ['Skill', 'Linux', 'SRE排障'],
    author_login: 'echohaoran',
    status: 'approved',
    featured: false,
    code: 'S04',
    copies: 192,
    difficulty: 3,
    prep: '需要有目标服务器的只读 SSH/终端访问权限（或把命令输出贴给 AI）；生产机器执行任何写操作前先获授权。',
    verify: '验收：给一段磁盘 100% 的 df -h 和日志输出，它的根因结论应指向磁盘空间并给出 du 定位大目录命令，而不是建议重装系统。',
    scenario: '线上服务突发故障应急',
  },
  // ─── 公开官方 MCP 扩展目录（保留 M01–M04，追加 M05+）───
  ...PUBLIC_MCP_PLAZA_ITEMS,
];

// Merge 112 platform-agnostic bot presets after original B01–B04 so 3D book preview keeps original picks first.
SEED_ITEMS.push(...PROMPT_GALLERY_PLAZA_ITEMS);
SEED_ITEMS.push(...BOT_ITEMS);

// Merge 859 external community skills (skills.sh + ClawHub) after original S01–S04.
SEED_ITEMS.push(...buildExternalSkillItems());

function compactSkillCount(n: number): string {
  if (!n) return '';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function buildExternalSkillItems(): PlazaItem[] {
  let ssIdx = 0;
  let chIdx = 0;
  return EXTERNAL_SKILLS.map((rec: ExternalSkillRecord, idx: number) => {
    const isSs = rec.source === 'skills.sh';
    const seq = isSs ? ++ssIdx : ++chIdx;
    const code = isSs ? `X${String(seq).padStart(3, '0')}` : `C${String(seq).padStart(3, '0')}`;
    const heat = rec.installs || rec.downloads || 0;
    const heatStr = compactSkillCount(heat);
    const updated = rec.updatedAt || rec.firstSeenAt || '';
    const contentLines = [
      `# ${rec.title} — Third-party Skill Index Card`,
      '',
      'Install command (review before running):',
      rec.installCmd,
      '',
      `Source: ${rec.originName} · ${rec.originUrl}`,
      rec.repo ? `Repository: https://github.com/${rec.repo}` : '',
      `Author: @${rec.author}`,
      rec.version ? `Version: ${rec.version}` : '',
      rec.license ? `License: ${rec.license}` : '',
      heatStr ? `${isSs ? 'Installs' : 'Downloads'}: ${heatStr}` : '',
      updated ? `${rec.updatedAt ? 'Updated' : 'First seen'}: ${updated}` : '',
      '',
      'Only public index metadata is mirrored by EchoNote; full SKILL.md lives at the original source.',
      'Always review source code, permissions, dependencies and network calls before installation.',
    ]
      .filter(Boolean)
      .join('\n');
    return normalizeItem(
      {
        id: `ext-skill-${idx + 1}`,
        slug: rec.slug,
        type: 'skill',
        code,
        title: rec.title,
        title_en: rec.title,
        summary: rec.summary,
        summary_en: rec.summary,
        content: contentLines,
        url: rec.originUrl,
        tags: rec.tags,
        author_login: rec.author,
        status: 'approved',
        featured: Boolean(rec.featured),
        difficulty: 2,
        prep: isSs
          ? `来源：skills.sh 第三方社区索引（作者 @${rec.author} / 仓库 ${rec.repo || rec.source}）。使用前请打开原链接阅读完整 SKILL.md 与源码，确认所需文件权限、脚本执行与网络请求范围。`
          : `来源：ClawHub 第三方社区技能（作者 @${rec.author}，包名 @${rec.author}/${rec.externalSlug}）。安装前请核对 ClawHub 页面安全扫描详情、依赖权限与作者信誉。`,
        verify:
          '验收：在原站页面核对作者、安装命令与 SKILL.md 触发描述是否一致；先在隔离测试目录/沙箱环境安装，确认 Agent 仅在预期条件下触发。',
        scenario: (rec.categories || []).slice(0, 2).join(' / ') || (isSs ? 'Community Skill' : 'OpenClaw Skill'),
        scenario_en: (rec.categories || []).slice(0, 2).join(' / ') || (isSs ? 'Community Skill' : 'OpenClaw Skill'),
        copies: Math.min(999999, heat || 120),
      },
      idx,
    );
  });
}

export function getAllCatalogItems(): PlazaItem[] {
  return SEED_ITEMS.map((it, i) => normalizeItem(it, i));
}

export const INTERACTIVE_TOOL_COUNT = 23;

