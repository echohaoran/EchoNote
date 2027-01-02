import type { ItemType, PlazaItem } from '../data/seed-items';
import { GROUP_META } from '../data/seed-items';
import type { ToolDefinition } from '../lib/tools/catalog';
import { TOOL_CATEGORIES } from '../lib/tools/catalog';

export const SITE_ORIGIN = 'https://note.echohaoran.top';
export const BLOG_ORIGIN = 'https://blog.echohaoran.top';
export const HOME_ORIGIN = 'https://echohaoran.top';

export const SITE_BRAND_ZH = 'EchoNote · AI 百科全书';
export const SITE_BRAND_EN = 'EchoNote · AI Encyclopedia';
export const SITE_POSITIONING_ZH = 'EchoNote · AI 百科全书（涵盖 AI Bot、Skills、MCP、Prompts 与 23 款在线工具）';
export const CROSS_SITE_MATRIX = {
  home: { name: 'EchoHome · 个人主页 / 数字专辑矩阵', nameEn: 'EchoHome · Personal Homepage & Digital Album Matrix', url: `${HOME_ORIGIN}/` },
  blog: { name: 'EchoBlog · 工程与 AI 实测技术博客', nameEn: 'EchoBlog · Engineering & Hands-on AI Blog', url: `${BLOG_ORIGIN}/` },
  note: { name: SITE_POSITIONING_ZH, nameEn: 'EchoNote · AI Encyclopedia (AI Bots, Skills, MCP, Prompts & 23 online tools)', url: `${SITE_ORIGIN}/` },
} as const;

export interface BlogArticleRef {
  slug: string;
  title: string;
  titleEn: string;
  note: string;
}

export const BLOG_ARTICLES: Record<string, BlogArticleRef> = {
  promptGuide: {
    slug: 'Prompt_Engineering_提示词工程完全指南',
    title: 'Prompt Engineering 提示词工程完全指南',
    titleEn: 'Prompt Engineering: The Complete Guide',
    note: '从角色设定、约束条件到输出格式，系统掌握提示词结构。',
  },
  promptTemplates: {
    slug: '提示词实战模板与最佳实践',
    title: '提示词实战模板与最佳实践',
    titleEn: 'Prompt Templates & Best Practices in Production',
    note: '可直接套用到日常工作的提示词模板与避坑清单。',
  },
  promptConcise: {
    slug: 'AI提示词少写点反而更聪明',
    title: 'AI 提示词少写点，反而更聪明',
    titleEn: 'Why Shorter Prompts Sometimes Work Better',
    note: '实测对比冗余指令与精炼提示词在推理任务中的差异。',
  },
  agentArch: {
    slug: 'AI_Agent智能体架构与实践',
    title: 'AI Agent 智能体架构与实践',
    titleEn: 'AI Agent Architecture & Practical Patterns',
    note: '拆解智能体感知、规划、工具调用与记忆闭环架构。',
  },
  multiAgent: {
    slug: 'OpenClaw工作流的用法，实现多Agent协作',
    title: 'OpenClaw 工作流的用法：实现多 Agent 协作',
    titleEn: 'Multi-Agent Collaboration with OpenClaw Workflows',
    note: '把多个专职 Bot 串成可落地的自动化工作流。',
  },
  openclawConfig: {
    slug: 'OpenClaw配置Agent',
    title: 'OpenClaw 配置 Agent 实战手册',
    titleEn: 'Configuring Agents in OpenClaw',
    note: '从人设、权限到技能挂载，一步步配好专属 Agent。',
  },
  openclawCli: {
    slug: 'OpenClaw命令行工具速查手册',
    title: 'OpenClaw 命令行工具速查手册',
    titleEn: 'OpenClaw CLI Cheatsheet',
    note: '常用 CLI 子命令、参数与排障速查表。',
  },
  mcpGuide: {
    slug: 'Model_Context_Protocol_MCP协议完全指南',
    title: 'Model Context Protocol (MCP) 协议完全指南',
    titleEn: 'Model Context Protocol (MCP): The Complete Guide',
    note: '深入理解 MCP 传输、工具、资源与 Prompt 规范及接入实战。',
  },
  functionCalling: {
    slug: 'Function_Calling函数调用完全指南',
    title: 'Function Calling 函数调用完全指南',
    titleEn: 'Function Calling for LLMs: The Complete Guide',
    note: 'Schema 设计、参数校验与工具执行的安全边界。',
  },
  tokenContext: {
    slug: 'Token与LLM上下文管理完全指南',
    title: 'Token 与 LLM 上下文管理完全指南',
    titleEn: 'Token & LLM Context Management Guide',
    note: '长上下文裁剪、压缩与成本控制实战方法。',
  },
  ragGuide: {
    slug: 'RAG检索增强生成技术完全指南',
    title: 'RAG 检索增强生成技术完全指南',
    titleEn: 'Retrieval-Augmented Generation (RAG) Guide',
    note: '从文档切分、向量检索到重排序构建可靠知识库。',
  },
  memoryRecall: {
    slug: '2026-11-18-cheesedb-memory-recall',
    title: 'CheeseDB 本地实测：删掉来源，记忆跟着消失',
    titleEn: 'CheeseDB v0.3.0 Benchmark: Traceable Agent Memory',
    note: '本地记忆库实测与可溯源检索表现。',
  },
  llmGuide: {
    slug: '大语言模型LLM技术完全指南',
    title: '大语言模型 LLM 技术完全指南',
    titleEn: 'Large Language Models: The Complete Guide',
    note: '模型原理、能力边界与选型评估框架。',
  },
  modelChoice: {
    slug: '如何选择适合你的大模型',
    title: '如何选择适合你的大模型',
    titleEn: 'How to Choose the Right LLM for Your Workload',
    note: '按任务类型、预算与上下文长度挑选模型。',
  },
  pythonNotes: {
    slug: 'Python笔记',
    title: 'Python 学习笔记与常用语法速查',
    titleEn: 'Python Notes & Syntax Reference',
    note: '脚本编写常用的 Python 语法与数据结构整理。',
  },
  networkLocal: {
    slug: '2026-11-27-127-0-0-1-80-loopback-explained',
    title: '127.0.0.1:80 环回地址到底做了什么？',
    titleEn: '127.0.0.1:80 — What Loopback Networking Actually Does',
    note: '本机服务、端口与环回网络的底层原理。',
  },
  securityScript: {
    slug: '安全漏洞扫描脚本',
    title: '安全漏洞扫描脚本实战',
    titleEn: 'Security Vulnerability Scanning Scripts',
    note: '用自动化脚本做基础安全巡检与暴露面检查。',
  },
  deployScript: {
    slug: '自动化部署脚本',
    title: '自动化部署脚本实战指南',
    titleEn: 'Automation Deployment Scripts in Practice',
    note: '把重复发布流程写成可回滚的自动化脚本。',
  },
  containerScript: {
    slug: '容器化部署管理脚本',
    title: '容器化部署管理脚本实战',
    titleEn: 'Container Deployment & Management Scripts',
    note: 'Docker 容器批量运维、健康检查与日志管理。',
  },
  remotion: {
    slug: '用Remotion把Grok角色做成AI早报动画的完整实践',
    title: '用 Remotion 把 Grok 角色做成 AI 早报动画的完整实践',
    titleEn: 'Building AI News Video with Remotion & Grok',
    note: '代码驱动视频生成与 AI 角色口播全流程复盘。',
  },
};

export function blogPostUrl(article: BlogArticleRef, campaign = 'internal_link'): string {
  return `${BLOG_ORIGIN}/posts/${encodeURIComponent(article.slug)}/?utm_source=echonote&utm_medium=referral&utm_campaign=${encodeURIComponent(campaign)}`;
}

export function getBlogArticlesForTerm(item: PlazaItem): BlogArticleRef[] {
  const hay = `${item.title} ${item.title_en || ''} ${item.summary} ${item.summary_en || ''} ${(item.tags || []).join(' ')} ${item.scenario || ''}`.toLowerCase();
  const keys: string[] = [];
  const push = (k: string) => { if (!keys.includes(k)) keys.push(k); };

  if (item.type === 'mcp' || /mcp|模型上下文|modelcontextprotocol/.test(hay)) push('mcpGuide');
  if (/function|函数调用|工具调用/.test(hay)) push('functionCalling');
  if (/记忆|memory|rag|检索|知识库|embedding|向量/.test(hay)) { push('ragGuide'); push('memoryRecall'); }
  if (/token|上下文|context|成本|额度/.test(hay)) push('tokenContext');
  if (/python|脚本|script/.test(hay)) push('pythonNotes');
  if (/容器|docker|部署|deploy|devops|k8s|kubernetes/.test(hay)) { push('containerScript'); push('deployScript'); }
  if (/安全|security|漏洞|权限|审计/.test(hay)) push('securityScript');
  if (/ip|网络|端口|network|url|http|tcp/.test(hay)) push('networkLocal');
  if (/视频|video|remotion|动画|早报/.test(hay)) push('remotion');

  if (item.type === 'bot') {
    push('agentArch');
    if (/协作|工作流|多bot|多agent|团队|群/.test(hay)) push('multiAgent');
    push('openclawConfig');
  } else if (item.type === 'skill') {
    push('openclawCli');
    push('openclawConfig');
    push('agentArch');
  } else if (item.type === 'prompt') {
    push('promptGuide');
    push('promptTemplates');
    push('promptConcise');
  } else {
    push('llmGuide');
    push('modelChoice');
  }
  push('promptTemplates');
  push('promptGuide');
  return keys.slice(0, 3).map((k) => BLOG_ARTICLES[k]).filter(Boolean);
}

export function getBlogArticlesForTool(tool: ToolDefinition): BlogArticleRef[] {
  const hay = `${tool.nameZh} ${tool.nameEn} ${tool.descZh} ${tool.tags.join(' ')}`.toLowerCase();
  const keys: string[] = [];
  const push = (k: string) => { if (!keys.includes(k)) keys.push(k); };
  if (tool.category === 'development') {
    if (/json|加密|crypto|hash|jwt|正则|regex|base64/.test(hay)) {
      push('securityScript');
      push('pythonNotes');
      push('networkLocal');
    } else {
      push('networkLocal');
      push('pythonNotes');
      push('containerScript');
    }
  } else if (tool.category === 'image' || tool.category === 'entertainment') {
    push('remotion');
    push('promptGuide');
    push('pythonNotes');
  } else {
    push('pythonNotes');
    push('promptTemplates');
    push('tokenContext');
  }
  push('deployScript');
  return keys.slice(0, 3).map((k) => BLOG_ARTICLES[k]).filter(Boolean);
}

export function getRelatedTerms(item: PlazaItem, all: PlazaItem[], count = 5): PlazaItem[] {
  const tags = new Set(item.tags || []);
  const scored: { other: PlazaItem; score: number; tie: number }[] = [];
  for (let i = 0; i < all.length; i++) {
    const other = all[i];
    if (other.slug === item.slug) continue;
    let score = 0;
    if (other.type === item.type) score += 6;
    for (const t of other.tags || []) if (tags.has(t)) score += 4;
    if (item.group && other.group === item.group) score += 5;
    if (item.scenario && other.scenario === item.scenario) score += 3;
    const otherWords = new Set((other.title_en || other.title).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4));
    for (const w of (item.title_en || item.title).toLowerCase().split(/[^a-z0-9]+/)) {
      if (w.length >= 4 && otherWords.has(w)) score += 2;
    }
    if (score === 0) continue;
    const tie = (i * 2654435761) >>> 0;
    scored.push({ other, score, tie });
  }
  scored.sort((a, b) => b.score - a.score || a.tie - b.tie || a.other.slug.localeCompare(b.other.slug));
  const picked = scored.slice(0, count).map((s) => s.other);
  if (picked.length < count) {
    for (const it of all) {
      if (picked.length >= count) break;
      if (it.slug !== item.slug && !picked.some((p) => p.slug === it.slug)) picked.push(it);
    }
  }
  return picked;
}

export function getRelatedToolsForTerm(item: PlazaItem, tools: ToolDefinition[], count = 2): ToolDefinition[] {
  const hay = `${item.title} ${item.summary} ${(item.tags || []).join(' ')}`.toLowerCase();
  const scored = tools.map((t, i) => {
    let score = 0;
    for (const tg of [...t.tags, ...t.tagsEn]) {
      if (tg && hay.includes(tg.toLowerCase())) score += 3;
    }
    if (item.type === 'tool') score += 1;
    return { t, score, tie: i };
  });
  scored.sort((a, b) => b.score - a.score || a.tie - b.tie);
  return scored.slice(0, count).map((s) => s.t);
}

export function termUrl(slug: string, lang: 'zh' | 'en' = 'zh'): string {
  return lang === 'en' ? `${SITE_ORIGIN}/en/terms/${slug}/` : `${SITE_ORIGIN}/terms/${slug}/`;
}

export function termPath(slug: string, lang: 'zh' | 'en' = 'zh'): string {
  return lang === 'en' ? `/en/terms/${slug}/` : `/terms/${slug}/`;
}

export function toolUrl(slug: string, lang: 'zh' | 'en' = 'zh'): string {
  return lang === 'en' ? `${SITE_ORIGIN}/en/tools/${slug}/` : `${SITE_ORIGIN}/tools/${slug}/`;
}

export function toolPath(slug: string, lang: 'zh' | 'en' = 'zh'): string {
  return lang === 'en' ? `/en/tools/${slug}/` : `/tools/${slug}/`;
}

export function categoryUrl(type: ItemType, lang: 'zh' | 'en' = 'zh'): string {
  return lang === 'en' ? `${SITE_ORIGIN}/en/${type === 'bot' ? 'bots' : type === 'skill' ? 'skills' : type === 'mcp' ? 'mcps' : type === 'prompt' ? 'prompts' : 'tools'}/` : `${SITE_ORIGIN}${GROUP_META[type].path}`;
}

export function toolCategoryName(category: string, lang: 'zh' | 'en'): string {
  const meta = TOOL_CATEGORIES.find((c) => c.slug === category);
  if (!meta) return category;
  return lang === 'en' ? meta.en : meta.zh;
}

export function cleanMetaDescription(text: string, maxLen = 158): string {
  const compact = text.replace(/\s+/g, ' ').trim();
  if (compact.length <= maxLen) return compact;
  return `${compact.slice(0, maxLen - 1).trimEnd()}…`;
}
