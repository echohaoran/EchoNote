import { el, tNode, btn, copyBtn, toolbar, section, statusLine, fieldText, fieldSelect, fieldCheck, fieldArea, codeBox, downloadText, loadHistory, saveHistory, app } from './ui';
import { getLang } from '../../scripts/i18n';
import { evaluateExpression, formatCalcNumber, CalculatorModel } from '../../lib/tools/calc';
import { computeStatistics, histogramBins, parseNumbers, randomInt, randomString, randomColor } from '../../lib/tools/dev-math';
import { hexToRgb, rgbToHsl } from '../../lib/tools/dev-math';

export function mountCalculator(root: HTMLElement) {
  const model = new CalculatorModel();
  const displayEl = el('div', { class: 'calc-display' }, '0');
  const exprEl = el('div', { class: 'calc-expr' }, '');
  const status = statusLine();
  const historyBox = el('div', { class: 'tl-workbench' });
  let history: { expr: string; result: string; time: string }[] = loadHistory('calculator');
  let scientific = false;

  function renderScreen() {
    displayEl.textContent = model.display;
    exprEl.textContent = model.expression + (model.memory !== 0 ? `   [M: ${formatCalcNumber(model.memory)}]` : '');
  }
  function record(expr: string, result: string) {
    history.unshift({ expr, result, time: new Date().toLocaleTimeString() });
    history = history.slice(0, 40);
    saveHistory('calculator', history[0], 40);
    try { localStorage.setItem('echonote_tool_hist_calculator', JSON.stringify(history)); } catch {}
    renderHistory();
  }
  function renderHistory() {
    historyBox.replaceChildren();
    if (!history.length) historyBox.appendChild(el('p', { class: 'tl-note' }, getLang() === 'en' ? 'No history yet — calculations stay on this device.' : '暂无计算记录（历史仅保存在本机浏览器）。'));
    for (const h of history.slice(0, 20)) {
      const item = el('button', { type: 'button', class: 'tl-kv', style: 'text-align:right;cursor:pointer' },
        el('div', { class: 'tl-kv-k' }, h.expr),
        el('div', { class: 'tl-kv-v' }, '= ' + h.result),
      );
      item.addEventListener('click', () => { model.display = h.result; model.waitingForOperand = true; renderScreen(); });
      historyBox.appendChild(item);
    }
  }
  renderHistory();

  function guard(fn: () => void, recordLabel?: string) {
    try {
      status.clear();
      fn();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      status.set(msg, 'error');
      model.display = '错误';
    }
    renderScreen();
    void recordLabel;
  }

  const key = (label: string, onClick: () => void, cls = '') => {
    const k = el('button', { type: 'button', class: 'calc-key ' + cls }, label);
    k.addEventListener('click', onClick);
    return k;
  };

  // Expression mode input (bonus full expression bar)
  const exprInput = fieldText('完整数学表达式（支持 sin/cos/sqrt/ln/log/^/!/括号，安全解析零 eval）', 'Full expression (sin/cos/sqrt/ln/log/^/! supported, no eval)', 'sqrt(2) * pi + 5!', '例如：(12 + 8) * sin(30) / 2', '');
  exprInput.input.classList.add('tl-code-output');
  const exprOut = el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, getLang() === 'en' ? 'Expression Result' : '表达式计算结果'), el('div', { class: 'tl-kv-v' }, '—'));
  function runExpr() {
    try {
      status.clear();
      const r = evaluateExpression(exprInput.input.value, { angleMode: 'deg' });
      const formatted = formatCalcNumber(r);
      exprOut.lastElementChild!.textContent = formatted;
      record(exprInput.input.value, formatted);
      model.display = formatted;
      model.waitingForOperand = true;
      renderScreen();
    } catch (e) {
      exprOut.lastElementChild!.textContent = '—';
      status.set(e instanceof Error ? e.message : String(e), 'error');
    }
  }
  exprInput.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') runExpr(); });

  // Build calculator grids
  function buildPad(): HTMLElement {
    const sciGrid = el('div', { class: 'calc-grid-sci' });
    if (scientific) {
      const sciKeys: [string, () => void][] = [
        ['sin', () => guard(() => model.sciUnary('sin'))],
        ['cos', () => guard(() => model.sciUnary('cos'))],
        ['tan', () => guard(() => model.sciUnary('tan'))],
        ['π', () => guard(() => model.sciUnary('pi'))],
        ['e', () => guard(() => model.sciUnary('e'))],
        ['x²', () => guard(() => model.sciUnary('square'))],
        ['x³', () => guard(() => model.sciUnary('cube'))],
        ['√x', () => guard(() => model.sciUnary('sqrt'))],
        ['n!', () => guard(() => model.sciUnary('factorial'))],
        ['1/x', () => guard(() => model.sciUnary('reciprocal'))],
        ['ln', () => guard(() => model.sciUnary('ln'))],
        ['log', () => guard(() => model.sciUnary('log'))],
        ['xʸ', () => insertExprToken('^')],
        ['(', () => insertExprToken('(')],
        [')', () => insertExprToken(')')],
      ];
      sciKeys.forEach(([l, fn]) => sciGrid.appendChild(key(l, fn, 'calc-key-sm calc-key-op')));
    }
    const grid = el('div', { class: 'calc-grid' });
    const memRow = [
      key('MC', () => guard(() => model.memoryAction('MC')), 'calc-key-sm'),
      key('MR', () => guard(() => model.memoryAction('MR')), 'calc-key-sm'),
      key('M+', () => guard(() => model.memoryAction('M+')), 'calc-key-sm'),
      key('M-', () => guard(() => model.memoryAction('M-')), 'calc-key-sm'),
    ];
    const topRow = [
      key('AC', () => guard(() => model.allClear()), 'calc-key-clear'),
      key('CE', () => guard(() => model.clearEntry()), 'calc-key-clear'),
      key('⌫', () => guard(() => model.backspace())),
      key('%', () => guard(() => model.percent())),
    ];
    const bodyRows = [
      [key('7', () => guard(() => model.inputDigit('7'))), key('8', () => guard(() => model.inputDigit('8'))), key('9', () => guard(() => model.inputDigit('9'))), key('÷', () => guard(() => model.setOperator('/')), 'calc-key-op')],
      [key('4', () => guard(() => model.inputDigit('4'))), key('5', () => guard(() => model.inputDigit('5'))), key('6', () => guard(() => model.inputDigit('6'))), key('×', () => guard(() => model.setOperator('*')), 'calc-key-op')],
      [key('1', () => guard(() => model.inputDigit('1'))), key('2', () => guard(() => model.inputDigit('2'))), key('3', () => guard(() => model.inputDigit('3'))), key('−', () => guard(() => model.setOperator('-')), 'calc-key-op')],
      [
        key('±', () => guard(() => model.negate())),
        key('0', () => guard(() => model.inputDigit('0'))),
        key('.', () => guard(() => model.inputDot())),
        key('=', () => {
          const beforeExpr = model.expression;
          let outVal = '';
          guard(() => { outVal = formatCalcNumber(model.equals()); });
          if (outVal) record(beforeExpr + (model.expression.endsWith('=') ? '' : ' ='), outVal);
        }, 'calc-key-eq'),
      ],
    ];
    // Put + at row above = to keep standard layout: use 4 columns where right col is + -? Keep simple explicit 4x5:
    grid.replaceChildren(...memRow, ...topRow, ...bodyRows.flat());
    // Re-map operator column cleanly: row3 had -, row4 =, put + via extra row? Instead arrange standard 4-col layout:
    grid.replaceChildren(
      ...memRow,
      ...topRow,
      key('7', () => guard(() => model.inputDigit('7'))), key('8', () => guard(() => model.inputDigit('8'))), key('9', () => guard(() => model.inputDigit('9'))), key('÷', () => guard(() => model.setOperator('/')), 'calc-key-op'),
      key('4', () => guard(() => model.inputDigit('4'))), key('5', () => guard(() => model.inputDigit('5'))), key('6', () => guard(() => model.inputDigit('6'))), key('×', () => guard(() => model.setOperator('*')), 'calc-key-op'),
      key('1', () => guard(() => model.inputDigit('1'))), key('2', () => guard(() => model.inputDigit('2'))), key('3', () => guard(() => model.inputDigit('3'))), key('−', () => guard(() => model.setOperator('-')), 'calc-key-op'),
      key('0', () => guard(() => model.inputDigit('0')), ''), key('.', () => guard(() => model.inputDot())), key('±', () => guard(() => model.negate())), key('+', () => guard(() => model.setOperator('+')), 'calc-key-op'),
      key('=', () => {
        const prevExpr = model.previous !== null ? `${model.expression} ${model.display}` : model.display;
        let outVal = '';
        guard(() => { outVal = formatCalcNumber(model.equals()); });
        if (outVal) record(`${prevExpr} =`, outVal);
      }, 'calc-key-eq'),
    );
    // Make last row 5 columns spanning nicely: style last = spans 1 and add width. Simpler: place = with span 4 below? Let's use CSS grid 4 cols and make = full-width bottom row.
    grid.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
    return el('div', {}, scientific ? sciGrid : '', grid);
  }

  function insertExprToken(tok: string) {
    if (model.display === '错误') model.allClear();
    exprInput.input.value += tok;
    exprInput.input.focus();
  }

  const box = el('div', { class: 'calc-box' }, el('div', { class: 'calc-screen' }, exprEl, displayEl));
  const sciToggleBtn = btn('科学模式', 'Scientific Mode', () => {
    scientific = !scientific;
    sciToggleBtn.textContent = scientific ? (getLang() === 'en' ? 'Standard Mode' : '标准模式') : (getLang() === 'en' ? 'Scientific Mode' : '科学模式');
    rebuildBox();
  });
  const modeRow = toolbar(sciToggleBtn, copyBtn('复制结果', 'Copy Result', () => model.display));
  function rebuildBox() {
    box.replaceChildren(el('div', { class: 'calc-screen' }, exprEl, displayEl), buildPad());
  }
  rebuildBox();

  // Keyboard support scoped while page active
  const onKey = (e: KeyboardEvent) => {
    if (!root.isConnected || document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
    const k = e.key;
    if (/^[0-9]$/.test(k)) { guard(() => model.inputDigit(k)); e.preventDefault(); }
    else if (k === '.') { guard(() => model.inputDot()); e.preventDefault(); }
    else if (k === '+') { guard(() => model.setOperator('+')); e.preventDefault(); }
    else if (k === '-') { guard(() => model.setOperator('-')); e.preventDefault(); }
    else if (k === '*' || k === 'x') { guard(() => model.setOperator('*')); e.preventDefault(); }
    else if (k === '/') { guard(() => model.setOperator('/')); e.preventDefault(); }
    else if (k === 'Enter' || k === '=') {
      e.preventDefault();
      const prevExpr = model.previous !== null ? `${model.expression} ${model.display}` : model.display;
      let outVal = '';
      guard(() => { outVal = formatCalcNumber(model.equals()); });
      if (outVal) record(`${prevExpr} =`, outVal);
    } else if (k === 'Backspace') { guard(() => model.backspace()); e.preventDefault(); }
    else if (k === 'Escape') { guard(() => model.allClear()); e.preventDefault(); }
  };
  window.addEventListener('keydown', onKey);

  app(root, 
    section('计算器（支持键盘输入）', 'Calculator (Keyboard Supported)',
      modeRow, status.wrap,
      el('div', { class: 'calc-layout' }, box, el('div', {}, el('h3', { class: 'tl-panel-title' }, tNode('计算历史', 'History', 'h4')), historyBox)),
      toolbar(
        btn('导出历史 .txt', 'Export History', () => downloadText(history.map((h) => `${h.time}  ${h.expr} = ${h.result}`).join('\n'), 'calculator-history.txt')),
        btn('清空历史', 'Clear History', () => { history = []; try { localStorage.removeItem('echonote_tool_hist_calculator'); } catch {} renderHistory(); }),
      ),
    ),
    section('科学表达式求值器（零 eval 安全语法树解析）', 'Scientific Expression Evaluator',
      exprInput.wrap,
      toolbar(btn('计算表达式 (Enter)', 'Evaluate (Enter)', runExpr, true), btn('示例 2', 'Example', () => { exprInput.input.value = 'sin(30) + cos(60) + sqrt(16)'; runExpr(); })),
      exprOut,
    ),
  );
}

export function mountNumberStatistics(root: HTMLElement) {
  const input = fieldArea('数字输入（逗号、空格或换行分隔）', 'Numbers (separated by comma, space or newline)', '12, 15, 15, 18, 21, 22, 25, 29, 31, 33, 36, 40, 45, 52, 68', '', 6);
  const status = statusLine();
  const statsGrid = el('div', { class: 'tl-kv-grid' });
  const chartWrap = el('div');

  function run() {
    status.clear();
    const { numbers, invalid } = parseNumbers(input.area.value);
    if (!numbers.length) { statsGrid.replaceChildren(); chartWrap.replaceChildren(); status.set(getLang() === 'en' ? 'Please enter at least one number.' : '请输入至少一个有效数字。', 'info'); return; }
    const s = computeStatistics(numbers)!;
    const items: [string, string][] = [
      ['样本数 N (Count)', String(s.count)], ['总和 Sum', String(Number(s.sum.toFixed(4)))],
      ['均值 Mean', Number(s.mean.toFixed(4)).toString()], ['中位数 Median', String(s.median)],
      ['众数 Mode', s.modes.length ? s.modes.join(', ') : '无'], ['最小值 Min', String(s.min)], ['最大值 Max', String(s.max)], ['极差 Range', String(s.range)],
      ['下四分位 Q1', String(Number(s.q1.toFixed(4)))], ['上四分位 Q3', String(Number(s.q3.toFixed(4)))], ['四分位距 IQR', String(Number(s.iqr.toFixed(4)))],
      ['总体方差 σ²', String(Number(s.variancePop.toFixed(4)))], ['样本方差 s²', String(Number(s.varianceSample.toFixed(4)))],
      ['总体标准差 σ', String(Number(s.stdPop.toFixed(4)))], ['样本标准差 s', String(Number(s.stdSample.toFixed(4)))],
      ['几何平均 GM', s.geometricMean !== null ? Number(s.geometricMean.toFixed(4)).toString() : 'N/A'],
      ['调和平均 HM', s.harmonicMean !== null ? Number(s.harmonicMean.toFixed(4)).toString() : 'N/A'],
      ['均方根 RMS', String(Number(s.rms.toFixed(4)))], ['偏度 Skewness', Number(s.skewness.toFixed(4)).toString()],
      ['峰度 Kurtosis', Number(s.kurtosis.toFixed(4)).toString()], ['异常值数量 Outliers', String(s.outlierCount)],
    ];
    statsGrid.replaceChildren(...items.map(([k, v]) => el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, k), el('div', { class: 'tl-kv-v' }, v))));

    const bins = histogramBins(numbers, 12);
    const maxCount = Math.max(...bins.map((b) => b.count), 1);
    const chart = el('div', { class: 'hist-chart' });
    for (const b of bins) {
      const col = el('div', { class: 'hist-col', title: `${b.label}: ${b.count}` });
      const bar = el('div', { class: 'hist-bar', style: `height:${Math.round((b.count / maxCount) * 100)}%` });
      const lbl = el('span', { class: 'hist-label' }, b.label);
      app(col, bar, lbl);
      chart.appendChild(col);
    }
    chartWrap.replaceChildren(chart);
    if (invalid.length) status.set(getLang() === 'en' ? `Skipped ${invalid.length} non-numeric tokens: ${invalid.slice(0, 5).join(', ')}` : `已忽略 ${invalid.length} 个非数字内容：${invalid.slice(0, 5).join('、')}${invalid.length > 5 ? '…' : ''}`, 'info');
    else status.set(getLang() === 'en' ? `Analyzed ${numbers.length} numbers locally.` : `已对 ${numbers.length} 个数字完成本地统计。`, 'ok');
  }
  input.area.addEventListener('input', run);

  const fileIn = el('input', { type: 'file', accept: '.json,.txt,.csv', hidden: 'hidden' });
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files?.[0];
    if (!f) return;
    const txt = await f.text();
    try { const parsed = JSON.parse(txt); if (Array.isArray(parsed)) input.area.value = parsed.join(', '); else input.area.value = txt; }
    catch { input.area.value = txt; }
    run();
  });

  app(root, 
    section('数字统计分析', 'Number Statistics Analyzer',
      toolbar(
        btn('随机正态样本', 'Random Sample', () => { const arr = Array.from({ length: 60 }, () => Number((50 + (Math.random() + Math.random() - 1) * 30).toFixed(1))); input.area.value = arr.join(', '); run(); }, true),
        btn('导入数据 (.json/.csv/.txt)', 'Import File', () => fileIn.click()),
        btn('导出结果 (.csv)', 'Export CSV', () => {
          const lines = Array.from(statsGrid.querySelectorAll('.tl-kv')).map((kv) => `"${kv.querySelector('.tl-kv-k')?.textContent}","${kv.querySelector('.tl-kv-v')?.textContent}"`);
          downloadText('指标,数值\n' + lines.join('\n'), 'statistics.csv', 'text/csv;charset=utf-8');
        }),
        btn('清空', 'Clear', () => { input.area.value = ''; run(); }),
      ),
      fileIn, status.wrap, input.wrap,
      tNode('统计指标', 'Metrics', 'h3', 'tl-panel-title'),
      statsGrid,
      tNode('频率分布直方图', 'Frequency Histogram', 'h3', 'tl-panel-title'),
      chartWrap,
    ),
  );
  run();
}

export function mountRandomGenerator(root: HTMLElement) {
  let tab: 'number' | 'string' | 'color' | 'uuid-pw' = 'number';
  const tabs = toolbar(
    btn('随机数字', 'Numbers', () => switchTab('number'), true),
    btn('随机字符串', 'Strings', () => switchTab('string')),
    btn('随机颜色', 'Colors', () => switchTab('color')),
  );
  const panes: Record<string, HTMLElement> = {};
  function switchTab(t: string) {
    tab = t as typeof tab;
    Object.entries(panes).forEach(([k, p]) => { p.style.display = k === t ? '' : 'none'; });
    Array.from(tabs.children).forEach((b, i) => b.classList.toggle('active', i === (t === 'number' ? 0 : t === 'string' ? 1 : 2)));
  }

  // Number tab
  const nMin = fieldText('最小值', 'Min', '1', '', '', 'number');
  const nMax = fieldText('最大值', 'Max', '100', '', '', 'number');
  const nCount = fieldText('生成数量', 'Count', '5', '', '', 'number');
  const nUnique = fieldCheck('数字不重复', 'Unique (no duplicates)', true);
  const nSort = fieldCheck('结果排序', 'Sort ascending', false);
  const nOut = codeBox(); nOut.rows = 5;
  panes.number = el('div', { class: 'tl-workbench', style: 'display:none' });
  const nStatus = statusLine();
  function runNumbers() {
    try { nStatus.clear(); let nums = randomInt(Number(nMin.input.value), Number(nMax.input.value), Number(nCount.input.value), nUnique.input.checked); if (nSort.input.checked) nums.sort((a, b) => a - b); nOut.value = nums.join(', '); }
    catch (e) { nStatus.set(e instanceof Error ? e.message : String(e), 'error'); }
  }
  panes.number.replaceChildren(
    el('div', { class: 'tl-grid-3' }, nMin.wrap, nMax.wrap, nCount.wrap),
    el('div', { class: 'tl-chip-row' }, nUnique.wrap, nSort.wrap),
    toolbar(btn('生成数字', 'Generate', runNumbers, true), copyBtn('复制全部', 'Copy All', () => nOut.value)),
    nStatus.wrap, nOut,
  );

  // String tab
  const sLen = fieldText('字符串长度', 'Length', '16', '', '', 'number');
  const cUpper = fieldCheck('大写字母 A-Z', 'Uppercase', true);
  const cLower = fieldCheck('小写字母 a-z', 'Lowercase', true);
  const cDigit = fieldCheck('数字 0-9', 'Digits', true);
  const cSym = fieldCheck('特殊符号 !@#…', 'Symbols', false);
  const sCount = fieldText('生成条数', 'Count', '5', '', '', 'number');
  const sOut = codeBox(); sOut.rows = 6;
  const sStatus = statusLine();
  function runStrings() {
    try { sStatus.clear(); const cnt = Math.min(500, Math.max(1, Number(sCount.input.value) || 1)); const arr: string[] = []; for (let i = 0; i < cnt; i++) arr.push(randomString(Number(sLen.input.value) || 16, { upper: cUpper.input.checked, lower: cLower.input.checked, digits: cDigit.input.checked, symbols: cSym.input.checked })); sOut.value = arr.join('\n'); }
    catch (e) { sStatus.set(e instanceof Error ? e.message : String(e), 'error'); }
  }
  panes.string = el('div', { class: 'tl-workbench', style: 'display:none' },
    el('div', { class: 'tl-grid-2' }, sLen.wrap, sCount.wrap),
    el('div', { class: 'tl-chip-row', style: 'gap:14px' }, cUpper.wrap, cLower.wrap, cDigit.wrap, cSym.wrap),
    toolbar(btn('生成密码/随机串', 'Generate Strings', runStrings, true), copyBtn('复制全部', 'Copy All', () => sOut.value)),
    sStatus.wrap, sOut,
  );

  // Color tab
  const cFmt = fieldSelect('颜色格式', 'Format', [{ value: 'hex', zh: 'HEX (#RRGGBB)' }, { value: 'rgb', zh: 'RGB' }, { value: 'hsl', zh: 'HSL' }], 'hex');
  const cNum = fieldText('生成数量', 'Count', '12', '', '', 'number');
  const swatchGrid = el('div', { class: 'swatch-row' });
  panes.color = el('div', { class: 'tl-workbench', style: 'display:none' },
    el('div', { class: 'tl-grid-2' }, cFmt.wrap, cNum.wrap),
    toolbar(btn('生成随机颜色', 'Generate Colors', runColors, true)),
    swatchGrid,
    colorConverterBlock(),
  );
  function runColors() {
    const cnt = Math.min(100, Math.max(1, Number(cNum.input.value) || 12));
    swatchGrid.replaceChildren();
    for (let i = 0; i < cnt; i++) {
      const c = randomColor(cFmt.select.value as 'hex' | 'rgb' | 'hsl');
      const sw = el('button', { type: 'button', class: 'swatch', title: getLang() === 'en' ? 'Click to copy' : '点击复制颜色' },
        el('div', { class: 'swatch-color', style: `background:${c}` }), c);
      sw.addEventListener('click', () => { navigator.clipboard?.writeText(c); sw.lastChild!.textContent = '✓ ' + c; setTimeout(() => { sw.lastChild!.textContent = c; }, 1000); });
      swatchGrid.appendChild(sw);
    }
  }

  app(root, section('随机数 / 密码 / 颜色生成器（Web Crypto 安全随机源）', 'Crypto-Grade Random Generator', tabs, panes.number, panes.string, panes.color));
  switchTab('number');
  runNumbers(); runStrings(); runColors();
  void nUnique;
}

function alertMsg(root: HTMLElement, msg: string) { console.warn(msg); void root; }

function colorConverterBlock(): HTMLElement {
  const hexF = fieldText('HEX 颜色互转（附加工具）', 'HEX ↔ RGB ↔ HSL Converter', '#f3ff00', '', '');
  const picker = el('input', { type: 'color', value: '#f3ff00', class: 'tl-input', style: 'width:64px;height:38px;padding:2px' });
  const kv = el('div', { class: 'tl-kv-grid' });
  function sync(fromPicker = false) {
    if (fromPicker) hexF.input.value = picker.value;
    const rgb = hexToRgb(hexF.input.value);
    if (!rgb) { kv.replaceChildren(el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-v' }, '无效 HEX 格式'))); return; }
    picker.value = '#' + [rgb.r, rgb.g, rgb.b].map((x) => x.toString(16).padStart(2, '0')).join('');
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    kv.replaceChildren(
      el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, 'RGB'), el('div', { class: 'tl-kv-v' }, `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`)),
      el('div', { class: 'tl-kv' }, el('div', { class: 'tl-kv-k' }, 'HSL'), el('div', { class: 'tl-kv-v' }, `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`)),
    );
  }
  hexF.input.addEventListener('input', () => sync());
  picker.addEventListener('input', () => sync(true));
  sync();
  return el('div', { class: 'tl-workbench' }, el('div', { style: 'display:flex;gap:8px;align-items:flex-end' }, el('div', { style: 'flex:1' }, hexF.wrap), picker), kv);
}

export function mountLotteryDraw(root: HTMLElement) {
  const input = fieldText('添加选项（回车或点击添加）', 'Add option (press Enter)', '', '例如：张三、方案 A、一等奖…', '');
  const quickArea = fieldArea('批量编辑选项（每行一项）', 'Bulk edit options (one per line)', '方案 Alpha\n方案 Beta\n方案 Gamma\n方案 Delta\n方案 Epsilon', '', 6);
  const listBox = el('div', { class: 'tl-chip-row' });
  const resultBox = el('div', { class: 'tl-kv-grid' });
  const status = statusLine();
  const countField = fieldText('抽取人数 / 数量', 'Draw count', '1', '', '', 'number');
  const noRepeatCheck = fieldCheck('不放回抽取（本轮中过不再中）', 'Draw without replacement (per session)', true);
  let pool: string[] = ['方案 Alpha', '方案 Beta', '方案 Gamma', '方案 Delta', '方案 Epsilon'];
  let drawnSet = new Set<string>();
  const history: string[] = [];
  const historyBox = el('div', { class: 'tl-note' });

  function renderPool() {
    listBox.replaceChildren(...pool.map((item, idx) => {
      const chip = el('span', { class: 'tl-mini-pill', style: `display:inline-flex;gap:6px;align-items:center;${drawnSet.has(item) ? 'opacity:.45;text-decoration:line-through' : ''}` },
        el('span', {}, item),
        btn('×', '×', () => { pool.splice(idx, 1); syncQuickArea(); renderPool(); }, false, 'tl-btn-sm'),
      );
      chip.style.padding = '2px 4px 2px 9px';
      return chip;
    }));
  }
  function syncQuickArea() { quickArea.area.value = pool.join('\n'); }
  input.input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && input.input.value.trim()) { pool.push(input.input.value.trim()); input.input.value = ''; syncQuickArea(); renderPool(); }
  });
  quickArea.area.addEventListener('input', () => { pool = quickArea.area.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean); renderPool(); });

  function draw() {
    const count = Math.min(pool.length, Math.max(1, Number(countField.input.value) || 1));
    const available = pool.filter((p) => !noRepeatCheck.input.checked || !drawnSet.has(p));
    if (available.length < count) { status.set(getLang() === 'en' ? `Only ${available.length} remaining options available (reset or disable no-repeat).` : `剩余可抽选项仅 ${available.length} 个（可点击「重置本轮」或关闭不放回）。`, 'info'); return; }
    const chosen = randomInt(0, available.length - 1, count, true).map((i) => available[i]);
    if (noRepeatCheck.input.checked) chosen.forEach((c) => drawnSet.add(c));
    history.unshift(chosen.join('、'));
    status.clear();
    resultBox.replaceChildren(...chosen.map((c, i) => el('div', { class: 'tl-kv', style: 'border-color:rgba(243,255,0,.5)' }, el('div', { class: 'tl-kv-k' }, `No.${i + 1}`), el('div', { class: 'tl-kv-v', style: 'font-size:20px' }, c))));
    historyBox.textContent = (getLang() === 'en' ? 'History: ' : '抽签历史：') + history.slice(0, 10).join('  →  ');
    renderPool();
  }

  app(root, 
    section('随机抽签与点名工具', 'Lottery & Random Picker',
      el('div', { style: 'display:flex;gap:8px;align-items:flex-end' }, el('div', { style: 'flex:1' }, input.wrap), btn('添加', 'Add', () => { if (input.input.value.trim()) { pool.push(input.input.value.trim()); input.input.value = ''; syncQuickArea(); renderPool(); } }, true)),
      quickArea.wrap,
      toolbar(el('span', { class: 'tl-label' }, getLang() === 'en' ? 'Pool:' : '当前奖池：'), listBox),
      el('div', { class: 'tl-grid-2' }, countField.wrap, el('div', { class: 'tl-field', style: 'justify-content:flex-end' }, noRepeatCheck.wrap)),
      toolbar(
        btn('开始抽签！', 'Draw Now!', draw, true),
        btn('重置本轮已中选项', 'Reset Round', () => { drawnSet.clear(); renderPool(); status.set(getLang() === 'en' ? 'Round reset' : '已重置本轮记录', 'ok'); }),
        btn('清空全部', 'Clear All', () => { pool = []; drawnSet.clear(); history.length = 0; syncQuickArea(); renderPool(); resultBox.replaceChildren(); historyBox.textContent = ''; }),
      ),
      status.wrap, resultBox, historyBox,
    ),
  );
  renderPool();
}
