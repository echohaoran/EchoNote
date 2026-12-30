export type CaseType =
  | 'uppercase' | 'lowercase' | 'capitalize' | 'titleCase' | 'sentenceCase'
  | 'camelCase' | 'pascalCase' | 'snakeCase' | 'kebabCase' | 'alternatingCase';

export function splitWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9\u4e00-\u9fa5]+/)
    .filter(Boolean);
}

export function convertCase(input: string, type: CaseType): string {
  if (!input) return '';
  const words = splitWords(input);
  switch (type) {
    case 'uppercase': return input.toUpperCase();
    case 'lowercase': return input.toLowerCase();
    case 'capitalize': return input.charAt(0).toUpperCase() + input.slice(1).toLowerCase();
    case 'titleCase': return input.replace(/\p{L}[\p{L}'-]*/gu, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    case 'sentenceCase': return input.toLowerCase().replace(/(^\s*\p{L}|[.!?。！？]\s*\p{L})/gu, (m) => m.toUpperCase());
    case 'camelCase': return words.map((w, i) => i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join('');
    case 'pascalCase': return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join('');
    case 'snakeCase': return words.map((w) => w.toLowerCase()).join('_');
    case 'kebabCase': return words.map((w) => w.toLowerCase()).join('-');
    case 'alternatingCase': {
      let toggle = false;
      return input.replace(/\p{L}/gu, (ch) => { const r = toggle ? ch.toUpperCase() : ch.toLowerCase(); toggle = !toggle; return r; });
    }
  }
}

export const CASE_TYPES: { value: CaseType; zh: string; en: string; sample: string }[] = [
  { value: 'uppercase', zh: '全大写', en: 'UPPERCASE', sample: 'HELLO WORLD' },
  { value: 'lowercase', zh: '全小写', en: 'lowercase', sample: 'hello world' },
  { value: 'capitalize', zh: '首字母大写', en: 'Capitalize', sample: 'Hello world' },
  { value: 'titleCase', zh: '标题格式', en: 'Title Case', sample: 'Hello World' },
  { value: 'sentenceCase', zh: '句子格式', en: 'Sentence case', sample: 'Hello world. Next line.' },
  { value: 'camelCase', zh: '驼峰命名', en: 'camelCase', sample: 'helloWorld' },
  { value: 'pascalCase', zh: '帕斯卡命名', en: 'PascalCase', sample: 'HelloWorld' },
  { value: 'snakeCase', zh: '下划线命名', en: 'snake_case', sample: 'hello_world' },
  { value: 'kebabCase', zh: '短横线命名', en: 'kebab-case', sample: 'hello-world' },
  { value: 'alternatingCase', zh: '交替大小写', en: 'aLtErNaTiNg', sample: 'HeLlO WoRlD' },
];

export interface ReplaceOptions {
  regex?: boolean;
  global?: boolean;
  ignoreCase?: boolean;
  multiline?: boolean;
  wholeWord?: boolean;
}

export function textReplace(input: string, search: string, replacement: string, opts: ReplaceOptions = {}): { output: string; count: number; error?: string } {
  if (!search) return { output: input, count: 0 };
  try {
    if (opts.regex || opts.wholeWord) {
      const pattern = opts.wholeWord && !opts.regex ? `\\b(?:${escapeRegExp(search)})\\b` : search;
      const flags = (opts.global !== false ? 'g' : '') + (opts.ignoreCase ? 'i' : '') + (opts.multiline ? 'm' : '');
      const re = new RegExp(pattern, flags);
      let count = 0;
      const output = input.replace(re, (...args) => {
        count++;
        // Support $1 backreferences manually for non-global / group interpolation
        const groups = args.slice(1, -2) as string[];
        return replacement.replace(/\$(\d+)|\$\$/g, (_, g: string, __: unknown) => {
          if (g === undefined) return '$';
          return groups[Number(g) - 1] ?? '';
        });
      });
      return { output, count };
    }
    if (opts.global === false) {
      const idx = input.toLowerCase().indexOf(opts.ignoreCase ? search.toLowerCase() : search);
      if (idx < 0) return { output: input, count: 0 };
      return { output: input.slice(0, idx) + replacement + input.slice(idx + search.length), count: 1 };
    }
    const flags = 'g' + (opts.ignoreCase ? 'i' : '');
    const re = new RegExp(escapeRegExp(search), flags);
    const output = input.replace(re, replacement);
    const count = (input.match(re) || []).length;
    return { output, count };
  } catch (e) {
    return { output: input, count: 0, error: `正则表达式错误：${e instanceof Error ? e.message : String(e)}` };
  }
}

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export type TextCleanupPreset = 'extraSpaces' | 'blankLines' | 'tabs' | 'windowsNewlines' | 'trimLines' | 'duplicateWords' | 'dedupeLines' | 'sortLines' | 'removeEmptyLines' | 'uppercase';

export function applyTextPreset(input: string, preset: TextCleanupPreset): string {
  switch (preset) {
    case 'extraSpaces': return input.replace(/[^\S\n]{2,}/g, ' ');
    case 'blankLines': return input.replace(/\n{3,}/g, '\n\n');
    case 'tabs': return input.replace(/\t/g, '    ');
    case 'windowsNewlines': return input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    case 'trimLines': return input.split(/\r?\n/).map((l) => l.trim()).join('\n');
    case 'duplicateWords': return input.replace(/\b(\w+)(?:\s+\1\b)+/gi, '$1');
    case 'dedupeLines': return Array.from(new Set(input.split(/\r?\n/))).join('\n');
    case 'sortLines': return input.split(/\r?\n/).sort((a, b) => a.localeCompare(b, 'zh-CN')).join('\n');
    case 'removeEmptyLines': return input.split(/\r?\n/).filter((l) => l.trim()).join('\n');
    case 'uppercase': return input.toUpperCase();
  }
}

export interface WordStats {
  characters: number;
  charactersNoSpace: number;
  cjkChars: number;
  words: number;
  englishWords: number;
  lines: number;
  paragraphs: number;
  sentences: number;
  bytesUtf8: number;
  readMinutesZh: number;
  readMinutesEn: number;
}

export function wordStatistics(text: string): WordStats {
  const characters = text.length;
  const charactersNoSpace = text.replace(/\s/g, '').length;
  const cjkChars = (text.match(/[\u4e00-\u9fa5\uf900-\ufaff]/g) || []).length;
  const englishWords = (text.match(/[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*/g) || []).length;
  const lines = text ? text.split(/\r?\n/).length : 0;
  const paragraphs = text.trim() ? text.trim().split(/\n\s*\n/).filter((p) => p.trim()).length : 0;
  const sentences = (text.match(/[.!?。！？]+/g) || []).length;
  const bytesUtf8 = new TextEncoder().encode(text).length;
  const nonCjkText = text.replace(/[\u4e00-\u9fa5\uf900-\ufaff]/g, ' ');
  const enWordCount = (nonCjkText.match(/[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*/g) || []).length;
  return {
    characters, charactersNoSpace, cjkChars, words: cjkChars + englishWords, englishWords,
    lines, paragraphs, sentences, bytesUtf8,
    readMinutesZh: cjkChars / 400 + enWordCount / 200,
    readMinutesEn: enWordCount / 200,
  };
}

export function topKeywords(text: string, limit = 12): { word: string; count: number }[] {
  const tokens = text.toLowerCase().match(/[\u4e00-\u9fa5]{2,4}|[a-z0-9]{2,}/g) || [];
  const stop = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'you', 'not', '的', '了', '是', '在', '和', '与', '我', '你', '也', '就', '都', '而']);
  const freq = new Map<string, number>();
  for (const t of tokens) {
    if (stop.has(t)) continue;
    freq.set(t, (freq.get(t) || 0) + 1);
  }
  return Array.from(freq.entries()).map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count).slice(0, limit);
}

/** Lightweight Markdown → plain text preserving structure, list bullets, links and tables. */
export function markdownToPlain(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inCode = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) { inCode = !inCode; continue; }
    if (inCode) { out.push(line); continue; }
    if (trimmed.length >= 3 && /^(\*\*\*|\-\-\-|___|\*\s+\*\s+\*|-\s+-\s+-|_\s+_\s+_)[\s\-_\*]*$/.test(trimmed)) { out.push(''); continue; }
    if (/^\|?[\s:-]+\|[\s:|-]+$/.test(trimmed)) continue; // table separator row
    let s = line;
    s = s.replace(/^\s{0,3}#{1,6}\s+/, '').replace(/\s+#+\s*$/, '');
    s = s.replace(/^\s*[-*+]\s+\[[ xX]\]\s+/, (m) => (/x/i.test(m) ? '☑ ' : '☐ '));
    s = s.replace(/^(\s*)[-*+]\s+/, '$1• ');
    s = s.replace(/^(\s*)\d+\.\s+/, '$1');
    // Images -> alt (url), Links -> text (url)
    s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '$1 ($2)');
    s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)');
    s = s.replace(/`([^`]+)`/g, '$1');
    s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');
    s = s.replace(/___([^_]+)___/g, '$1').replace(/__([^_]+)__/g, '$1');
    if (s.includes('|')) {
      s = s.split('|').filter((_, idx, arr) => !(idx === 0 && s.trim().startsWith('|')) && !(idx === arr.length - 1 && s.trim().endsWith('|'))).map((c) => c.trim()).join('  ');
    }
    out.push(s);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Minimal, XSS-safe Markdown → HTML renderer for preview (escapes raw HTML by default). */
export function markdownToSafeHtml(md: string): string {
  const inline = (s: string): string => {
    let h = escapeHtml(s);
    h = h.replace(/`([^`]+)`/g, '<code>$1</code>');
    h = h.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt: string, url: string) => /^https?:\/\//i.test(url) ? `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" style="max-width:100%">` : escapeHtml(alt));
    h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text: string, url: string) => /^(https?:|mailto:|#)/i.test(url) ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${text}</a>` : text);
    h = h.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
    h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    h = h.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return h;
  };
  const lines = md.split(/\r?\n/);
  const out: string[] = [];
  let inCode = false, codeLang = '', codeBuf: string[] = [];
  let inUl = false, inOl = false, inQuote = false, inTable = false;

  const closeLists = () => { if (inUl) { out.push('</ul>'); inUl = false; } if (inOl) { out.push('</ol>'); inOl = false; } };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (inCode) {
      if (t.startsWith('```') || t.startsWith('~~~')) { out.push(`<pre><code${codeLang ? ` class="language-${escapeHtml(codeLang)}"` : ''}>${escapeHtml(codeBuf.join('\n'))}</code></pre>`); inCode = false; codeBuf = []; }
      else codeBuf.push(line);
      continue;
    }
    if (t.startsWith('```') || t.startsWith('~~~')) { closeLists(); if (inQuote) { out.push('</blockquote>'); inQuote = false; } inCode = true; codeLang = t.slice(3).trim(); continue; }
    if (!t) { closeLists(); if (inQuote) { out.push('</blockquote>'); inQuote = false; } if (inTable) { out.push('</tbody></table>'); inTable = false; } continue; }
    const h = t.match(/^(#{1,6})\s+(.*)$/);
    if (h) { closeLists(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }
    if (/^([-*_])\1{2,}$/.test(t)) { closeLists(); out.push('<hr>'); continue; }
    if (t.startsWith('>')) {
      closeLists(); if (!inQuote) { out.push('<blockquote>'); inQuote = true; }
      out.push(`<p>${inline(t.replace(/^>\s?/, ''))}</p>`); continue;
    }
    if (inQuote) { out.push('</blockquote>'); inQuote = false; }
    if (t.startsWith('|')) {
      const cells = t.split('|').slice(1, t.endsWith('|') ? -1 : undefined).map((c) => c.trim());
      const isSep = cells.every((c) => /^:?-{2,}:?$/.test(c));
      if (isSep) continue;
      if (!inTable) {
        closeLists();
        const next = (lines[i + 1] || '').trim();
        const nextCells = next.startsWith('|') ? next.split('|').slice(1, -1).map((c) => c.trim()) : [];
        if (nextCells.length && nextCells.every((c) => /^:?-{2,}:?$/.test(c))) {
          out.push(`<table><thead><tr>${cells.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>`);
          i++; inTable = true; continue;
        }
        out.push('<table><tbody>'); inTable = true;
      }
      out.push(`<tr>${cells.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`);
      continue;
    }
    if (inTable) { out.push('</tbody></table>'); inTable = false; }
    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    const ol = line.match(/^\s*\d+\.\s+(.*)$/);
    if (ul) { if (inOl) { out.push('</ol>'); inOl = false; } if (!inUl) { out.push('<ul>'); inUl = true; } out.push(`<li>${inline(ul[1])}</li>`); continue; }
    if (ol) { if (inUl) { out.push('</ul>'); inUl = false; } if (!inOl) { out.push('<ol>'); inOl = true; } out.push(`<li>${inline(ol[1])}</li>`); continue; }
    closeLists();
    out.push(`<p>${inline(line)}</p>`);
  }
  if (inCode) out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
  closeLists();
  if (inQuote) out.push('</blockquote>');
  if (inTable) out.push('</tbody></table>');
  return out.join('\n');
}

export function textToMarkdown(text: string): string {
  return text.split(/\r?\n/).map((line) => {
    const t = line.trim();
    if (!t) return '';
    if (t.startsWith('• ')) return `- ${t.slice(2)}`;
    if (t.startsWith('☑ ')) return `- [x] ${t.slice(2)}`;
    if (t.startsWith('☐ ')) return `- [ ] ${t.slice(2)}`;
    const linkMatch = t.match(/^(.+?) \((https?:\/\/[^)]+)\)$/);
    if (linkMatch) return `[${linkMatch[1]}](${linkMatch[2]})`;
    return line;
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
