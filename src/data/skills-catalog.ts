import { EXTERNAL_SKILLS } from './skills-external-data';
import { SEED_ITEMS, normalizeItem, type PlazaItem } from './seed-items';
import { ORIGINAL_SKILLS } from './original-skills';

export type SkillSourceFilter = 'all' | 'original' | 'skills.sh' | 'clawhub';

export interface SkillSourceMeta {
  key: SkillSourceFilter;
  labelZh: string;
  labelEn: string;
  shortLabel: string;
}

export const SKILL_SOURCE_META: SkillSourceMeta[] = [
  { key: 'all', labelZh: '全部来源', labelEn: 'All Sources', shortLabel: 'ALL' },
  { key: 'original', labelZh: '原创 / EchoNote', labelEn: 'Original / EchoNote', shortLabel: 'ORIGINAL' },
  { key: 'skills.sh', labelZh: 'skills.sh', labelEn: 'skills.sh', shortLabel: 'skills.sh' },
  { key: 'clawhub', labelZh: 'ClawHub', labelEn: 'ClawHub', shortLabel: 'ClawHub' },
];

export const SKILL_CATEGORY_OPTIONS: { key: string; labelZh: string; labelEn: string }[] = [
  { key: '', labelZh: '全部分类', labelEn: 'All Categories' },
  { key: 'agent-workflows', labelZh: 'Agent 工作流', labelEn: 'Agent Workflows' },
  { key: 'react', labelZh: 'React', labelEn: 'React' },
  { key: 'nextjs', labelZh: 'Next.js', labelEn: 'Next.js' },
  { key: 'design', labelZh: '设计与 UI', labelEn: 'Design & UI' },
  { key: 'mobile', labelZh: '移动端', labelEn: 'Mobile' },
  { key: 'databases', labelZh: '数据库', labelEn: 'Databases' },
  { key: 'testing', labelZh: '测试', labelEn: 'Testing' },
  { key: 'marketing', labelZh: '营销增长', labelEn: 'Marketing' },
  { key: 'development', labelZh: '开发编程', labelEn: 'Development' },
  { key: 'productivity', labelZh: '效率生产力', labelEn: 'Productivity' },
  { key: 'integrations', labelZh: '集成工具', labelEn: 'Integrations' },
  { key: 'automation', labelZh: '自动化', labelEn: 'Automation' },
  { key: 'research', labelZh: '研究检索', labelEn: 'Research' },
  { key: 'knowledge', labelZh: '知识记忆', labelEn: 'Knowledge' },
  { key: 'agents', labelZh: 'Agent 增强', labelEn: 'Agents' },
  { key: 'creative', labelZh: '创意内容', labelEn: 'Creative' },
  { key: 'security', labelZh: '安全审计', labelEn: 'Security' },
  { key: 'communication', labelZh: '沟通协作', labelEn: 'Communication' },
  { key: 'finance', labelZh: '金融财务', labelEn: 'Finance' },
  { key: 'lifestyle', labelZh: '生活助手', labelEn: 'Lifestyle' },
  { key: 'operations', labelZh: '运维运营', labelEn: 'Operations' },
];

export interface SkillEntry extends PlazaItem {
  icon_seed?: string;
  origin: 'original' | 'skills.sh' | 'clawhub';
  originLabel: string;
  originAuthor: string;
  originRepo?: string;
  externalSlug?: string;
  installCmd: string;
  categoryKeys: string[];
  originUpdatedAt?: string;
  originFirstSeenAt?: string;
  originStats?: { installs?: number; downloads?: number; stars?: number };
  license?: string;
  version?: string;
  auditSummary?: string;
  isOfficial?: boolean;
}


export { EXTERNAL_SKILLS };

function compactCount(n: number): string {
  if (!n) return '';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function buildSkillCatalog(): SkillEntry[] {
  const legacyOriginals: SkillEntry[] = SEED_ITEMS.filter((it) => it.type === 'skill' && ['S01', 'S02', 'S03', 'S04'].includes(String(it.code || ''))).map((it, idx) => {
    const norm = normalizeItem(it, idx);
    return {
      ...norm,
      code: it.code || `S0${idx + 1}`,
      origin: 'original',
      originLabel: 'EchoNote 原创',
      originAuthor: it.author_login || 'echohaoran',
      originUrl: '',
      installCmd: norm.content,
      categoryKeys: [],
      content: norm.content,
    };
  });

  const newOriginals: SkillEntry[] = ORIGINAL_SKILLS.map((skill, idx) => {
    const raw: PlazaItem = {
      id: `orig-skill-${skill.code.toLowerCase()}`,
      slug: skill.slug,
      type: 'skill',
      code: skill.code,
      title: skill.title,
      title_en: skill.title_en,
      summary: skill.summary,
      summary_en: skill.summary_en,
      content: skill.skillMd,
      url: '',
      tags: skill.tags,
      author_login: 'echohaoran',
      status: 'approved',
      featured: false,
      difficulty: skill.difficulty,
      prep: skill.prep,
      verify: skill.verify,
      scenario: skill.scenario,
      scenario_en: skill.scenario_en,
      copies: 120,
    };
    const norm = normalizeItem(raw, legacyOriginals.length + idx);
    return {
      ...norm,
      origin: 'original',
      originLabel: 'EchoNote 原创',
      originAuthor: 'echohaoran',
      originUrl: '',
      installCmd: skill.skillMd,
      categoryKeys: skill.categoryKeys,
      content: skill.skillMd,
    };
  });

  const originals: SkillEntry[] = [...legacyOriginals, ...newOriginals];

  let ssIdx = 0;
  let chIdx = 0;
  const external: SkillEntry[] = EXTERNAL_SKILLS.map((rec, idx) => {
    const isSs = rec.source === 'skills.sh';
    const seq = isSs ? ++ssIdx : ++chIdx;
    const code = isSs ? `X${String(seq).padStart(3, '0')}` : `C${String(seq).padStart(3, '0')}`;
    const heat = rec.installs || rec.downloads || 0;
    const heatStr = heat ? compactCount(heat) : '';
    const updated = rec.updatedAt || rec.firstSeenAt || '';
    const contentLines = [
      `# ${rec.title} — Third-party Skill Index Card`,
      '',
      `Install command (review before running):`,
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

    const prepZh = isSs
      ? `来源：skills.sh 第三方社区索引（作者 @${rec.author} / 仓库 ${rec.repo || rec.source}）。使用前请打开原链接阅读完整 SKILL.md 与源码，确认所需文件权限、脚本执行与网络请求范围。`
      : `来源：ClawHub 第三方社区技能（作者 @${rec.author}，包名 @${rec.author}/${rec.externalSlug}）。官方安装命令面向 OpenClaw 环境；安装前请核对 ClawHub 页面安全扫描详情、依赖权限与作者信誉。`;

    const verifyZh =
      '验收：在原站页面核对作者、安装命令与 SKILL.md 触发描述是否一致；先在隔离测试目录/沙箱环境安装，确认 Agent 仅在预期条件下触发。';

    return {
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
      prep: prepZh,
      verify: verifyZh,
      scenario: (rec.categories || []).slice(0, 2).join(' / ') || (isSs ? 'Community Skill' : 'OpenClaw Skill'),
      scenario_en: (rec.categories || []).slice(0, 2).join(' / ') || (isSs ? 'Community Skill' : 'OpenClaw Skill'),
      copies: Math.min(999999, heat || 120),
      origin: rec.source,
      originLabel: rec.originName,
      originAuthor: rec.author,
      originRepo: rec.repo || undefined,
      externalSlug: rec.externalSlug,
      installCmd: rec.installCmd,
      categoryKeys: rec.categories || [],
      originUpdatedAt: rec.updatedAt || undefined,
      originFirstSeenAt: rec.firstSeenAt || undefined,
      originStats: { installs: rec.installs, downloads: rec.downloads, stars: rec.stars },
      license: rec.license,
      version: rec.version,
      auditSummary: rec.auditSummary,
      isOfficial: rec.isOfficial,
    };
  });

  return [...originals, ...external];
}

export const SKILL_CATALOG: SkillEntry[] = buildSkillCatalog();

export function skillOriginLabel(it: Pick<SkillEntry, 'origin' | 'originLabel'>, en: boolean): string {
  if (it.origin === 'original') return en ? 'Original · EchoNote' : '原创 · EchoNote';
  return it.origin === 'skills.sh' ? 'skills.sh' : 'ClawHub';
}
