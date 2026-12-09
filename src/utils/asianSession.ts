import { AsianSessionSettings, Candle } from '../types/market';

export interface AsianSessionRange {
  key: string;
  boxStartTime: number;
  boxEndTime: number;
  rayEndTime: number;
  high: number;
  low: number;
  midnightTime: number | null;
  midnightOpen: number | null;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(41, 98, 255, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return `rgba(41, 98, 255, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function computeAsianSessions(
  candles: Candle[],
  settings: AsianSessionSettings,
  timeframeSeconds: number
): AsianSessionRange[] {
  if (candles.length === 0 || timeframeSeconds >= 86400) return [];

  const offsetSec = settings.utcOffsetHours * 3600;
  const startMin = settings.startHour * 60 + settings.startMinute;
  const endMin = settings.endHour * 60 + settings.endMinute;
  const midnightMin = settings.midnightHour * 60 + settings.midnightMinute;
  const wrapsMidnight = endMin <= startMin;

  interface Bucket {
    anchorDayMs: number;
    boxStartTime: number;
    boxEndTime: number;
    high: number;
    low: number;
    midnightTargetUtc: number;
    midnightTime: number | null;
    midnightOpen: number | null;
  }

  const buckets = new Map<number, Bucket>();

  for (const c of candles) {
    const shifted = new Date((c.time + offsetSec) * 1000);
    const y = shifted.getUTCFullYear();
    const m = shifted.getUTCMonth();
    const day = shifted.getUTCDate();
    const minOfDay = shifted.getUTCHours() * 60 + shifted.getUTCMinutes();

    let anchorDayMs: number | null = null;
    if (wrapsMidnight) {
      if (minOfDay >= startMin) {
        anchorDayMs = Date.UTC(y, m, day);
      } else if (minOfDay < endMin) {
        anchorDayMs = Date.UTC(y, m, day - 1);
      }
    } else {
      if (minOfDay >= startMin && minOfDay < endMin) {
        anchorDayMs = Date.UTC(y, m, day);
      }
    }

    if (anchorDayMs === null) continue;

    let bucket = buckets.get(anchorDayMs);
    if (!bucket) {
      const boxStartUtc =
        (anchorDayMs + startMin * 60_000) / 1000 - offsetSec;
      const endDayOffsetMs = wrapsMidnight ? 86_400_000 : 0;
      const boxEndUtc =
        (anchorDayMs + endDayOffsetMs + endMin * 60_000) / 1000 - offsetSec;
      const midnightDayOffsetMs =
        midnightMin < startMin || (midnightMin === 0 && startMin > 0)
          ? 86_400_000
          : 0;
      const midnightTargetUtc =
        (anchorDayMs + midnightDayOffsetMs + midnightMin * 60_000) / 1000 -
        offsetSec;

      bucket = {
        anchorDayMs,
        boxStartTime: boxStartUtc,
        boxEndTime: boxEndUtc,
        high: c.high,
        low: c.low,
        midnightTargetUtc,
        midnightTime: null,
        midnightOpen: null,
      };
      buckets.set(anchorDayMs, bucket);
    } else {
      if (c.high > bucket.high) bucket.high = c.high;
      if (c.low < bucket.low) bucket.low = c.low;
    }
  }

  const sorted = Array.from(buckets.values()).sort(
    (a, b) => a.anchorDayMs - b.anchorDayMs
  );

  let cIdx = 0;
  for (const b of sorted) {
    while (cIdx < candles.length && candles[cIdx].time < b.midnightTargetUtc) {
      cIdx++;
    }
    if (
      cIdx < candles.length &&
      candles[cIdx].time < b.midnightTargetUtc + 86400
    ) {
      b.midnightTime = candles[cIdx].time;
      b.midnightOpen = candles[cIdx].open;
    }
  }

  const lastCandleTime = candles[candles.length - 1].time;

  const allRanges = sorted.map((b, idx) => {
    const next = sorted[idx + 1];
    const rayEndTime = next
      ? next.boxStartTime
      : Math.max(b.boxEndTime, lastCandleTime + timeframeSeconds * 10);

    return {
      key: String(b.anchorDayMs),
      boxStartTime: b.boxStartTime,
      boxEndTime: Math.max(b.boxEndTime, b.boxStartTime + timeframeSeconds),
      rayEndTime,
      high: b.high,
      low: b.low,
      midnightTime: b.midnightTime,
      midnightOpen: b.midnightOpen,
    };
  });

  const daysBack = settings.daysBack ?? 1;
  if (daysBack > 0 && allRanges.length > daysBack) {
    return allRanges.slice(-daysBack);
  }
  return allRanges;
}
