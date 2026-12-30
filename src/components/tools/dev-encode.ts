import { el, tNode, btn, copyBtn, toolbar, section, grid2, statusLine, fieldText, fieldSelect, fieldCheck, fieldArea, codeBox, outputPre, downloadText, readFileAsText, bindToolLang, app } from './ui';
import { getLang } from '../../scripts/i18n';
import { showToast } from '../../scripts/plaza-shared';
import { formatJson, minifyJson, jsonStats, escapeJsonString, unescapeJsonString, jsonToTypeScript } from '../../lib/tools/json';
import { convertBase, convertToAllBases, formatBigInt, floatToHexBits } from '../../lib/tools/base-convert';
import { base64Encode, base64Decode, looksLikeBase64, stringToHex, hexToString, urlEncode, urlDecode, parseQueryString, unicodeEscape, unicodeUnescape } from '../../lib/tools/encoders';
import type { UrlMode } from '../../lib/tools/encoders';

export const JSON_SAMPLE = JSON.stringify({
  site: 'EchoNote',
  version: 1.0,
  private: true,
  features: ['offline', 'zero-upload', 'bilingual'],
  owner: { name: 'EchoHaoRan', links: ['https://echohaoran.top'] },
  config: null,
}, null, 2);

export function mountJson(root: HTMLElement) {
  const indentSel = fieldSelect('缩进空格', 'Indent', [
    { value: '2', zh: '2 空格', en: '2 spaces' },
    { value: '4', zh: '4 空格', en: '4 spaces' },
    { value: 'tab', zh: 'Tab 制表符', en: 'Tab' },
  ], '2');
  const sortCheck = fieldCheck('键名排序', 'Sort keys', false);
  const autoCheck = fieldCheck('实时格式化', 'Auto format', true);

  const input = fieldArea('输入 JSON', 'Input JSON', JSON_SAMPLE, '在此粘贴或输入 JSON 数据…', 15);
  const fileInput = el('input', { type: 'file', accept: '.json,application/json,text/plain', hidden: 'hidden' });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    try { input.area.value = await readFileAsText(f); run('format'); } catch (e) { status.set(String(e), 'error'); }
  });

  const status = statusLine();
  const outWrap = el('div', { class: 'tl-field' });
  const outHeader = el('div', { class: 'tl-toolbar', style: 'justify-content:space-between' },
    tNode('输出结果', 'Output', 'span', 'tl-label'));
  outHeader.appendChild(document.createElement('span'));
  const outArea: HTMLTextAreaElement = codeBox();
  outArea.rows = 15;
  app(outWrap, outHeader, outArea);
  const preView = outputPre('');
  preView.style.display = 'none';
  outWrap.appendChild(preView);

  function setOutputText(text: string, isPre = false) {
    if (isPre) {
      outArea.style.display = 'none';
      preView.style.display = '';
      preView.textContent = text;
    } else {
      preView.style.display = 'none';
      outArea.style.display = ''; outArea.value = text;
    }
  }
  function getOutputText(): string { return preView.style.display !== 'none' ? preView.textContent || '' : outArea.value; }

  // Rebind copy/download closures via custom button handlers to use getOutputText
  const customCopy = btn('复制结果', 'Copy Result', async () => {
    const { copyOut } = await import('./ui');
    copyOut(getOutputText());
  });
  const customDownload = btn('下载文件', 'Download File', () => {
    const content = getOutputText();
    if (content) downloadText(content, mode === 'ts' ? 'types.ts' : 'result.json', mode === 'ts' ? 'text/typescript' : 'application/json');
  });
  outHeader.replaceChildren(tNode('输出结果', 'Output', 'span', 'tl-label'), toolbar(customCopy, customDownload));

  const statsBox = el('div', { class: 'tl-kv-grid' });

  type Mode = 'format' | 'minify' | 'escape' | 'unescape' | 'ts';
  let mode: Mode = 'format';

  function run(m: Mode = mode) {
    mode = m;
    const raw = input.area.value;
    status.clear();
    if (!raw.trim()) { setOutputText(''); statsBox.replaceChildren(); return; }
    const indentVal = indentSel.select.value === 'tab' ? 'tab' : Number(indentSel.select.value);
    if (m === 'escape') {
      const escaped = escapeJsonString(raw, false);
      setOutputText(escaped);
      status.set(getLang() === 'en' ? 'Escaped string content (without outer quotes)' : '已转义字符串内容（不含外层引号）', 'ok');
      statsBox.replaceChildren();
      return;
    }
    if (m === 'unescape') {
      setOutputText(unescapeJsonString(raw));
      status.set(getLang() === 'en' ? 'Unescaped string content' : '已反转义字符串内容', 'ok');
      statsBox.replaceChildren();
      return;
    }
    if (m === 'ts') {
      const r = jsonToTypeScript(raw, 'EchoNoteRoot');
      if (!r.ok) { status.set(r.error || 'JSON Error', 'error'); return; }
      setOutputText(r.output || '', true);
      status.set(getLang() === 'en' ? 'TypeScript types inferred locally' : '已在本地推导 TypeScript 类型定义', 'ok');
      return;
    }
    const r = m === 'minify' ? minifyJson(raw) : formatJson(raw, { indent: indentVal, sortKeys: sortCheck.input.checked });
    if (!r.ok) { status.set(r.error || 'JSON Error', 'error'); return; }
    setOutputText(r.output || '');
    const s = r.stats || jsonStats(r.data);
    statsBox.replaceChildren(...[
      [getLang() === 'en' ? 'Size (chars)' : '字符数', (r.output || '').length],
      [getLang() === 'en' ? 'Keys' : '键数量', s.keys],
      [getLang() === 'en' ? 'Arrays' : '数组', s.arrays],
      [getLang() === 'en' ? 'Max Depth' : '最大深度', s.maxDepth],
      [getLang() === 'en' ? 'Strings' : '字符串', s.strings],
      [getLang() === 'en' ? 'Numbers' : '数字', s.numbers],
    ].map(([k, v]) => el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, String(k)), el('div', { class: 'tl-kv-v' }, String(v)))));
    status.set(getLang() === 'en' ? 'Valid JSON ✓ Processed locally — nothing uploaded.' : 'JSON 语法有效 ✓ 全程浏览器本地处理，未上传任何数据。', 'ok');
  }

  const autoRun = () => { if (autoCheck.input.checked) run(mode === 'format' && mode !== mode ? 'format' : mode); };
  input.area.addEventListener('input', () => { if (autoCheck.input.checked) run(mode); });
  indentSel.select.addEventListener('change', () => run('format'));
  sortCheck.input.addEventListener('change', () => run('format'));

  const quickBtns = toolbar(
    btn('格式化', 'Format', () => run('format'), true),
    btn('压缩', 'Minify', () => run('minify'), true),
    btn('校验', 'Validate', () => run('format')),
    btn('转义', 'Escape', () => run('escape')),
    btn('去转义', 'Unescape', () => run('unescape')),
    btn('转 TS 类型', 'To TypeScript', () => run('ts')),
    btn('复制格式化结果', 'Copy', () => {}),
  );
  // Remove placeholder 7th button and wire clean actions
  quickBtns.lastElementChild?.remove();

  const utilBtns = toolbar(
    btn('导入 .json', 'Import .json', () => fileInput.click()),
    btn('交换输入输出', 'Swap', () => { input.area.value = getOutputText(); run(mode); }),
    btn('清空', 'Clear', () => { input.area.value = ''; setOutputText(''); status.clear(); statsBox.replaceChildren(); }),
    btn('示例', 'Sample', () => { input.area.value = JSON_SAMPLE; run('format'); }),
  );
  void autoRun;

  app(root, 
    section('JSON 工具台', 'JSON Workbench',
      toolbar(indentSel.wrap, el('span', { style: 'width:10px' }), sortCheck.wrap, el('span', { style: 'width:6px' }), autoCheck.wrap),
      el('div', { style: 'display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px' }, quickBtns, utilBtns),
      fileInput,
      status.wrap,
      input.wrap,
      outWrap,
      statsBox,
    ),
  );
  run('format');
}

export function mountBaseConverter(root: HTMLElement) {
  const fromSel = fieldSelect('源进制 (2–36)', 'From Base (2–36)', [
    { value: '16', zh: '16 进制 (Hex)', en: 'Hexadecimal (16)' },
    { value: '10', zh: '10 进制 (Decimal)', en: 'Decimal (10)' },
    { value: '2', zh: '2 进制 (Binary)', en: 'Binary (2)' },
    { value: '8', zh: '8 进制 (Octal)', en: 'Octal (8)' },
    { value: 'custom', zh: '自定义进制…', en: 'Custom base…' },
  ], '10');
  const fromCustom = fieldText('自定义源进制', 'Custom From Base', '32', '2–36', '2–36', 'number');
  const toSel = fieldSelect('目标进制 (2–36)', 'To Base (2–36)', [
    { value: '16', zh: '16 进制 (Hex)', en: 'Hexadecimal (16)' },
    { value: '10', zh: '10 进制 (Decimal)', en: 'Decimal (10)' },
    { value: '2', zh: '2 进制 (Binary)', en: 'Binary (2)' },
    { value: '8', zh: '8 进制 (Octal)', en: 'Octal (8)' },
    { value: 'custom', zh: '自定义进制…', en: 'Custom base…' },
  ], '16');
  const toCustom = fieldText('自定义目标进制', 'Custom To Base', '36', '2–36', '2–36', 'number');
  const groupCheck = fieldCheck('分组下划线美化 (如 ffff_ffff)', 'Group digits with _', true);

  fromCustom.wrap.style.display = 'none';
  toCustom.wrap.style.display = 'none';
  fromSel.select.addEventListener('change', () => { fromCustom.wrap.style.display = fromSel.select.value === 'custom' ? '' : 'none'; });
  toSel.select.addEventListener('change', () => { toCustom.wrap.style.display = toSel.select.value === 'custom' ? '' : 'none'; });

  const status = statusLine();
  const input = fieldArea('输入数值（支持负数、小数、科学计数法与超大整数）', 'Input number (negative, fraction, exponent or big integer)', '20261230', '例如：FF、-1010、3.14、18446744073709551615', 4);
  input.area.style.minHeight = '84px';
  const outArea = codeBox(); outArea.rows = 4;

  const toBaseVal = () => toSel.select.value === 'custom' ? Number(toCustom.input.value) : Number(toSel.select.value);
  const fromBaseVal = () => fromSel.select.value === 'custom' ? Number(fromCustom.input.value) : Number(fromSel.select.value);

  function renderAllBases(d: Record<string, string | undefined>): [string, string, string | undefined][] {
    return [
      ['二进制 BIN', 'Binary (base 2)', d.bin],
      ['八进制 OCT', 'Octal (base 8)', d.oct],
      ['十进制 DEC', 'Decimal (base 10)', d.dec],
      ['十六进制 HEX', 'Hexadecimal (base 16)', d.hex],
      ['自定义进制', 'Custom base', d.custom],
    ];
  }
  let lastRows: [string, string, string][] = [];
  const tableBox = el('div', { class: 'tl-table-wrap' });
  const table = el('table', { class: 'tl-table' });
  tableBox.appendChild(table);
  const floatInfo = el('div', { class: 'tl-kv-grid' });

  function run() {
    status.clear();
    const fb = fromBaseVal(), tb = toBaseVal();
    if (!input.area.value.trim()) { outArea.value = ''; table.replaceChildren(); floatInfo.replaceChildren(); return; }
    const res = convertBase(input.area.value, fb, tb, 128);
    if (!res.ok || !res.value) { outArea.value = ''; status.set(res.error || '转换失败', 'error'); table.replaceChildren(); floatInfo.replaceChildren(); return; }
    let val = res.value;
    if (groupCheck.input.checked && !res.approximate && !val.includes('.')) {
      const cleaned = val.replace(/_/g, '');
      val = formatBigInt(cleaned, tb, true);
    }
    outArea.value = val;
    const all = convertToAllBases(input.area.value, fb, tb);
    lastRows = [];
    if (all.ok) {
      for (const row of renderAllBases(all as unknown as Record<string, string | undefined>)) {
        if (row[2] !== undefined) lastRows.push([row[0], row[1], row[2]]);
      }
      const tbLabel = getLang() === 'en' ? `Base ${tb}` : `${tb} 进制`;
      lastRows.push([`${tbLabel}`, `Base ${tb}`, val]);
    }
    table.replaceChildren();
    for (const [zh, en, v] of lastRows) {
      const tr = el('tr', {},
        el('td', {}, tNode(zh, en)),
        el('td', { style: 'max-width:420px' }, v),
      );
      const copyTd = el('td');
      copyTd.appendChild(copyBtn('复制', 'Copy', () => v.replace(/…$/, '')));
      tr.appendChild(copyTd);
      table.appendChild(tr);
    }
    if (tb === 10 || fb === 10) {
      const num = Number(input.area.value);
      if (Number.isFinite(num)) {
        const bits = floatToHexBits(num);
        floatInfo.replaceChildren(
          el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, 'Float64 IEEE-754 HEX'), el('div', { class: 'tl-kv-v' }, '0x' + bits.bits64)),
          el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, 'Float32 IEEE-754 HEX'), el('div', { class: 'tl-kv-v' }, '0x' + bits.bits32)),
        );
      } else floatInfo.replaceChildren();
    } else floatInfo.replaceChildren();
    if (res.approximate) status.set(getLang() === 'en' ? 'Non-terminating fraction — shown up to 128 fractional digits (…).' : '循环小数已截取前 128 位小数（末尾以 … 标注）。', 'info');
  }

  [input.area].forEach((n) => n.addEventListener('input', run));
  [fromSel.select, toSel.select, fromCustom.input, toCustom.input].forEach((n) => n.addEventListener('change', run));
  groupCheck.input.addEventListener('change', run);

  app(root, 
    section('进制实时互转（BigInt 任意精度）', 'Arbitrary Precision Base Converter',
      el('div', { class: 'tl-grid-4' }, fromSel.wrap, fromCustom.wrap, toSel.wrap, toCustom.wrap),
      groupCheck.wrap,
      status.wrap,
      input.wrap,
      toolbar(
        btn('⇄ 互换进制', 'Swap Bases', () => {
          const fb = fromBaseVal(), tb = toBaseVal();
          const cur = outArea.value.replace(/_/g, '');
          // Strip custom prefix match or set to 'custom' so exact base numbers work
          const matchCustomFrom = [2, 8, 10, 16].includes(fb);
          fromSel.select.value = matchCustomFrom ? String(fb) : 'custom';
          fromCustom.input.value = String(fb);
          fromCustom.wrap.style.display = matchCustomFrom ? 'none' : '';
          const matchCustomTo = [2, 8, 10, 16].includes(tb);
          toSel.select.value = matchCustomTo ? String(tb) : 'custom';
          toCustom.input.value = String(tb);
          toCustom.wrap.style.display = matchCustomTo ? 'none' : '';
          input.area.value = cur.replace(/…$/, '');
          run();
        }),
        btn('HEX → DEC', 'HEX → DEC', () => { fromSel.select.value = '16'; toSel.select.value = '10'; fromCustom.wrap.style.display = toCustom.wrap.style.display = 'none'; run(); }),
        btn('DEC → HEX', 'DEC → HEX', () => { fromSel.select.value = '10'; toSel.select.value = '16'; fromCustom.wrap.style.display = toCustom.wrap.style.display = 'none'; run(); }),
        btn('BIN → HEX', 'BIN → HEX', () => { fromSel.select.value = '2'; toSel.select.value = '16'; fromCustom.wrap.style.display = toCustom.wrap.style.display = 'none'; run(); }),
        copyBtn('复制结果', 'Copy', () => outArea.value),
      ),
      outArea,
      tNode('全进制速览', 'All Bases Overview', 'h3', 'tl-panel-title'),
      tableBox,
      floatInfo,
    ),
  );
  run();
}

export function mountBase64(root: HTMLElement) {
  const urlSafe = fieldCheck('URL 安全模式（+→-、/→_、去 =）', 'URL-safe alphabet (- _ no padding)', false);
  const autoMode = fieldSelect('模式', 'Mode', [
    { value: 'auto', zh: '自动检测', en: 'Auto detect' },
    { value: 'encode', zh: '编码 Encode', en: 'Encode' },
    { value: 'decode', zh: '解码 Decode', en: 'Decode' },
  ], 'auto');
  const status = statusLine();
  const input = fieldArea('输入文本 / Base64', 'Input text / Base64', '你好，EchoNote！本地编码测试 🚀', '在此输入文本或 Base64 字符串…', 10);
  const output = codeBox(); output.rows = 10;

  function run() {
    status.clear();
    const raw = input.area.value;
    if (!raw.trim()) { output.value = ''; return; }
    const m = autoMode.select.value;
    const doEncode = m === 'encode' || (m === 'auto' && !looksLikeBase64(raw.trim()));
    try {
      if (doEncode) {
        output.value = base64Encode(raw, urlSafe.input.checked);
        status.set(getLang() === 'en' ? 'Encoded to Base64 ✓' : '已编码为 Base64 ✓', 'ok');
      } else {
        output.value = base64Decode(raw);
        status.set(getLang() === 'en' ? 'Decoded from Base64 ✓' : '已从 Base64 解码 ✓', 'ok');
      }
    } catch (e) {
      if (doEncode || m !== 'auto') { status.set(e instanceof Error ? e.message : String(e), 'error'); output.value = ''; }
      else { try { output.value = base64Encode(raw, urlSafe.input.checked); status.set('已按编码处理（自动检测回退）', 'info'); } catch (e2) { status.set(String(e2), 'error'); } }
    }
  }
  input.area.addEventListener('input', run);
  urlSafe.input.addEventListener('change', run);
  autoMode.select.addEventListener('change', run);

  const hexInput = fieldArea('Hex 编解码（与上方输入框双向同步）', 'Hex string ↔ text', '', '输入 Hex（如 48 65 6c 6c 6f）', 4);
  hexInput.area.addEventListener('input', () => {
    try { if (hexInput.area.value.trim()) input.area.value = hexToString(hexInput.area.value); run(); } catch (e) { status.set(String(e), 'error'); }
  });
  const syncHexBtn = btn('输入转 Hex', 'Input → Hex', () => { hexInput.area.value = stringToHex(input.area.value, ' '); });

  app(root, 
    section('Base64 编解码与 Hex 转换', 'Base64 & Hex Converter',
      el('div', { class: 'tl-grid-2' }, autoMode.wrap, el('div', { class: 'tl-field', style: 'justify-content:flex-end' }, urlSafe.wrap)),
      toolbar(
        btn('编码', 'Encode', () => { autoMode.select.value = 'encode'; run(); }, true),
        btn('解码', 'Decode', () => { autoMode.select.value = 'decode'; run(); }, true),
        btn('⇄ 互换输入输出', 'Swap I/O', () => { input.area.value = output.value; autoMode.select.value = 'auto'; run(); }),
        syncHexBtn,
        copyBtn('复制结果', 'Copy Result', () => output.value),
        btn('示例', 'Sample', () => { input.area.value = 'EchoNote 安全测试: hello'; autoMode.select.value = 'auto'; run(); }),
        btn('清空', 'Clear', () => { input.area.value = ''; hexInput.area.value = ''; output.value = ''; status.clear(); }),
      ),
      status.wrap,
      grid2(input.wrap, el('div', { class: 'tl-field' }, tNode('输出结果', 'Output', 'span', 'tl-label'), output)),
      hexInput.wrap,
      el('p', { class: 'tl-note' }, tNode('提示：Base64 与 Hex 都是编码而非加密，不能用于保护机密。本站全程本地转换，适合处理 Token 与配置片段。', 'Note: Base64 and Hex are encodings, not encryption. Everything runs locally so sensitive tokens never leave your browser.')),
    ),
  );
  run();
}

export function mountUrlEncoder(root: HTMLElement) {
  let mode: UrlMode = 'component';
  const modeSel = fieldSelect('编码模式', 'Encoding Mode', [
    { value: 'component', zh: 'URL 组件（encodeURIComponent，参数推荐）', en: 'Component (encodeURIComponent)' },
    { value: 'full', zh: '完整 URL（encodeURI，保留 :/?&=#）', en: 'Full URL (encodeURI)' },
    { value: 'form', zh: '表单格式（application/x-www-form-urlencoded，空格→+）', en: 'Form-urlencoded (space → +)' },
  ], 'component');
  const auto = fieldCheck('实时处理', 'Live processing', true);
  const status = statusLine();
  const input = fieldArea('输入文本 / URL', 'Input text / URL', 'https://note.echohaoran.top/tools/?q=JSON 格式化&lang=中文#top', '', 8);
  const output = codeBox(); output.rows = 8;

  function run(action?: 'encode' | 'decode') {
    status.clear();
    mode = modeSel.select.value as UrlMode;
    if (!input.area.value) { output.value = ''; return; }
    const act = action || (input.area.value.includes('%') && !input.area.value.includes(' ') ? 'decode' : 'encode');
    try {
      output.value = act === 'encode' ? urlEncode(input.area.value, mode) : urlDecode(input.area.value, mode);
      status.set(act === 'encode' ? (getLang() === 'en' ? 'URL encoded ✓' : 'URL 编码完成 ✓') : (getLang() === 'en' ? 'URL decoded ✓' : 'URL 解码完成 ✓'), 'ok');
    } catch (e) { output.value = ''; status.set(e instanceof Error ? e.message : String(e), 'error'); }
  }
  input.area.addEventListener('input', () => { if (auto.input.checked) run(); });
  modeSel.select.addEventListener('change', () => run());

  const urlBox = fieldArea('解析完整 URL / Query String', 'Parse full URL / Query string', 'https://example.com/search?q=hello%20world&tag=AI&tag=tools&lang=zh', '', 3);
  const queryTableBox = el('div', { class: 'tl-table-wrap' });
  function runParse() {
    queryTableBox.replaceChildren();
    const rows = parseQueryString(urlBox.area.value);
    if (!rows.length) { queryTableBox.appendChild(el('p', { class: 'tl-note', style: 'padding:8px' }, getLang() === 'en' ? 'No query parameters found.' : '未解析到查询参数。')); return; }
    const tbl = el('table', { class: 'tl-table' });
    rows.forEach((r, idx) => {
      const copy = copyBtn('复制值', 'Copy value', () => r.value);
      tbl.appendChild(el('tr', {}, el('td', {}, String(idx + 1)), el('td', {}, r.key), el('td', {}, r.value), el('td', {}, copy)));
    });
    queryTableBox.appendChild(tbl);
  }
  urlBox.area.addEventListener('input', runParse);

  app(root, 
    section('URL 编码 / 解码', 'URL Encode / Decode',
      modeSel.wrap,
      toolbar(
        btn('编码', 'Encode', () => run('encode'), true),
        btn('解码', 'Decode', () => run('decode'), true),
        btn('⇄ 互换', 'Swap', () => { input.area.value = output.value; run(); }),
        copyBtn('复制结果', 'Copy', () => output.value),
        btn('示例', 'Sample', () => { input.area.value = 'https://note.echohaoran.top/search?keyword=密钥 & token'; run('encode'); }),
        btn('清空', 'Clear', () => { input.area.value = ''; output.value = ''; status.clear(); }),
      ),
      auto.wrap,
      status.wrap,
      grid2(input.wrap, el('div', { class: 'tl-field' }, tNode('输出结果', 'Output', 'span', 'tl-label'), output)),
    ),
    section('URL 参数结构化解析', 'Query String Parser', urlBox.wrap, queryTableBox),
  );
  run('encode');
  runParse();
}

/** Extra bonus tool helper for string encodings inside URL workbench or Unicode via query param. */
export function unicodeCodecBlock(root: HTMLElement) {
  const inp = fieldArea('Unicode 转义 / 中文转码', 'Unicode Escape / Unescape', '中文编程测试 🚀', '', 4);
  const out = codeBox(); out.rows = 4;
  app(root, section('附加：Unicode 转义工具', 'Bonus: Unicode Escape',
    toolbar(
      btn('JS \\u 转义', 'JS \\u Escape', () => { out.value = unicodeEscape(inp.area.value, 'js'); }),
      btn('ES6 \\u{} 转义', 'ES6 Escape', () => { out.value = unicodeEscape(inp.area.value, 'es6'); }),
      btn('HTML 实体', 'HTML Entities', () => { out.value = unicodeEscape(inp.area.value, 'html'); }),
      btn('还原', 'Unescape', () => { out.value = unicodeUnescape(inp.area.value); }, true),
      copyBtn('复制', 'Copy', () => out.value),
    ), inp.wrap, out));
}
