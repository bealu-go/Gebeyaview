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

export function computeVWAP(candles: Candle[]): LinePoint[] {
  const out: LinePoint[] = [];
  if (candles.length === 0) return out;
  let cumPV = 0;
  let cumVol = 0;
  let currentDay = '';

  for (const c of candles) {
    const d = new Date(c.time * 1000);
    const dayKey = `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`;
    if (dayKey !== currentDay) {
      currentDay = dayKey;
      cumPV = 0;
      cumVol = 0;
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
