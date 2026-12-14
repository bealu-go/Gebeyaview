import { Candle } from '../types/market';

export interface KeyLevelLine {
  id: string;
  label: string;
  price: number;
  startTime: number;
  color: string;
  dashed?: boolean;
}

export interface KillzoneBand {
  id: string;
  label: string;
  startTime: number;
  endTime: number;
  color: string;
}

export interface SwingPoint {
  index: number;
  time: number;
  price: number;
  kind: 'HH' | 'HL' | 'LH' | 'LL' | 'SH' | 'SL';
}

export interface StructureBreak {
  id: string;
  kind: 'BOS' | 'CHoCH';
  direction: 'bull' | 'bear';
  price: number;
  startTime: number;
  endTime: number;
}

export interface FairValueGap {
  id: string;
  direction: 'bull' | 'bear';
  top: number;
  bottom: number;
  startTime: number;
  endTime: number;
  mitigated: boolean;
}

export interface MarketStructureResult {
  swings: SwingPoint[];
  breaks: StructureBreak[];
  fvgs: FairValueGap[];
}

export function computeKeyLevelsAndKillzones(
  candles: Candle[],
  utcOffsetHours = -5
): { levels: KeyLevelLine[]; killzones: KillzoneBand[] } {
  if (candles.length < 4) return { levels: [], killzones: [] };
  const offsetSec = utcOffsetHours * 3600;
  const lastCandle = candles[candles.length - 1];
  const lastLocalSec = lastCandle.time + offsetSec;
  const currentDay = Math.floor(lastLocalSec / 86400);

  // Compute Monday-based ISO week index in local time
  const getWeekIdx = (localSec: number) => Math.floor((localSec + 3 * 86400) / (7 * 86400));
  const currentWeek = getWeekIdx(lastLocalSec);

  const lastDate = new Date(lastLocalSec * 1000);
  const currentMonthKey = lastDate.getUTCFullYear() * 12 + lastDate.getUTCMonth();

  let pdh = -Infinity;
  let pdl = Infinity;
  let prevDayStart = 0;
  let doPrice: number | null = null;
  let doTime = 0;

  let pwh = -Infinity;
  let pwl = Infinity;
  let prevWeekStart = 0;
  let woPrice: number | null = null;
  let woTime = 0;

  let moPrice: number | null = null;
  let moTime = 0;

  for (const c of candles) {
    const localSec = c.time + offsetSec;
    const day = Math.floor(localSec / 86400);
    const week = getWeekIdx(localSec);
    const d = new Date(localSec * 1000);
    const mKey = d.getUTCFullYear() * 12 + d.getUTCMonth();

    if (day === currentDay - 1) {
      if (c.high > pdh) pdh = c.high;
      if (c.low < pdl) pdl = c.low;
      if (!prevDayStart) prevDayStart = c.time;
    }
    if (day === currentDay && doPrice === null) {
      doPrice = c.open;
      doTime = c.time;
    }

    if (week === currentWeek - 1) {
      if (c.high > pwh) pwh = c.high;
      if (c.low < pwl) pwl = c.low;
      if (!prevWeekStart) prevWeekStart = c.time;
    }
    if (week === currentWeek && woPrice === null) {
      woPrice = c.open;
      woTime = c.time;
    }

    if (mKey === currentMonthKey && moPrice === null) {
      moPrice = c.open;
      moTime = c.time;
    }
  }

  const levels: KeyLevelLine[] = [];
  if (Number.isFinite(pdh)) {
    levels.push({ id: 'pdh', label: 'PDH', price: pdh, startTime: prevDayStart || candles[0].time, color: '#089981' });
  }
  if (Number.isFinite(pdl)) {
    levels.push({ id: 'pdl', label: 'PDL', price: pdl, startTime: prevDayStart || candles[0].time, color: '#f23645' });
  }
  if (doPrice !== null) {
    levels.push({ id: 'do', label: 'DO', price: doPrice, startTime: doTime, color: '#3b82f6', dashed: true });
  }
  if (Number.isFinite(pwh)) {
    levels.push({ id: 'pwh', label: 'PWH', price: pwh, startTime: prevWeekStart || candles[0].time, color: '#22c55e', dashed: true });
  }
  if (Number.isFinite(pwl)) {
    levels.push({ id: 'pwl', label: 'PWL', price: pwl, startTime: prevWeekStart || candles[0].time, color: '#ef4444', dashed: true });
  }
  if (woPrice !== null) {
    levels.push({ id: 'wo', label: 'WO', price: woPrice, startTime: woTime, color: '#a855f7', dashed: true });
  }
  if (moPrice !== null && moTime !== woTime) {
    levels.push({ id: 'mo', label: 'MO', price: moPrice, startTime: moTime, color: '#f59e0b', dashed: true });
  }

  // London (02:00 - 05:00 NY time / UTC-5) & NY Killzone (08:30 - 11:00 NY time / UTC-5) for latest 2 days
  const killzones: KillzoneBand[] = [];
  const nyOffsetSec = -5 * 3600;
  const latestNyDay = Math.floor((lastCandle.time + nyOffsetSec) / 86400);

  for (let dOff = -1; dOff <= 0; dOff++) {
    const dayIdx = latestNyDay + dOff;
    const dayStartUtc = dayIdx * 86400 - nyOffsetSec;
    const londonStart = dayStartUtc + 2 * 3600;
    const londonEnd = dayStartUtc + 5 * 3600;
    const nyStart = dayStartUtc + 8.5 * 3600;
    const nyEnd = dayStartUtc + 11 * 3600;

    if (londonEnd >= candles[0].time && londonStart <= lastCandle.time) {
      killzones.push({
        id: `lon-${dayIdx}`,
        label: 'London KZ',
        startTime: londonStart,
        endTime: londonEnd,
        color: '#06b6d4',
      });
    }
    if (nyEnd >= candles[0].time && nyStart <= lastCandle.time) {
      killzones.push({
        id: `ny-${dayIdx}`,
        label: 'NY KZ',
        startTime: nyStart,
        endTime: nyEnd,
        color: '#f59e0b',
      });
    }
  }

  return { levels, killzones };
}

export function computeMarketStructure(
  candles: Candle[],
  pivotLookback = 4
): MarketStructureResult {
  if (candles.length < pivotLookback * 2 + 3) {
    return { swings: [], breaks: [], fvgs: [] };
  }

  const startIdx = Math.max(0, candles.length - 220);
  const slice = candles.slice(startIdx);
  const swings: SwingPoint[] = [];

  let prevHigh: number | null = null;
  let prevLow: number | null = null;

  for (let i = pivotLookback; i < slice.length - pivotLookback; i++) {
    const c = slice[i];
    let isPivotHigh = true;
    let isPivotLow = true;

    for (let j = i - pivotLookback; j <= i + pivotLookback; j++) {
      if (j === i) continue;
      if (slice[j].high >= c.high) isPivotHigh = false;
      if (slice[j].low <= c.low) isPivotLow = false;
      if (!isPivotHigh && !isPivotLow) break;
    }

    if (isPivotHigh) {
      const kind = prevHigh === null ? 'SH' : c.high > prevHigh ? 'HH' : 'LH';
      prevHigh = c.high;
      swings.push({ index: i, time: c.time, price: c.high, kind });
    }
    if (isPivotLow) {
      const kind = prevLow === null ? 'SL' : c.low < prevLow ? 'LL' : 'HL';
      prevLow = c.low;
      swings.push({ index: i, time: c.time, price: c.low, kind });
    }
  }

  // Detect BOS & CHoCH from alternating active swing highs & lows
  const breaks: StructureBreak[] = [];
  let trend: 'bull' | 'bear' | null = null;
  let activeHigh: SwingPoint | null = null;
  let activeLow: SwingPoint | null = null;
  let swingPtr = 0;

  for (let i = 0; i < slice.length; i++) {
    while (swingPtr < swings.length && swings[swingPtr].index <= i) {
      const sw = swings[swingPtr];
      if (sw.kind === 'HH' || sw.kind === 'LH' || sw.kind === 'SH') {
        activeHigh = sw;
      } else {
        activeLow = sw;
      }
      swingPtr++;
    }

    const bar = slice[i];
    if (activeHigh && i > activeHigh.index && bar.close > activeHigh.price) {
      const kind: 'BOS' | 'CHoCH' = trend === 'bear' ? 'CHoCH' : 'BOS';
      breaks.push({
        id: `msb-${i}-up`,
        kind,
        direction: 'bull',
        price: activeHigh.price,
        startTime: activeHigh.time,
        endTime: bar.time,
      });
      trend = 'bull';
      activeHigh = null;
    } else if (activeLow && i > activeLow.index && bar.close < activeLow.price) {
      const kind: 'BOS' | 'CHoCH' = trend === 'bull' ? 'CHoCH' : 'BOS';
      breaks.push({
        id: `msb-${i}-dn`,
        kind,
        direction: 'bear',
        price: activeLow.price,
        startTime: activeLow.time,
        endTime: bar.time,
      });
      trend = 'bear';
      activeLow = null;
    }
  }

  // Detect 3-candle Fair Value Gaps (FVG) and track mitigation forward
  const fvgs: FairValueGap[] = [];
  const lastTime = slice[slice.length - 1].time;

  for (let i = 2; i < slice.length; i++) {
    const c0 = slice[i - 2];
    const c2 = slice[i];

    // Bullish FVG: c2.low > c0.high
    if (c2.low > c0.high) {
      const gap = c2.low - c0.high;
      if (gap > c2.close * 0.0005) {
        let mitigated = false;
        let endTime = lastTime;
        for (let k = i + 1; k < slice.length; k++) {
          if (slice[k].low <= c0.high) {
            mitigated = true;
            endTime = slice[k].time;
            break;
          }
        }
        if (!mitigated) {
          fvgs.push({
            id: `fvg-b-${i}`,
            direction: 'bull',
            top: c2.low,
            bottom: c0.high,
            startTime: c0.time,
            endTime,
            mitigated,
          });
        }
      }
    }

    // Bearish FVG: c2.high < c0.low
    if (c2.high < c0.low) {
      const gap = c0.low - c2.high;
      if (gap > c2.close * 0.0005) {
        let mitigated = false;
        let endTime = lastTime;
        for (let k = i + 1; k < slice.length; k++) {
          if (slice[k].high >= c0.low) {
            mitigated = true;
            endTime = slice[k].time;
            break;
          }
        }
        if (!mitigated) {
          fvgs.push({
            id: `fvg-s-${i}`,
            direction: 'bear',
            top: c0.low,
            bottom: c2.high,
            startTime: c0.time,
            endTime,
            mitigated,
          });
        }
      }
    }
  }

  return {
    swings: swings.slice(-24),
    breaks: breaks.slice(-14),
    fvgs: fvgs.slice(-8),
  };
}
