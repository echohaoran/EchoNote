import { el, tNode, btn, copyBtn, toolbar, section, statusLine, fieldText, fieldSelect, fieldCheck, fieldArea, codeBox, outputPre, app } from './ui';
import { getLang } from '../../scripts/i18n';
import { diffChars, diffWordsWithSpace, diffLines, type ChangeObject } from 'diff';
import { parseTimestampInput, formatInTimeZone, WORLD_TIMEZONES } from '../../lib/tools/dev-math';
import { markdownToPlain, markdownToSafeHtml, textToMarkdown, convertCase, CASE_TYPES, textReplace, applyTextPreset, wordStatistics, topKeywords, type CaseType, type TextCleanupPreset } from '../../lib/tools/text-tools';

export function mountTimestampConverter(root: HTMLElement) {
  const status = statusLine();
  const unitSel = fieldSelect('时间戳单位', 'Unit', [
    { value: 'auto', zh: '自动识别（秒 / 毫秒）', en: 'Auto (s or ms)' },
    { value: 's', zh: '秒 (s)', en: 'Seconds (s)' },
    { value: 'ms', zh: '毫秒 (ms)', en: 'Milliseconds (ms)' },
  ], 'auto');
  const tzSel = fieldSelect('目标时区', 'Target Timezone', [
    { value: 'local', zh: '本地时区 (Local)', en: 'Local Timezone' },
    ...WORLD_TIMEZONES.map((z) => ({ value: z.zone, zh: `${z.labelZh} (${z.zone})`, en: `${z.labelEn} (${z.zone})` })),
  ], 'local');

  const tsField = fieldText('Unix 时间戳 / 日期时间字符串', 'Unix timestamp or date string', String(Math.floor(Date.now() / 1000)), '例如：1710484200 或 2026-12-30 18:00:00', '', 'text');
  const dateField = fieldText('日期时间选择器', 'Date/Time Picker', '', '', '', 'datetime-local');
  const tzConvertSel = fieldSelect('按此时区解释输入日期', 'Interpret Input Date In', [
    { value: 'local', zh: '本地时区', en: 'Local timezone' },
    ...WORLD_TIMEZONES.map((z) => ({ value: z.zone, zh: z.labelZh, en: z.labelEn })),
  ], 'local');

  const resultKv = el('div', { class: 'tl-kv-grid' });
  let timer: number | null = null;
  function fmtLocalInput(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  dateField.input.value = fmtLocalInput(new Date());

  function renderDate(d: Date | null, fromTs: boolean) {
    if (!d || Number.isNaN(d.getTime())) {
      resultKv.replaceChildren();
      status.set(getLang() === 'en' ? 'Invalid date or timestamp format' : '无法识别的时间戳或日期格式（支持 Unix 秒/毫秒、ISO 日期、YYYY-MM-DD HH:mm:ss）', 'error');
      return;
    }
    status.set(getLang() === 'en' ? 'Converted locally ✓' : '本地转换完成 ✓', 'ok');
    const tz = tzSel.select.value;
    const target = tz === 'local' ? new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d).replace(/\//g, '-') : formatInTimeZone(d, tz).datetime;
    const kv: [string, string][] = [
      [getLang() === 'en' ? 'Unix Timestamp (s)' : 'Unix 时间戳（秒）', String(Math.floor(d.getTime() / 1000))],
      [getLang() === 'en' ? 'Unix Timestamp (ms)' : 'Unix 时间戳（毫秒）', String(d.getTime())],
      [getLang() === 'en' ? 'Local DateTime' : '本地时间', d.toLocaleString('zh-CN', { hour12: false })],
      [getLang() === 'en' ? `Target Time (${tz === 'local' ? 'Local' : tz})` : `目标时区时间（${tz === 'local' ? '本地' : tz}）`, target],
      ['ISO 8601 (UTC)', d.toISOString()],
      [getLang() === 'en' ? 'UTC Relative' : '相对当前时间', relativeTime(d.getTime() - Date.now())],
    ];
    if (fromTs) dateField.input.value = fmtLocalInput(d);
    resultKv.replaceChildren(...kv.map(([k, v]) => {
      const kvBox = el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, k), el('div', { class: 'tl-kv-v', style: 'font-size:13px' }, v));
      kvBox.style.cursor = 'pointer';
      kvBox.title = getLang() === 'en' ? 'Click to copy' : '点击复制';
      kvBox.addEventListener('click', () => { navigator.clipboard?.writeText(v); });
      return kvBox;
    }));
  }
  tsField.input.addEventListener('input', () => renderDate(parseTimestampInput(tsField.input.value, unitSel.select.value as 'auto' | 's' | 'ms'), true));
  unitSel.select.addEventListener('change', () => renderDate(parseTimestampInput(tsField.input.value, unitSel.select.value as 'auto' | 's' | 'ms'), true));
  tzSel.select.addEventListener('change', () => renderDate(parseTimestampInput(tsField.input.value, unitSel.select.value as 'auto' | 's' | 'ms'), true));
  dateField.input.addEventListener('change', () => {
    const v = dateField.input.value;
    if (!v) return;
    const d = tzConvertSel.select.value === 'local' ? new Date(v) : new Date(v + ':00' + getTzOffsetString(tzConvertSel.select.value));
    renderDate(Number.isNaN(d.getTime()) ? null : d, true);
    tsField.input.value = String(d.getTime());
  });
  void tzConvertSel;

  // Tabs: convert, diff, arithmetic, world, batch
  let mode: 'convert' | 'diff' | 'arithmetic' | 'world' | 'batch' = 'convert';
  const panels: Record<string, HTMLElement> = {};
  const tabBtns = toolbar(
    btn('转换', 'Convert', () => switchMode('convert'), true),
    btn('时间差', 'Difference', () => switchMode('diff')),
    btn('时间运算', 'Arithmetic', () => switchMode('arithmetic')),
    btn('世界时间', 'World Clock', () => switchMode('world')),
    btn('批量处理', 'Batch', () => switchMode('batch')),
  );
  function switchMode(m: typeof mode) {
    mode = m;
    Object.entries(panels).forEach(([k, p]) => { p.style.display = k === m ? '' : 'none'; });
    Array.from(tabBtns.children).forEach((b, i) => b.classList.toggle('active', ['convert', 'diff', 'arithmetic', 'world', 'batch'][i] === m));
  }

  panels.convert = el('div', { class: 'tl-workbench' },
    el('div', { class: 'tl-grid-2' }, unitSel.wrap, tzSel.wrap),
    toolbar(
      btn('转换', 'Convert', () => renderDate(parseTimestampInput(tsField.input.value, unitSel.select.value as 'auto' | 's' | 'ms'), true), true),
      btn('当前时间戳', 'Now', () => { tsField.input.value = String(Math.floor(Date.now() / 1000)); renderDate(new Date(), false); }),
      btn('时间戳 +1 小时', '+1 Hour', () => { tsField.input.value = String(Number(tsField.input.value || 0) + 3600); renderDate(parseTimestampInput(tsField.input.value, unitSel.select.value as 'auto' | 's' | 'ms'), true); }),
      btn('清空', 'Clear', () => { tsField.input.value = ''; resultKv.replaceChildren(); }),
    ),
    tsField.wrap, status.wrap, resultKv,
    el('div', { class: 'tl-grid-2' }, dateField.wrap, tzConvertSel.wrap),
  );

  // Diff panel
  const dA = fieldText('起始时间', 'Start Date/Time', '2026-12-30 00:00:00', '', '');
  const dB = fieldText('结束时间', 'End Date/Time', '2027-01-01 12:30:45', '', '');
  const diffOut = el('div', { class: 'tl-kv-grid' });
  function runDiff() {
    const a = parseTimestampInput(dA.input.value), b = parseTimestampInput(dB.input.value);
    if (!a || !b) { diffOut.replaceChildren(); return; }
    const ms = Math.abs(b.getTime() - a.getTime());
    const days = Math.floor(ms / 86400000), hours = Math.floor(ms % 86400000 / 3600000), mins = Math.floor(ms % 3600000 / 60000), secs = Math.floor(ms % 60000 / 1000);
    const vals: [string, string][] = [
      ['总计（人类可读）', `${days} 天 ${hours} 小时 ${mins} 分 ${secs} 秒`],
      ['毫秒 (ms)', String(ms)], ['秒 (s)', (ms / 1000).toLocaleString()], ['分钟 (min)', (ms / 60000).toFixed(2)], ['小时 (h)', (ms / 3600000).toFixed(2)], ['天数 (days)', (ms / 86400000).toFixed(3)],
    ];
    diffOut.replaceChildren(...vals.map(([k, v]) => el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, k), el('div', { class: 'tl-kv-v', style: 'font-size:13px' }, v))));
  }
  panels.diff = el('div', { class: 'tl-workbench', style: 'display:none' }, el('div', { class: 'tl-grid-2' }, dA.wrap, dB.wrap), toolbar(btn('计算时间差', 'Calculate', runDiff, true)), diffOut);
  runDiff();

  // Arithmetic panel
  const arBase = fieldText('基准时间', 'Base Date/Time', '2026-12-30 12:00:00', '', '');
  const arAmount = fieldText('数值', 'Amount', '24', '', '', 'number');
  const arUnitSel = fieldSelect('单位', 'Unit', [{ value: '86400000', zh: '天 (days)' }, { value: '3600000', zh: '小时 (hours)' }, { value: '60000', zh: '分钟 (minutes)' }, { value: '1000', zh: '秒 (seconds)' }], '3600000');
  const arOut = el('div', { class: 'tl-kv-grid' });
  function runAr() {
    const base = parseTimestampInput(arBase.input.value);
    if (!base) { arOut.replaceChildren(); return; }
    const delta = Number(arAmount.input.value || 0) * Number(arUnitSel.select.value);
    const plus = new Date(base.getTime() + delta), minus = new Date(base.getTime() - delta);
    arOut.replaceChildren(
      el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, `加法 (+ ${arAmount.input.value} ${arUnitSel.select.selectedOptions[0]?.textContent})`), el('div', { class: 'tl-kv-v', style: 'font-size:12.5px' }, `${plus.toLocaleString('zh-CN', { hour12: false })}\n时间戳：${Math.floor(plus.getTime() / 1000)}`)),
      el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, `减法 (- ${arAmount.input.value} ${arUnitSel.select.selectedOptions[0]?.textContent})`), el('div', { class: 'tl-kv-v', style: 'font-size:12.5px' }, `${minus.toLocaleString('zh-CN', { hour12: false })}\n时间戳：${Math.floor(minus.getTime() / 1000)}`)),
    );
  }
  panels.arithmetic = el('div', { class: 'tl-workbench', style: 'display:none' }, el('div', { class: 'tl-grid-3' }, arBase.wrap, arAmount.wrap, arUnitSel.wrap), toolbar(btn('计算', 'Compute', runAr, true)), arOut);
  runAr();

  // World clock panel
  const worldBox = el('div', { class: 'tl-kv-grid' });
  panels.world = el('div', { class: 'tl-workbench', style: 'display:none' }, worldBox);
  function renderWorld() {
    const now = new Date();
    worldBox.replaceChildren(...WORLD_TIMEZONES.map((z) => {
      const t = formatInTimeZone(now, z.zone);
      return el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, `${getLang() === 'en' ? z.labelEn : z.labelZh} (${t.tzOffset})`), el('div', { class: 'tl-kv-v', style: 'font-size:13.5px' }, t.datetime));
    }));
  }
  renderWorld();
  timer = window.setInterval(() => { if (panels.world.style.display !== 'none' && root.isConnected) renderWorld(); }, 1000);

  // Batch panel
  const batchIn = fieldArea('批量输入（每行一个时间戳或日期）', 'Batch input (one per line)', '1710484200\n1704067200\n2026-12-30 12:00:00', '', 6);
  const batchOut = codeBox(); batchOut.rows = 6;
  panels.batch = el('div', { class: 'tl-workbench', style: 'display:none' },
    batchIn.wrap,
    toolbar(btn('批量转换', 'Convert All', () => {
      const lines = batchIn.area.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      batchOut.value = lines.map((l) => {
        const d = parseTimestampInput(l);
        return d ? `${l}  =>  ${d.toISOString()}  |  ts=${Math.floor(d.getTime() / 1000)}` : `${l}  =>  INVALID`;
      }).join('\n');
    }, true), copyBtn('复制结果', 'Copy', () => batchOut.value)), batchOut,
  );

  app(root, section('Unix 时间戳与日期转换', 'Timestamp & Date Converter',
    toolbar(btn('使用当前实时时间', 'Use Current Time', () => { tsField.input.value = String(Math.floor(Date.now() / 1000)); renderDate(new Date(), false); }), copyBtn('复制秒级时间戳', 'Copy Unix Seconds', () => String(Math.floor(Date.now() / 1000)))),
    tabBtns, panels.convert, panels.diff, panels.arithmetic, panels.world, panels.batch,
  ));
  renderDate(new Date(), false);
  void timer;
}

function relativeTime(ms: number): string {
  const future = ms > 0;
  const abs = Math.abs(ms);
  const days = Math.floor(abs / 86400000);
  const hours = Math.floor(abs % 86400000 / 3600000);
  const mins = Math.floor(abs % 3600000 / 60000);
  const core = days ? `${days} 天 ${hours} 小时` : hours ? `${hours} 小时 ${mins} 分` : `${Math.max(1, mins)} 分钟`;
  return future ? `${core}后` : `${core}前`;
}
function getTzOffsetString(tz: string): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date());
  const off = parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT+00:00';
  return off === 'GMT' ? '+00:00' : off.replace('GMT', '');
}

export const MD_SAMPLE = `# EchoNote 本地工具箱

这是一个 **Markdown** 实时转换示例，支持 *斜体*、\`代码\` 与 [链接](https://echohaoran.top)。

## 功能列表

- 本地处理，不泄露密钥
- 支持 GFM 表格与任务列表
- [x] 已完成项
- [ ] 待办事项

| 特性 | 支持情况 |
| --- | --- |
| 本地转换 | ✅ |
| XSS 安全预览 | ✅ |

\`\`\`bash
echo "Hello EchoNote"
\`\`\`

> 提示：切换方向可双向转换文本与 Markdown。`;

export function mountMarkdownConverter(root: HTMLElement) {
  let mode: 'md2txt' | 'txt2md' = 'md2txt';
  const mdRadio = fieldCheck('Markdown → 纯文本', 'Markdown → Text', true);
  const txtRadio = fieldCheck('文本 → Markdown', 'Text → Markdown', false);
  mdRadio.input.type = txtRadio.input.type = 'radio';
  mdRadio.input.name = txtRadio.input.name = 'md-mode';
  mdRadio.wrap.style.display = txtRadio.wrap.style.display = 'inline-flex';
  const radioRow = el('div', { class: 'tl-chip-row', style: 'gap:16px' }, mdRadio.wrap, txtRadio.wrap);
  mdRadio.input.addEventListener('change', () => { if (mdRadio.input.checked) { mode = 'md2txt'; run(); } });
  txtRadio.input.addEventListener('change', () => { if (txtRadio.input.checked) { mode = 'txt2md'; run(); } });

  const input = fieldArea('输入 Markdown', 'Markdown Input', MD_SAMPLE, '请输入 Markdown 内容…', 16);
  const output = codeBox(); output.rows = 16;
  const preview = el('div', { class: 'md-preview' });
  const showPreview = fieldCheck('显示 HTML 安全预览', 'Show HTML Preview', false);
  preview.style.display = 'none';
  showPreview.input.addEventListener('change', () => { preview.style.display = showPreview.input.checked ? '' : 'none'; renderPreview(); });

  function renderPreview() {
    preview.innerHTML = mode === 'md2txt' ? markdownToSafeHtml(input.area.value) : markdownToSafeHtml(textToMarkdown(input.area.value));
  }
  function run() {
    if (mode === 'md2txt') output.value = markdownToPlain(input.area.value);
    else output.value = textToMarkdown(input.area.value);
    renderPreview();
  }
  input.area.addEventListener('input', run);

  app(root, 
    section('Markdown 双向转换', 'Markdown Converter',
      radioRow,
      toolbar(
        btn('⇄ 反转方向并交换内容', 'Swap Direction & Swap I/O', () => {
          const prevOut = output.value;
          if (mode === 'md2txt') { mode = 'txt2md'; txtRadio.input.checked = true; mdRadio.input.checked = false; }
          else { mode = 'md2txt'; mdRadio.input.checked = true; txtRadio.input.checked = false; }
          input.area.value = prevOut;
          run();
        }),
        copyBtn('复制输出', 'Copy Output', () => output.value),
        btn('示例', 'Sample', () => { input.area.value = MD_SAMPLE; mode = 'md2txt'; mdRadio.input.checked = true; txtRadio.input.checked = false; run(); }),
        btn('清空', 'Clear', () => { input.area.value = ''; output.value = ''; preview.innerHTML = ''; }),
      ),
      showPreview.wrap,
      el('div', { class: 'tl-grid-2' }, input.wrap, el('div', { class: 'tl-field' }, tNode('输出结果', 'Output', 'span', 'tl-label'), output)),
      preview,
    ),
  );
  run();
}

export function mountTextDiff(root: HTMLElement) {
  const granularitySel = fieldSelect('对比粒度', 'Granularity', [
    { value: 'line', zh: '行级对比 (Lines)', en: 'Lines' },
    { value: 'word', zh: '单词级对比 (Words)', en: 'Words' },
    { value: 'char', zh: '字符级对比 (Characters)', en: 'Characters' },
  ], 'line');
  const viewSel = fieldSelect('视图模式', 'View Mode', [
    { value: 'side', zh: '左右并排 (Side by Side)', en: 'Side by Side' },
    { value: 'unified', zh: '单栏合并 (Unified)', en: 'Unified' },
  ], 'side');
  const ignoreCase = fieldCheck('忽略大小写', 'Ignore case', false);
  const ignoreWs = fieldCheck('忽略行首尾空白', 'Trim whitespace', false);

  const aArea = fieldArea('文本 A（原文）', 'Text A (Original)', 'EchoNote 是一个本地优先的 AI 笔记与工具箱。\n版本：v1.0\n特点：开源、安全、离线可用。\n保留原有 CLI 速查功能。', '', 10);
  const bArea = fieldArea('文本 B（修改后）', 'Text B (Modified)', 'EchoNote 是一个完全离线运行的 AI 笔记与交互工具箱。\n版本：v2.0\n特点：开源、安全、离线可用、零上传。\n新增 23 个纯前端交互小工具。\n保留原有 CLI 速查功能。', '', 10);
  const statsBox = el('div', { class: 'tl-kv-grid' });
  const diffOutBox = el('div');

  function normLines(s: string): string {
    let t = s;
    if (ignoreWs.input.checked) t = t.split(/\r?\n/).map((l) => l.trim()).join('\n');
    if (ignoreCase.input.checked) t = t.toLowerCase();
    return t;
  }

  function run() {
    const rawA = aArea.area.value, rawB = bArea.area.value;
    const a = normLines(rawA), b = normLines(rawB);
    const g = granularitySel.select.value;
    let parts: ChangeObject<string>[];
    if (g === 'char') parts = diffChars(a, b);
    else if (g === 'word') parts = diffWordsWithSpace(a, b);
    else parts = diffLines(a, b);

    let added = 0, removed = 0, unchanged = 0;
    parts.forEach((p) => { if (p.added) added += (g === 'line' ? (p.count || 0) : p.value.length); else if (p.removed) removed += (g === 'line' ? (p.count || 0) : p.value.length); else unchanged += (g === 'line' ? (p.count || 0) : p.value.length); });
    const similarity = unchanged + added + removed > 0 ? Math.round((unchanged / (unchanged + (added + removed) / 2)) * 100) : 100;

    statsBox.replaceChildren(...[
      [getLang() === 'en' ? 'Similarity' : '相似度', `${similarity}%`],
      [getLang() === 'en' ? 'Added' : '新增量', `+${added}`],
      [getLang() === 'en' ? 'Removed' : '删除量', `-${removed}`],
      [getLang() === 'en' ? 'Lines A / B' : '行数 A / B', `${rawA.split(/\r?\n/).length} / ${rawB.split(/\r?\n/).length}`],
    ].map(([k, v]) => el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, String(k)), el('div', { class: 'tl-kv-v' }, String(v)))));

    diffOutBox.replaceChildren();
    if (viewSel.select.value === 'unified' || g !== 'line') {
      const pre = el('pre', { class: 'tl-diff-col' });
      for (const p of parts) {
        const span = el('span', { class: p.added ? 'tl-diff-ins' : p.removed ? 'tl-diff-del' : '' }, (p.added ? '+ ' : p.removed ? '- ' : '  ') + p.value);
        pre.appendChild(span);
      }
      diffOutBox.appendChild(pre);
    } else {
      // Side-by-side line alignment using LCS on lines
      const lcs = computeLineOps(rawA.split(/\r?\n/), rawB.split(/\r?\n/), ignoreCase.input.checked, ignoreWs.input.checked);
      const leftCol = el('div', { class: 'tl-diff-col' });
      const rightCol = el('div', { class: 'tl-diff-col' });
      for (const row of lcs) {
        const lDiv = el('div', { class: row.type === 'del' ? 'tl-diff-del' : row.type === 'empty' ? 'tl-note' : '' }, row.left === undefined ? '·' : row.left || ' ');
        const rDiv = el('div', { class: row.type === 'add' ? 'tl-diff-ins' : row.type === 'empty' ? 'tl-note' : '' }, row.right === undefined ? '·' : row.right || ' ');
        leftCol.appendChild(lDiv); rightCol.appendChild(rDiv);
      }
      diffOutBox.appendChild(el('div', { class: 'tl-grid-2' }, leftCol, rightCol));
    }
  }
  [aArea.area, bArea.area].forEach((n) => n.addEventListener('input', run));
  [granularitySel.select, viewSel.select].forEach((n) => n.addEventListener('change', run));
  [ignoreCase.input, ignoreWs.input].forEach((n) => n.addEventListener('change', run));

  app(root, 
    section('文本差异对比', 'Text Difference Analyzer',
      el('div', { class: 'tl-grid-2' }, granularitySel.wrap, viewSel.wrap),
      el('div', { class: 'tl-chip-row' }, ignoreCase.wrap, ignoreWs.wrap),
      toolbar(
        btn('开始对比', 'Compare', run, true),
        btn('⇄ 交换左右文本', 'Swap A ↔ B', () => { const t = aArea.area.value; aArea.area.value = bArea.area.value; bArea.area.value = t; run(); }),
        btn('示例', 'Sample', () => { aArea.area.value = '第一行保持\n需要修改的旧句子\n第三行删除'; bArea.area.value = '第一行保持\n修改后的新句子\n新增的第四行'; run(); }),
        btn('清空', 'Clear', () => { aArea.area.value = ''; bArea.area.value = ''; run(); }),
      ),
      statsBox,
      el('div', { class: 'tl-grid-2' }, aArea.wrap, bArea.wrap),
      diffOutBox,
    ),
  );
  run();
}

type DiffRow = { type: 'same' | 'del' | 'add' | 'empty'; left?: string; right?: string };
function computeLineOps(a: string[], b: string[], ic: boolean, iw: boolean): DiffRow[] {
  const norm = (s: string) => (iw ? s.trim() : s).toLowerCase().slice(0, ic ? undefined : s.length).replace(/\s+$/g, iw ? '' : '');
  const na = a.map((s) => ic ? s.trim().toLowerCase() : (iw ? s.trim() : s));
  const nb = b.map((s) => ic ? s.trim().toLowerCase() : (iw ? s.trim() : s));
  void norm;
  const m = na.length, n = nb.length;
  // Limit DP size for huge texts
  if (m * n > 250000) return a.map((l, i) => ({ type: 'same', left: l, right: b[i] || '' }));
  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) dp[i][j] = na[i] === nb[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  }
  const out: DiffRow[] = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (na[i] === nb[j]) { out.push({ type: 'same', left: a[i], right: b[j] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ type: 'del', left: a[i] }); i++; }
    else { out.push({ type: 'add', right: b[j] }); j++; }
  }
  while (i < m) out.push({ type: 'del', left: a[i++] });
  while (j < n) out.push({ type: 'add', right: b[j++] });
  return out;
}

export function mountCaseConverter(root: HTMLElement) {
  const input = fieldArea('输入文本', 'Input Text', 'hello world user_profile myHTTPRequest', '', 10);
  const output = codeBox(); output.rows = 10;
  const modeGrid = el('div', { class: 'tl-grid-4' });
  let active: CaseType = 'uppercase';
  const modeBar = el('div', { class: 'tl-chip-row' }, ...(['all', 'basic', 'programming'] as const).map((cat, idx) => {
    const b = btn(cat === 'all' ? '全部' : cat === 'basic' ? '基础格式' : '编程命名', cat === 'all' ? 'All' : cat === 'basic' ? 'Basic' : 'Programming', () => {
      modeBar.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      filterModes(cat);
    }, idx === 0, 'tl-btn-sm');
    b.dataset.cat = cat;
    return b;
  }));

  function filterModes(cat: string) {
    modeGrid.replaceChildren();
    CASE_TYPES.filter((m) => cat === 'all' || (cat === 'basic' ? !['camelCase', 'pascalCase', 'snakeCase', 'kebabCase'].includes(m.value) : ['camelCase', 'pascalCase', 'snakeCase', 'kebabCase'].includes(m.value))).forEach((m) => {
      const card = el('button', { type: 'button', class: `tl-btn${active === m.value ? ' active' : ''}`, style: 'flex-direction:column;align-items:flex-start;padding:10px;white-space:normal;text-align:left' },
        el('strong', {}, tNode(m.zh, m.en)),
        el('small', { class: 'tl-note', style: 'font-family:var(--font-mono);margin-top:3px' }, convertCase(input.area.value || m.sample, m.value)),
      );
      card.addEventListener('click', () => { active = m.value; output.value = convertCase(input.area.value, active); filterModes(cat); });
      modeGrid.appendChild(card);
    });
  }
  function run() {
    output.value = convertCase(input.area.value, active);
    const activeCat = modeBar.querySelector('button.active')?.getAttribute('data-cat') || 'all';
    filterModes(activeCat);
  }
  input.area.addEventListener('input', run);

  app(root, 
    section('10 种大小写与命名规范转换', '10 Case Conversion Modes',
      modeBar, modeGrid,

      el('div', { class: 'tl-grid-2' }, input.wrap, el('div', { class: 'tl-field' }, tNode('转换结果', 'Result', 'span', 'tl-label'), output)),
    ),
  );
  root.querySelector('.tl-panel')?.appendChild(toolbar(
    btn('互换输入输出', 'Use Result as Input', () => { input.area.value = output.value; run(); }),
    btn('编程示例', 'Code Sample', () => { input.area.value = 'user_profile_name getUserInfo HTTPResponseCode'; run(); }),
    btn('清空', 'Clear', () => { input.area.value = ''; run(); }),
    copyBtn('复制结果', 'Copy Result', () => output.value),
  ));
  run();
}

export function mountTextReplace(root: HTMLElement) {
  const searchIn = fieldText('查找内容（或正则表达式）', 'Find (text or regex)', '\\s{2,}', '', '');
  const replaceIn = fieldText('替换为（正则模式支持 $1）', 'Replace with ($1 supported in regex)', ' ', '', '');
  const cRegex = fieldCheck('正则表达式', 'Use regex', true);
  const cGlobal = fieldCheck('全部替换', 'Replace all', true);
  const cIgnoreCase = fieldCheck('忽略大小写', 'Ignore case', false);
  const cMultiline = fieldCheck('多行模式 m', 'Multiline (m)', false);
  const cWord = fieldCheck('整词匹配', 'Whole word', false);

  const input = fieldArea('原始文本', 'Original Text', 'Name:   Alice\nEmail:  alice@example.com\n\n\n多余空行与   多个空格   测试。\nfoo   bar   foo', '', 9);
  const output = codeBox(); output.rows = 9;
  const countInfo = el('div', { class: 'tl-kv-grid' });

  function run() {
    const r = textReplace(input.area.value, searchIn.input.value, replaceIn.input.value, {
      regex: cRegex.input.checked, global: cGlobal.input.checked, ignoreCase: cIgnoreCase.input.checked,
      multiline: cMultiline.input.checked, wholeWord: cWord.input.checked,
    });
    if (r.error) { countInfo.replaceChildren(el('div', { class: 'tl-status tl-status-error' }, r.error)); return; }
    output.value = r.output;
    countInfo.replaceChildren(el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, getLang() === 'en' ? 'Replacements' : '替换次数'), el('div', { class: 'tl-kv-v' }, String(r.count))));
  }
  [searchIn.input, replaceIn.input].forEach((n) => n.addEventListener('input', run));
  [cRegex.input, cGlobal.input, cIgnoreCase.input, cMultiline.input, cWord.input].forEach((n) => n.addEventListener('change', run));

  const presets: { preset: TextCleanupPreset; zh: string; en: string }[] = [
    { preset: 'extraSpaces', zh: '多余空格→单个', en: 'Collapse spaces' },
    { preset: 'blankLines', zh: '压缩多余空行', en: 'Trim blank lines' },
    { preset: 'removeEmptyLines', zh: '删除所有空行', en: 'Remove empty lines' },
    { preset: 'tabs', zh: 'Tab→4空格', en: 'Tabs to 4 spaces' },
    { preset: 'windowsNewlines', zh: 'CRLF→LF', en: 'Windows→Unix' },
    { preset: 'trimLines', zh: '去行首尾空格', en: 'Trim lines' },
    { preset: 'duplicateWords', zh: '去重复单词', en: 'Dedupe words' },
    { preset: 'dedupeLines', zh: '行去重', en: 'Dedupe lines' },
    { preset: 'sortLines', zh: '行排序', en: 'Sort lines' },
  ];

  app(root, 
    section('文本查找替换与清洗', 'Text Replace & Cleanup',
      el('div', { class: 'tl-grid-2' }, searchIn.wrap, replaceIn.wrap),
      el('div', { class: 'tl-chip-row', style: 'gap:12px' }, cRegex.wrap, cGlobal.wrap, cIgnoreCase.wrap, cMultiline.wrap, cWord.wrap),
      tNode('一键清洗预设', 'Quick Cleanup Presets', 'span', 'tl-label'),
      el('div', { class: 'tl-chip-row' }, ...presets.map((p) => btn(p.zh, p.en, () => { output.value = applyTextPreset(input.area.value, p.preset); countInfo.replaceChildren(el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, getLang() === 'en' ? 'Preset Applied' : '已应用预设'), el('div', { class: 'tl-kv-v', style: 'font-size:12px' }, p.zh))); }))),
      toolbar(
        btn('执行替换', 'Replace', run, true),
        btn('⇄ 互换输入输出', 'Swap I/O', () => { input.area.value = output.value; run(); }),
        btn('清空', 'Clear', () => { input.area.value = ''; output.value = ''; countInfo.replaceChildren(); }),
        copyBtn('复制替换结果', 'Copy Result', () => output.value),
      ),
      el('div', { class: 'tl-grid-2' }, input.wrap, el('div', { class: 'tl-field' }, tNode('替换结果', 'Replaced Output', 'span', 'tl-label'), output)),
      countInfo,
    ),
  );
  run();
}

export function mountWordCounter(root: HTMLElement) {
  const input = fieldArea('输入文本（支持中英混排，实时统计）', 'Enter text (CJK & English supported)', '', '在此输入或粘贴文本…', 12);
  const statsBox = el('div', { class: 'tl-kv-grid' });
  const freqBox = el('div', { class: 'tl-chip-row' });
  const goalField = fieldText('字数目标（可选，如 800 字）', 'Word goal (optional)', '500', '', '', 'number');
  const goalBar = el('div', { class: 'tl-note' });

  function run() {
    const s = wordStatistics(input.area.value);
    const entries: [string, string][] = [
      [getLang() === 'en' ? 'Total Words (CJK+EN)' : '总字数（中文字+英文词）', String(s.words)],
      [getLang() === 'en' ? 'Chinese Characters' : '中文字符', String(s.cjkChars)],
      [getLang() === 'en' ? 'English Words' : '英文单词', String(s.englishWords)],
      [getLang() === 'en' ? 'Characters (with spaces)' : '字符数（含空格）', String(s.characters)],
      [getLang() === 'en' ? 'Characters (no spaces)' : '字符数（不含空格）', String(s.charactersNoSpace)],
      [getLang() === 'en' ? 'Paragraphs' : '段落数', String(s.paragraphs)],
      [getLang() === 'en' ? 'Lines' : '行数', String(s.lines)],
      [getLang() === 'en' ? 'Sentences' : '句子数', String(s.sentences)],
      [getLang() === 'en' ? 'UTF-8 Bytes' : 'UTF-8 字节数', String(s.bytesUtf8)],
      [getLang() === 'en' ? 'Reading Time (est.)' : '预计阅读时长', `${Math.max(1, Math.ceil(s.readMinutesZh))} 分钟`],
    ];
    statsBox.replaceChildren(...entries.map(([k, v]) => el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, k), el('div', { class: 'tl-kv-v' }, v))));
    const goal = Number(goalField.input.value) || 0;
    goalBar.textContent = goal > 0 ? (getLang() === 'en' ? `Goal ${goal} words: ${Math.min(100, Math.round((s.words / goal) * 100))}% complete (${s.words}/${goal})` : `目标 ${goal} 字：已完成 ${Math.min(100, Math.round((s.words / goal) * 100))}%（${s.words}/${goal}）`) : '';
    const kw = topKeywords(input.area.value, 14);
    freqBox.replaceChildren(...kw.map((k) => el('span', { class: 'tl-mini-pill', style: 'cursor:pointer', title: getLang() === 'en' ? 'Click to find/replace' : '点击复制关键词' }, `${k.word} ×${k.count}`)));
  }
  input.area.addEventListener('input', run);
  goalField.input.addEventListener('input', run);

  app(root, 
    section('字数与文本统计分析', 'Word & Text Statistics',
      toolbar(
        btn('中文示例', 'CN Sample', () => { input.area.value = '在信息爆炸的时代，选择一个真正尊重隐私的工具变得尤为重要。EchoNote 工具箱坚持纯本地计算，你的文本与密钥永远只属于你自己。'.repeat(3); run(); }),
        btn('英文示例', 'EN Sample', () => { input.area.value = 'Privacy is a fundamental right. Everything on this page runs locally inside your browser tab using Web APIs and native JavaScript. No server uploads, no tracking, no leaks. '.repeat(4); run(); }),
        btn('中英混合', 'Mixed Sample', () => { input.area.value = '今天用 Python 和 TypeScript 开发了一个 JSON 格式化小工具，支持 UTF-8 中文编码，运行速度提升了 50%！\n\n这是一个第二段落。'; run(); }),
        btn('合并连续空格', 'Collapse Spaces', () => { input.area.value = input.area.value.replace(/[^\S\n]{2,}/g, ' '); run(); }),
        btn('清理多余空行', 'Clean Blank Lines', () => { input.area.value = input.area.value.replace(/\n{3,}/g, '\n\n'); run(); }),
        copyBtn('复制文本', 'Copy Text', () => input.area.value),
        btn('导出 TXT', 'Export TXT', async () => { const { downloadText } = await import('./ui'); downloadText(input.area.value, 'text-export.txt'); }),
        btn('清空', 'Clear', () => { input.area.value = ''; run(); }),
      ),
      input.wrap, goalField.wrap, goalBar, statsBox,
      tNode('高频词 Top 14（点击标签复制）', 'Top Keywords (click to copy)', 'h3', 'tl-panel-title'),
      freqBox,
    ),
  );
  input.area.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.classList.contains('tl-mini-pill')) navigator.clipboard?.writeText((t.textContent || '').split(' ')[0]);
  });
  run();
}
