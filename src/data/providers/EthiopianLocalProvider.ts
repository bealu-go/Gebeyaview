import {
  Candle,
  FeedStatus,
  Instrument,
  OrderBookLevel,
  OrderBookSnapshot,
  TickerQuote,
  Timeframe,
} from '../../types/market';
import { TIMEFRAMES } from '../catalog';
import { CandleRequestOptions, MarketDataProvider } from './MarketDataProvider';

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function nextRand(state: { s: number }): number {
  state.s = (Math.imul(1664525, state.s) + 1013904223) >>> 0;
  return state.s / 4294967296;
}

function timeframeSeconds(tf: Timeframe): number {
  return TIMEFRAMES.find((t) => t.id === tf)?.seconds ?? 900;
}

export function generateSyntheticCandles(
  instrument: Instrument,
  tf: Timeframe,
  count = 260
): Candle[] {
  const step = timeframeSeconds(tf);
  const nowSec = Math.floor(Date.now() / 1000);
  const alignedEnd = Math.floor(nowSec / step) * step;
  const start = alignedEnd - count * step;

  const basePrice = instrument.referencePrice ?? 100;
  const rng = { s: hashSeed(`${instrument.id}:${tf}`) };
  const volatility = 0.0065;

  let price = basePrice * (0.95 + nextRand(rng) * 0.07);
  const candles: Candle[] = [];

  for (let i = 0; i < count; i++) {
    const t = start + i * step;
    const drift = (basePrice - price) * 0.015;
    const shock = (nextRand(rng) - 0.492) * price * volatility * 2;
    const open = price;
    const close = Math.max(basePrice * 0.25, open + drift + shock);
    const wickScale = price * volatility * (0.4 + nextRand(rng) * 1.1);
    const high = Math.max(open, close) + wickScale * nextRand(rng);
    const low = Math.max(0.0001, Math.min(open, close) - wickScale * nextRand(rng));
    const volume = 2400 * (0.4 + nextRand(rng) * 2.1);

    candles.push({
      time: t,
      open: Number(open.toFixed(6)),
      high: Number(high.toFixed(6)),
      low: Number(low.toFixed(6)),
      close: Number(close.toFixed(6)),
      volume: Number(volume.toFixed(2)),
    });
    price = close;
  }

  return candles;
}

export class EthiopianLocalProvider implements MarketDataProvider {
  readonly id = 'ethiopia-local';
  private latestCandles = new Map<string, Candle>();

  private cacheKey(instrumentId: string, tf: Timeframe): string {
    return `${instrumentId}:${tf}`;
  }

  async fetchCandles(opts: CandleRequestOptions): Promise<Candle[]> {
    const count = opts.lowBandwidth ? 160 : 320;
    const list = generateSyntheticCandles(opts.instrument, opts.timeframe, count);
    if (list.length > 0) {
      this.latestCandles.set(this.cacheKey(opts.instrument.id, opts.timeframe), {
        ...list[list.length - 1],
      });
    }
    return list;
  }

  subscribeCandles(
    opts: CandleRequestOptions,
    onCandle: (candle: Candle) => void,
    onStatus: (status: FeedStatus) => void
  ): () => void {
    onStatus('reference');
    const step = timeframeSeconds(opts.timeframe);
    const intervalMs = opts.lowBandwidth ? 8000 : 2800;
    const key = this.cacheKey(opts.instrument.id, opts.timeframe);

    if (!this.latestCandles.has(key)) {
      const seed = generateSyntheticCandles(opts.instrument, opts.timeframe, 2);
      if (seed.length > 0) {
        this.latestCandles.set(key, { ...seed[seed.length - 1] });
      }
    }

    const timer = window.setInterval(() => {
      const existing = this.latestCandles.get(key);
      if (!existing) return;

      const nowAligned = Math.floor(Math.floor(Date.now() / 1000) / step) * step;
      const delta = (Math.random() - 0.495) * existing.close * 0.0012;
      const nextClose = Math.max(0.01, existing.close + delta);

      let updated: Candle;
      if (nowAligned > existing.time) {
        updated = {
          time: nowAligned,
          open: existing.close,
          high: Math.max(existing.close, nextClose),
          low: Math.min(existing.close, nextClose),
          close: nextClose,
          volume: existing.volume * 0.25,
        };
      } else {
        updated = {
          ...existing,
          high: Math.max(existing.high, nextClose),
          low: Math.min(existing.low, nextClose),
          close: nextClose,
          volume: existing.volume + Math.random() * 140,
        };
      }
      this.latestCandles.set(key, updated);
      onCandle(updated);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }

  async fetchQuotes(instruments: Instrument[]): Promise<Record<string, TickerQuote>> {
    const out: Record<string, TickerQuote> = {};
    for (const inst of instruments) {
      const candles = generateSyntheticCandles(inst, '1h', 26);
      const last = candles[candles.length - 1];
      const open24 = candles[0]?.open ?? last.open;
      const high24 = Math.max(...candles.map((c) => c.high));
      const low24 = Math.min(...candles.map((c) => c.low));
      const vol24 = candles.reduce((acc, c) => acc + c.volume, 0);
      const chg = last.close - open24;
      const pct = open24 ? (chg / open24) * 100 : 0;
      const volatilityPct = low24 ? ((high24 - low24) / low24) * 100 : 0;

      out[inst.id] = {
        id: inst.id,
        price: last.close,
        open24h: open24,
        high24h: high24,
        low24h: low24,
        change24h: chg,
        changePct24h: pct,
        volume24h: vol24,
        quoteVolume24h: vol24 * last.close,
        volatilityPct,
        updatedAt: Date.now(),
      };
    }
    return out;
  }

  subscribeQuotes(
    instruments: Instrument[],
    onQuote: (quote: TickerQuote) => void,
    lowBandwidth?: boolean
  ): () => void {
    const quotesMap = new Map<string, TickerQuote>();
    this.fetchQuotes(instruments).then((initial) => {
      Object.values(initial).forEach((q) => {
        quotesMap.set(q.id, q);
        onQuote(q);
      });
    });

    const timer = window.setInterval(() => {
      for (const inst of instruments) {
        const prev = quotesMap.get(inst.id);
        if (!prev) continue;
        const nextPrice = Math.max(
          0.01,
          prev.price + (Math.random() - 0.495) * prev.price * 0.001
        );
        const chg = nextPrice - prev.open24h;
        const next: TickerQuote = {
          ...prev,
          price: nextPrice,
          high24h: Math.max(prev.high24h, nextPrice),
          low24h: Math.min(prev.low24h, nextPrice),
          change24h: chg,
          changePct24h: prev.open24h ? (chg / prev.open24h) * 100 : 0,
          updatedAt: Date.now(),
        };
        quotesMap.set(inst.id, next);
        onQuote(next);
      }
    }, lowBandwidth ? 10000 : 3500);

    return () => window.clearInterval(timer);
  }

  async fetchOrderBook(instrument: Instrument): Promise<OrderBookSnapshot> {
    let cachedMid: number | undefined = this.latestCandles.get(`${instrument.id}:15m`)?.close;
    if (cachedMid === undefined) {
      for (const [k, c] of this.latestCandles.entries()) {
        if (k.startsWith(`${instrument.id}:`)) {
          cachedMid = c.close;
          break;
        }
      }
    }
    const mid = cachedMid ?? instrument.referencePrice ?? 100;
    const step = mid * 0.001;
    const bids: OrderBookLevel[] = [];
    const asks: OrderBookLevel[] = [];
    for (let i = 1; i <= 8; i++) {
      bids.push({ price: mid - step * i, size: 10 * i, total: 10 * i });
      asks.push({ price: mid + step * i, size: 10 * i, total: 10 * i });
    }
    return {
      symbolId: instrument.id,
      bids,
      asks,
      spread: step * 2,
      spreadPct: 0.2,
      updatedAt: Date.now(),
    };
  }
}
