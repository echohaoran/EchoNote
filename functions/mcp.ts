import type { Env } from './_lib/types';
import { parseTags } from './_lib/http';
import { SEED_ITEMS, normalizeItem, GROUP_META, type PlazaItem, type ItemType } from '../src/data/seed-items';
import { EXTERNAL_SKILLS, SKILL_CATALOG } from '../src/data/skills-catalog';

const VALID_TYPES = new Set<ItemType>(['bot', 'skill', 'tool', 'mcp', 'prompt']);
const SUPPORTED_PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, MCP-Protocol-Version',
};

function jsonResp(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS_HEADERS },
  });
}

async function loadAllItems(env: Env): Promise<{ items: PlazaItem[]; source: 'seed' | 'seed+d1' }> {
  const bySlug = new Map<string, PlazaItem>();
  const seedUrls = new Set<string>();
  const allSeeds: PlazaItem[] = SEED_ITEMS.map((raw, idx) => normalizeItem(raw, idx));
  for (const extra of SKILL_CATALOG.filter((s) => s.origin === 'original' && !allSeeds.some((e) => e.slug === s.slug))) {
    allSeeds.push(extra);
  }
  allSeeds.forEach((it) => {
    bySlug.set(String(it.slug), it);
    if (it.url) seedUrls.add(String(it.url));
  });
  for (const it of allSeeds) if (it.type === 'skill' && it.url) seedUrls.add(String(it.url));

  if (env.DB) {
    try {
      let queryResult;
      const legacySql = (cols: string, visFilter: boolean) =>
        `SELECT ${cols} FROM items WHERE status = 'approved'${visFilter ? " AND COALESCE(visibility, 'public') = 'public'" : ''} ORDER BY featured DESC, id DESC LIMIT 2000`;
      try {
        queryResult = await env.DB.prepare(
          `SELECT id, slug, type, title, summary, content, url, tags, author_login, status, featured, created_at, icon_seed
           FROM items WHERE status = 'approved' AND COALESCE(visibility, 'public') = 'public' AND COALESCE(price_points, 0) = 0 ORDER BY featured DESC, id DESC LIMIT 2000`,
        ).all();
      } catch {
        try {
          queryResult = await env.DB.prepare(legacySql('id, slug, type, title, summary, content, url, tags, author_login, status, featured, created_at, icon_seed', true)).all();
        } catch {
          queryResult = await env.DB.prepare(legacySql('id, slug, type, title, summary, content, url, tags, author_login, status, featured, created_at', false)).all();
        }
      }
      const results = queryResult.results;
      let added = 0;
      const d1HasApproved = (results || []).length;
      for (const row of (results || []) as Record<string, unknown>[]) {
        const slug = String(row.slug || '');
        if (!slug) continue;
        const existing = bySlug.get(slug);
        const rowUrl = row.url ? String(row.url) : '';
        if (!existing && rowUrl && seedUrls.has(rowUrl)) continue;
        const merged = normalizeItem(
          {
            id: existing ? existing.id : ((row.id as string | number) ?? slug),
            slug,
            type: (existing ? existing.type : row.type) as ItemType,
            title: String(row.title || existing?.title || ''),
            summary: String(row.summary || existing?.summary || ''),
            content: String(row.content || existing?.content || ''),
            url: rowUrl || existing?.url || '',
            tags: parseTags(row.tags || JSON.stringify(existing?.tags || [])),
            author_login: String(row.author_login || existing?.author_login || 'community'),
            featured: row.featured !== undefined && row.featured !== null ? Boolean(row.featured) : Boolean(existing?.featured),
            created_at: row.created_at ? String(row.created_at) : existing?.created_at,
            code: existing?.code,
            difficulty: existing?.difficulty,
            prep: existing?.prep,
            verify: existing?.verify,
            scenario: existing?.scenario,
            scenario_en: existing?.scenario_en,
            title_en: existing?.title_en,
            summary_en: existing?.summary_en,
            group: existing?.group,
            icon_seed: row.icon_seed ? String(row.icon_seed) : undefined,
          },
          bySlug.size,
        );
        if (existing) bySlug.set(slug, { ...existing, ...merged });
        else { bySlug.set(slug, merged); added++; }
      }
      if (d1HasApproved > 0) return { items: Array.from(bySlug.values()), source: 'seed+d1' };
      return { items: Array.from(bySlug.values()), source: 'seed' };
    } catch {
      // D1 unavailable or unmigrated: stay on built-in seed items
    }
  }
  return { items: Array.from(bySlug.values()), source: 'seed' };
}

function formatItemMarkdown(it: PlazaItem): string {
  const lines = [
    `# [${it.code}] ${it.title}`,
    `- Type: ${it.type} (${GROUP_META[it.type]?.title || it.type})`,
    `- Summary: ${it.summary}`,
    `- Best For: ${it.scenario || 'General'}`,
    `- Tags: ${(it.tags || []).join(', ')}`,
    `- Author: ${it.author_login || 'EchoHaoRan'}`,
  ];
  if (it.url) lines.push(`- Reference: ${it.url}`);
  if (it.type === 'skill' && !String(it.code || '').startsWith('EN') && EXTERNAL_SKILLS.length > 0) {
    lines.push('- Risk Notice: Third-party community skill. Review source, permissions and network behavior before installing. Do not pass secrets without auditing.');
  }
  if (it.prep) lines.push('', '## Before You Start', it.prep);
  lines.push('', '## Content', it.type === 'mcp' ? '```json\n' + it.content + '\n```' : '```\n' + it.content + '\n```');
  if (it.verify) lines.push('', '## Verification', it.verify);
  lines.push('', `Source: https://note.echohaoran.top${GROUP_META[it.type]?.path || '/'}?item=${encodeURIComponent(String(it.slug))}`);
  return lines.join('\n');
}

function findItem(items: PlazaItem[], ref: string): PlazaItem | undefined {
  const key = ref.trim().toLowerCase();
  const colonIdx = key.indexOf(':');
  if (colonIdx > 0) {
    const t = key.slice(0, colonIdx).trim();
    const code = key.slice(colonIdx + 1).trim();
    if (VALID_TYPES.has(t as ItemType)) {
      return items.find((it) => it.type === t && String(it.code).toLowerCase() === code);
    }
  }
  const bySlugOrId = items.find(
    (it) => String(it.slug).toLowerCase() === key || String(it.id).toLowerCase() === key || it.title.toLowerCase() === key,
  );
  if (bySlugOrId) return bySlugOrId;
  const colon = key.indexOf(':');
  if (colon > 0) {
    const t = key.slice(0, colon);
    const code = key.slice(colon + 1);
    return items.find((it) => it.type === t && String(it.code).toLowerCase() === code);
  }
  const codeMatches = items.filter((it) => String(it.code).toLowerCase() === key);
  if (codeMatches.length > 1) return codeMatches.find((it) => it.type !== 'bot') || codeMatches[0];
  return codeMatches[0];
}

const TOOLS = [
  {
    name: 'list_items',
    description: 'List EchoNote entries (bot presets, skills, MCP configs, and prompts; tool category returns seed entries while 23 interactive local tools live at /tools/<slug>/). Optionally filter by category type, tag, or featured status.',
    inputSchema: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['all', 'bot', 'skill', 'tool', 'mcp', 'prompt'], description: 'Category filter. Defaults to all.' },
        tag: { type: 'string', description: 'Optional exact or substring tag filter.' },
        featured: { type: 'boolean', description: 'Only return featured picks when true.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'search_items',
    description: 'Full-text search across all EchoNote bots, skills, tools, MCP configs, and prompts (title, summary, scenario, tags, and content).',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keyword (Chinese or English).' },
        type: { type: 'string', enum: ['all', 'bot', 'skill', 'tool', 'mcp', 'prompt'], description: 'Optional category filter.' },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_item',
    description: 'Get the full content, preparation notes, and verification checklist of a single EchoNote item by slug, code (e.g. M05 or bot:M01 / agent-chief-orchestrator for bot presets whose codes overlap Skill/MCP codes), or id.',
    inputSchema: {
      type: 'object',
      properties: {
        ref: { type: 'string', description: 'Item code (e.g. M05 or bot:M01), slug, or id.' },
      },
      required: ['ref'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_catalog_stats',
    description: 'Return total seed/catalog count, per-category counts (tool seed entries may be 0; 23 local interactive tools are available separately on the website), and available tags.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

interface JsonRpcReq {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

async function handleRpc(msg: JsonRpcReq, env: Env): Promise<Record<string, unknown> | null> {
  const id = msg.id !== undefined ? msg.id : null;
  const method = String(msg.method || '');
  const params = (msg.params || {}) as Record<string, unknown>;

  if (method.startsWith('notifications/')) return null;

  const ok = (result: unknown) => ({ jsonrpc: '2.0', id, result });
  const err = (code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });

  if (method === 'initialize') {
    const requested = String(params.protocolVersion || '');
    const protocolVersion = SUPPORTED_PROTOCOLS.includes(requested) ? requested : SUPPORTED_PROTOCOLS[0];
    return ok({
      protocolVersion,
      capabilities: {
        tools: { listChanged: false },
        prompts: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
      },
      serverInfo: { name: 'echonote-mcp', title: 'EchoNote MCP', version: '1.0.0' },
      instructions:
        'EchoNote (https://note.echohaoran.top) is EchoHaoRan\'s curated AI notebook containing reusable Bot presets, Skills, Tools, MCP configs, and Prompts. Use list_items/search_items/get_item or invoke prompts and read echonote://item/<slug> resources directly.',
    });
  }

  if (method === 'ping') return ok({});

  const { items, source } = await loadAllItems(env);

  if (method === 'tools/list') return ok({ tools: TOOLS });

  if (method === 'tools/call') {
    const name = String(params.name || '');
    const args = (params.arguments || {}) as Record<string, unknown>;

    if (name === 'list_items') {
      const t = String(args.type || 'all').toLowerCase();
      const tag = String(args.tag || '').trim().toLowerCase();
      const featured = Boolean(args.featured);
      const list = items.filter((it) => {
        if (t !== 'all' && VALID_TYPES.has(t as ItemType) && it.type !== t) return false;
        if (featured && !it.featured) return false;
        if (tag && !(it.tags || []).some((x) => x.toLowerCase().includes(tag))) return false;
        return true;
      });
      const summary = list.map((it) => ({
        code: it.code, slug: it.slug, type: it.type, title: it.title,
        title_en: it.title_en, summary: it.summary, tags: it.tags, featured: Boolean(it.featured),
        ...(it.url && it.type === 'skill' ? { origin_url: it.url, third_party: true } : {}),
      }));
      return ok({ content: [{ type: 'text', text: JSON.stringify({ source, count: summary.length, items: summary }, null, 2) }] });
    }

    if (name === 'search_items') {
      const q = String(args.query || '').trim().toLowerCase();
      const t = String(args.type || 'all').toLowerCase();
      if (!q) return ok({ content: [{ type: 'text', text: 'Please provide a non-empty query.' }], isError: true });
      const hits = items.filter((it) => {
        if (t !== 'all' && VALID_TYPES.has(t as ItemType) && it.type !== t) return false;
        const hay = `${it.code} ${it.slug} ${it.title} ${it.title_en || ''} ${it.summary} ${it.summary_en || ''} ${it.scenario || ''} ${(it.tags || []).join(' ')} ${it.content}`.toLowerCase();
        return hay.includes(q);
      });
      const summary = hits.map((it) => ({
        code: it.code, slug: it.slug, type: it.type, title: it.title, summary: it.summary, tags: it.tags,
      }));
      return ok({ content: [{ type: 'text', text: JSON.stringify({ query: q, count: summary.length, items: summary }, null, 2) }] });
    }

    if (name === 'get_item') {
      const ref = String(args.ref || '');
      const it = findItem(items, ref);
      if (!it) return ok({ content: [{ type: 'text', text: `Item not found: ${ref}` }], isError: true });
      return ok({ content: [{ type: 'text', text: formatItemMarkdown(it) }] });
    }

    if (name === 'get_catalog_stats') {
      const counts: Record<string, number> = { bot: 0, skill: 0, tool: 0, mcp: 0, prompt: 0 };
      const tags = new Set<string>();
      for (const it of items) {
        counts[it.type] = (counts[it.type] || 0) + 1;
        (it.tags || []).forEach((tg) => tags.add(tg));
      }
      return ok({
        content: [{ type: 'text', text: JSON.stringify({ source, total: items.length, counts, tags: Array.from(tags).sort() }, null, 2) }],
      });
    }

    return err(-32602, `Unknown tool: ${name}`);
  }

  if (method === 'prompts/list') {
    const prompts = items
      .filter((it) => it.type === 'prompt' || it.type === 'skill' || it.type === 'bot')
      .map((it) => ({
        name: String(it.slug),
        title: `[${it.code}] ${it.title}`,
        description: `[${it.type.toUpperCase()}] ${it.summary}`,
        arguments: [{ name: 'input', description: 'Optional task context or input to append', required: false }],
      }));
    return ok({ prompts });
  }

  if (method === 'prompts/get') {
    const name = String(params.name || '');
    const args = (params.arguments || {}) as Record<string, unknown>;
    const it = findItem(items, name);
    if (!it) return err(-32602, `Prompt not found: ${name}`);
    const extra = args.input ? `\n\n---\nUser input:\n${String(args.input)}` : '';
    return ok({
      description: `${it.title} — ${it.summary}`,
      messages: [
        { role: 'user', content: { type: 'text', text: `${it.content}${extra}` } },
      ],
    });
  }

  if (method === 'resources/list') {
    const resources = items.map((it) => ({
      uri: `echonote://item/${it.slug}`,
      name: `[${it.code}] ${it.title}`,
      description: `${it.type.toUpperCase()} · ${it.summary}`,
      mimeType: 'text/markdown',
    }));
    return ok({ resources });
  }

  if (method === 'resources/read') {
    const uri = String(params.uri || '');
    const m = /^echonote:\/\/item\/(.+)$/.exec(uri);
    const it = m ? findItem(items, decodeURIComponent(m[1])) : undefined;
    if (!it) return err(-32002, `Resource not found: ${uri}`);
    return ok({ contents: [{ uri, mimeType: 'text/markdown', text: formatItemMarkdown(it) }] });
  }

  return err(-32601, `Method not found: ${method}`);
}

export const onRequestOptions: PagesFunction<Env> = async () => {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
};

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const { items, source } = await loadAllItems(env);
  const counts: Record<string, number> = { bot: 0, skill: 0, tool: 0, mcp: 0, prompt: 0 };
  for (const it of items) counts[it.type] = (counts[it.type] || 0) + 1;
  return jsonResp({
    name: 'echonote-mcp',
    title: 'EchoNote Remote MCP Server',
    version: '1.0.0',
    transport: 'streamable-http',
    endpoint: 'https://note.echohaoran.top/mcp',
    source,
    total_items: items.length,
    counts,
    capabilities: {
      tools: TOOLS.map((t) => t.name),
      prompts: counts.prompt + counts.skill + counts.bot,
      resources: items.length,
    },
    usage: {
      claude_code: 'claude mcp add --transport http echonote https://note.echohaoran.top/mcp',
      json_config: { mcpServers: { echonote: { url: 'https://note.echohaoran.top/mcp' } } },
    },
  });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonResp({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: invalid JSON' } }, 400);
  }

  if (Array.isArray(payload)) {
    const out = [];
    for (const msg of payload) {
      const res = await handleRpc((msg || {}) as JsonRpcReq, env);
      if (res) out.push(res);
    }
    return out.length ? jsonResp(out) : new Response(null, { status: 202, headers: CORS_HEADERS });
  }

  const res = await handleRpc((payload || {}) as JsonRpcReq, env);
  if (!res) return new Response(null, { status: 202, headers: CORS_HEADERS });
  return jsonResp(res);
};
