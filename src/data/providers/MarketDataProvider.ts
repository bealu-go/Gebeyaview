import {
  Candle,
  FeedProvenance,
  FeedStatus,
  Instrument,
  OrderBookSnapshot,
  TickerQuote,
  Timeframe,
} from '../../types/market';

export interface CandleRequestOptions {
  instrument: Instrument;
  timeframe: Timeframe;
  tzOffsetHours: number;
  lowBandwidth?: boolean;
  endTimeMs?: number;
  limit?: number;
}

export interface CandleFetchResult {
  candles: Candle[];
  provenance: FeedProvenance;
}

export function normalizeCandles(raw: Candle[]): Candle[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const byTime = new Map<number, Candle>();
  for (const c of raw) {
    if (
      !c ||
      !Number.isFinite(c.time) ||
      !Number.isFinite(c.open) ||
      !Number.isFinite(c.high) ||
      !Number.isFinite(c.low) ||
      !Number.isFinite(c.close) ||
      c.open <= 0 ||
      c.close <= 0
    ) {
      continue;
    }
    const time = Math.floor(c.time);
    const high = Math.max(c.high, c.open, c.close);
    const low = Math.min(c.low, c.open, c.close);
    const volume = Number.isFinite(c.volume) && c.volume >= 0 ? c.volume : 0;
    byTime.set(time, { time, open: c.open, high, low, close: c.close, volume });
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

export interface MarketDataProvider {
  readonly id: string;
  fetchCandles(opts: CandleRequestOptions): Promise<Candle[]>;
  fetchCandlesWithMeta?(opts: CandleRequestOptions): Promise<CandleFetchResult>;
  subscribeCandles(
    opts: CandleRequestOptions,
    onCandle: (candle: Candle) => void,
    onStatus: (status: FeedStatus) => void
  ): () => void;
  fetchQuotes(instruments: Instrument[]): Promise<Record<string, TickerQuote>>;
  subscribeQuotes(
    instruments: Instrument[],
    onQuote: (quote: TickerQuote) => void,
    lowBandwidth?: boolean
  ): () => void;
  fetchOrderBook(instrument: Instrument): Promise<OrderBookSnapshot>;
}
