export interface ExternalSkillRecord {
  slug: string;
  type: string;
  source: 'skills.sh' | 'clawhub';
  originName: string;
  originUrl: string;
  repoUrl?: string;
  author: string;
  repo?: string;
  externalSlug: string;
  title: string;
  summary: string;
  installCmd: string;
  categories: string[];
  tags: string[];
  license?: string;
  version?: string;
  installs?: number;
  downloads?: number;
  stars?: number;
  featured?: boolean;
  isOfficial?: boolean;
  auditSummary?: string;
  updatedAt?: string;
  firstSeenAt?: string;
  fetchedAt?: string;
}

import rawExternal from './skills-external.json';

export const EXTERNAL_SKILLS = (rawExternal as ExternalSkillRecord[]).filter(
  (it) => it && it.type === 'skill' && (it.source === 'skills.sh' || it.source === 'clawhub') && it.originUrl && it.installCmd,
);
