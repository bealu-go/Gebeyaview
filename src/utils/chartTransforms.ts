import { Candle, ChartType, PrecisionMode } from '../types/market';
import { precisionFor } from './indicators';

export function transformCandlesForType(candles: Candle[], chartType: ChartType): Candle[] {
  if (candles.length === 0) return [];
  if (chartType === 'heikin_ashi') {
    const out: Candle[] = [];
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const haClose = (c.open + c.high + c.low + c.close) / 4;
      const haOpen =
        i === 0 ? (c.open + c.close) / 2 : (out[i - 1].open + out[i - 1].close) / 2;
      const haHigh = Math.max(c.high, haOpen, haClose);
      const haLow = Math.min(c.low, haOpen, haClose);
      out.push({ ...c, open: haOpen, high: haHigh, low: haLow, close: haClose });
    }
    return out;
  }

  if (chartType === 'renko') {
    const lastPrice = candles[candles.length - 1].close;
    const boxSize = Math.max(0.0001, lastPrice * 0.0035);
    const out: Candle[] = [];
    let cur = Math.floor(candles[0].close / boxSize) * boxSize;
    for (const c of candles) {
      const diff = c.close - cur;
      if (Math.abs(diff) >= boxSize) {
        const dir = diff > 0 ? 1 : -1;
        const steps = Math.min(5, Math.floor(Math.abs(diff) / boxSize));
        for (let s = 0; s < steps; s++) {
          const open = cur;
          const close = cur + dir * boxSize;
          out.push({
            time: c.time + s,
            open,
            close,
            high: Math.max(open, close),
            low: Math.min(open, close),
            volume: c.volume,
          });
          cur = close;
        }
      } else {
        out.push({
          ...c,
          open: cur,
          close: cur,
          high: Math.max(cur, c.high),
          low: Math.min(cur, c.low),
        });
      }
    }
    // Ensure strictly ascending unique timestamps
    for (let i = 1; i < out.length; i++) {
      if (out[i].time <= out[i - 1].time) out[i].time = out[i - 1].time + 1;
    }
    return out;
  }

  if (chartType === 'kagi') {
    const out: Candle[] = [];
    let dir = 1;
    let pivot = candles[0].close;
    const revPct = 0.004;
    for (const c of candles) {
      const open = pivot;
      let close = open;
      if (dir > 0) {
        if (c.close > pivot) {
          close = c.close;
          pivot = c.close;
        } else if (c.close < pivot * (1 - revPct)) {
          dir = -1;
          close = c.close;
          pivot = c.close;
        }
      } else {
        if (c.close < pivot) {
          close = c.close;
          pivot = c.close;
        } else if (c.close > pivot * (1 + revPct)) {
          dir = 1;
          close = c.close;
          pivot = c.close;
        }
      }
      out.push({
        time: c.time,
        open,
        close,
        high: Math.max(open, close),
        low: Math.min(open, close),
        volume: c.volume,
      });
    }
    return out;
  }

  if (chartType === 'line_break') {
    const out: Candle[] = [];
    const lines: { high: number; low: number }[] = [];
    for (const c of candles) {
      const prev = out[out.length - 1];
      const open = prev ? prev.close : c.open;
      const win = lines.slice(-3);
      const maxH = win.length ? Math.max(...win.map((w) => w.high)) : c.open;
      const minL = win.length ? Math.min(...win.map((w) => w.low)) : c.open;
      let close = open;
      if (c.close > maxH || c.close < minL || lines.length === 0) {
        close = c.close;
        lines.push({ high: Math.max(open, close), low: Math.min(open, close) });
      }
      out.push({
        time: c.time,
        open,
        close,
        high: Math.max(open, close),
        low: Math.min(open, close),
        volume: c.volume,
      });
    }
    return out;
  }

  return candles;
}

export function formatWithPrecision(price: number, mode: PrecisionMode): string {
  if (!Number.isFinite(price)) return '--';
  if (mode.startsWith('1/')) {
    const denom = Number(mode.slice(2)) || 8;
    const whole = Math.trunc(price);
    const frac = Math.abs(price - whole);
    const num = Math.round(frac * denom);
    if (num === 0) return `${whole}`;
    if (num === denom) return `${whole + (price >= 0 ? 1 : -1)}`;
    return `${whole} ${num}/${denom}`;
  }
  const rawPrec = Number(mode);
  const prec =
    mode === 'auto'
      ? precisionFor(price)
      : Number.isFinite(rawPrec)
      ? Math.min(15, Math.max(0, Math.round(rawPrec)))
      : precisionFor(price);
  return price.toFixed(prec);
}

export function playTerminalBeep(kind: 'alert' | 'trade' = 'trade'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'alert' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(kind === 'alert' ? 880 : 660, ctx.currentTime);
    if (kind === 'alert') {
      osc.frequency.exponentialRampToValueAtTime(1180, ctx.currentTime + 0.14);
    }
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  } catch {
    // ignore audio restrictions
  }
}
