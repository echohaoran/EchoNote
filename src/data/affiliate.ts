import rawConfig from './affiliate-links.json';

export interface AffiliateLinkEntry {
  label: string;
  url: string;
  note?: string;
  affiliate?: boolean;
  enabled?: boolean;
}

interface AffiliateConfigShape {
  categories: Record<string, AffiliateLinkEntry[]>;
  tools: Record<string, AffiliateLinkEntry[]>;
}

const CONFIG = rawConfig as AffiliateConfigShape;

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeEntries(entries: AffiliateLinkEntry[] | undefined): AffiliateLinkEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.filter((e) => {
    if (!e || e.enabled === false) return false;
    if (!e.label || !isValidHttpUrl(e.url)) return false;
    if (/YOUR_|REPLACE_|AFFILIATE_ID|XXXX/iu.test(e.url)) return false;
    return true;
  });
}

export function getAffiliateLinksForTool(slug: string, category: string): AffiliateLinkEntry[] {
  const specific = sanitizeEntries(CONFIG.tools?.[slug]);
  const byCategory = sanitizeEntries(CONFIG.categories?.[category]);
  const seen = new Set<string>();
  const merged: AffiliateLinkEntry[] = [];
  for (const entry of [...specific, ...byCategory]) {
    if (seen.has(entry.url)) continue;
    seen.add(entry.url);
    merged.push(entry);
  }
  return merged;
}
