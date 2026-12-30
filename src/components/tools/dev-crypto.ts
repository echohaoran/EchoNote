import { el, tNode, btn, copyBtn, toolbar, section, statusLine, fieldText, fieldSelect, fieldCheck, fieldArea, codeBox, outputPre, downloadText, readFileAsText, app } from './ui';
import { getLang } from '../../scripts/i18n';
import { escapeHtml } from '../../lib/tools/text-tools';
import { testRegex, REGEX_PRESETS } from '../../lib/tools/dev-math';
import { computeHash, computeAllBasicHashes, digestFileBuffer, aesEncrypt, aesDecrypt, HASH_ALGORITHMS, type HashAlg } from '../../lib/tools/crypto';
import { uuidV1, uuidV4, uuidV5, validateUuid, uuidVersion, decodeJwt, signJwt, verifyJwt } from '../../lib/tools/crypto';
import { stringToHex, hexToString } from '../../lib/tools/encoders';

export function mountRegexTester(root: HTMLElement) {
  const patternIn = fieldText('正则表达式（无需两侧斜杠）', 'Pattern (without slashes)', '\\b\\w+@([a-zA-Z0-9-]+\\.)+[a-zA-Z]{2,}\\b', '例如：\\d+', '');
  patternIn.input.classList.add('tl-code-output');
  const flagChecks: Record<string, ReturnType<typeof fieldCheck>> = {};
  const flagBox = el('div', { class: 'tl-chip-row', style: 'gap:12px' });
  for (const [f, descZh, descEn] of [
    ['g', 'g 全局', 'g global'], ['i', 'i 忽略大小写', 'i case-insensitive'], ['m', 'm 多行', 'm multiline'],
    ['s', 's 点匹配换行', 's dotAll'], ['u', 'u Unicode', 'u unicode'],
  ] as const) {
    const fc = fieldCheck(descZh, descEn, f === 'g');
    fc.input.dataset.flag = f;
    flagChecks[f] = fc;
    flagBox.appendChild(fc.wrap);
  }
  const auto = fieldCheck('实时匹配', 'Live matching', true);
  const textArea = fieldArea('测试文本', 'Test String', '联系我们：alice@example.com、bob_2026@sub.test.cn\n第二行 Test@Demo.ORG 无效地址 user@localhost', '', 8);
  const replaceInput = fieldText('替换为（支持 $1 分组引用）', 'Replace with ($1 backrefs)', '[$1]', '', '');
  const status = statusLine();
  const resultBox = el('div', { class: 'tl-diff-col' });
  resultBox.style.minHeight = '120px';
  const matchList = el('div', { class: 'tl-table-wrap' });
  const replaceOut = codeBox(); replaceOut.rows = 4;

  function flags(): string { return Object.values(flagChecks).filter((c) => c.input.checked).map((c) => c.input.dataset.flag!).join(''); }
  function run() {
    status.clear();
    if (!patternIn.input.value) { resultBox.textContent = ''; matchList.replaceChildren(); return; }
    const r = testRegex(patternIn.input.value, flags(), textArea.area.value, replaceInput.input.value);
    if (!r.ok) { status.set('正则错误：' + r.error, 'error'); resultBox.textContent = textArea.area.value; matchList.replaceChildren(); return; }
    // Build highlighted HTML safely
    let html = '';
    let cursor = 0;
    for (const m of r.matches) {
      html += escapeHtml(textArea.area.value.slice(cursor, m.index));
      html += `<mark class="tl-match-hit">${escapeHtml(m.match)}</mark>`;
      cursor = m.index + m.match.length;
    }
    html += escapeHtml(textArea.area.value.slice(cursor));
    resultBox.innerHTML = html || escapeHtml(textArea.area.value);
    replaceOut.value = r.replaced || '';

    const tbl = el('table', { class: 'tl-table' });
    tbl.innerHTML = `<thead><tr><th>#</th><th>Index</th><th>Match</th><th>Groups</th></tr></thead>`;
    const tbody = el('tbody');
    r.matches.slice(0, 200).forEach((m, i) => {
      const tr = el('tr', {}, el('td', {}, String(i + 1)), el('td', {}, String(m.index)), el('td', {}, m.match || '∅'), el('td', {}, m.groups.join(' | ') || '-'));
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    matchList.replaceChildren(tbl);
    status.set(getLang() === 'en'
      ? `${r.matches.length} matches found in ${r.durationMs.toFixed(2)}ms`
      : `共找到 ${r.matches.length} 处匹配（耗时 ${r.durationMs.toFixed(2)}ms）`, 'ok');
  }

  patternIn.input.addEventListener('input', () => { if (auto.input.checked) run(); });
  textArea.area.addEventListener('input', () => { if (auto.input.checked) run(); });
  replaceInput.input.addEventListener('input', () => { if (auto.input.checked) run(); });
  Object.values(flagChecks).forEach((c) => c.input.addEventListener('change', run));

  const presets = el('div', { class: 'tl-chip-row' },
    tNode('常用正则：', 'Presets:', 'span', 'tl-label'),
    ...REGEX_PRESETS.map((p) => btn(getLang() === 'en' ? p.labelEn : p.labelZh, p.labelEn, () => {
      patternIn.input.value = p.pattern;
      Object.values(flagChecks).forEach((c) => { c.input.checked = p.flags.includes(c.input.dataset.flag || ''); });
      textArea.area.value = p.labelEn === 'Email' ? 'test: alice@echohaoran.top, hello+tag@qq.com' : textArea.area.value;
      run();
    }, false, 'tl-btn-sm')),
  );

  app(root, 
    section('正则表达式实时测试', 'Live Regex Tester',
      patternIn.wrap,
      el('div', { class: 'tl-toolbar', style: 'gap:14px' }, flagBox, auto.wrap),
      presets,
      status.wrap,
      textArea.wrap,
      tNode('匹配高亮预览', 'Highlighted Matches', 'h3', 'tl-panel-title'),
      resultBox,
      matchList,
      replaceInput.wrap,
      toolbar(btn('执行替换', 'Apply Replace', () => run(), true), copyBtn('复制替换结果', 'Copy Replaced', () => replaceOut.value)),
      replaceOut,
    ),
  );
  run();
}

const JWT_SAMPLE = '';

export function mountJwtDecoder(root: HTMLElement) {
  const status = statusLine();
  const tokenInput = fieldArea('JWT Token', 'JWT Token', JWT_SAMPLE, '粘贴 eyJ... 格式的 JWT Token', 6);
  const secretInput = fieldText('签名密钥（HMAC Secret，本地使用不上传）', 'HMAC Secret (used locally only)', 'secret', '', '', 'password');
  const headerView = codeBox(); headerView.rows = 6;
  const payloadView = codeBox(); payloadView.rows = 9;
  const infoLine = el('div', { class: 'tl-note' });
  const verifyMsg = el('div', { class: 'tl-status', hidden: 'hidden' });

  let sampleLoaded = false;
  async function loadSample() {
    tokenInput.area.value = await signJwt({ alg: 'HS256', typ: 'JWT' }, { iss: 'echonote.local', sub: 'echo-001', name: 'Echo', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 }, 'secret');
    sampleLoaded = true;
    decode();
  }
  async function decode() {
    status.clear(); verifyMsg.hidden = true;
    if (!tokenInput.area.value.trim()) { headerView.value = ''; payloadView.value = ''; infoLine.textContent = ''; return; }
    try {
      const d = decodeJwt(tokenInput.area.value);
      headerView.value = JSON.stringify(d.header, null, 2);
      payloadView.value = JSON.stringify(d.payload, null, 2);
      const claims = Object.keys(d.payload).map((k) => {
        const explanations: Record<string, string> = { iss: '签发方 Issuer', sub: '主题 Subject', aud: '受众 Audience', exp: '过期时间 Expiration', nbf: '生效时间 Not Before', iat: '签发时间 Issued At', jti: 'JWT ID' };
        return `${k}: ${explanations[k] || ''}`;
      }).join('  ·  ');
      infoLine.textContent = (d.expStatus ? `[exp] ${d.expStatus.text}   ` : '') + claims;
    } catch (e) {
      status.set(e instanceof Error ? e.message : String(e), 'error');
      headerView.value = ''; payloadView.value = ''; infoLine.textContent = '';
    }
  }
  tokenInput.area.addEventListener('input', decode);

  async function verify() {
    const r = await verifyJwt(tokenInput.area.value, secretInput.input.value);
    verifyMsg.hidden = false;
    verifyMsg.className = 'tl-status ' + (r.verified ? 'tl-status-ok' : 'tl-status-error');
    verifyMsg.textContent = r.message;
  }

  // JWT Generator tab
  const algSel = fieldSelect('签名算法', 'Algorithm', [
    { value: 'HS256', zh: 'HS256 (HMAC SHA-256)' }, { value: 'HS384', zh: 'HS384 (HMAC SHA-384)' },
    { value: 'HS512', zh: 'HS512 (HMAC SHA-512)' }, { value: 'none', zh: 'none（不签名）' },
  ], 'HS256');
  const genSecret = fieldText('签名密钥', 'Secret', 'your-secret-key', '', '', 'password');
  const genPayload = fieldArea('Payload JSON', 'Payload JSON', JSON.stringify({ iss: 'echonote.local', sub: 'user-001', name: 'Echo', exp: Math.floor(Date.now() / 1000) + 3600, iat: Math.floor(Date.now() / 1000) }, null, 2), '', 8);
  const genOut = codeBox(); genOut.rows = 5;
  const genStatus = statusLine();
  async function genJwt() {
    genStatus.clear();
    try {
      const payloadObj = JSON.parse(genPayload.area.value) as Record<string, unknown>;
      genOut.value = await signJwt({ alg: algSel.select.value, typ: 'JWT' }, payloadObj, genSecret.input.value);
      genStatus.set(getLang() === 'en' ? 'JWT generated locally ✓' : '已在本地生成 JWT ✓', 'ok');
    } catch (e) { genStatus.set('生成失败：' + (e instanceof Error ? e.message : String(e)), 'error'); }
  }
  const tabDecodeBtn = btn('JWT 解码与验签', 'Decode & Verify', () => switchTab('decode'), true);
  const tabGenBtn = btn('JWT 生成器', 'JWT Generator', () => switchTab('gen'));
  const decodePane = el('div', { class: 'tl-workbench' });
  const genPane = el('div', { class: 'tl-workbench' });
  function switchTab(t: 'decode' | 'gen') {
    decodePane.style.display = t === 'decode' ? '' : 'none';
    genPane.style.display = t === 'gen' ? '' : 'none';
    tabDecodeBtn.classList.toggle('active', t === 'decode');
    tabGenBtn.classList.toggle('active', t === 'gen');
  }

  app(decodePane, 
    toolbar(
      btn('解码 JWT', 'Decode JWT', decode, true),
      btn('验证签名', 'Verify Signature', verify),
      btn('示例', 'Sample', () => { secretInput.input.value = 'secret'; loadSample(); }),
      btn('清空', 'Clear', () => { tokenInput.area.value = ''; headerView.value = ''; payloadView.value = ''; infoLine.textContent = ''; status.clear(); verifyMsg.hidden = true; }),
    ),
    status.wrap, verifyMsg, tokenInput.wrap, secretInput.wrap,
    grid2Local(
      el('div', { class: 'tl-field' }, tNode('Header（头部）', 'Header', 'span', 'tl-label'), headerView),
      el('div', { class: 'tl-field' }, tNode('Payload（载荷）', 'Payload', 'span', 'tl-label'), payloadView),
    ),
    infoLine,
    el('div', { class: 'tl-grid-2' },
      el('div', {}, toolbar(copyBtn('复制 Header', 'Copy Header', () => headerView.value))),
      el('div', {}, toolbar(copyBtn('复制 Payload', 'Copy Payload', () => payloadView.value))),
    ),
    el('p', { class: 'tl-note' }, tNode('安全说明：解码不等于验签。任何人都能解析 JWT Payload，切勿在 Payload 中存放未加密的敏感密码；本页解码与 HMAC 验签 100% 在本地浏览器执行。', 'Security note: decoding is not verification. Anyone can read JWT payloads — never put plaintext secrets inside. Decoding and HMAC verification here happen 100% locally.')),
  );
  app(genPane, algSel.wrap, genSecret.wrap, genPayload.wrap, toolbar(btn('生成 JWT', 'Generate JWT', genJwt, true), copyBtn('复制 Token', 'Copy Token', () => genOut.value), btn('载入解码页签', 'Open in Decoder', () => { tokenInput.area.value = genOut.value; secretInput.input.value = genSecret.input.value; decode(); switchTab('decode'); })), genStatus.wrap, genOut);

  app(root, section('JWT 工具箱', 'JWT Toolbox', toolbar(tabDecodeBtn, tabGenBtn)), decodePane, genPane);
  switchTab('decode');
  loadSample();
}

function grid2Local(...nodes: Node[]) { return el('div', { class: 'tl-grid-2' }, ...nodes); }

export function mountUuidGenerator(root: HTMLElement) {
  const versionSel = fieldSelect('UUID 版本', 'UUID Version', [
    { value: 'v4', zh: 'UUID v4（随机，最常用）', en: 'UUID v4 (random, recommended)' },
    { value: 'v1', zh: 'UUID v1（时间戳 + 随机节点）', en: 'UUID v1 (timestamp-based)' },
    { value: 'v5', zh: 'UUID v5（SHA-1 名称哈希）', en: 'UUID v5 (name-based SHA-1)' },
    { value: 'nil', zh: 'Nil UUID（全零）', en: 'Nil UUID (all zeros)' },
  ], 'v4');
  const countField = fieldText('生成数量（1–500）', 'Count (1–500)', '5', '', '', 'number');
  countField.input.min = '1'; countField.input.max = '500';
  const nsField = fieldText('v5 命名空间 UUID', 'v5 Namespace UUID', '6ba7b810-9dad-11d1-80b4-00c04fd430c8', '', '');
  const nameField = fieldText('v5 名称字符串', 'v5 Name String', 'note.echohaoran.top', '', '');
  const upperCheck = fieldCheck('字母大写', 'Uppercase', false);
  const hyphenCheck = fieldCheck('包含连字符 -', 'Include hyphens', true);
  nsField.wrap.style.display = nameField.wrap.style.display = 'none';
  versionSel.select.addEventListener('change', () => {
    const isV5 = versionSel.select.value === 'v5';
    nsField.wrap.style.display = nameField.wrap.style.display = isV5 ? '' : 'none';
  });

  const out = codeBox(); out.rows = 12;
  function generate() {
    const count = Math.min(500, Math.max(1, Number(countField.input.value) || 1));
    const ver = versionSel.select.value;
    const arr: string[] = [];
    for (let i = 0; i < count; i++) {
      let u = ver === 'v1' ? uuidV1() : ver === 'v5' ? uuidV5(nameField.input.value, nsField.input.value) : ver === 'nil' ? '00000000-0000-0000-0000-000000000000' : uuidV4();
      if (!hyphenCheck.input.checked) u = u.replace(/-/g, '');
      if (upperCheck.input.checked) u = u.toUpperCase();
      arr.push(u);
    }
    out.value = arr.join('\n');
  }
  upperCheck.input.addEventListener('change', generate);
  hyphenCheck.input.addEventListener('change', generate);
  nsField.input.addEventListener('input', () => { if (versionSel.select.value === 'v5') generate(); });
  nameField.input.addEventListener('input', () => { if (versionSel.select.value === 'v5') generate(); });

  const validateInput = fieldText('UUID 校验', 'Validate UUID', '', '粘贴一个 UUID 检查格式与版本', '', 'text');
  validateInput.input.placeholder = '例如：123e4567-e89b-12d3-a456-426614174000';
  const validateResult = el('div', { class: 'tl-status tl-status-info' }, '');
  validateInput.input.addEventListener('input', () => {
    const v = validateInput.input.value;
    validateResult.textContent = !v.trim() ? '' : validateUuid(v) ? `有效 UUID ✓ 版本：${uuidVersion(v)}` : '无效 UUID 格式 ✗（应为 8-4-4-4-12 十六进制格式）';
    validateResult.className = 'tl-status ' + (!v.trim() ? 'tl-status-info' : validateUuid(v) ? 'tl-status-ok' : 'tl-status-error');
  });

  app(root, 
    section('UUID 批量生成与校验', 'UUID Generator & Validator',
      el('div', { class: 'tl-grid-2' }, versionSel.wrap, countField.wrap),
      nsField.wrap, nameField.wrap,
      el('div', { class: 'tl-chip-row' }, upperCheck.wrap, hyphenCheck.wrap),
      toolbar(
        btn('生成 UUID', 'Generate', generate, true),
        copyBtn('复制全部', 'Copy All', () => out.value),
        btn('下载 .txt', 'Download .txt', () => downloadText(out.value, 'uuids.txt')),
        btn('示例批量 10 个', 'Batch 10', () => { countField.input.value = '10'; versionSel.select.value = 'v4'; generate(); }),
        btn('清空', 'Clear', () => { out.value = ''; }),
      ),
      out,
      tNode('UUID 格式与版本校验', 'UUID Validation', 'h3', 'tl-panel-title'),
      validateInput.wrap, validateResult,
    ),
  );
  generate();
}

export function mountHashGenerator(root: HTMLElement) {
  const algSel = fieldSelect('哈希算法', 'Hash Algorithm', HASH_ALGORITHMS.map((a) => ({ value: a.value, zh: a.label, en: a.label })), 'sha256');
  const keyField = fieldText('密钥 Key / 密码（HMAC / PBKDF2 使用）', 'Secret Key / Password (for HMAC/PBKDF2)', '', 'HMAC 或 PBKDF2 算法需要填写', '', 'password');
  const saltField = fieldText('盐 Salt（PBKDF2）', 'Salt (PBKDF2)', 'echonote-salt', '', '');
  const iterField = fieldText('迭代次数（PBKDF2）', 'Iterations (PBKDF2)', '100000', '', '', 'number');
  const upper = fieldCheck('大写输出', 'Uppercase hex', false);
  const input = fieldArea('输入文本', 'Input Text', 'Hello EchoNote — 哈希计算只在本地浏览器执行。', '输入要计算哈希的文本…', 6);
  const status = statusLine();
  const out = codeBox(); out.rows = 4;

  function updateVis() {
    const alg = algSel.select.value as HashAlg;
    const info = HASH_ALGORITHMS.find((a) => a.value === alg)!;
    keyField.wrap.style.display = info.needsKey ? '' : 'none';
    saltField.wrap.style.display = alg === 'pbkdf2' ? '' : 'none';
    iterField.wrap.style.display = alg === 'pbkdf2' ? '' : 'none';
    descEl.textContent = getLang() === 'en' ? info.descEn : info.descZh;
  }
  const descEl = el('p', { class: 'tl-note' });

  function run() {
    status.clear();
    if (!input.area.value) { out.value = ''; return; }
    try {
      let hex = computeHash(algSel.select.value as HashAlg, input.area.value, keyField.input.value, saltField.input.value, Number(iterField.input.value));
      if (upper.input.checked) hex = hex.toUpperCase();
      out.value = hex;
      status.set(`${HASH_ALGORITHMS.find((a) => a.value === algSel.select.value)?.label} ✓（${hex.length / 2} bytes）`, 'ok');
    } catch (e) { status.set(String(e), 'error'); }
  }
  [input.area, keyField.input, saltField.input, iterField.input].forEach((n) => n.addEventListener('input', run));
  algSel.select.addEventListener('change', () => { updateVis(); run(); });
  upper.input.addEventListener('change', run);

  // All algorithms batch table
  const allTbl = el('div', { class: 'tl-table-wrap' });
  function runAll() {
    if (!input.area.value) { allTbl.replaceChildren(); return; }
    const list = computeAllBasicHashes(input.area.value);
    const tbl = el('table', { class: 'tl-table' });
    tbl.innerHTML = '<thead><tr><th>Algorithm</th><th>Digest</th><th></th></tr></thead>';
    for (const item of list) {
      tbl.appendChild(el('tr', {}, el('td', {}, item.label), el('td', { style: 'font-size:11px' }, item.hex), el('td', {}, copyBtn('复制', 'Copy', () => item.hex))));
    }
    allTbl.replaceChildren(tbl);
  }
  input.area.addEventListener('input', runAll);
  runAll();

  // File hash
  const fileIn = el('input', { type: 'file', hidden: 'hidden' });
  const fileOut = el('div', { class: 'tl-table-wrap' });
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files?.[0];
    if (!f) return;
    try {
      const digests = await digestFileBuffer(await f.arrayBuffer());
      const tbl = el('table', { class: 'tl-table' });
      tbl.appendChild(el('tr', {}, el('td', {}, getLang() === 'en' ? `File: ${f.name} (${f.size} bytes)` : `文件：${f.name}（${f.size} 字节）`), el('td', {}, ''), el('td', {})));
      for (const d of digests) tbl.appendChild(el('tr', {}, el('td', {}, d.alg), el('td', {}, d.hex), el('td', {}, copyBtn('复制', 'Copy', () => d.hex))));
      fileOut.replaceChildren(tbl);
    } catch (e) { status.set('文件哈希失败：' + String(e), 'error'); }
  });

  // Crypto / Encoding tab (Hex + AES)
  const encArea = fieldArea('编解码 / AES 输入文本', 'Text for Hex / AES', '机密消息：EchoNote 本地 AES 测试', '', 5);
  const aesKeyField = fieldText('AES 密钥（16 / 24 / 32 个 ASCII 字符）', 'AES Key (16 / 24 / 32 ASCII chars)', '1234567890abcdef', '', '', 'password');
  const encOut = codeBox(); encOut.rows = 5;
  const encStatus = statusLine();
  async function runAes(action: 'enc' | 'dec') {
    try {
      encStatus.clear();
      if (action === 'enc') encOut.value = await aesEncrypt(encArea.area.value, aesKeyField.input.value);
      else encOut.value = await aesDecrypt(encArea.area.value, aesKeyField.input.value);
      encStatus.set(action === 'enc' ? 'AES 加密完成（IV 前置 + Base64 编码）✓' : 'AES 解密完成 ✓', 'ok');
    } catch (e) { encStatus.set(e instanceof Error ? e.message : String(e), 'error'); }
  }

  app(root, 
    section('哈希生成器（Web Crypto / 纯本地）', 'Hash Generator',
      el('div', { class: 'tl-grid-2' }, algSel.wrap, keyField.wrap), saltField.wrap, iterField.wrap, descEl, upper.wrap,
      toolbar(
        btn('生成 Hash', 'Generate Hash', run, true),
        btn('HMAC-SHA256', 'HMAC-SHA256', () => { algSel.select.value = 'hmac-sha256'; updateVis(); run(); }),
        btn('PBKDF2', 'PBKDF2', () => { algSel.select.value = 'pbkdf2'; updateVis(); run(); }),
        copyBtn('复制摘要', 'Copy Hash', () => out.value),
        btn('清空', 'Clear', () => { input.area.value = ''; out.value = ''; allTbl.replaceChildren(); }),
      ),
      status.wrap, input.wrap, out,
      tNode('所有常用算法一键对比', 'All Common Algorithms', 'h3', 'tl-panel-title'),
      allTbl,
    ),
    section('文件完整性校验（本地读取文件，不上传）', 'File Checksum (Local Only)',
      toolbar(btn('选择文件计算哈希', 'Choose File', () => fileIn.click(), true)), fileIn, fileOut,
    ),
    section('Hex 与 AES 加解密（附属于哈希工具，与目标站一致）', 'Hex & AES Crypto Utilities',
      toolbar(
        btn('转 Hex', 'To Hex', () => { encOut.value = stringToHex(encArea.area.value, ' '); }),
        btn('解 Hex', 'From Hex', () => { try { encOut.value = hexToString(encArea.area.value); } catch (e) { encStatus.set(String(e), 'error'); } }),
        btn('AES 加密', 'AES Encrypt', () => runAes('enc'), true),
        btn('AES 解密', 'AES Decrypt', () => runAes('dec'), true),
        btn('生成 32 字节随机密钥', 'Random 32B Key', () => { const b = crypto.getRandomValues(new Uint8Array(32)); aesKeyField.input.value = Array.from(b, (x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 32]).join('').slice(0, 32); }),
        copyBtn('复制结果', 'Copy', () => encOut.value),
      ),
      aesKeyField.wrap, encStatus.wrap, encArea.wrap, encOut,
      el('p', { class: 'tl-note' }, tNode('说明：AES 使用浏览器原生 Web Crypto AES-CBC（PKCS7 填充），随机 16 字节 IV 与密文拼接后 Base64 输出。注意：原站使用 CryptoJS 的 OpenSSL 口令派生格式，密文不跨工具互通。', 'Note: Uses native Web Crypto AES-CBC with a random IV prepended to the ciphertext (Base64). Format differs from CryptoJS passphrase mode.')),
    ),
  );
  updateVis();
  run();
}
