export type JsonParseResult =
  | { ok: true; data: unknown }
  | { ok: false; error: string; line?: number; column?: number; position?: number };

export function parseJsonDetailed(text: string): JsonParseResult {
  if (!text.trim()) return { ok: false, error: 'JSON 内容为空' };
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    const posMatch = raw.match(/position\s+(\d+)/i);
    const lc = raw.match(/line\s+(\d+)\s+column\s+(\d+)/i);
    let position: number;
    let line: number;
    let column: number;
    if (posMatch) {
      position = Number(posMatch[1]);
      const lines = text.slice(0, position).split('\n');
      line = lines.length;
      column = lines[lines.length - 1].length + 1;
    } else if (lc) {
      line = Number(lc[1]); column = Number(lc[2]);
      const lines = text.split('\n');
      position = lines.slice(0, line - 1).reduce((acc, l) => acc + l.length + 1, 0) + (column - 1);
    } else {
      const loc = findJsonErrorPosition(text);
      position = loc.position; line = loc.line; column = loc.column;
      return { ok: false, error: `JSON 语法错误（第 ${line} 行，第 ${column} 列）：${loc.hint}`, line, column, position };
    }
    return { ok: false, error: `JSON 语法错误（第 ${line} 行，第 ${column} 列）：${raw}`, line, column, position };
  }
}

/** Locate the exact position of a JSON syntax error with a lightweight recursive-descent scanner. */
export function findJsonErrorPosition(text: string): { position: number; line: number; column: number; hint: string } {
  let i = 0;
  const ws = () => { while (i < text.length && /\s/.test(text[i])) i++; };
  const fail = (hint: string): never => { throw { pos: i, hint }; };
  const parseString = () => {
    i++; // skip "
    while (i < text.length) {
      const c = text[i];
      if (c === '"') { i++; return; }
      if (c.charCodeAt(0) < 0x20) fail('字符串中不能包含未转义的控制字符/换行');
      if (c === '\\') {
        i++;
        if (i >= text.length) fail('字符串转义序列未闭合');
        const esc = text[i];
        if (esc === 'u') {
          const hex = text.slice(i + 1, i + 5);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail('\\u 后必须跟 4 位十六进制数');
          i += 4;
        } else if (!'"\\/bfnrt'.includes(esc)) {
          fail(`无效的转义字符 \\${esc}`);
        }
      }
      i++;
    }
    fail('字符串缺少闭合双引号');
  };
  const value = (depth: number): void => {
    if (depth > 2000) fail('JSON 嵌套层级过深');
    ws();
    if (i >= text.length) fail('意外到达内容末尾，JSON 结构不完整');
    const c = text[i];
    if (c === '"') { parseString(); return; }
    if (c === '{') {
      i++; ws();
      if (text[i] === '}') { i++; return; }
      while (true) {
        ws();
        if (text[i] !== '"') fail('对象键名必须用双引号包裹（或缺少逗号分隔）');
        parseString(); ws();
        if (text[i] !== ':') fail('键名后缺少冒号 :');
        i++; value(depth + 1); ws();
        if (text[i] === ',') { i++; continue; }
        if (text[i] === '}') { i++; return; }
        fail('对象成员后应为逗号 , 或右大括号 }（注意是否有多余尾逗号）');
      }
    }
    if (c === '[') {
      i++; ws();
      if (text[i] === ']') { i++; return; }
      while (true) {
        value(depth + 1); ws();
        if (text[i] === ',') { i++; continue; }
        if (text[i] === ']') { i++; return; }
        fail('数组元素后应为逗号 , 或右中括号 ]（注意是否有多余尾逗号）');
      }
    }
    if (text.startsWith('true', i)) { i += 4; return; }
    if (text.startsWith('false', i)) { i += 5; return; }
    if (text.startsWith('null', i)) { i += 4; return; }
    const numMatch = text.slice(i).match(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/);
    if (numMatch) { i += numMatch[0].length; return; }
    fail(`无法识别的 token 起始字符「${c}」（注意 JSON 不支持单引号或注释）`);
  };
  try {
    value(0); ws();
    if (i < text.length) fail('根值结束后存在多余字符');
    return { position: 0, line: 1, column: 1, hint: '' };
  } catch (e) {
    const pos = typeof (e as { pos?: number })?.pos === 'number' ? (e as { pos: number }).pos : i;
    const hint = (e as { hint?: string })?.hint || '格式不合法';
    const before = text.slice(0, pos);
    const lines = before.split('\n');
    return { position: pos, line: lines.length, column: lines[lines.length - 1].length + 1, hint };
  }
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const k of Object.keys(obj).sort((a, b) => a.localeCompare(b, 'en'))) {
      sorted[k] = sortKeysDeep(obj[k]);
    }
    return sorted;
  }
  return value;
}

export interface JsonFormatOptions {
  indent?: number | 'tab';
  sortKeys?: boolean;
}

export interface JsonResult {
  ok: boolean;
  error?: string;
  data?: unknown;
  output?: string;
  stats?: JsonStats;
}

export function formatJson(text: string, opts: JsonFormatOptions = {}): JsonResult {
  const p = parseJsonDetailed(text);
  if (!p.ok) return p;
  const data = opts.sortKeys ? sortKeysDeep(p.data) : p.data;
  const indent: string | number = opts.indent === 'tab' ? '\t' : (Number(opts.indent ?? 2) || 2);
  const output = JSON.stringify(data, null, indent);
  return { ok: true, data: p.data, output, stats: jsonStats(data) };
}

export function minifyJson(text: string): JsonResult {
  const p = parseJsonDetailed(text);
  if (!p.ok) return p;
  return { ok: true, data: p.data, output: JSON.stringify(p.data) };
}

export interface JsonStats {
  keys: number;
  arrays: number;
  strings: number;
  numbers: number;
  booleans: number;
  nulls: number;
  maxDepth: number;
}

export function jsonStats(data: unknown): JsonStats {
  const s: JsonStats = { keys: 0, arrays: 0, strings: 0, numbers: 0, booleans: 0, nulls: 0, maxDepth: 0 };
  function walk(v: unknown, depth: number) {
    if (depth > s.maxDepth) s.maxDepth = depth;
    if (Array.isArray(v)) {
      s.arrays++;
      for (const item of v) walk(item, depth + 1);
    } else if (v && typeof v === 'object') {
      for (const val of Object.values(v as Record<string, unknown>)) {
        s.keys++;
        walk(val, depth + 1);
      }
    } else if (typeof v === 'string') s.strings++;
    else if (typeof v === 'number') s.numbers++;
    else if (typeof v === 'boolean') s.booleans++;
    else if (v === null) s.nulls++;
  }
  walk(data, 1);
  return s;
}

export function escapeJsonString(text: string, wrapQuotes = true): string {
  const escaped = JSON.stringify(text);
  return wrapQuotes ? escaped : escaped.slice(1, -1);
}

export function unescapeJsonString(input: string): string {
  const s = input.trim();
  try {
    if (s.startsWith('"') && s.endsWith('"')) {
      return JSON.parse(s) as string;
    }
  } catch { /* fall through to manual unescape */ }
  return input
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t')
    .replace(/\\b/g, '\b').replace(/\\f/g, '\f')
    .replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\\\/g, '\\');
}

function tsTypeFor(value: unknown, indentLevel: number, indent: string): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) {
    if (!value.length) return 'unknown[]';
    const types = Array.from(new Set(value.map((v) => tsTypeFor(v, indentLevel, indent))));
    const inner = types.length === 1 ? types[0] : `(${types.join(' | ')})`;
    return inner.includes('\n') ? `Array<${types.join(' | ')}>` : `${inner}[]`;
  }
  switch (typeof value) {
    case 'string': return 'string';
    case 'number': return 'number';
    case 'boolean': return 'boolean';
    case 'object': {
      const obj = value as Record<string, unknown>;
      const entries = Object.entries(obj);
      if (!entries.length) return 'Record<string, unknown>';
      const pad = indent.repeat(indentLevel + 1);
      const closePad = indent.repeat(indentLevel);
      const lines = entries.map(([k, v]) => {
        const key = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
        return `${pad}${key}: ${tsTypeFor(v, indentLevel + 1, indent)};`;
      });
      return `{\n${lines.join('\n')}\n${closePad}}`;
    }
    default: return 'unknown';
  }
}

export function jsonToTypeScript(text: string, rootName = 'RootObject'): JsonResult {
  const p = parseJsonDetailed(text);
  if (!p.ok) return p;
  const safeName = /^[A-Za-z_$][\w$]*$/.test(rootName) ? rootName : 'RootObject';
  if (Array.isArray(p.data)) {
    const types = Array.from(new Set(p.data.map((d) => tsTypeFor(d, 0, '  '))));
    const body = types.length === 1 ? types[0] : `(${types.join(' | ')})`;
    const out = body.startsWith('{\n')
      ? `export type ${safeName}Item = ${body};\nexport type ${safeName} = ${safeName}Item[];\n`
      : `export type ${safeName} = ${body}[];\n`;
    return { ok: true, data: p.data, output: out };
  }
  return { ok: true, data: p.data, output: `export interface ${safeName} ${tsTypeFor(p.data, 0, '  ')}\n` };
}
