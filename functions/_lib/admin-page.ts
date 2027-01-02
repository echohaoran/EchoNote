export const ADMIN_GATE_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>EchoNote Admin · 管理员验证</title>
<style>
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0b0b0c; color: #f2f2f2; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; padding: 24px; }
.card { width: 100%; max-width: 420px; background: #141416; border: 1px solid #2c2c30; border-top: 4px solid #f3ff00; padding: 36px 32px; border-radius: 6px; }
.tag { font: 700 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .14em; color: #f3ff00; }
h1 { font-size: 24px; margin: 14px 0 10px; }
p { color: #a0a0a8; font-size: 14px; line-height: 1.65; margin: 0 0 26px; }
.btn { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; padding: 13px 18px; background: #f3ff00; color: #0b0b0c; font-weight: 800; text-decoration: none; border-radius: 4px; border: 0; font-size: 15px; cursor: pointer; }
.btn.secondary { background: transparent; color: #e8e8ec; border: 1px solid #3a3a40; margin-top: 12px; }
</style>
</head>
<body>
<main class="card">
  <div class="tag">ECHONOTE / RESTRICTED ACCESS</div>
  <h1>仅限管理员 GitHub 登录</h1>
  <p>此管理台仅对指定管理员开放。请使用已授权的管理员 GitHub 账号完成 OAuth 验证。</p>
  <a class="btn" href="/api/auth/github?next=/admin">使用 GitHub 登录</a>
</main>
</body>
</html>`;

export function buildAdminForbiddenHtml(login: string): string {
  const safeLogin = login.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>403 Forbidden · EchoNote Admin</title>
<style>
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0b0b0c; color: #f2f2f2; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; padding: 24px; }
.card { width: 100%; max-width: 420px; background: #141416; border: 1px solid #3a2024; border-top: 4px solid #ff5a5f; padding: 36px 32px; border-radius: 6px; }
.tag { font: 700 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .14em; color: #ff5a5f; }
h1 { font-size: 24px; margin: 14px 0 10px; }
p { color: #a0a0a8; font-size: 14px; line-height: 1.65; margin: 0 0 24px; }
code { color: #f2f2f2; background: #222226; padding: 2px 6px; border-radius: 3px; }
.btn { display: block; width: 100%; text-align: center; padding: 13px 18px; background: #f3ff00; color: #0b0b0c; font-weight: 800; text-decoration: none; border-radius: 4px; border: 0; font-size: 14px; cursor: pointer; }
.btn.secondary { background: transparent; color: #e8e8ec; border: 1px solid #3a3a40; margin-top: 12px; }
</style>
</head>
<body>
<main class="card">
  <div class="tag">403 FORBIDDEN / ACCESS DENIED</div>
  <h1>无管理员权限</h1>
  <p>当前登录账号为 <code>@${safeLogin}</code>，不在管理员白名单中。本管理台仅允许授权管理员访问。</p>
  <button class="btn" type="button" id="logout-btn">退出当前账号</button>
  <a class="btn secondary" href="/">返回 EchoNote 首页</a>
</main>
<script>
document.getElementById('logout-btn').addEventListener('click', async function () {
  try { await fetch('/api/auth/logout', { method: 'POST' }); } catch (e) {}
  window.location.href = '/admin';
});
</script>
</body>
</html>`;
}

export function buildAdminConsoleHtml(login: string, avatarUrl: string): string {
  const safeLogin = login.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  const safeAvatar = avatarUrl.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
  const avatarTag = safeAvatar
    ? `<img src="${safeAvatar}" alt="" width="28" height="28" class="avatar" referrerpolicy="no-referrer" />`
    : '';
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<meta name="referrer" content="no-referrer" />
<title>EchoNote · Admin</title>
<link rel="icon" type="image/svg+xml" href="/brand/favicon-meowai.svg" />
<style>
:root {
  color-scheme: dark;
  --bg: #0b0b0c;
  --panel: #141416;
  --panel-2: #1b1b1f;
  --border: #2c2c32;
  --text: #f2f2f2;
  --muted: #9a9aa4;
  --accent: #f3ff00;
  --danger: #ff5a5f;
  --ok: #4ade80;
  --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; font-size: 14px; }
a { color: inherit; }
.topbar { position: sticky; top: 0; z-index: 20; background: rgba(11,11,12,.95); backdrop-filter: blur(8px); border-bottom: 1px solid var(--border); padding: 12px 24px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; }
.brand-wrap { display: flex; align-items: center; gap: 12px; }
.brand-mark { width: 10px; height: 10px; background: var(--accent); display: inline-block; }
.brand-title { font: 800 16px/1 var(--mono); letter-spacing: .03em; }
.brand-sub { color: var(--muted); font-size: 12px; margin-left: 6px; font-weight: 400; }
.top-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.admin-user { display: flex; align-items: center; gap: 8px; color: #d6d6dc; font-size: 13px; margin-right: 6px; }
.avatar { border-radius: 50%; border: 1px solid var(--border); }
.range-group { display: inline-flex; border: 1px solid var(--border); border-radius: 4px; overflow: hidden; background: var(--panel); }
.range-btn { border: 0; background: transparent; color: var(--muted); padding: 7px 12px; font-size: 13px; cursor: pointer; font-weight: 600; }
.range-btn.active { background: var(--accent); color: #0b0b0c; font-weight: 800; }
.btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 1px solid var(--border); background: var(--panel-2); color: var(--text); padding: 7px 13px; border-radius: 4px; font-size: 13px; cursor: pointer; font-weight: 600; }
.btn:hover { border-color: #55555f; }
.btn.accent { background: var(--accent); color: #0b0b0c; border-color: var(--accent); font-weight: 800; }
.btn.danger { color: #ff8a8e; border-color: #4a2528; background: #221417; }
.btn.danger:hover { background: #331b1e; }
.btn.sm { padding: 5px 10px; font-size: 12px; }
.btn:disabled { opacity: .5; cursor: not-allowed; }
.wrap { max-width: 1320px; margin: 0 auto; padding: 26px 24px 80px; }
.status-line { color: var(--muted); font: 12px var(--mono); margin-bottom: 20px; }
.status-line.err { color: var(--danger); }
.section { margin-bottom: 36px; }
.section-head { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.section-title { font-size: 18px; font-weight: 800; margin: 0; display: flex; align-items: center; gap: 10px; }
.section-title::before { content: ""; width: 8px; height: 18px; background: var(--accent); display: inline-block; }
.section-meta { color: var(--muted); font-size: 12px; }
.cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-bottom: 16px; }
.metric-card { background: var(--panel); border: 1px solid var(--border); padding: 18px 20px; border-radius: 6px; position: relative; }
.metric-card.highlight { border-color: var(--accent); }
.metric-label { color: var(--muted); font-size: 13px; margin-bottom: 10px; }
.metric-value { font: 800 32px/1.1 var(--mono); letter-spacing: -0.02em; }
.metric-sub { color: var(--muted); font-size: 11px; margin-top: 8px; font-family: var(--mono); }
.grid-2 { display: grid; grid-template-columns: 1.4fr 1fr; gap: 16px; }
.panel { background: var(--panel); border: 1px solid var(--border); border-radius: 6px; padding: 18px 20px; }
.panel-title { font-size: 14px; font-weight: 700; margin: 0 0 16px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.chart { display: flex; align-items: flex-end; gap: 4px; height: 190px; padding-top: 14px; border-bottom: 1px solid var(--border); }
.bar-col { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: stretch; position: relative; cursor: default; }
.bar-views { background: #555560; border-radius: 2px 2px 0 0; min-height: 0; transition: background .15s; }
.bar-inter { background: var(--accent); border-radius: 2px 2px 0 0; }
.bar-col:hover .bar-views { background: #8a8a96; }
.bar-col:hover .bar-inter { filter: brightness(1.1); }
.chart-labels { display: flex; gap: 4px; margin-top: 8px; color: var(--muted); font: 10px var(--mono); }
.chart-labels span { flex: 1; text-align: center; overflow: hidden; white-space: nowrap; }
.legend { display: flex; gap: 16px; font-size: 12px; color: var(--muted); margin-top: 12px; }
.legend i { display: inline-block; width: 10px; height: 10px; margin-right: 5px; vertical-align: -1px; }
.rank-list { list-style: none; padding: 0; margin: 0; }
.rank-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 0; border-bottom: 1px solid #222227; font-size: 13px; }
.rank-item:last-child { border-bottom: 0; }
.rank-left { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
.rank-num { color: var(--muted); font: 12px var(--mono); width: 20px; flex-shrink: 0; }
.rank-path { font-family: var(--mono); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rank-path a { color: #d8d8e0; text-decoration: none; }
.rank-path a:hover { color: var(--accent); text-decoration: underline; }
.rank-count { font: 700 13px var(--mono); color: var(--accent); flex-shrink: 0; }
.type-row { margin-bottom: 13px; }
.type-row-head { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 6px; }
.type-bar-bg { height: 7px; background: #25252b; border-radius: 3px; overflow: hidden; }
.type-bar-fg { height: 100%; background: var(--accent); }
.cf-link { color: var(--muted); font-size: 11px; text-decoration: underline; }
.tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.tab { padding: 8px 14px; border: 1px solid var(--border); background: var(--panel); color: var(--muted); border-radius: 4px; cursor: pointer; font-size: 13px; font-weight: 600; }
.tab.active { background: var(--accent); color: #0b0b0c; border-color: var(--accent); font-weight: 800; }
.filters { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 18px; }
.select, .input { background: var(--panel); color: var(--text); border: 1px solid var(--border); border-radius: 4px; padding: 8px 12px; font-size: 13px; outline: none; }
.input { flex: 1; min-width: 200px; }
.select:focus, .input:focus { border-color: var(--accent); }
.sub-card { background: var(--panel); border: 1px solid var(--border); border-radius: 6px; padding: 18px 20px; margin-bottom: 14px; }
.sub-card.status-pending { border-left: 4px solid var(--accent); }
.sub-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; flex-wrap: wrap; }
.sub-title { font-size: 16px; font-weight: 700; margin: 0 0 6px; }
.badges { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.badge { font: 600 11px/1 var(--mono); padding: 4px 7px; background: #232329; color: #cfcfd8; border-radius: 3px; }
.badge.type { background: #2a2d12; color: var(--accent); text-transform: uppercase; }
.badge.feat { background: #2b2410; color: #ffd166; }
.sub-summary { color: #c8c8d0; line-height: 1.6; margin: 0 0 10px; white-space: pre-wrap; word-break: break-word; }
.sub-actions { display: flex; flex-wrap: wrap; gap: 8px; }
details.sub-detail { margin-top: 8px; }
details.sub-detail summary { cursor: pointer; color: var(--muted); font-size: 12px; }
pre.sub-pre { background: #0f0f11; border: 1px solid #26262c; border-radius: 4px; padding: 12px; font: 12px/1.6 var(--mono); white-space: pre-wrap; word-break: break-word; max-height: 340px; overflow: auto; color: #dcdce4; margin: 10px 0 0; }
.empty { color: var(--muted); padding: 28px; text-align: center; border: 1px dashed var(--border); border-radius: 6px; }
.price-editor { margin-top: 10px; padding: 12px; background: #101013; border: 1px solid #27272d; border-radius: 5px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.price-editor input[type="number"] { width: 96px; background: #1a1a20; color: var(--text); border: 1px solid var(--border); border-radius: 4px; padding: 6px 8px; font: 600 12px var(--mono); }
.price-editor label { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: #cfcfd8; cursor: pointer; }
.price-preset { padding: 5px 8px; font-size: 11px; border-radius: 3px; border: 1px solid var(--border); background: #1c1c22; color: #d8d8e0; cursor: pointer; }
.price-preset:hover { border-color: var(--accent); }
.pricing-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid #232329; font-size: 13px; }
.pricing-row:last-child { border-bottom: 0; }
.pricing-row strong { width: 90px; font-family: var(--mono); text-transform: uppercase; color: var(--accent); }
.pricing-row input[type="number"] { width: 100px; background: #1a1a20; color: var(--text); border: 1px solid var(--border); border-radius: 4px; padding: 6px 8px; }
@media (max-width: 960px) {
  .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .grid-2 { grid-template-columns: 1fr; }
}
@media (max-width: 560px) {
  .topbar { padding: 12px 14px; }
  .wrap { padding: 18px 14px 60px; }
  .cards { gap: 10px; }
  .metric-card { padding: 14px; }
  .metric-value { font-size: 26px; }
  .range-btn { padding: 6px 9px; font-size: 12px; }
}
</style>
</head>
<body>
<header class="topbar">
  <div class="brand-wrap">
    <span class="brand-mark"></span>
    <span class="brand-title">EchoNote · Admin</span>
    <span class="brand-sub">运营与审批控制台</span>
  </div>
  <div class="top-controls">
    <div class="admin-user">${avatarTag}<span>@${safeLogin}</span></div>
    <div class="range-group" id="range-group" role="group" aria-label="时间范围">
      <button type="button" class="range-btn" data-range="today">今日</button>
      <button type="button" class="range-btn active" data-range="7d">近 7 天</button>
      <button type="button" class="range-btn" data-range="30d">近 30 天</button>
      <button type="button" class="range-btn" data-range="all">全部</button>
    </div>
    <button type="button" class="btn" id="refresh-btn">刷新</button>
    <button type="button" class="btn danger" id="logout-btn">退出登录</button>
  </div>
</header>

<main class="wrap">
  <div class="status-line" id="status-line">正在加载控制台数据…</div>

  <section class="section">
    <div class="section-head">
      <h2 class="section-title">A · 访问数量与趋势</h2>
      <span class="section-meta">按天聚合（Asia/Shanghai） · <a class="cf-link" href="https://dash.cloudflare.com/?to=/:account/pages/view/echonote" target="_blank" rel="noopener noreferrer">Cloudflare Web Analytics / Pages 控制台 ↗</a></span>
    </div>
    <div class="cards">
      <div class="metric-card highlight"><div class="metric-label">总访问量（累计 PV）</div><div class="metric-value" id="pv-all">—</div><div class="metric-sub">ALL TIME PAGEVIEWS</div></div>
      <div class="metric-card"><div class="metric-label">今日访问量</div><div class="metric-value" id="pv-today">—</div><div class="metric-sub">TODAY</div></div>
      <div class="metric-card"><div class="metric-label">近 7 天访问</div><div class="metric-value" id="pv-7d">—</div><div class="metric-sub">LAST 7 DAYS</div></div>
      <div class="metric-card"><div class="metric-label">近 30 天访问</div><div class="metric-value" id="pv-30d">—</div><div class="metric-sub">LAST 30 DAYS</div></div>
    </div>
    <div class="grid-2">
      <div class="panel">
        <div class="panel-title"><span id="chart-title">日趋势柱图（近 7 天）</span></div>
        <div class="chart" id="chart"></div>
        <div class="chart-labels" id="chart-labels"></div>
        <div class="legend">
          <span><i style="background:#555560"></i>访问量 PV</span>
          <span><i style="background:#f3ff00"></i>交互数</span>
        </div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>热门访问页面 Top 10</span><span class="section-meta" id="top-pages-range"></span></div>
        <ol class="rank-list" id="top-pages"></ol>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <h2 class="section-title">B · 交互数量与拆解</h2>
      <span class="section-meta">复制 / 搜索 / 工具运行 / 详情查看 / 3D 翻页 / 投稿</span>
    </div>
    <div class="cards">
      <div class="metric-card highlight"><div class="metric-label">总交互数（累计）</div><div class="metric-value" id="iv-all">—</div><div class="metric-sub">ALL TIME INTERACTIONS</div></div>
      <div class="metric-card"><div class="metric-label">今日交互数</div><div class="metric-value" id="iv-today">—</div><div class="metric-sub">TODAY</div></div>
      <div class="metric-card"><div class="metric-label">近 7 天交互</div><div class="metric-value" id="iv-7d">—</div><div class="metric-sub">LAST 7 DAYS</div></div>
      <div class="metric-card"><div class="metric-label">近 30 天交互</div><div class="metric-value" id="iv-30d">—</div><div class="metric-sub">LAST 30 DAYS</div></div>
    </div>
    <div class="grid-2">
      <div class="panel">
        <div class="panel-title"><span>按交互类型拆解</span></div>
        <div id="by-type"></div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>热门交互目标 Top 10</span></div>
        <ol class="rank-list" id="top-targets"></ol>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <h2 class="section-title">C · 积分与邀请运营指标</h2>
      <span class="section-meta">1 元 = 100 积分（纯整数） · 首登送 100 · 邀请好友返 100</span>
    </div>
    <div class="cards" style="grid-template-columns: repeat(6, minmax(0, 1fr));">
      <div class="metric-card"><div class="metric-label">注册用户数</div><div class="metric-value" id="ops-users">—</div><div class="metric-sub">USERS</div></div>
      <div class="metric-card"><div class="metric-label">已发体验积分</div><div class="metric-value" id="ops-welcome">—</div><div class="metric-sub">WELCOME GRANTED</div></div>
      <div class="metric-card"><div class="metric-label">邀请成功人数</div><div class="metric-value" id="ops-ref-count">—</div><div class="metric-sub">REFERRALS</div></div>
      <div class="metric-card"><div class="metric-label">邀请返分合计</div><div class="metric-value" id="ops-ref-points">—</div><div class="metric-sub">REFERRAL PTS</div></div>
      <div class="metric-card"><div class="metric-label">积分解锁次数</div><div class="metric-value" id="ops-unlocks">—</div><div class="metric-sub">UNLOCKS</div></div>
      <div class="metric-card"><div class="metric-label">私密项数量</div><div class="metric-value" id="ops-private">—</div><div class="metric-sub">PRIVATE ITEMS</div></div>
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <h2 class="section-title">D · 板块默认定价策略</h2>
      <span class="section-meta">安全保护：公开采集项与公开 MCP 始终 0 积分免费，仅原创项参与默认定价</span>
    </div>
    <div class="panel">
      <div id="pricing-rows"></div>
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <h2 class="section-title">E · 支付宝「即刻收」充值通道状态（只读）</h2>
      <span class="section-meta">仅展示凭据是否已配置（布尔状态），绝不输出密钥内容 · 数据源 GET /api/billing/nowpay/plans</span>
    </div>
    <div class="panel">
      <div id="nowpay-status-rows" class="section-meta">正在读取即刻收配置状态…</div>
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <h2 class="section-title">C · 投稿审批工作台</h2>
      <span class="section-meta">审批通过后前台 /api/items 与搜索立即对外可见</span>
    </div>
    <div class="tabs" id="status-tabs">
      <button type="button" class="tab active" data-status="pending" id="tab-pending">待审批</button>
      <button type="button" class="tab" data-status="approved" id="tab-approved">已通过</button>
      <button type="button" class="tab" data-status="rejected" id="tab-rejected">已拒绝</button>
      <button type="button" class="tab" data-status="all" id="tab-all">全部</button>
    </div>
    <div class="filters">
      <select class="select" id="type-filter" aria-label="按类型筛选">
        <option value="">全部类型</option>
        <option value="prompt">Prompt</option>
        <option value="skill">Skill</option>
        <option value="tool">Tool</option>
        <option value="mcp">MCP</option>
        <option value="bot">Bot</option>
      </select>
      <input class="input" id="q-filter" type="search" placeholder="搜索标题 / 摘要 / slug / 作者…" maxlength="80" />
    </div>
    <div id="sub-list"></div>
  </section>
</main>

<script>
(function () {
  var state = { range: '7d', status: 'pending', type: '', q: '' };
  var statusLine = document.getElementById('status-line');
  var searchTimer = 0;

  var TYPE_NAMES = {
    copy: '复制内容',
    search: '搜索过滤',
    tool_run: '工具运行',
    detail_open: '详情查看',
    book_turn: '3D 翻页',
    submit: '提交投稿',
    outbound: '外链点击',
    pageview: '页面访问'
  };
  var RANGE_LABELS = { today: '今日', '7d': '近 7 天', '30d': '近 30 天', all: '全部时间' };

  function fmt(n) { return Number(n || 0).toLocaleString('zh-CN'); }
  function setText(id, text) { var el = document.getElementById(id); if (el) el.textContent = text; }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  async function api(path, options) {
    var opts = options || {};
    opts.credentials = 'same-origin';
    if (opts.body) opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    var res = await fetch(path, opts);
    if (res.status === 401 || res.status === 403) {
      window.location.href = '/admin';
      throw new Error('未授权');
    }
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
    return data;
  }

  function renderOpsMetrics(ops) {
    ops = ops || {};
    setText('ops-users', fmt(ops.totalUsers));
    setText('ops-welcome', fmt(ops.welcomeGrantedPoints));
    setText('ops-ref-count', fmt(ops.referralSuccessCount));
    setText('ops-ref-points', fmt(ops.referralRewardPoints));
    setText('ops-unlocks', fmt(ops.unlockCount));
    setText('ops-private', fmt(ops.privateItemCount));
  }

  var SECTION_LABELS = { skill: 'Skill', bot: 'Bot', mcp: 'MCP', prompt: 'Prompt', tool: '工具' };
  async function loadPricing() {
    try {
      var data = await api('/api/admin/pricing');
      var wrap = document.getElementById('pricing-rows');
      wrap.replaceChildren();
      (data.sections || []).forEach(function (sec) {
        var row = el('div', 'pricing-row');
        row.appendChild(el('strong', '', SECTION_LABELS[sec.section_key] || sec.section_key));
        var priceInput = el('input');
        priceInput.type = 'number'; priceInput.min = '0'; priceInput.step = '1'; priceInput.value = String(sec.default_price_points || 0);
        row.appendChild(priceInput);
        row.appendChild(el('span', 'section-meta', '积分（= ¥' + ((Number(priceInput.value) || 0) / 100).toFixed(2) + '）'));
        var offLabel = el('label', 'section-meta');
        offLabel.style.display = 'inline-flex'; offLabel.style.alignItems = 'center'; offLabel.style.gap = '4px';
        var offChk = el('input'); offChk.type = 'checkbox'; offChk.checked = Number(sec.official_only) !== 0;
        offLabel.append(offChk, document.createTextNode('仅原创项策略'));
        row.appendChild(offLabel);
        var applyLabel = el('label', 'section-meta');
        applyLabel.style.display = 'inline-flex'; applyLabel.style.alignItems = 'center'; applyLabel.style.gap = '4px';
        var applyChk = el('input'); applyChk.type = 'checkbox'; applyChk.checked = false;
        applyLabel.append(applyChk, document.createTextNode('同时批量应用到存量原创项'));
        row.appendChild(applyLabel);
        var saveBtn = el('button', 'btn sm accent', '保存');
        saveBtn.type = 'button';
        saveBtn.addEventListener('click', function () {
          runAction(saveBtn, async function () {
            await api('/api/admin/pricing', {
              method: 'POST',
              body: JSON.stringify({
                section_key: sec.section_key,
                default_price_points: Number(priceInput.value),
                official_only: offChk.checked,
                apply_to_existing: applyChk.checked
              })
            });
          });
        });
        row.appendChild(saveBtn);
        wrap.appendChild(row);
      });
    } catch (err) {
      var w = document.getElementById('pricing-rows');
      if (w) w.replaceChildren(el('div', 'empty', '板块定价加载失败：' + (err && err.message ? err.message : String(err))));
    }
  }

  function renderOverview(data) {
    renderOpsMetrics(data.ops);
    var s = data.summary || { views: {}, interactions: {} };
    setText('pv-all', fmt(s.views.all));
    setText('pv-today', fmt(s.views.today));
    setText('pv-7d', fmt(s.views.d7));
    setText('pv-30d', fmt(s.views.d30));
    setText('iv-all', fmt(s.interactions.all));
    setText('iv-today', fmt(s.interactions.today));
    setText('iv-7d', fmt(s.interactions.d7));
    setText('iv-30d', fmt(s.interactions.d30));

    var series = data.series || [];
    setText('chart-title', '日趋势柱图（' + (RANGE_LABELS[state.range] || '') + '）');
    setText('top-pages-range', RANGE_LABELS[state.range] || '');
    var chart = document.getElementById('chart');
    var labels = document.getElementById('chart-labels');
    chart.replaceChildren();
    labels.replaceChildren();
    var maxVal = 1;
    series.forEach(function (p) { maxVal = Math.max(maxVal, p.views || 0, p.interactions || 0); });
    var labelStep = Math.max(1, Math.ceil(series.length / 8));
    series.forEach(function (p, idx) {
      var col = el('div', 'bar-col');
      col.title = p.day + ' · PV: ' + (p.views || 0) + ' · 交互: ' + (p.interactions || 0);
      var pair = el('div');
      pair.style.display = 'flex';
      pair.style.alignItems = 'flex-end';
      pair.style.justifyContent = 'center';
      pair.style.gap = '2px';
      pair.style.width = '100%';
      pair.style.height = '100%';
      var vBar = el('div', 'bar-views');
      vBar.style.height = ((p.views || 0) / maxVal * 100) + '%';
      vBar.style.width = '45%';
      var iBar = el('div', 'bar-inter');
      iBar.style.height = ((p.interactions || 0) / maxVal * 100) + '%';
      iBar.style.width = '45%';
      pair.append(vBar, iBar);
      col.appendChild(pair);
      chart.appendChild(col);
      labels.appendChild(el('span', '', (idx % labelStep === 0 || idx === series.length - 1) ? p.day.slice(5) : ''));
    });

    var topPages = document.getElementById('top-pages');
    topPages.replaceChildren();
    var pages = data.topPages || [];
    if (!pages.length) topPages.appendChild(el('li', 'empty', '当前时间范围内暂无访问记录'));
    pages.forEach(function (p, i) {
      var li = el('li', 'rank-item');
      var left = el('div', 'rank-left');
      left.appendChild(el('span', 'rank-num', String(i + 1).padStart(2, '0')));
      var pathWrap = el('div', 'rank-path');
      var a = el('a', '', p.target_path);
      a.href = p.target_path;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      pathWrap.appendChild(a);
      left.appendChild(pathWrap);
      li.append(left, el('span', 'rank-count', fmt(p.count)));
      topPages.appendChild(li);
    });

    var byType = document.getElementById('by-type');
    byType.replaceChildren();
    var types = data.byType || [];
    var maxType = 1;
    types.forEach(function (t) { maxType = Math.max(maxType, t.count); });
    if (!types.length) byType.appendChild(el('div', 'empty', '当前时间范围内暂无交互记录'));
    types.forEach(function (t) {
      var box = el('div', 'type-row');
      var head = el('div', 'type-row-head');
      head.append(el('span', '', TYPE_NAMES[t.metric_type] || t.metric_type), el('strong', '', fmt(t.count)));
      var bg = el('div', 'type-bar-bg');
      var fg = el('div', 'type-bar-fg');
      fg.style.width = Math.max(1, (t.count / maxType * 100)) + '%';
      bg.appendChild(fg);
      box.append(head, bg);
      byType.appendChild(box);
    });

    var topTargets = document.getElementById('top-targets');
    topTargets.replaceChildren();
    var targets = data.topTargets || [];
    if (!targets.length) topTargets.appendChild(el('li', 'empty', '当前时间范围内暂无交互目标'));
    targets.forEach(function (t, i) {
      var li = el('li', 'rank-item');
      var left = el('div', 'rank-left');
      left.appendChild(el('span', 'rank-num', String(i + 1).padStart(2, '0')));
      left.appendChild(el('span', 'badge type', TYPE_NAMES[t.metric_type] || t.metric_type));
      var pathWrap = el('div', 'rank-path');
      pathWrap.title = t.target_label || t.target_path;
      pathWrap.textContent = t.target_label ? t.target_label + ' (' + t.target_path + ')' : t.target_path;
      left.appendChild(pathWrap);
      li.append(left, el('span', 'rank-count', fmt(t.count)));
      topTargets.appendChild(li);
    });
  }

  async function loadNowpayStatus() {
    try {
      var data = await api('/api/billing/nowpay/plans');
      var wrap = document.getElementById('nowpay-status-rows');
      wrap.replaceChildren();
      var cred = data.credentials || {};
      var names = ['ALIPAY_APP_ID', 'ALIPAY_PRIVATE_KEY', 'ALIPAY_PUBLIC_KEY'];
      names.forEach(function (name) {
        var row = el('div', 'pricing-row');
        row.appendChild(el('strong', '', name));
        var ok = Boolean(cred[name]);
        row.appendChild(el('span', '', ok ? '✓ 已配置' : '✗ 未配置'));
        wrap.appendChild(row);
      });
      var pid = el('div', 'pricing-row');
      pid.appendChild(el('strong', '', 'outProductId'));
      pid.appendChild(el('span', '', String(data.outProductId || data.productId || '')));
      wrap.appendChild(pid);
      var state = el('div', 'pricing-row');
      state.appendChild(el('strong', '', '接口就绪'));
      state.appendChild(el('span', '', data.configured
        ? ('凭据已配齐 · 商品状态 ' + String(data.capabilityStatus || '已查询') + ' · 来源 ' + String(data.source || ''))
        : ('待补齐：' + (data.missingEnv || []).join(' / '))));
      wrap.appendChild(state);
      if (data.gatewayMessage) {
        wrap.appendChild(el('p', 'section-meta', data.gatewayMessage));
      }
    } catch (err) {
      var w = document.getElementById('nowpay-status-rows');
      if (w) w.textContent = '即刻收状态读取失败：' + (err && err.message ? err.message : String(err));
    }
  }

  function renderCounts(counts) {
    counts = counts || {};
    var labelMap = { pending: '待审批', approved: '已通过', rejected: '已拒绝', all: '全部' };
    Object.keys(labelMap).forEach(function (k) {
      setText('tab-' + k, labelMap[k] + ' (' + fmt(counts[k] || 0) + ')');
    });
  }

  function renderSubmissions(data) {
    renderCounts(data.counts);
    var list = document.getElementById('sub-list');
    list.replaceChildren();
    var items = data.items || [];
    if (!items.length) {
      list.appendChild(el('div', 'empty', '当前筛选条件下暂无投稿'));
      return;
    }
    items.forEach(function (it) {
      var card = el('article', 'sub-card status-' + it.status);
      var top = el('div', 'sub-top');
      var info = el('div');
      info.style.flex = '1';
      info.style.minWidth = '0';
      info.style.marginBottom = '12px';
      info.appendChild(el('h3', 'sub-title', it.title || '(无标题)'));
      var badges = el('div', 'badges');
      badges.appendChild(el('span', 'badge type', it.type));
      badges.appendChild(el('span', 'badge', 'slug: ' + (it.slug || '')));
      badges.appendChild(el('span', 'badge', '@' + (it.author_login || 'anonymous')));
      badges.appendChild(el('span', 'badge', '状态: ' + it.status));
      badges.appendChild(el('span', 'badge', String(it.created_at || '')));
      if (Number(it.featured)) badges.appendChild(el('span', 'badge feat', '★ 精选'));
      badges.appendChild(el('span', 'badge', it.visibility === 'private' ? '🔒 Private' : 'Public'));
      if (Number(it.is_official)) badges.appendChild(el('span', 'badge feat', '原创 / 官方'));
      badges.appendChild(el('span', 'badge', Number(it.price_points || 0) + ' 积分'));
      info.appendChild(badges);

      (it.tags || []).forEach(function (t) {
        badges.appendChild(el('span', 'badge', '#' + t));
      });

      info.appendChild(el('p', 'sub-summary', it.summary || ''));
      if (it.url) {
        var linkLine = el('div');
        linkLine.style.marginBottom = '10px';
        linkLine.style.fontSize = '12px';
        var a = el('a', 'cf-link', it.url);
        if (/^https?:\\/\\//i.test(it.url)) { a.href = it.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
        else { a.textContent = it.url; }
        linkLine.appendChild(a);
        info.appendChild(linkLine);
      }

      var details = el('details', 'sub-detail');
      details.appendChild(el('summary', '', '展开完整正文 / English Prompt 预览'));
      if (it.content) {
        details.appendChild(el('pre', 'sub-pre', it.content));
      }
      if (it.prompt_en) {
        details.appendChild(el('pre', 'sub-pre', 'English Prompt:\\n' + it.prompt_en));
      }
      if (it.media_url) {
        details.appendChild(el('pre', 'sub-pre', 'media_url: ' + it.media_url));
      }
      info.appendChild(details);
      top.appendChild(info);

      var actions = el('div', 'sub-actions');
      function addBtn(label, cls, handler) {
        var b = el('button', 'btn sm ' + cls, label);
        b.type = 'button';
        b.addEventListener('click', function () { runAction(b, handler); });
        actions.appendChild(b);
      }
      addBtn(it.status === 'approved' ? '已通过 · 重设精选' : '通过审批 (Approve)', 'accent', function () {
        return api('/api/admin/submissions/' + it.id, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'approved', featured: true })
        });
      });
      addBtn(Number(it.featured) ? '取消精选' : '设为精选', '', function () {
        return api('/api/admin/submissions/' + it.id, {
          method: 'PATCH',
          body: JSON.stringify({ featured: Number(it.featured) ? 0 : 1 })
        });
      });
      if (it.status !== 'rejected') {
        addBtn('拒绝 (Reject)', '', function () {
          if (!window.confirm('确认拒绝「' + it.title + '」？前台将不展示此投稿。')) return Promise.resolve();
          return api('/api/admin/submissions/' + it.id, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'rejected' })
          });
        });
      }
      if (it.status !== 'pending') {
        addBtn('撤回待审', '', function () {
          return api('/api/admin/submissions/' + it.id, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'pending' })
          });
        });
      }
      addBtn('删除 (Delete)', 'danger', function () {
        if (!window.confirm('⚠ 二次确认：删除「' + it.title + '」将从数据库永久移除，不可恢复。确认删除？')) return Promise.resolve();
        return api('/api/admin/submissions/' + it.id, { method: 'DELETE' });
      });
      var priceEditor = el('div', 'price-editor');
      var offLabel = el('label');
      var offChk = el('input'); offChk.type = 'checkbox'; offChk.checked = Boolean(Number(it.is_official));
      offLabel.append(offChk, document.createTextNode('原创/官方'));
      priceEditor.appendChild(offLabel);
      var priceInput = el('input'); priceInput.type = 'number'; priceInput.min = '0'; priceInput.step = '1'; priceInput.value = String(it.price_points || 0);
      priceEditor.appendChild(priceInput);
      var presets = [[0, '免费 0'], [10, '10 (¥0.1)'], [50, '50 (¥0.5)'], [100, '100 (¥1)']];
      presets.forEach(function (pr) {
        var pb = el('button', 'price-preset', pr[1]);
        pb.type = 'button';
        pb.addEventListener('click', function () { priceInput.value = String(pr[0]); });
        priceEditor.appendChild(pb);
      });
      var visSel = el('select', 'select');
      visSel.style.padding = '5px 8px'; visSel.style.fontSize = '12px';
      visSel.innerHTML = '<option value="public">Public 公开</option><option value="private">Private 私有</option>';
      visSel.value = it.visibility === 'private' ? 'private' : 'public';
      priceEditor.appendChild(visSel);
      var savePriceBtn = el('button', 'btn sm accent', '保存定价');
      savePriceBtn.type = 'button';
      savePriceBtn.addEventListener('click', function () {
        runAction(savePriceBtn, function () {
          return api('/api/admin/submissions/' + it.id, {
            method: 'PATCH',
            body: JSON.stringify({
              is_official: offChk.checked,
              price_points: Number(priceInput.value),
              visibility: visSel.value
            })
          });
        });
      });
      priceEditor.appendChild(savePriceBtn);
      info.appendChild(priceEditor);

      var footer = el('div');
      footer.style.marginTop = '6px';
      footer.appendChild(actions);
      card.append(info, footer);
      list.appendChild(card);
    });
  }

  async function runAction(btnNode, fn) {
    btnNode.disabled = true;
    try {
      statusLine.className = 'status-line';
      statusLine.textContent = '正在执行操作…';
      await fn();
      await Promise.all([loadSubmissions(), loadOverview()]);
      statusLine.textContent = '操作完成 · 已刷新数据';
    } catch (err) {
      statusLine.className = 'status-line err';
      statusLine.textContent = '操作失败：' + (err && err.message ? err.message : String(err));
      btnNode.disabled = false;
    }
  }

  async function loadOverview() {
    try {
      var data = await api('/api/admin/overview?range=' + encodeURIComponent(state.range));
      renderOverview(data);
      renderCounts(data.submissionCounts);
    } catch (err) {
      statusLine.className = 'status-line err';
      statusLine.textContent = '统计加载失败：' + (err && err.message ? err.message : String(err));
    }
  }

  async function loadSubmissions() {
    try {
      var params = new URLSearchParams({ status: state.status });
      if (state.type) params.set('type', state.type);
      if (state.q) params.set('q', state.q);
      var data = await api('/api/admin/submissions?' + params.toString());
      renderSubmissions(data);
    } catch (err) {
      var list = document.getElementById('sub-list');
      list.replaceChildren(el('div', 'empty', '投稿加载失败：' + (err && err.message ? err.message : String(err))));
    }
  }

  document.querySelectorAll('#range-group .range-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#range-group .range-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      state.range = btn.getAttribute('data-range') || '7d';
      loadOverview();
    });
  });

  document.querySelectorAll('#status-tabs .tab').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#status-tabs .tab').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      state.status = btn.getAttribute('data-status') || 'pending';
      loadSubmissions();
    });
  });

  document.getElementById('type-filter').addEventListener('change', function (e) {
    state.type = e.target.value;
    loadSubmissions();
  });
  document.getElementById('q-filter').addEventListener('input', function (e) {
    state.q = e.target.value.trim();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadSubmissions, 350);
  });

  document.getElementById('refresh-btn').addEventListener('click', async function () {
    statusLine.className = 'status-line';
    statusLine.textContent = '正在刷新…';
    await Promise.all([loadOverview(), loadSubmissions(), loadPricing(), loadNowpayStatus()]);
    statusLine.textContent = '已刷新 · ' + new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
  });

  document.getElementById('logout-btn').addEventListener('click', async function () {
    try { await fetch('/api/auth/logout', { method: 'POST' }); } catch (e) {}
    window.location.href = '/admin';
  });

  Promise.all([loadOverview(), loadSubmissions(), loadPricing(), loadNowpayStatus()]).then(function () {
    statusLine.className = 'status-line';
    statusLine.textContent = '管理员会话已验证 · 统计与投稿数据实时读取自 D1';
  });
  loadPricing();
})();
</script>
</body>
</html>`;
}
