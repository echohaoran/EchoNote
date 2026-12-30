/**
 * Safe arithmetic / scientific expression evaluator.
 * Recursive descent parser — NEVER uses eval() or new Function().
 */
type TokenType = 'num' | 'id' | 'op' | 'lparen' | 'rparen' | 'comma' | 'eof';
interface Token { type: TokenType; value: string; pos: number }

export interface EvalOptions {
  angleMode?: 'deg' | 'rad';
  constants?: Record<string, number>;
}

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const norm = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi');
  while (i < norm.length) {
    const ch = norm[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '(') { tokens.push({ type: 'lparen', value: ch, pos: i }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'rparen', value: ch, pos: i }); i++; continue; }
    if (ch === ',') { tokens.push({ type: 'comma', value: ch, pos: i }); i++; continue; }
    if ('+-*/%^!'.includes(ch)) { tokens.push({ type: 'op', value: ch, pos: i }); i++; continue; }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(norm[i + 1] || ''))) {
      const start = i;
      let dots = 0;
      while (i < norm.length && /[0-9.]/.test(norm[i])) {
        if (norm[i] === '.') dots++;
        if (dots > 1) throw new Error(`第 ${i + 1} 个字符处小数点重复`);
        i++;
      }
      if (i < norm.length && (norm[i] === 'e' || norm[i] === 'E')) {
        let j = i + 1;
        if (norm[j] === '+' || norm[j] === '-') j++;
        if (j < norm.length && /[0-9]/.test(norm[j])) {
          i = j;
          while (i < norm.length && /[0-9]/.test(norm[i])) i++;
        }
      }
      const raw = norm.slice(start, i);
      if (raw === '.') throw new Error(`第 ${start + 1} 个字符处数字格式不正确`);
      tokens.push({ type: 'num', value: raw, pos: start });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      while (i < norm.length && /[a-zA-Z_0-9]/.test(norm[i])) i++;
      tokens.push({ type: 'id', value: norm.slice(start, i).toLowerCase(), pos: start });
      continue;
    }
    throw new Error(`无法识别的字符「${ch}」（位置 ${i + 1}）`);
  }
  tokens.push({ type: 'eof', value: '', pos: norm.length });
  return tokens;
}

function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n)) throw new Error('阶乘只能作用于非负整数');
  if (n > 170) throw new Error('阶乘结果超出数值上限（最大 170!）');
  let r = 1;
  for (let k = 2; k <= n; k++) r *= k;
  return r;
}

export function evaluateExpression(expr: string, opts: EvalOptions = {}): number {
  if (!expr || !expr.trim()) throw new Error('表达式为空');
  if (expr.length > 2000) throw new Error('表达式过长（最多 2000 字符）');
  const tokens = tokenize(expr);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpr(): number {
    let left = parseTerm();
    while (peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseUnary();
    while (true) {
      const t = peek();
      if (t.type === 'op' && (t.value === '*' || t.value === '/' || t.value === '%')) {
        consume();
        const right = parseUnary();
        if (t.value === '*') left *= right;
        else if (t.value === '/') {
          if (right === 0) throw new Error('除数不能为 0');
          left /= right;
        } else {
          if (right === 0) throw new Error('取余除数不能为 0');
          left %= right;
        }
      } else if (t.type === 'num' || t.type === 'id' || t.type === 'lparen') {
        // Implicit multiplication: 2pi, 3(4+5), 2sin(30)
        left *= parseUnary();
      } else break;
    }
    return left;
  }

  function parseUnary(): number {
    const t = peek();
    if (t.type === 'op' && t.value === '-') { consume(); return -parseUnary(); }
    if (t.type === 'op' && t.value === '+') { consume(); return parseUnary(); }
    return parsePower();
  }

  function parsePower(): number {
    const base = parsePostfix();
    if (peek().type === 'op' && peek().value === '^') {
      consume();
      const exp = parseUnary(); // right-associative via unary/power
      return Math.pow(base, exp);
    }
    return base;
  }

  function parsePostfix(): number {
    let val = parsePrimary();
    while (peek().type === 'op' && peek().value === '!') {
      consume();
      val = factorial(val);
    }
    return val;
  }

  function applyFn(fn: string, args: number[]): number {
    const rad = opts.angleMode !== 'rad';
    const toRad = (v: number) => (rad ? (v * Math.PI) / 180 : v);
    const toDeg = (v: number) => (rad ? (v * 180) / Math.PI : v);
    const one = (f: (x: number) => number) => {
      if (args.length !== 1) throw new Error(`函数 ${fn} 需要 1 个参数`);
      return f(args[0]);
    };
    switch (fn) {
      case 'sin': return one((x) => cleanFloat(Math.sin(toRad(x))));
      case 'cos': return one((x) => cleanFloat(Math.cos(toRad(x))));
      case 'tan': return one((x) => cleanFloat(Math.tan(toRad(x))));
      case 'asin': return one((x) => toDeg(Math.asin(x)));
      case 'acos': return one((x) => toDeg(Math.acos(x)));
      case 'atan': return one((x) => toDeg(Math.atan(x)));
      case 'sqrt': return one((x) => { if (x < 0) throw new Error('负数不能开平方（实数域）'); return Math.sqrt(x); });
      case 'cbrt': return one(Math.cbrt);
      case 'ln': return one((x) => { if (x <= 0) throw new Error('ln 的参数必须大于 0'); return Math.log(x); });
      case 'log': case 'log10': return one((x) => { if (x <= 0) throw new Error('对数真数必须大于 0'); return Math.log10(x); });
      case 'log2': return one((x) => { if (x <= 0) throw new Error('对数真数必须大于 0'); return Math.log2(x); });
      case 'exp': return one(Math.exp);
      case 'abs': return one(Math.abs);
      case 'floor': return one(Math.floor);
      case 'ceil': return one(Math.ceil);
      case 'round': return one(Math.round);
      case 'fact': return one(factorial);
      case 'pow': if (args.length !== 2) throw new Error('pow 需要 2 个参数'); return Math.pow(args[0], args[1]);
      case 'max': if (!args.length) throw new Error('max 至少 1 个参数'); return Math.max(...args);
      case 'min': if (!args.length) throw new Error('min 至少 1 个参数'); return Math.min(...args);
      default: throw new Error(`未知函数：${fn}`);
    }
  }

  function parsePrimary(): number {
    const t = consume();
    if (t.type === 'num') {
      const n = Number(t.value);
      if (!Number.isFinite(n)) throw new Error(`无效数值：${t.value}`);
      return n;
    }
    if (t.type === 'lparen') {
      const v = parseExpr();
      if (peek().type !== 'rparen') throw new Error(`位置 ${t.pos + 1} 的左括号缺少右括号`);
      consume();
      return v;
    }
    if (t.type === 'id') {
      if (peek().type === 'lparen') {
        consume();
        const args: number[] = [];
        if (peek().type !== 'rparen') {
          args.push(parseExpr());
          while (peek().type === 'comma') { consume(); args.push(parseExpr()); }
        }
        if (peek().type !== 'rparen') throw new Error(`函数 ${t.value} 参数列表缺少右括号`);
        consume();
        return applyFn(t.value, args);
      }
      const consts: Record<string, number> = { pi: Math.PI, e: Math.E, tau: Math.PI * 2, ...opts.constants };
      if (t.value in consts) return consts[t.value];
      throw new Error(`未定义的标识符：${t.value}`);
    }
    if (t.type === 'eof') throw new Error('表达式不完整，末尾缺少操作数');
    throw new Error(`位置 ${t.pos + 1} 附近的符号「${t.value}」不符合语法`);
  }

  const result = parseExpr();
  if (peek().type !== 'eof') throw new Error(`表达式末尾有多余内容「${peek().value}」`);
  if (Number.isNaN(result)) throw new Error('计算结果不是有效数值（NaN）');
  if (!Number.isFinite(result)) throw new Error('计算结果溢出为无穷大');
  return result;
}

function cleanFloat(v: number): number {
  const r = Number(v.toPrecision(12));
  return Math.abs(r) < 1e-12 ? 0 : r;
}

export function formatCalcNumber(n: number): string {
  if (Object.is(n, -0)) return '0';
  if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n);
  const rounded = Number(n.toPrecision(12));
  return String(rounded);
}

export type CalcOp = '+' | '-' | '*' | '/';

/** Stateful standard/scientific calculator model (digits, ±, %, memory, chained operations). */
export class CalculatorModel {
  display = '0';
  previous: number | null = null;
  operator: CalcOp | null = null;
  waitingForOperand = false;
  lastOperator: CalcOp | null = null;
  lastOperand: number | null = null;
  memory = 0;
  expression = '';

  private currentValue(): number {
    const v = Number(this.display);
    return Number.isFinite(v) ? v : 0;
  }

  inputDigit(d: string) {
    if (this.display === '错误') this.allClear();
    if (this.waitingForOperand) {
      this.display = d;
      this.waitingForOperand = false;
    } else {
      if (this.display.replace('-', '').replace('.', '').length >= 15) return;
      this.display = this.display === '0' ? d : this.display + d;
    }
  }

  inputDot() {
    if (this.display === '错误') this.allClear();
    if (this.waitingForOperand) { this.display = '0.'; this.waitingForOperand = false; return; }
    if (!this.display.includes('.')) this.display += '.';
  }

  inputSciDigit(text: string) {
    if (this.display === '错误') this.allClear();
    if (this.waitingForOperand || this.display === '0') { this.display = text; this.waitingForOperand = false; }
    else this.display += text;
  }

  negate() {
    if (this.display === '错误') return;
    this.display = this.display.startsWith('-') ? this.display.slice(1) : '-' + this.display;
  }

  percent() {
    const v = this.currentValue();
    this.display = formatCalcNumber(this.previous !== null ? (this.previous * v) / 100 : v / 100);
    this.waitingForOperand = false;
  }

  backspace() {
    if (this.waitingForOperand || this.display === '错误') return;
    this.display = this.display.length <= 1 || (this.display.length === 2 && this.display.startsWith('-')) ? '0' : this.display.slice(0, -1);
  }

  clearEntry() {
    this.display = '0';
    this.waitingForOperand = false;
  }

  allClear() {
    this.display = '0';
    this.previous = null;
    this.operator = null;
    this.lastOperator = null;
    this.lastOperand = null;
    this.waitingForOperand = false;
    this.expression = '';
  }

  memoryAction(cmd: 'MC' | 'MR' | 'M+' | 'M-' | 'MS') {
    switch (cmd) {
      case 'MC': this.memory = 0; break;
      case 'MR': this.display = formatCalcNumber(this.memory); this.waitingForOperand = false; break;
      case 'M+': this.memory += this.currentValue(); break;
      case 'M-': this.memory -= this.currentValue(); break;
      case 'MS': this.memory = this.currentValue(); break;
    }
  }

  private static compute(a: number, b: number, op: CalcOp): number {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': if (b === 0) throw new Error('不能除以 0'); return a / b;
    }
  }

  setOperator(op: CalcOp) {
    try {
      const inputValue = this.currentValue();
      if (this.operator && this.previous !== null && !this.waitingForOperand) {
        const r = CalculatorModel.compute(this.previous, inputValue, this.operator);
        this.display = formatCalcNumber(r);
        this.previous = r;
      } else if (this.previous === null || !this.waitingForOperand) {
        this.previous = inputValue;
      }
      this.operator = op;
      this.expression = `${formatCalcNumber(this.previous)} ${op === '*' ? '×' : op === '/' ? '÷' : op}`;
      this.waitingForOperand = true;
    } catch (e) {
      this.display = '错误';
      throw e;
    }
  }

  equals(): number {
    try {
      const inputValue = this.currentValue();
      if (this.operator && this.previous !== null) {
        const a = this.previous, b = inputValue;
        const r = CalculatorModel.compute(a, b, this.operator);
        this.expression = `${formatCalcNumber(a)} ${this.operator === '*' ? '×' : this.operator === '/' ? '÷' : this.operator} ${formatCalcNumber(b)} =`;
        this.lastOperator = this.operator;
        this.lastOperand = b;
        this.display = formatCalcNumber(r);
        this.previous = null;
        this.operator = null;
        this.waitingForOperand = true;
        return r;
      } else if (this.lastOperator !== null && this.lastOperand !== null) {
        const r = CalculatorModel.compute(inputValue, this.lastOperand, this.lastOperator);
        this.display = formatCalcNumber(r);
        this.waitingForOperand = true;
        return r;
      }
      return inputValue;
    } catch (e) {
      this.display = '错误';
      throw e;
    }
  }

  sciUnary(fn: string): { result: number; label: string } {
    const v = this.currentValue();
    let r: number;
    let label = '';
    switch (fn) {
      case 'sin': r = cleanFloat(Math.sin((v * Math.PI) / 180)); label = `sin(${v}°)`; break;
      case 'cos': r = cleanFloat(Math.cos((v * Math.PI) / 180)); label = `cos(${v}°)`; break;
      case 'tan': r = cleanFloat(Math.tan((v * Math.PI) / 180)); label = `tan(${v}°)`; break;
      case 'log': if (v <= 0) throw new Error('对数的真数必须大于 0'); r = Math.log10(v); label = `log10(${v})`; break;
      case 'ln': if (v <= 0) throw new Error('ln 的参数必须大于 0'); r = Math.log(v); label = `ln(${v})`; break;
      case 'sqrt': if (v < 0) throw new Error('负数不能开平方'); r = Math.sqrt(v); label = `√(${v})`; break;
      case 'square': r = v * v; label = `(${v})²`; break;
      case 'cube': r = v * v * v; label = `(${v})³`; break;
      case 'factorial': r = factorial(v); label = `${v}!`; break;
      case 'reciprocal': if (v === 0) throw new Error('不能计算 0 的倒数'); r = 1 / v; label = `1/(${v})`; break;
      case 'pi': r = Math.PI; label = 'π'; break;
      case 'e': r = Math.E; label = 'e'; break;
      default: throw new Error(`未知函数 ${fn}`);
    }
    if (!Number.isFinite(r)) throw new Error('结果超出数值范围');
    this.display = formatCalcNumber(r);
    this.expression = label;
    this.waitingForOperand = true;
    return { result: r, label };
  }
}
