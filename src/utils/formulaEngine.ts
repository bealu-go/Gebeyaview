import { Candle } from '../types/market';
import {
  computeATR,
  computeEMA,
  computeRSI,
  computeSMA,
  computeVWAP,
  computeWMA,
  LinePoint,
} from './indicators';

export interface PlottedSeries {
  label: string;
  points: LinePoint[];
  colorIndex: number;
}

export interface FormulaBacktestOptions {
  commissionPct?: number;
  slippageBps?: number;
}

export interface FormulaBacktestResult {
  trades: number;
  winRate: number;
  netPct: number;
  maxDrawdownPct: number;
  profitFactor: number;
  sharpe: number;
  errors: string[];
  plots: PlottedSeries[];
}

type TokenType = 'num' | 'id' | 'str' | 'op' | 'lparen' | 'rparen' | 'comma';

interface Token {
  type: TokenType;
  value: string;
}

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      i++;
      let s = '';
      while (i < expr.length && expr[i] !== q) {
        s += expr[i++];
      }
      if (i < expr.length) i++;
      tokens.push({ type: 'str', value: s });
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (two === '>=' || two === '<=' || two === '==' || two === '!=') {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if ('+-*/><'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(expr[i + 1] ?? ''))) {
      let n = '';
      while (i < expr.length && /[\d.]/.test(expr[i])) n += expr[i++];
      tokens.push({ type: 'num', value: n });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[A-Za-z0-9_.]/.test(expr[i])) id += expr[i++];
      tokens.push({ type: 'id', value: id.toLowerCase() });
      continue;
    }
    throw new Error(`Unexpected character "${ch}"`);
  }
  return tokens;
}

type AstNode =
  | { kind: 'num'; value: number }
  | { kind: 'str'; value: string }
  | { kind: 'var'; name: string }
  | { kind: 'unary'; op: string; arg: AstNode }
  | { kind: 'binary'; op: string; left: AstNode; right: AstNode }
  | { kind: 'call'; name: string; args: AstNode[] };

class ExprParser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  parse(): AstNode {
    const node = this.parseOr();
    if (this.pos < this.tokens.length) {
      throw new Error(`Unexpected token "${this.tokens[this.pos].value}"`);
    }
    return node;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  private parseOr(): AstNode {
    let left = this.parseAnd();
    while (this.peek()?.type === 'id' && this.peek()?.value === 'or') {
      this.consume();
      const right = this.parseAnd();
      left = { kind: 'binary', op: 'or', left, right };
    }
    return left;
  }

  private parseAnd(): AstNode {
    let left = this.parseCompare();
    while (this.peek()?.type === 'id' && this.peek()?.value === 'and') {
      this.consume();
      const right = this.parseCompare();
      left = { kind: 'binary', op: 'and', left, right };
    }
    return left;
  }

  private parseCompare(): AstNode {
    let left = this.parseAddSub();
    while (
      this.peek()?.type === 'op' &&
      ['>', '<', '>=', '<=', '==', '!='].includes(this.peek()!.value)
    ) {
      const op = this.consume().value;
      const right = this.parseAddSub();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseAddSub(): AstNode {
    let left = this.parseMulDiv();
    while (this.peek()?.type === 'op' && (this.peek()!.value === '+' || this.peek()!.value === '-')) {
      const op = this.consume().value;
      const right = this.parseMulDiv();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseMulDiv(): AstNode {
    let left = this.parseUnary();
    while (this.peek()?.type === 'op' && (this.peek()!.value === '*' || this.peek()!.value === '/')) {
      const op = this.consume().value;
      const right = this.parseUnary();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseUnary(): AstNode {
    const tk = this.peek();
    if (tk?.type === 'op' && (tk.value === '-' || tk.value === '+')) {
      this.consume();
      return { kind: 'unary', op: tk.value, arg: this.parseUnary() };
    }
    if (tk?.type === 'id' && tk.value === 'not') {
      this.consume();
      return { kind: 'unary', op: 'not', arg: this.parseUnary() };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): AstNode {
    const tk = this.peek();
    if (!tk) throw new Error('Unexpected end of expression');
    if (tk.type === 'num') {
      this.consume();
      return { kind: 'num', value: Number(tk.value) };
    }
    if (tk.type === 'str') {
      this.consume();
      return { kind: 'str', value: tk.value };
    }
    if (tk.type === 'lparen') {
      this.consume();
      const inner = this.parseOr();
      if (this.peek()?.type !== 'rparen') throw new Error('Missing closing ")"');
      this.consume();
      return inner;
    }
    if (tk.type === 'id') {
      this.consume();
      if (this.peek()?.type === 'lparen') {
        this.consume();
        const args: AstNode[] = [];
        if (this.peek()?.type !== 'rparen') {
          args.push(this.parseOr());
          while (this.peek()?.type === 'comma') {
            this.consume();
            args.push(this.parseOr());
          }
        }
        if (this.peek()?.type !== 'rparen') throw new Error(`Missing closing ")" after ${tk.value}(`);
        this.consume();
        return { kind: 'call', name: tk.value, args };
      }
      return { kind: 'var', name: tk.value };
    }
    throw new Error(`Unexpected token "${tk.value}"`);
  }
}

type SeriesArray = number[]; // aligned 1:1 with candles (NaN when undefined)

function seriesFromLinePoints(candles: Candle[], pts: LinePoint[]): SeriesArray {
  const out = new Array<number>(candles.length).fill(NaN);
  const map = new Map<number, number>();
  for (const p of pts) map.set(p.time, p.value);
  for (let i = 0; i < candles.length; i++) {
    const v = map.get(candles[i].time);
    if (v !== undefined && Number.isFinite(v)) out[i] = v;
  }
  return out;
}

function candlesWithClose(candles: Candle[], src: SeriesArray): Candle[] {
  return candles.map((c, idx) => ({
    ...c,
    close: Number.isFinite(src[idx]) ? src[idx] : c.close,
  }));
}

function rollingHighest(src: SeriesArray, period: number): SeriesArray {
  const n = Math.max(1, Math.min(300, Math.round(period)));
  const out = new Array<number>(src.length).fill(NaN);
  for (let i = n - 1; i < src.length; i++) {
    let hi = -Infinity;
    let ok = true;
    for (let j = i - n + 1; j <= i; j++) {
      if (!Number.isFinite(src[j])) {
        ok = false;
        break;
      }
      if (src[j] > hi) hi = src[j];
    }
    if (ok) out[i] = hi;
  }
  return out;
}

function rollingLowest(src: SeriesArray, period: number): SeriesArray {
  const n = Math.max(1, Math.min(300, Math.round(period)));
  const out = new Array<number>(src.length).fill(NaN);
  for (let i = n - 1; i < src.length; i++) {
    let lo = Infinity;
    let ok = true;
    for (let j = i - n + 1; j <= i; j++) {
      if (!Number.isFinite(src[j])) {
        ok = false;
        break;
      }
      if (src[j] < lo) lo = src[j];
    }
    if (ok) out[i] = lo;
  }
  return out;
}

function evalNode(
  node: AstNode,
  candles: Candle[],
  env: Record<string, SeriesArray>
): SeriesArray {
  const len = candles.length;

  if (node.kind === 'num') {
    return new Array<number>(len).fill(node.value);
  }
  if (node.kind === 'str') {
    return new Array<number>(len).fill(NaN);
  }
  if (node.kind === 'var') {
    if (node.name in env) return env[node.name];
    throw new Error(`Unknown variable "${node.name}"`);
  }
  if (node.kind === 'unary') {
    const a = evalNode(node.arg, candles, env);
    if (node.op === '-') return a.map((v) => -v);
    if (node.op === 'not') return a.map((v) => (Number.isFinite(v) ? (v === 0 ? 1 : 0) : 0));
    return a;
  }
  if (node.kind === 'binary') {
    const l = evalNode(node.left, candles, env);
    const r = evalNode(node.right, candles, env);
    const out = new Array<number>(len).fill(NaN);
    for (let i = 0; i < len; i++) {
      const a = l[i];
      const b = r[i];
      if (!Number.isFinite(a) || !Number.isFinite(b)) {
        if (node.op === 'and' || node.op === 'or') out[i] = 0;
        continue;
      }
      switch (node.op) {
        case '+':
          out[i] = a + b;
          break;
        case '-':
          out[i] = a - b;
          break;
        case '*':
          out[i] = a * b;
          break;
        case '/':
          out[i] = b !== 0 ? a / b : NaN;
          break;
        case '>':
          out[i] = a > b ? 1 : 0;
          break;
        case '<':
          out[i] = a < b ? 1 : 0;
          break;
        case '>=':
          out[i] = a >= b ? 1 : 0;
          break;
        case '<=':
          out[i] = a <= b ? 1 : 0;
          break;
        case '==':
          out[i] = a === b ? 1 : 0;
          break;
        case '!=':
          out[i] = a !== b ? 1 : 0;
          break;
        case 'and':
          out[i] = a !== 0 && b !== 0 ? 1 : 0;
          break;
        case 'or':
          out[i] = a !== 0 || b !== 0 ? 1 : 0;
          break;
      }
    }
    return out;
  }

  // Call node
  const name = node.name;
  const argConst = (idx: number, def: number): number => {
    const a = node.args[idx];
    if (!a) return def;
    if (a.kind === 'num') return a.value;
    const arr = evalNode(a, candles, env);
    return Number.isFinite(arr[arr.length - 1]) ? arr[arr.length - 1] : def;
  };

  if (name === 'sma') {
    const src = node.args[0] ? evalNode(node.args[0], candles, env) : env.close;
    const p = Math.max(2, Math.min(300, Math.round(argConst(1, 20))));
    return seriesFromLinePoints(candles, computeSMA(candlesWithClose(candles, src), p));
  }
  if (name === 'ema') {
    const src = node.args[0] ? evalNode(node.args[0], candles, env) : env.close;
    const p = Math.max(2, Math.min(300, Math.round(argConst(1, 20))));
    return seriesFromLinePoints(candles, computeEMA(candlesWithClose(candles, src), p));
  }
  if (name === 'wma') {
    const src = node.args[0] ? evalNode(node.args[0], candles, env) : env.close;
    const p = Math.max(2, Math.min(300, Math.round(argConst(1, 20))));
    return seriesFromLinePoints(candles, computeWMA(candlesWithClose(candles, src), p));
  }
  if (name === 'rsi') {
    const src = node.args[0] ? evalNode(node.args[0], candles, env) : env.close;
    const p = Math.max(2, Math.min(100, Math.round(argConst(1, 14))));
    return seriesFromLinePoints(candles, computeRSI(candlesWithClose(candles, src), p));
  }
  if (name === 'atr') {
    const p = Math.max(2, Math.min(100, Math.round(argConst(0, 14))));
    return seriesFromLinePoints(candles, computeATR(candles, p));
  }
  if (name === 'vwap') {
    return seriesFromLinePoints(candles, computeVWAP(candles));
  }
  if (name === 'highest') {
    const src = node.args[0] ? evalNode(node.args[0], candles, env) : env.high;
    return rollingHighest(src, argConst(1, 20));
  }
  if (name === 'lowest') {
    const src = node.args[0] ? evalNode(node.args[0], candles, env) : env.low;
    return rollingLowest(src, argConst(1, 20));
  }
  if (name === 'crossover' || name === 'crossunder') {
    if (node.args.length < 2) throw new Error(`${name}() expects 2 arguments`);
    const a = evalNode(node.args[0], candles, env);
    const b = evalNode(node.args[1], candles, env);
    const out = new Array<number>(len).fill(0);
    for (let i = 1; i < len; i++) {
      if (
        !Number.isFinite(a[i - 1]) ||
        !Number.isFinite(b[i - 1]) ||
        !Number.isFinite(a[i]) ||
        !Number.isFinite(b[i])
      ) {
        continue;
      }
      if (name === 'crossover') {
        out[i] = a[i - 1] <= b[i - 1] && a[i] > b[i] ? 1 : 0;
      } else {
        out[i] = a[i - 1] >= b[i - 1] && a[i] < b[i] ? 1 : 0;
      }
    }
    return out;
  }
  if (name === 'abs') {
    const a = evalNode(node.args[0], candles, env);
    return a.map((v) => Math.abs(v));
  }
  if (name === 'min' || name === 'max') {
    const a = evalNode(node.args[0], candles, env);
    const b = evalNode(node.args[1], candles, env);
    return a.map((v, i) => (name === 'min' ? Math.min(v, b[i]) : Math.max(v, b[i])));
  }

  throw new Error(`Unsupported function "${name}()"`);
}

function createBaseEnv(candles: Candle[]): Record<string, SeriesArray> {
  return {
    open: candles.map((c) => c.open),
    high: candles.map((c) => c.high),
    low: candles.map((c) => c.low),
    close: candles.map((c) => c.close),
    volume: candles.map((c) => c.volume),
    hl2: candles.map((c) => (c.high + c.low) / 2),
    hlc3: candles.map((c) => (c.high + c.low + c.close) / 3),
    ohlc4: candles.map((c) => (c.open + c.high + c.low + c.close) / 4),
    true: new Array<number>(candles.length).fill(1),
    false: new Array<number>(candles.length).fill(0),
  };
}

function isPriceScalePlottable(arr: SeriesArray, candles: Candle[]): boolean {
  if (candles.length === 0) return false;
  let lastPrice = candles[candles.length - 1].close;
  if (!Number.isFinite(lastPrice) || lastPrice <= 0) return false;
  let validCount = 0;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    if (Number.isFinite(arr[i])) {
      validCount++;
      sum += arr[i];
    }
  }
  if (validCount === 0) return false;
  const avg = sum / validCount;
  // Exclude oscillators (e.g. RSI 0-100 on BTC at 60k) and pure booleans (0/1) from price overlay
  const ratio = avg / lastPrice;
  return ratio > 0.2 && ratio < 5;
}

export function evaluateScriptProgram(
  candles: Candle[],
  code: string
): {
  plots: PlottedSeries[];
  entrySignals: boolean[];
  exitSignals: boolean[];
  errors: string[];
} {
  const len = candles.length;
  const env = createBaseEnv(candles);
  const plots: PlottedSeries[] = [];
  const entrySignals = new Array<boolean>(len).fill(false);
  const exitSignals = new Array<boolean>(len).fill(false);
  const errors: string[] = [];

  if (len === 0) return { plots, entrySignals, exitSignals, errors };

  const lines = code
    .split(/\r?\n/)
    .map((l) => l.replace(/\/\/.*$/, '').trim())
    .filter(Boolean);

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    try {
      // Handle strategy.entry("Long", cond) or strategy.exit("Short", cond) / strategy.close(...)
      const stratMatch = /^strategy\.(entry|exit|close)\s*\((.*)\)$/i.exec(line);
      if (stratMatch) {
        const verb = stratMatch[1].toLowerCase();
        const inner = stratMatch[2];
        const tokens = tokenize(inner);
        // Parse as comma-separated argument list
        const fakeCall: AstNode = new ExprParser([
          { type: 'id', value: '__tuple' },
          { type: 'lparen', value: '(' },
          ...tokens,
          { type: 'rparen', value: ')' },
        ]).parse();
        if (fakeCall.kind === 'call') {
          const condNode = fakeCall.args[fakeCall.args.length - 1];
          if (condNode) {
            const arr = evalNode(condNode, candles, env);
            for (let i = 0; i < len; i++) {
              if (Number.isFinite(arr[i]) && arr[i] !== 0) {
                if (verb === 'entry') entrySignals[i] = true;
                else exitSignals[i] = true;
              }
            }
          }
        }
        continue;
      }

      // Handle plot(expr, "Label")
      const plotMatch = /^plot\s*\((.*)\)$/i.exec(line);
      if (plotMatch) {
        const tokens = tokenize(plotMatch[1]);
        const fakeCall = new ExprParser([
          { type: 'id', value: '__plot' },
          { type: 'lparen', value: '(' },
          ...tokens,
          { type: 'rparen', value: ')' },
        ]).parse();
        if (fakeCall.kind === 'call' && fakeCall.args[0]) {
          const arr = evalNode(fakeCall.args[0], candles, env);
          const label =
            fakeCall.args[1]?.kind === 'str' ? fakeCall.args[1].value : `Plot ${plots.length + 1}`;
          if (isPriceScalePlottable(arr, candles)) {
            const points: LinePoint[] = [];
            for (let i = 0; i < len; i++) {
              if (Number.isFinite(arr[i])) points.push({ time: candles[i].time, value: arr[i] });
            }
            plots.push({ label, points, colorIndex: plots.length });
          }
        }
        continue;
      }

      // Handle assignment: var = expr
      const assignMatch = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/.exec(line);
      if (assignMatch) {
        const varName = assignMatch[1].toLowerCase();
        const rhsTokens = tokenize(assignMatch[2]);
        const ast = new ExprParser(rhsTokens).parse();
        const arr = evalNode(ast, candles, env);
        env[varName] = arr;

        if (varName === 'long' || varName === 'buy' || varName === 'entry') {
          for (let i = 0; i < len; i++) if (Number.isFinite(arr[i]) && arr[i] !== 0) entrySignals[i] = true;
        } else if (varName === 'short' || varName === 'sell' || varName === 'exit') {
          for (let i = 0; i < len; i++) if (Number.isFinite(arr[i]) && arr[i] !== 0) exitSignals[i] = true;
        } else if (isPriceScalePlottable(arr, candles) && plots.length < 4) {
          const points: LinePoint[] = [];
          for (let i = 0; i < len; i++) {
            if (Number.isFinite(arr[i])) points.push({ time: candles[i].time, value: arr[i] });
          }
          plots.push({ label: assignMatch[1], points, colorIndex: plots.length });
        }
        continue;
      }

      // Bare expression -> evaluate & plot if price-plottable
      const ast = new ExprParser(tokenize(line)).parse();
      const arr = evalNode(ast, candles, env);
      if (isPriceScalePlottable(arr, candles) && plots.length < 4) {
        const points: LinePoint[] = [];
        for (let i = 0; i < len; i++) {
          if (Number.isFinite(arr[i])) points.push({ time: candles[i].time, value: arr[i] });
        }
        plots.push({ label: `Series ${plots.length + 1}`, points, colorIndex: plots.length });
      }
    } catch (err) {
      errors.push(`Line ${lineIdx + 1}: ${err instanceof Error ? err.message : 'Invalid syntax'}`);
    }
  }

  return { plots, entrySignals, exitSignals, errors };
}

export function evaluateFormulaPlots(candles: Candle[], code: string): PlottedSeries[] {
  return evaluateScriptProgram(candles, code).plots;
}

export function runFormulaBacktest(
  candles: Candle[],
  code: string,
  options: FormulaBacktestOptions = {}
): FormulaBacktestResult | null {
  if (candles.length < 20) return null;
  const commissionPct = Math.max(0, Math.min(5, options.commissionPct ?? 0.05));
  const slippageBps = Math.max(0, Math.min(200, options.slippageBps ?? 2));
  const slipFrac = slippageBps / 10000;
  const commFrac = commissionPct / 100;

  const { plots, entrySignals, exitSignals, errors } = evaluateScriptProgram(candles, code);

  let inLong = false;
  let entryPx = 0;
  const tradeReturns: number[] = [];
  let equity = 100;
  let peak = 100;
  let maxDd = 0;

  for (let i = 1; i < candles.length; i++) {
    const px = candles[i].close;
    if (!inLong && entrySignals[i]) {
      inLong = true;
      entryPx = px * (1 + slipFrac);
    } else if (inLong && exitSignals[i]) {
      inLong = false;
      const exitPx = px * (1 - slipFrac);
      const grossRet = (exitPx - entryPx) / entryPx;
      const netRet = (grossRet - commFrac * 2) * 100;
      tradeReturns.push(netRet);
      equity *= 1 + netRet / 100;
      if (equity > peak) peak = equity;
      const dd = ((peak - equity) / peak) * 100;
      if (dd > maxDd) maxDd = dd;
    }
  }

  if (inLong && entryPx > 0) {
    const exitPx = candles[candles.length - 1].close * (1 - slipFrac);
    const grossRet = (exitPx - entryPx) / entryPx;
    const netRet = (grossRet - commFrac * 2) * 100;
    tradeReturns.push(netRet);
    equity *= 1 + netRet / 100;
    if (equity > peak) peak = equity;
    const dd = ((peak - equity) / peak) * 100;
    if (dd > maxDd) maxDd = dd;
  }

  const wins = tradeReturns.filter((r) => r > 0);
  const losses = tradeReturns.filter((r) => r < 0);
  const grossWin = wins.reduce((a, b) => a + b, 0);
  const grossLoss = Math.abs(losses.reduce((a, b) => a + b, 0));
  const mean = tradeReturns.length
    ? tradeReturns.reduce((a, b) => a + b, 0) / tradeReturns.length
    : 0;
  const std =
    tradeReturns.length > 1
      ? Math.sqrt(
          tradeReturns.reduce((a, b) => a + (b - mean) ** 2, 0) / tradeReturns.length
        )
      : 1;

  return {
    trades: tradeReturns.length,
    winRate: tradeReturns.length ? (wins.length / tradeReturns.length) * 100 : 0,
    netPct: equity - 100,
    maxDrawdownPct: maxDd,
    profitFactor: grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 9.99 : 0,
    sharpe: std > 0 ? (mean / std) * Math.sqrt(Math.max(1, tradeReturns.length)) : 0,
    errors,
    plots,
  };
}
