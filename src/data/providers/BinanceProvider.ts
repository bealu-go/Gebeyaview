import {
  AggTradeItem,
  Candle,
  FeedStatus,
  Instrument,
  OrderBookLevel,
  OrderBookSnapshot,
  TickerQuote,
} from '../../types/market';
import {
  CandleFetchResult,
  CandleRequestOptions,
  MarketDataProvider,
  normalizeCandles,
} from './MarketDataProvider';
import { EthiopianLocalProvider, generateSyntheticCandles } from './EthiopianLocalProvider';

const REST_BASE = 'https://api.binance.com/api/v3';
const WS_BASE = 'wss://stream.binance.com:9443';

function parseBinanceKlines(raw: unknown[][]): Candle[] {
  return normalizeCandles(
    raw.map((k) => ({
      time: Math.floor(Number(k[0]) / 1000),
      open: Number(k[1]),
      high: Number(k[2]),
      low: Number(k[3]),
      close: Number(k[4]),
      volume: Number(k[5]),
    }))
  );
}

function buildOrderBookSnapshot(
  symbolId: string,
  rawBids: [string, string][],
  rawAsks: [string, string][]
): OrderBookSnapshot {
  let bidAcc = 0;
  const bids: OrderBookLevel[] = rawBids.map(([p, q]) => {
    const size = Number(q);
    bidAcc += size;
    return { price: Number(p), size, total: bidAcc };
  });
  let askAcc = 0;
  const asks: OrderBookLevel[] = rawAsks.map(([p, q]) => {
    const size = Number(q);
    askAcc += size;
    return { price: Number(p), size, total: askAcc };
  });
  const bestBid = bids[0]?.price ?? 0;
  const bestAsk = asks[0]?.price ?? 0;
  const mid = (bestBid + bestAsk) / 2;
  const spread = Math.max(0, bestAsk - bestBid);
  return {
    symbolId,
    bids,
    asks,
    spread,
    spreadPct: mid > 0 ? (spread / mid) * 100 : 0,
    updatedAt: Date.now(),
  };
}

export class BinanceProvider implements MarketDataProvider {
  readonly id = 'binance';
  private fallback = new EthiopianLocalProvider();

  async fetchCandlesWithMeta(opts: CandleRequestOptions): Promise<CandleFetchResult> {
    const limit = opts.limit ?? (opts.lowBandwidth ? 240 : 600);
    if (opts.timeframe === '5s' || opts.timeframe === '15s') {
      const candles = normalizeCandles(
        generateSyntheticCandles(opts.instrument, opts.timeframe, limit)
      );
      return {
        candles,
        provenance: {
          sourceType: 'simulated',
          providerLabel: 'Synthetic Sub-Minute Model',
          fallbackReason: `Exchange does not publish native ${opts.timeframe} klines`,
          fetchedAt: Date.now(),
          candleCount: candles.length,
        },
      };
    }

    const qs = new URLSearchParams({
      symbol: opts.instrument.id,
      interval: opts.timeframe,
      limit: String(limit),
    });
    if (opts.endTimeMs) qs.set('endTime', String(opts.endTimeMs));

    // Try Express proxy cache first
    try {
      const proxyRes = await fetch(`/api/market/klines?${qs.toString()}`);
      if (proxyRes.ok) {
        const json = (await proxyRes.json()) as {
          candles?: Candle[];
          fetchedAt?: number;
        };
        if (Array.isArray(json.candles) && json.candles.length > 0) {
          const candles = normalizeCandles(json.candles);
          return {
            candles,
            provenance: {
              sourceType: opts.lowBandwidth ? 'delayed' : 'live',
              providerLabel: 'Binance Spot (Cached Proxy)',
              fetchedAt: json.fetchedAt ?? Date.now(),
              candleCount: candles.length,
            },
          };
        }
      }
    } catch {
      // Fall through to direct Binance REST
    }

    try {
      const url = `${REST_BASE}/klines?${qs.toString()}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = (await res.json()) as unknown[][];
      const candles = parseBinanceKlines(raw);
      return {
        candles,
        provenance: {
          sourceType: opts.lowBandwidth ? 'delayed' : 'live',
          providerLabel: 'Binance Spot REST',
          fetchedAt: Date.now(),
          candleCount: candles.length,
        },
      };
    } catch (err) {
      const candles = normalizeCandles(
        generateSyntheticCandles(opts.instrument, opts.timeframe, limit)
      );
      return {
        candles,
        provenance: {
          sourceType: 'simulated',
          providerLabel: 'Synthetic Fallback',
          fallbackReason:
            err instanceof Error ? `Upstream unreachable (${err.message})` : 'Upstream unreachable',
          fetchedAt: Date.now(),
          candleCount: candles.length,
        },
      };
    }
  }

  async fetchCandles(opts: CandleRequestOptions): Promise<Candle[]> {
    const res = await this.fetchCandlesWithMeta(opts);
    return res.candles;
  }

  subscribeCandles(
    opts: CandleRequestOptions,
    onCandle: (candle: Candle) => void,
    onStatus: (status: FeedStatus) => void
  ): () => void {
    if (opts.timeframe === '5s' || opts.timeframe === '15s') {
      return this.fallback.subscribeCandles(opts, onCandle, onStatus);
    }

    if (opts.lowBandwidth) {
      onStatus('low-bandwidth');
      const timer = window.setInterval(async () => {
        try {
          const url = `/api/market/klines?symbol=${encodeURIComponent(
            opts.instrument.id
          )}&interval=${opts.timeframe}&limit=2`;
          const res = await fetch(url);
          if (!res.ok) return;
          const json = (await res.json()) as { candles?: Candle[] };
          const last = json.candles?.[json.candles.length - 1];
          if (last) onCandle(last);
        } catch {
          // ignore transient network errors
        }
      }, 12000);
      return () => window.clearInterval(timer);
    }

    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let restPollTimer: number | null = null;
    let wsRetryTimer: number | null = null;
    let fallbackCleanup: (() => void) | null = null;
    let failures = 0;
    let restFailures = 0;

    const clearTimers = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (restPollTimer !== null) {
        window.clearInterval(restPollTimer);
        restPollTimer = null;
      }
      if (wsRetryTimer !== null) {
        window.clearTimeout(wsRetryTimer);
        wsRetryTimer = null;
      }
    };

    const startRestPolling = () => {
      if (closed || restPollTimer !== null) return;
      onStatus('low-bandwidth');

      const pollOnce = async () => {
        if (closed) return;
        try {
          const res = await fetch(
            `/api/market/klines?symbol=${encodeURIComponent(
              opts.instrument.id
            )}&interval=${encodeURIComponent(opts.timeframe)}&limit=3`
          );
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json = (await res.json()) as { candles?: Candle[] };
          const list = (json.candles ?? []).filter(
            (bar) =>
              bar &&
              Number.isFinite(bar.time) &&
              Number.isFinite(bar.open) &&
              Number.isFinite(bar.high) &&
              Number.isFinite(bar.low) &&
              Number.isFinite(bar.close) &&
              bar.open > 0 &&
              bar.close > 0
          );
          if (list.length > 0) {
            restFailures = 0;
            onStatus('low-bandwidth');
            for (const bar of list) {
              onCandle(bar);
            }
          }
        } catch {
          restFailures += 1;
          if (restFailures >= 4 && !fallbackCleanup) {
            if (restPollTimer !== null) {
              window.clearInterval(restPollTimer);
              restPollTimer = null;
            }
            fallbackCleanup = this.fallback.subscribeCandles(opts, onCandle, onStatus);
          }
        }
      };

      void pollOnce();
      restPollTimer = window.setInterval(pollOnce, 2500);
      // Periodically probe WebSocket recovery
      wsRetryTimer = window.setTimeout(() => {
        if (closed) return;
        failures = 0;
        connect();
      }, 30000);
    };

    const connect = () => {
      if (closed) return;
      onStatus(failures > 0 ? 'reconnecting' : 'connecting');
      const streamUrl = `${WS_BASE}/ws/${opts.instrument.id.toLowerCase()}@kline_${opts.timeframe}`;
      try {
        ws = new WebSocket(streamUrl);
      } catch {
        startRestPolling();
        return;
      }

      ws.onopen = () => {
        if (closed) return;
        failures = 0;
        restFailures = 0;
        if (restPollTimer !== null) {
          window.clearInterval(restPollTimer);
          restPollTimer = null;
        }
        if (wsRetryTimer !== null) {
          window.clearTimeout(wsRetryTimer);
          wsRetryTimer = null;
        }
        if (fallbackCleanup) {
          fallbackCleanup();
          fallbackCleanup = null;
        }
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
          const open = Number(k.o);
          const high = Number(k.h);
          const low = Number(k.l);
          const close = Number(k.c);
          const volume = Number(k.v);
          const time = Math.floor(k.t / 1000);
          if (
            Number.isFinite(time) &&
            Number.isFinite(open) &&
            Number.isFinite(high) &&
            Number.isFinite(low) &&
            Number.isFinite(close) &&
            open > 0 &&
            high > 0 &&
            low > 0 &&
            close > 0
          ) {
            onCandle({
              time,
              open,
              high: Math.max(high, open, close),
              low: Math.min(low, open, close),
              close,
              volume: Number.isFinite(volume) ? volume : 0,
            });
          }
        } catch {
          // ignore malformed WS frames
        }
      };

      ws.onerror = () => {
        // handled in onclose
      };

      ws.onclose = () => {
        if (closed) return;
        failures += 1;
        if (failures >= 3) {
          startRestPolling();
          return;
        }
        onStatus('reconnecting');
        reconnectTimer = window.setTimeout(connect, 2500);
      };
    };

    connect();

    return () => {
      closed = true;
      clearTimers();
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

    const mapTickers = (
      arr: Array<{
        symbol: string;
        lastPrice: string;
        openPrice: string;
        highPrice: string;
        lowPrice: string;
        priceChange: string;
        priceChangePercent: string;
        volume: string;
        quoteVolume: string;
      }>
    ) => {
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
    };

    try {
      const proxyRes = await fetch(
        `/api/market/tickers?symbols=${encodeURIComponent(symbols.join(','))}`
      );
      if (proxyRes.ok) {
        const json = (await proxyRes.json()) as { tickers?: any[] };
        if (Array.isArray(json.tickers) && json.tickers.length > 0) {
          return mapTickers(json.tickers);
        }
      }
    } catch {
      // Fallback to direct REST
    }

    try {
      const url = `${REST_BASE}/ticker/24hr?symbols=${encodeURIComponent(
        JSON.stringify(symbols)
      )}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const arr = await res.json();
      return mapTickers(arr);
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
    let pollInterval: number | null = null;
    let reconnectTimer: number | null = null;
    let wsFailures = 0;

    const clearTimers = () => {
      if (pollInterval !== null) {
        window.clearInterval(pollInterval);
        pollInterval = null;
      }
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const refreshAll = async () => {
      const quotes = await this.fetchQuotes(instruments);
      if (closed) return;
      Object.values(quotes).forEach(onQuote);
    };

    const startRestPolling = () => {
      if (closed || pollInterval !== null) return;
      void refreshAll();
      pollInterval = window.setInterval(() => {
        void refreshAll();
      }, lowBandwidth ? 15000 : 4000);
      // Periodically probe WebSocket recovery every 30s without duplicating timers
      if (reconnectTimer === null) {
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, 30000);
      }
    };

    void refreshAll();

    if (lowBandwidth) {
      pollInterval = window.setInterval(() => {
        void refreshAll();
      }, 15000);
      return () => {
        closed = true;
        clearTimers();
      };
    }

    const streams = instruments.map((i) => `${i.id.toLowerCase()}@miniTicker`).join('/');
    const connect = () => {
      if (closed) return;
      try {
        ws = new WebSocket(`${WS_BASE}/stream?streams=${streams}`);
      } catch {
        wsFailures += 1;
        startRestPolling();
        return;
      }

      ws.onopen = () => {
        if (closed) return;
        wsFailures = 0;
        if (pollInterval !== null) {
          window.clearInterval(pollInterval);
          pollInterval = null;
        }
      };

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
        if (closed) return;
        wsFailures += 1;
        if (wsFailures >= 2) {
          startRestPolling();
          return;
        }
        if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, 3500);
      };
    };

    connect();

    return () => {
      closed = true;
      clearTimers();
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
      const proxyRes = await fetch(
        `/api/market/depth?symbol=${encodeURIComponent(instrument.id)}&limit=15`
      );
      if (proxyRes.ok) {
        const data = (await proxyRes.json()) as {
          bids: [string, string][];
          asks: [string, string][];
        };
        if (Array.isArray(data.bids) && Array.isArray(data.asks)) {
          return buildOrderBookSnapshot(instrument.id, data.bids, data.asks);
        }
      }
    } catch {
      // fall through
    }

    try {
      const url = `${REST_BASE}/depth?symbol=${encodeURIComponent(instrument.id)}&limit=15`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        bids: [string, string][];
        asks: [string, string][];
      };
      return buildOrderBookSnapshot(instrument.id, data.bids, data.asks);
    } catch {
      return this.fallback.fetchOrderBook(instrument);
    }
  }

  subscribeOrderFlow(
    instrument: Instrument,
    onDepth: (snapshot: OrderBookSnapshot) => void,
    onTrade: (trade: AggTradeItem) => void,
    onStatus: (state: 'connecting' | 'live' | 'unavailable') => void
  ): () => void {
    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pollInterval: number | null = null;
    let wsFailures = 0;

    const clearTimers = () => {
      if (pollInterval !== null) {
        window.clearInterval(pollInterval);
        pollInterval = null;
      }
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const pollDepthOnce = async () => {
      try {
        const snap = await this.fetchOrderBook(instrument);
        if (!closed) {
          onDepth(snap);
          onStatus('live');
        }
      } catch {
        if (!closed) onStatus('unavailable');
      }
    };

    const startDepthPolling = () => {
      if (closed || pollInterval !== null) return;
      void pollDepthOnce();
      pollInterval = window.setInterval(() => {
        void pollDepthOnce();
      }, 3000);
      if (reconnectTimer === null) {
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, 30000);
      }
    };

    onStatus('connecting');
    void pollDepthOnce();

    const sym = instrument.id.toLowerCase();
    const connect = () => {
      if (closed) return;
      try {
        ws = new WebSocket(`${WS_BASE}/stream?streams=${sym}@depth20@100ms/${sym}@aggTrade`);
      } catch {
        wsFailures += 1;
        startDepthPolling();
        return;
      }

      ws.onopen = () => {
        if (closed) return;
        wsFailures = 0;
        if (pollInterval !== null) {
          window.clearInterval(pollInterval);
          pollInterval = null;
        }
        onStatus('live');
      };

      ws.onmessage = (ev) => {
        if (closed) return;
        try {
          const msg = JSON.parse(ev.data) as {
            stream?: string;
            data?: Record<string, unknown>;
          };
          const d = msg.data;
          if (!d) return;
          if (msg.stream?.includes('@depth20')) {
            const bids = d.bids as [string, string][] | undefined;
            const asks = d.asks as [string, string][] | undefined;
            if (Array.isArray(bids) && Array.isArray(asks)) {
              onDepth(buildOrderBookSnapshot(instrument.id, bids, asks));
            }
          } else if (msg.stream?.includes('@aggTrade')) {
            const price = Number(d.p);
            const qty = Number(d.q);
            const id = Number(d.a);
            const time = Number(d.T);
            const isBuyerMaker = Boolean(d.m);
            if (Number.isFinite(price) && Number.isFinite(qty)) {
              onTrade({
                id,
                price,
                qty,
                quoteQty: price * qty,
                time,
                isBuyerMaker,
              });
            }
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        if (closed) return;
        wsFailures += 1;
        if (wsFailures >= 2) {
          startDepthPolling();
          return;
        }
        onStatus('connecting');
        if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, 3500);
      };
    };

    connect();

    return () => {
      closed = true;
      clearTimers();
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }

  async searchAllUsdtSymbols(): Promise<string[]> {
    try {
      const proxyRes = await fetch('/api/market/symbols');
      if (proxyRes.ok) {
        const json = (await proxyRes.json()) as { symbols?: string[] };
        if (Array.isArray(json.symbols) && json.symbols.length > 0) {
          return json.symbols;
        }
      }
    } catch {
      // fall through
    }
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
