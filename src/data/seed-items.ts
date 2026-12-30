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
  icon_seed?: string;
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
    desc: '23 个纯本地浏览器交互小工具，数据不出浏览器。', desc_en: '23 local-first browser tools — your data never leaves the browser.',
    longDesc: '23 个纯本地运行的 JSON、进制、计算、加解密、图片二维码与文本处理工具（数据不出浏览器），点击直达专属交互工作台。',
    long_en: '23 browser-native JSON, base-converter, calculator, crypto, QR and text tools — open any workbench and use it locally.',
    prefix: 'T', path: '/tools/', softBg: '#fff4d1', tileColor: 0xfff0c4, bodyColor: 0xf59e0b, shapeZh: '胶囊 = 工具', shapeEn: 'Capsule = Tool',
  },
  mcp: {
    title: 'MCP 服务', title_en: 'MCP Servers', shortTitle: 'MCP', short_en: 'MCP', emoji: '▲',
    desc: '开箱即用的 mcpServers JSON，粘贴进客户端。', desc_en: 'Ready-to-paste mcpServers JSON for Claude / Cursor.',
    longDesc: '精选 69 个官方与 MCP Reference 参考实现服务（含文件系统、网页抓取、长期记忆、Git 与结构化推理），标明来源、传输协议与最小权限注意事项。',
    long_en: '69 curated Official and MCP Reference servers (filesystem, fetch, memory, git, reasoning and more) with source, transport and least-privilege notes.',
    prefix: 'M', path: '/mcps/', softBg: '#d9f5e7', tileColor: 0xd1f5e4, bodyColor: 0x10b981, shapeZh: '棱块 = MCP', shapeEn: 'Octa = MCP',
  },
  prompt: {
    title: 'Prompt 提示词', title_en: 'Prompts', shortTitle: 'Prompt', short_en: 'Prompts', emoji: '●',
    desc: '复制进对话框就能用的高分 Prompt。', desc_en: 'Battle-tested prompts ready to copy & paste.',
    longDesc: '当前暂无内置提示词预设，欢迎通过「投稿此类」提交实测好用的 Prompt，审核通过后同步展示。',
    long_en: 'No built-in prompt presets right now — submit your battle-tested prompts via Contribute and they will appear once approved.',
    prefix: 'P', path: '/prompts/', softBg: '#ffe9f1', tileColor: 0xffd6e6, bodyColor: 0xff6fa5, shapeZh: '圆球 = Prompt', shapeEn: 'Sphere = Prompt',
  },
};

export function normalizeItem(raw: PlazaItem, index = 0): PlazaItem {
  const type: ItemType = (['prompt', 'skill', 'tool', 'mcp', 'bot'] as ItemType[]).includes(raw.type) ? raw.type : 'prompt';
  const prefix = GROUP_META[type].prefix;
  const tags = Array.isArray(raw.tags) ? raw.tags : [];
  return {
    ...raw,
    type,
    title_en: raw.title_en,
    summary_en: raw.summary_en,
    scenario_en: raw.scenario_en,
    tags,
    featured: Boolean(raw.featured),
    copies: Number(raw.copies) || 120,
    code: raw.code || `${prefix}${String(index + 1).padStart(2, '0')}`,
    difficulty: Math.min(3, Math.max(1, Number(raw.difficulty) || 2)),
    scenario: raw.scenario || tags[0] || TYPE_LABELS[type],
    group: raw.group || (type === 'bot' ? '底座' : undefined),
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
  // ─── 公开官方 MCP 扩展目录（M05–M73，共 69 条）───
  ...PUBLIC_MCP_PLAZA_ITEMS,
];

// Merge 10 visual prompt gallery presets (PG-IMG-01..04, PG-VID-01..02, PG-3D-01..04).
SEED_ITEMS.push(...PROMPT_GALLERY_PLAZA_ITEMS);

// Merge 112 platform-agnostic bot presets.
SEED_ITEMS.push(...BOT_ITEMS);

// Merge 859 external community skills (skills.sh + ClawHub).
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

