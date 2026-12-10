import { Candle } from '../types/market';

export interface LinePoint {
  time: number;
  value: number;
}

export interface BollingerOutput {
  upper: LinePoint[];
  middle: LinePoint[];
  lower: LinePoint[];
}

export interface MacdPoint {
  time: number;
  macd: number;
  signal: number;
  histogram: number;
}

export interface StochasticPoint {
  time: number;
  k: number;
  d: number;
}

export function precisionFor(price: number): number {
  const abs = Math.abs(price);
  if (abs >= 1000) return 2;
  if (abs >= 100) return 2;
  if (abs >= 1) return 4;
  if (abs >= 0.01) return 5;
  return 8;
}

export function formatPrice(price: number): string {
  if (!Number.isFinite(price)) return '--';
  const d = precisionFor(price);
  return price.toLocaleString('en-US', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

export function formatCompactVolume(val: number): string {
  if (!Number.isFinite(val)) return '--';
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(2)}B`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return val.toFixed(2);
}

export function computeSMA(candles: Candle[], period: number): LinePoint[] {
  const out: LinePoint[] = [];
  if (candles.length < period) return out;
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) {
      out.push({ time: candles[i].time, value: sum / period });
    }
  }
  return out;
}

export function computeEMA(candles: Candle[], period: number): LinePoint[] {
  const out: LinePoint[] = [];
  if (candles.length < period) return out;
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += candles[i].close;
  let ema = sum / period;
  out.push({ time: candles[period - 1].time, value: ema });
  for (let i = period; i < candles.length; i++) {
    ema = candles[i].close * k + ema * (1 - k);
    out.push({ time: candles[i].time, value: ema });
  }
  return out;
}

export function computeWMA(candles: Candle[], period: number): LinePoint[] {
  const out: LinePoint[] = [];
  if (candles.length < period) return out;
  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = 0; j < period; j++) {
      sum += candles[i - period + 1 + j].close * (j + 1);
    }
    out.push({ time: candles[i].time, value: sum / denom });
  }
  return out;
}

export function computeHMA(candles: Candle[], period = 20): LinePoint[] {
  if (candles.length < period + 4) return [];
  const half = Math.max(2, Math.floor(period / 2));
  const sqrtP = Math.max(2, Math.round(Math.sqrt(period)));
  const wHalf = computeWMA(candles, half);
  const wFull = computeWMA(candles, period);
  const fullMap = new Map<number, number>(wFull.map((p) => [p.time, p.value]));
  const diffCandles: Candle[] = [];
  for (const p of wHalf) {
    const f = fullMap.get(p.time);
    if (f !== undefined) {
      diffCandles.push({
        time: p.time,
        open: p.value * 2 - f,
        high: p.value * 2 - f,
        low: p.value * 2 - f,
        close: p.value * 2 - f,
        volume: 0,
      });
    }
  }
  return computeWMA(diffCandles, sqrtP);
}

export function computeVWAP(candles: Candle[], anchorStartIndex = 0): LinePoint[] {
  const out: LinePoint[] = [];
  if (candles.length === 0) return out;
  let cumPV = 0;
  let cumVol = 0;
  let currentDay = '';

  for (let i = Math.max(0, anchorStartIndex); i < candles.length; i++) {
    const c = candles[i];
    if (anchorStartIndex === 0) {
      const d = new Date(c.time * 1000);
      const dayKey = `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`;
      if (dayKey !== currentDay) {
        currentDay = dayKey;
        cumPV = 0;
        cumVol = 0;
      }
    }
    const typical = (c.high + c.low + c.close) / 3;
    const vol = Math.max(0.0001, c.volume);
    cumPV += typical * vol;
    cumVol += vol;
    out.push({ time: c.time, value: cumPV / cumVol });
  }
  return out;
}

export function computeBollinger(candles: Candle[], period = 20, mult = 2): BollingerOutput {
  const upper: LinePoint[] = [];
  const middle: LinePoint[] = [];
  const lower: LinePoint[] = [];
  if (candles.length < period) return { upper, middle, lower };

  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += candles[j].close;
    const mean = sum / period;
    let sq = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = candles[j].close - mean;
      sq += diff * diff;
    }
    const std = Math.sqrt(sq / period);
    const t = candles[i].time;
    middle.push({ time: t, value: mean });
    upper.push({ time: t, value: mean + mult * std });
    lower.push({ time: t, value: mean - mult * std });
  }
  return { upper, middle, lower };
}

export function computeKeltner(candles: Candle[], period = 20, mult = 1.5): BollingerOutput {
  const ema = computeEMA(candles, period);
  const atr = computeATR(candles, period);
  const atrMap = new Map<number, number>(atr.map((p) => [p.time, p.value]));
  const upper: LinePoint[] = [];
  const middle: LinePoint[] = [];
  const lower: LinePoint[] = [];
  for (const p of ema) {
    const a = atrMap.get(p.time);
    if (a !== undefined) {
      middle.push({ time: p.time, value: p.value });
      upper.push({ time: p.time, value: p.value + mult * a });
      lower.push({ time: p.time, value: p.value - mult * a });
    }
  }
  return { upper, middle, lower };
}

export function computeDonchian(candles: Candle[], period = 20): BollingerOutput {
  const upper: LinePoint[] = [];
  const middle: LinePoint[] = [];
  const lower: LinePoint[] = [];
  if (candles.length < period) return { upper, middle, lower };
  for (let i = period - 1; i < candles.length; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (candles[j].high > hh) hh = candles[j].high;
      if (candles[j].low < ll) ll = candles[j].low;
    }
    const t = candles[i].time;
    upper.push({ time: t, value: hh });
    lower.push({ time: t, value: ll });
    middle.push({ time: t, value: (hh + ll) / 2 });
  }
  return { upper, middle, lower };
}

export function computeParabolicSAR(
  candles: Candle[],
  step = 0.02,
  maxStep = 0.2
): LinePoint[] {
  if (candles.length < 3) return [];
  const out: LinePoint[] = [];
  let bull = candles[1].close >= candles[0].close;
  let sar = bull ? candles[0].low : candles[0].high;
  let ep = bull ? candles[0].high : candles[0].low;
  let af = step;

  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    sar = sar + af * (ep - sar);
    if (bull) {
      if (c.low < sar) {
        bull = false;
        sar = ep;
        ep = c.low;
        af = step;
      } else {
        if (c.high > ep) {
          ep = c.high;
          af = Math.min(maxStep, af + step);
        }
        sar = Math.min(sar, candles[i - 1].low, i > 1 ? candles[i - 2].low : candles[i - 1].low);
      }
    } else {
      if (c.high > sar) {
        bull = true;
        sar = ep;
        ep = c.high;
        af = step;
      } else {
        if (c.low < ep) {
          ep = c.low;
          af = Math.min(maxStep, af + step);
        }
        sar = Math.max(sar, candles[i - 1].high, i > 1 ? candles[i - 2].high : candles[i - 1].high);
      }
    }
    out.push({ time: c.time, value: sar });
  }
  return out;
}

export function computeSupertrend(
  candles: Candle[],
  period = 10,
  mult = 3
): LinePoint[] {
  const atr = computeATR(candles, period);
  const atrMap = new Map<number, number>(atr.map((p) => [p.time, p.value]));
  const out: LinePoint[] = [];
  let prevUpper = 0;
  let prevLower = 0;
  let trendUp = true;

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const a = atrMap.get(c.time);
    if (a === undefined) continue;
    const hl2 = (c.high + c.low) / 2;
    let upper = hl2 + mult * a;
    let lower = hl2 - mult * a;
    if (prevUpper > 0 && i > 0) {
      upper = upper < prevUpper || candles[i - 1].close > prevUpper ? upper : prevUpper;
      lower = lower > prevLower || candles[i - 1].close < prevLower ? lower : prevLower;
    }
    if (c.close > prevUpper && prevUpper > 0) trendUp = true;
    else if (c.close < prevLower && prevLower > 0) trendUp = false;
    prevUpper = upper;
    prevLower = lower;
    out.push({ time: c.time, value: trendUp ? lower : upper });
  }
  return out;
}

export function computePivotLevel(candles: Candle[]): { p: number; r1: number; s1: number } | null {
  if (candles.length < 2) return null;
  const lastDay = Math.floor(candles[candles.length - 1].time / 86400);
  let hh = -Infinity;
  let ll = Infinity;
  let cc = candles[0].close;
  let found = false;
  for (const c of candles) {
    if (Math.floor(c.time / 86400) === lastDay - 1) {
      hh = Math.max(hh, c.high);
      ll = Math.min(ll, c.low);
      cc = c.close;
      found = true;
    }
  }
  if (!found) {
    const slice = candles.slice(Math.max(0, candles.length - 30), candles.length - 1);
    for (const c of slice) {
      hh = Math.max(hh, c.high);
      ll = Math.min(ll, c.low);
      cc = c.close;
    }
  }
  const p = (hh + ll + cc) / 3;
  return { p, r1: 2 * p - ll, s1: 2 * p - hh };
}

export function computeRSI(candles: Candle[], period = 14): LinePoint[] {
  const out: LinePoint[] = [];
  if (candles.length <= period) return out;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gainSum += diff;
    else lossSum += -diff;
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  const firstRs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  out.push({
    time: candles[period].time,
    value: avgLoss === 0 ? 100 : 100 - 100 / (1 + firstRs),
  });

  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    out.push({ time: candles[i].time, value: rsi });
  }
  return out;
}

export function computeCCI(candles: Candle[], period = 20): LinePoint[] {
  const out: LinePoint[] = [];
  if (candles.length < period) return out;
  for (let i = period - 1; i < candles.length; i++) {
    const tps: number[] = [];
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const tp = (candles[j].high + candles[j].low + candles[j].close) / 3;
      tps.push(tp);
      sum += tp;
    }
    const sma = sum / period;
    let dev = 0;
    for (const tp of tps) dev += Math.abs(tp - sma);
    const md = dev / period || 0.0001;
    out.push({ time: candles[i].time, value: (tps[tps.length - 1] - sma) / (0.015 * md) });
  }
  return out;
}

export function computeWilliamsR(candles: Candle[], period = 14): LinePoint[] {
  const out: LinePoint[] = [];
  if (candles.length < period) return out;
  for (let i = period - 1; i < candles.length; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (candles[j].high > hh) hh = candles[j].high;
      if (candles[j].low < ll) ll = candles[j].low;
    }
    const denom = hh - ll || 0.0001;
    out.push({
      time: candles[i].time,
      value: ((hh - candles[i].close) / denom) * -100,
    });
  }
  return out;
}

export function computeOBV(candles: Candle[]): LinePoint[] {
  if (candles.length === 0) return [];
  const out: LinePoint[] = [{ time: candles[0].time, value: 0 }];
  let obv = 0;
  for (let i = 1; i < candles.length; i++) {
    if (candles[i].close > candles[i - 1].close) obv += candles[i].volume;
    else if (candles[i].close < candles[i - 1].close) obv -= candles[i].volume;
    out.push({ time: candles[i].time, value: obv });
  }
  return out;
}

export function computeAwesomeOscillator(candles: Candle[]): LinePoint[] {
  if (candles.length < 34) return [];
  const midCandles: Candle[] = candles.map((c) => {
    const m = (c.high + c.low) / 2;
    return { ...c, close: m };
  });
  const s5 = computeSMA(midCandles, 5);
  const s34 = computeSMA(midCandles, 34);
  const s5Map = new Map<number, number>(s5.map((p) => [p.time, p.value]));
  const out: LinePoint[] = [];
  for (const p of s34) {
    const v5 = s5Map.get(p.time);
    if (v5 !== undefined) out.push({ time: p.time, value: v5 - p.value });
  }
  return out;
}

export function computeMACD(
  candles: Candle[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MacdPoint[] {
  if (candles.length < slowPeriod + signalPeriod) return [];
  const fastEma = computeEMA(candles, fastPeriod);
  const slowEma = computeEMA(candles, slowPeriod);
  const fastMap = new Map<number, number>();
  for (const p of fastEma) fastMap.set(p.time, p.value);

  const macdLine: LinePoint[] = [];
  for (const sp of slowEma) {
    const fp = fastMap.get(sp.time);
    if (fp !== undefined) {
      macdLine.push({ time: sp.time, value: fp - sp.value });
    }
  }
  if (macdLine.length < signalPeriod) return [];

  const k = 2 / (signalPeriod + 1);
  let sum = 0;
  for (let i = 0; i < signalPeriod; i++) sum += macdLine[i].value;
  let signal = sum / signalPeriod;

  const out: MacdPoint[] = [
    {
      time: macdLine[signalPeriod - 1].time,
      macd: macdLine[signalPeriod - 1].value,
      signal,
      histogram: macdLine[signalPeriod - 1].value - signal,
    },
  ];

  for (let i = signalPeriod; i < macdLine.length; i++) {
    signal = macdLine[i].value * k + signal * (1 - k);
    out.push({
      time: macdLine[i].time,
      macd: macdLine[i].value,
      signal,
      histogram: macdLine[i].value - signal,
    });
  }
  return out;
}

export function computeStochastic(
  candles: Candle[],
  kPeriod = 14,
  dPeriod = 3
): StochasticPoint[] {
  const rawK: LinePoint[] = [];
  if (candles.length < kPeriod) return [];

  for (let i = kPeriod - 1; i < candles.length; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      if (candles[j].high > hh) hh = candles[j].high;
      if (candles[j].low < ll) ll = candles[j].low;
    }
    const denom = hh - ll;
    const k = denom > 0 ? ((candles[i].close - ll) / denom) * 100 : 50;
    rawK.push({ time: candles[i].time, value: k });
  }

  const out: StochasticPoint[] = [];
  for (let i = dPeriod - 1; i < rawK.length; i++) {
    let sum = 0;
    for (let j = i - dPeriod + 1; j <= i; j++) sum += rawK[j].value;
    out.push({ time: rawK[i].time, k: rawK[i].value, d: sum / dPeriod });
  }
  return out;
}

export function computeATR(candles: Candle[], period = 14): LinePoint[] {
  const out: LinePoint[] = [];
  if (candles.length <= period) return out;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const prevClose = candles[i - 1].close;
    const c = candles[i];
    trs.push(
      Math.max(
        c.high - c.low,
        Math.abs(c.high - prevClose),
        Math.abs(c.low - prevClose)
      )
    );
  }
  let sum = 0;
  for (let i = 0; i < period; i++) sum += trs[i];
  let atr = sum / period;
  out.push({ time: candles[period].time, value: atr });
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    out.push({ time: candles[i + 1].time, value: atr });
  }
  return out;
}

export interface VolumeProfileBin {
  priceLow: number;
  priceHigh: number;
  midPrice: number;
  upVolume: number;
  downVolume: number;
  totalVolume: number;
  inValueArea: boolean;
  isPoc: boolean;
}

export interface VolumeProfileResult {
  bins: VolumeProfileBin[];
  pocPrice: number;
  vahPrice: number;
  valPrice: number;
  maxVolume: number;
  totalVolume: number;
}

export function computeVolumeProfile(
  candles: Candle[],
  binCount = 28,
  valueAreaPct = 0.7
): VolumeProfileResult | null {
  if (candles.length < 2) return null;

  let minP = Infinity;
  let maxP = -Infinity;
  for (const c of candles) {
    if (c.low < minP) minP = c.low;
    if (c.high > maxP) maxP = c.high;
  }
  if (!Number.isFinite(minP) || !Number.isFinite(maxP) || maxP <= minP) {
    return null;
  }

  const count = Math.max(8, Math.min(64, Math.round(binCount)));
  const step = (maxP - minP) / count;
  const upVols = new Array<number>(count).fill(0);
  const downVols = new Array<number>(count).fill(0);

  for (const c of candles) {
    const vol = Math.max(0, c.volume);
    if (vol <= 0) continue;
    const isBull = c.close >= c.open;
    const lowIdx = Math.max(0, Math.min(count - 1, Math.floor((c.low - minP) / step)));
    const highIdx = Math.max(0, Math.min(count - 1, Math.floor((c.high - minP) / step)));
    const span = Math.max(1, highIdx - lowIdx + 1);
    const share = vol / span;
    for (let b = lowIdx; b <= highIdx; b++) {
      if (isBull) upVols[b] += share;
      else downVols[b] += share;
    }
  }

  const totals = upVols.map((u, i) => u + downVols[i]);
  const totalVolume = totals.reduce((a, b) => a + b, 0);
  if (totalVolume <= 0) return null;

  let pocIdx = 0;
  let maxVolume = 0;
  for (let i = 0; i < count; i++) {
    if (totals[i] > maxVolume) {
      maxVolume = totals[i];
      pocIdx = i;
    }
  }

  const targetVa = totalVolume * valueAreaPct;
  const inVa = new Array<boolean>(count).fill(false);
  inVa[pocIdx] = true;
  let captured = totals[pocIdx];
  let lo = pocIdx;
  let hi = pocIdx;

  while (captured < targetVa && (lo > 0 || hi < count - 1)) {
    const belowVol = lo > 0 ? totals[lo - 1] : -1;
    const aboveVol = hi < count - 1 ? totals[hi + 1] : -1;
    if (aboveVol >= belowVol && hi < count - 1) {
      hi++;
      inVa[hi] = true;
      captured += totals[hi];
    } else if (lo > 0) {
      lo--;
      inVa[lo] = true;
      captured += totals[lo];
    } else {
      break;
    }
  }

  const bins: VolumeProfileBin[] = [];
  for (let i = 0; i < count; i++) {
    const priceLow = minP + i * step;
    const priceHigh = priceLow + step;
    bins.push({
      priceLow,
      priceHigh,
      midPrice: (priceLow + priceHigh) / 2,
      upVolume: upVols[i],
      downVolume: downVols[i],
      totalVolume: totals[i],
      inValueArea: inVa[i],
      isPoc: i === pocIdx,
    });
  }

  return {
    bins,
    pocPrice: bins[pocIdx].midPrice,
    vahPrice: bins[hi].priceHigh,
    valPrice: bins[lo].priceLow,
    maxVolume,
    totalVolume,
  };
}
