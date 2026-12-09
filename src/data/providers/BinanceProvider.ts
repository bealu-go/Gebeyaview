import {
  Candle,
  FeedStatus,
  Instrument,
  OrderBookLevel,
  OrderBookSnapshot,
  TickerQuote,
} from '../../types/market';
import { CandleRequestOptions, MarketDataProvider } from './MarketDataProvider';
import { EthiopianLocalProvider, generateSyntheticCandles } from './EthiopianLocalProvider';

const REST_BASE = 'https://api.binance.com/api/v3';
const WS_BASE = 'wss://stream.binance.com:9443';

export class BinanceProvider implements MarketDataProvider {
  readonly id = 'binance';
  private fallback = new EthiopianLocalProvider();

  async fetchCandles(opts: CandleRequestOptions): Promise<Candle[]> {
    const limit = opts.lowBandwidth ? 240 : 600;
    if (opts.timeframe === '5s' || opts.timeframe === '15s') {
      return generateSyntheticCandles(opts.instrument, opts.timeframe, limit);
    }
    const url = `${REST_BASE}/klines?symbol=${encodeURIComponent(
      opts.instrument.id
    )}&interval=${opts.timeframe}&limit=${limit}`;

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = (await res.json()) as unknown[][];
      return raw.map((k) => ({
        time: Math.floor(Number(k[0]) / 1000),
        open: Number(k[1]),
        high: Number(k[2]),
        low: Number(k[3]),
        close: Number(k[4]),
        volume: Number(k[5]),
      }));
    } catch {
      return generateSyntheticCandles(opts.instrument, opts.timeframe, limit);
    }
  }

  subscribeCandles(
    opts: CandleRequestOptions,
    onCandle: (candle: Candle) => void,
    onStatus: (status: FeedStatus) => void
  ): () => void {
    if (opts.lowBandwidth) {
      onStatus('low-bandwidth');
      const timer = window.setInterval(async () => {
        try {
          const url = `${REST_BASE}/klines?symbol=${encodeURIComponent(
            opts.instrument.id
          )}&interval=${opts.timeframe}&limit=2`;
          const res = await fetch(url);
          if (!res.ok) return;
          const raw = (await res.json()) as unknown[][];
          const last = raw[raw.length - 1];
          if (last) {
            onCandle({
              time: Math.floor(Number(last[0]) / 1000),
              open: Number(last[1]),
              high: Number(last[2]),
              low: Number(last[3]),
              close: Number(last[4]),
              volume: Number(last[5]),
            });
          }
        } catch {
          // ignore transient network errors
        }
      }, 12000);
      return () => window.clearInterval(timer);
    }

    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let fallbackCleanup: (() => void) | null = null;
    let failures = 0;

    const connect = () => {
      if (closed) return;
      onStatus(failures > 0 ? 'reconnecting' : 'connecting');
      const streamUrl = `${WS_BASE}/ws/${opts.instrument.id.toLowerCase()}@kline_${opts.timeframe}`;
      try {
        ws = new WebSocket(streamUrl);
      } catch {
        fallbackCleanup = this.fallback.subscribeCandles(opts, onCandle, onStatus);
        return;
      }

      ws.onopen = () => {
        if (closed) return;
        failures = 0;
        onStatus('live');
      };

      ws.onmessage = (ev) => {
        if (closed) return;
        try {
          const parsed = JSON.parse(ev.data) as {
            k?: { t: number; o: string; h: string; l: string; c: string; v: string };
          };
          if (!parsed.k) return;
          const k = parsed.k;
          onCandle({
            time: Math.floor(k.t / 1000),
            open: Number(k.o),
            high: Number(k.h),
            low: Number(k.l),
            close: Number(k.c),
            volume: Number(k.v),
          });
        } catch {
          // ignore
        }
      };

      ws.onerror = () => {
        failures += 1;
      };

      ws.onclose = () => {
        if (closed) return;
        failures += 1;
        if (failures >= 3) {
          onStatus('offline');
          return;
        }
        onStatus('reconnecting');
        reconnectTimer = window.setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (fallbackCleanup) fallbackCleanup();
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }

  async fetchQuotes(instruments: Instrument[]): Promise<Record<string, TickerQuote>> {
    if (instruments.length === 0) return {};
    const symbols = instruments.map((i) => i.id);
    try {
      const url = `${REST_BASE}/ticker/24hr?symbols=${encodeURIComponent(
        JSON.stringify(symbols)
      )}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const arr = (await res.json()) as Array<{
        symbol: string;
        lastPrice: string;
        openPrice: string;
        highPrice: string;
        lowPrice: string;
        priceChange: string;
        priceChangePercent: string;
        volume: string;
        quoteVolume: string;
      }>;

      const out: Record<string, TickerQuote> = {};
      for (const t of arr) {
        const high = Number(t.highPrice);
        const low = Number(t.lowPrice);
        out[t.symbol] = {
          id: t.symbol,
          price: Number(t.lastPrice),
          open24h: Number(t.openPrice),
          high24h: high,
          low24h: low,
          change24h: Number(t.priceChange),
          changePct24h: Number(t.priceChangePercent),
          volume24h: Number(t.volume),
          quoteVolume24h: Number(t.quoteVolume),
          volatilityPct: low > 0 ? ((high - low) / low) * 100 : 0,
          updatedAt: Date.now(),
        };
      }
      return out;
    } catch {
      return this.fallback.fetchQuotes(instruments);
    }
  }

  subscribeQuotes(
    instruments: Instrument[],
    onQuote: (quote: TickerQuote) => void,
    lowBandwidth?: boolean
  ): () => void {
    if (instruments.length === 0) return () => {};

    let closed = false;
    let ws: WebSocket | null = null;
    let pollTimer: number | null = null;

    const refreshAll = async () => {
      const quotes = await this.fetchQuotes(instruments);
      if (closed) return;
      Object.values(quotes).forEach(onQuote);
    };

    refreshAll();

    if (lowBandwidth) {
      pollTimer = window.setInterval(refreshAll, 15000);
      return () => {
        closed = true;
        if (pollTimer !== null) window.clearInterval(pollTimer);
      };
    }

    const streams = instruments.map((i) => `${i.id.toLowerCase()}@miniTicker`).join('/');
    const connect = () => {
      if (closed) return;
      try {
        ws = new WebSocket(`${WS_BASE}/stream?streams=${streams}`);
      } catch {
        return;
      }

      ws.onmessage = (ev) => {
        if (closed) return;
        try {
          const payload = JSON.parse(ev.data) as {
            data?: { s: string; c: string; o: string; h: string; l: string; v: string; q: string };
          };
          const d = payload.data;
          if (!d) return;
          const price = Number(d.c);
          const open = Number(d.o);
          const high = Number(d.h);
          const low = Number(d.l);
          const chg = price - open;
          onQuote({
            id: d.s,
            price,
            open24h: open,
            high24h: high,
            low24h: low,
            change24h: chg,
            changePct24h: open > 0 ? (chg / open) * 100 : 0,
            volume24h: Number(d.v),
            quoteVolume24h: Number(d.q),
            volatilityPct: low > 0 ? ((high - low) / low) * 100 : 0,
            updatedAt: Date.now(),
          });
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        if (!closed) {
          pollTimer = window.setTimeout(connect, 4000);
        }
      };
    };

    connect();

    return () => {
      closed = true;
      if (pollTimer !== null) window.clearTimeout(pollTimer);
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }

  async fetchOrderBook(instrument: Instrument): Promise<OrderBookSnapshot> {
    try {
      const url = `${REST_BASE}/depth?symbol=${encodeURIComponent(instrument.id)}&limit=10`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        bids: [string, string][];
        asks: [string, string][];
      };
      let bidAcc = 0;
      const bids: OrderBookLevel[] = data.bids.map(([p, q]) => {
        const size = Number(q);
        bidAcc += size;
        return { price: Number(p), size, total: bidAcc };
      });
      let askAcc = 0;
      const asks: OrderBookLevel[] = data.asks.map(([p, q]) => {
        const size = Number(q);
        askAcc += size;
        return { price: Number(p), size, total: askAcc };
      });
      const bestBid = bids[0]?.price ?? 0;
      const bestAsk = asks[0]?.price ?? 0;
      const mid = (bestBid + bestAsk) / 2;
      const spread = Math.max(0, bestAsk - bestBid);
      return {
        symbolId: instrument.id,
        bids,
        asks,
        spread,
        spreadPct: mid > 0 ? (spread / mid) * 100 : 0,
        updatedAt: Date.now(),
      };
    } catch {
      return this.fallback.fetchOrderBook(instrument);
    }
  }

  async searchAllUsdtSymbols(): Promise<string[]> {
    try {
      const res = await fetch(`${REST_BASE}/ticker/price`);
      if (!res.ok) return [];
      const arr = (await res.json()) as Array<{ symbol: string }>;
      return arr.map((x) => x.symbol).filter((s) => s.endsWith('USDT'));
    } catch {
      return [];
    }
  }
}
