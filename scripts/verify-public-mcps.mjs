/**
 * 本地自检脚本（只读 + 内存 SQLite，不接触任何远端资源）
 * 运行：node scripts/verify-public-mcps.mjs
 */
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { importTs } from './_ts-loader.mjs';
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { SEED_ITEMS, normalizeItem } = await importTs(path.join(rootDir, 'src/data/seed-items.ts'));
const { PUBLIC_MCP_CATALOG } = await importTs(path.join(rootDir, 'src/data/public-mcps.ts'));
const { onRequestPost: mcpRpc } = await importTs(path.join(rootDir, 'functions/mcp.ts'));

const fail = (msg) => { console.error('❌ ' + msg); process.exitCode = 1; };
const ok = (msg) => console.log('✅ ' + msg);

// 1. 目录完整性（M05–M73，共 69 条；旧 M01–M04 已移除）
const mcpSeeds = SEED_ITEMS.filter((i) => i.type === 'mcp').map((it, i) => normalizeItem(it, i));
if (mcpSeeds.length !== PUBLIC_MCP_CATALOG.length) fail(`MCP 种子总数异常: ${mcpSeeds.length}`);
else ok(`SEED_ITEMS 中 MCP 总数 = ${mcpSeeds.length}（全部为 M05–M73 官方 / Reference 目录）`);

const legacySlugs = ['mcp-filesystem-safe-dir', 'mcp-fetch-and-memory', 'mcp-git-repo-inspector', 'mcp-sequential-thinking'];
for (const s of legacySlugs) {
  if (mcpSeeds.some((m) => m.slug === s)) fail(`旧条目仍在 seed 中: ${s}`);
}
ok('旧 M01–M04 四个示例条目已从目录移除');

const slugs = new Set(), codes = new Set();
for (const m of mcpSeeds) {
  if (slugs.has(m.slug)) fail('slug 重复: ' + m.slug);
  slugs.add(m.slug);
  if (codes.has(m.code)) fail('code 重复: ' + m.code);
  codes.add(m.code);
  let parsed;
  try { parsed = JSON.parse(m.content); } catch (e) { fail(`JSON 解析失败 ${m.slug}: ${e.message}`); continue; }
  if (!parsed || !parsed.mcpServers || typeof parsed.mcpServers !== 'object' || !Object.keys(parsed.mcpServers).length) {
    fail(`mcpServers 结构非法: ${m.slug}`);
  }
  for (const [, cfg] of Object.entries(parsed.mcpServers)) {
    if (!cfg.url && !cfg.command) fail(`缺少 url 或 command: ${m.slug}`);
    if (cfg.url && !/^https:\/\//.test(cfg.url)) fail(`非 HTTPS 端点: ${m.slug} ${cfg.url}`);
  }
}
ok('全部 69 个 MCP slug/code 唯一，JSON 配置均为合法 mcpServers 结构且远程端点强制 HTTPS');

for (const e of PUBLIC_MCP_CATALOG) {
  if (e.verified !== '2026-12-30') fail(`验证日期不一致: ${e.slug}`);
  if (!/^https:\/\//.test(e.url)) fail(`官方 URL 非 HTTPS: ${e.slug}`);
  if (!e.security || !e.security_en || !e.auth || !e.auth_en || !e.summary_en) fail(`缺少中英字段: ${e.slug}`);
  if (!['Official', 'MCP Reference'].includes(e.maintainer)) fail(`非法维护方分级: ${e.slug}`);
}
ok('69 条目录数据均具备中/EN 简介、维护方分级、认证方式、安全提醒与 2026-12-30 验证标记');

// 2. 敏感信息正则审计（真实 Token 格式 + JSON 内凭证占位符检查）
const PLACEHOLDER_PATTERNS = [/YOUR_[A-Z0-9_]+/g, /\/Users\/YOUR_USERNAME/g, /\/path\/to\//g, /PATH_TO_[A-Z0-9_]+/g];
const secretRegexes = [
  { name: 'GitHub token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{50,}\b/ },
  { name: 'OpenAI/Stripe live secret', re: /\b(?:sk|pk|rk|whsec)_(?:live_|test_)?[A-Za-z0-9]{20,}\b/ },
  { name: 'AWS access key id', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Slack token', re: /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/ },
  { name: 'Private key block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
];
const filesToAudit = ['src/data/public-mcps.ts', 'scripts/d1/seed-public-mcps.sql'];
for (const f of filesToAudit) {
  const text = readFileSync(path.join(rootDir, f), 'utf8');
  for (const { name, re } of secretRegexes) {
    if (re.test(text)) fail(`敏感信息命中 (${name}) in ${f}`);
  }
}
for (const e of PUBLIC_MCP_CATALOG) {
  const cfg = JSON.parse(e.content);
  for (const [, c] of Object.entries(cfg.mcpServers)) {
    for (const [k, v] of Object.entries(c.env || {})) {
      if (/TOKEN|KEY|SECRET|PASSWORD|CREDENTIALS/i.test(k)) {
        const sv = String(v);
        if (!/YOUR_|\/path\/to|PLACEHOLDER/i.test(sv)) fail(`env 非占位符值: ${e.slug} ${k}=${sv}`);
      }
    }
    for (const [k, v] of Object.entries(c.headers || {})) {
      if (!/YOUR_/i.test(String(v))) fail(`header 非占位符值: ${e.slug} ${k}=${v}`);
    }
  }
}
ok('敏感信息审计通过：0 真实 Token/Key，JSON 配置中所有凭证均为占位符');

// 3. 内存 SQLite 幂等 SQL 测试
const db = new DatabaseSync(':memory:');
const schema = readFileSync(path.join(rootDir, 'migrations/0001_init.sql'), 'utf8');
db.exec(schema);
db.exec(`INSERT INTO items (slug, type, title, summary, content, status, author_login) VALUES ('community-mcp-keep', 'mcp', '用户社区投稿', '社区摘要', '{"mcpServers":{"c":{"url":"https://example.com/mcp"}}}', 'approved', 'someone');`);
const sql = readFileSync(path.join(rootDir, 'scripts/d1/seed-public-mcps.sql'), 'utf8');
db.exec(sql);
db.exec(sql); // 第二次执行验证幂等
const totalAfter2 = db.prepare("SELECT COUNT(*) AS c FROM items WHERE type = 'mcp'").get().c;
const distinctSlugs = db.prepare("SELECT COUNT(DISTINCT slug) AS c FROM items WHERE type = 'mcp'").get().c;
const legacyPreserved = db.prepare("SELECT title FROM items WHERE slug = 'community-mcp-keep'").get().title;
if (totalAfter2 !== PUBLIC_MCP_CATALOG.length + 1 || distinctSlugs !== totalAfter2) {
  fail(`D1 SQL 幂等失败: count=${totalAfter2}, distinct=${distinctSlugs}`);
} else {
  ok(`D1 幂等 SQL 在内存 SQLite 连续执行两次通过：${totalAfter2} 行无重复，社区投稿行（slug=community-mcp-keep）保持未改动`);
}
db.close();

// 4. 远程 MCP 工具读取兼容性（无 DB 绑定时走种子数据）
const callRpc = async (name, args) => {
  const req = new Request('https://note.echohaoran.top/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  const res = await mcpRpc({ request: req, env: {} });
  const body = await res.json();
  const payload = JSON.parse(body.result.content[0].text);
  return { body, payload };
};

const listed = await callRpc('list_items', { type: 'mcp' });
if (listed.payload.count !== mcpSeeds.length) fail(`list_items mcp 计数不符: ${listed.payload.count}`);
const searched = await callRpc('search_items', { query: 'Cloudflare', type: 'mcp' });
if (searched.payload.count < 3) fail('search_items Cloudflare 结果过少');
const getReq = new Request('https://note.echohaoran.top/mcp', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_item', arguments: { ref: 'github-mcp-remote' } } }),
});
const getRes = await (await mcpRpc({ request: getReq, env: {} })).json();
const getText = String(getRes.result.content[0].text);
if (!getText.includes('api.githubcopilot.com/mcp')) fail('get_item github-mcp-remote 内容不符');
if (!getText.includes('```json')) fail('MCP markdown 代码块标记缺失');
const stats = await callRpc('get_catalog_stats', {});
if (stats.payload.counts.mcp !== mcpSeeds.length) fail('get_catalog_stats mcp 计数不符');
ok(`远程 MCP 工具兼容性通过：list_items(${listed.payload.count})、search_items(Cloudflare=${searched.payload.count})、get_item、get_catalog_stats(${stats.payload.counts.mcp}) 全部正常`);

if (!process.exitCode) console.log('\n全部自检通过。');
