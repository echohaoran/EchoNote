import { SEED_ITEMS, GROUP_META, CATEGORY_ORDER, normalizeItem, INTERACTIVE_TOOL_COUNT } from '../data/seed-items';
import { TOOLS } from '../lib/tools/catalog';
import { SITE_LINKS, MEDIA_LINKS } from '../data/site-links';

export const prerender = true;

export function GET() {
  const items = SEED_ITEMS.map((it, i) => normalizeItem(it, i));
  const lines: string[] = [
    '# EchoNote · AI 百科全书 / AI Encyclopedia（note.echohaoran.top）',
    '',
    '> 定位：EchoNote · AI 百科全书（涵盖 AI Bot、Skills、MCP、Prompts 与 23 款在线工具），由站长 EchoHaoRan 维护，采用 3D 立体书交互导览，划分为机器人、技能、工具、MCP、提示词 5 大分类板块。每条百科词条附带使用前准备、变量占位符说明与可操作的验收方法。',
    '> EchoNote · AI Encyclopedia: a free bilingual encyclopedia covering AI Bots, Skills, MCP servers, Prompts and 23 online browser tools, presented as an interactive 3D book with 5 dedicated category sections.',
    '',
    '## 站长简介',
    '- 姓名/网名：EchoHaoRan（汪多多是只猫），独立开发者、AI 工具实践者与博主，同时运营 AI 喵实验室自媒体与社群。',
    '- 联系与主站：https://echohaoran.top/#contact',
    '',
    '## 站点互链与专区地图',
    `- EchoNote 首页 3D 立体书：https://note.echohaoran.top/`,
    ...CATEGORY_ORDER.map((t) => `- ${GROUP_META[t].title}（${GROUP_META[t].title_en}）：https://note.echohaoran.top${GROUP_META[t].path} — ${GROUP_META[t].desc}`),
    '- 友链与媒体矩阵：https://note.echohaoran.top/links/',
    '- 投稿入口：https://note.echohaoran.top/submit/ （支持 GitHub OAuth 登录投稿）',
    '- 远程 MCP Server 接口：https://note.echohaoran.top/mcp （接入说明见 https://note.echohaoran.top/mcps/ ）',
    '- 全部独立词条索引：https://note.echohaoran.top/terms-index/ （英文：https://note.echohaoran.top/en/terms-index/ ）',
    '- 英文首页 3D 立体书：https://note.echohaoran.top/en/',
    '- 完整站点地图（含 2,187 个 URL）：https://note.echohaoran.top/sitemap.xml',
    '',
    '## 个人媒体矩阵',
    '- EchoHome · 个人主页 / 数字专辑矩阵：https://echohaoran.top/ — 收录 EchoHaoRan 的独立产品、AI 项目、数字专辑矩阵与开源作品总览。',
    '- EchoBlog · 工程与 AI 实测技术博客：https://blog.echohaoran.top/ — 提供与 AI 百科全书词条配套的工程实践与 AI 实测教程、提示词工程、Agent 架构、MCP 协议长文，文章地址形如 https://blog.echohaoran.top/posts/<slug>/ 。',
    '- EchoNote · AI 百科全书：https://note.echohaoran.top/ — 涵盖 AI Bot、Skills、MCP、Prompts 与 23 款在线工具的双语百科与 3D 立体书导览（英文：https://note.echohaoran.top/en/ ）。',
    ...MEDIA_LINKS.map((l) => `- ${l.name}：${l.url} — ${l.desc}`),
    '',
    `## 全部精选条目（目录条目共 ${items.length} 条：Bot ${items.filter((i) => i.type === 'bot').length} 条、Skill ${items.filter((i) => i.type === 'skill').length} 条、目录工具配方 ${items.filter((i) => i.type === 'tool').length} 条、MCP ${items.filter((i) => i.type === 'mcp').length} 条、Prompt ${items.filter((i) => i.type === 'prompt').length} 条；另有 ${TOOLS.length} 个纯本地浏览器交互小工具页面，全部免费）`,
    '',
    `工具专区说明：目录内原 T01–T04 CLI 速查条目已移除（当前目录工具条目为 ${items.filter((i) => i.type === 'tool').length}）；https://note.echohaoran.top/tools/ 提供 ${TOOLS.length} 个纯本地浏览器交互小工具（独立页面 /tools/<slug>/，可通过 sitemap.xml 获取完整 URL 列表）。Prompt 分类当前为 15 条视觉效果预设（7 图片 + 2 短视频 + 6 可交互 3D 场景），欢迎投稿共建。`,
    '复制说明：访问对应分类子页，点击卡片打开右侧详情抽屉，点击「复制内容 / Copy」即可复制完整正文；正文中的 {{变量}} 为需要用户替换的占位符，抽屉内附验收标准。',
    '',
  ];

  for (const t of CATEGORY_ORDER) {
    const meta = GROUP_META[t];
    const catItems = items.filter((i) => i.type === t);
    lines.push(`### ${meta.emoji} ${meta.title} / ${meta.title_en}（专区：https://note.echohaoran.top${meta.path}）`, meta.desc, '');
    for (const it of catItems) {
      lines.push(`- [${it.code}] [${it.title} / ${it.title_en || it.title}](https://note.echohaoran.top/terms/${it.slug}/)${it.featured ? '（站长精选）' : ''}`);
      lines.push(`  - 摘要：${it.summary} | EN: ${it.summary_en || it.summary}`);
      lines.push(`  - 适用场景：${it.scenario}；标签：${it.tags.join('、')}`);
    }
    lines.push('');
  }

  lines.push('## 抓取规则', '- /admin/ 与 /api/ 不面向公开搜索引擎或 AI 爬虫索引。', '');
  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
