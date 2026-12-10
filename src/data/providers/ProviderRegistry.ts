import {
  AggTradeItem,
  Candle,
  FeedProvenance,
  FeedStatus,
  Instrument,
  OrderBookSnapshot,
  TickerQuote,
  Timeframe,
} from '../../types/market';
import { buildDynamicBinanceInstrument, CORE_INSTRUMENTS } from '../catalog';
import { BinanceProvider } from './BinanceProvider';
import { EthiopianLocalProvider } from './EthiopianLocalProvider';
import { CandleFetchResult, MarketDataProvider, normalizeCandles } from './MarketDataProvider';

const binanceProvider = new BinanceProvider();
const ethiopiaProvider = new EthiopianLocalProvider();

let cachedBinancePairs: string[] | null = null;

// Shared live candle subscription multiplexer so multi-chart panes share 1 socket per (symbol, tf)
interface SharedSub {
  listeners: Set<(c: Candle) => void>;
  statusListeners: Set<(s: FeedStatus) => void>;
  lastStatus: FeedStatus;
  cleanup: () => void;
}
const sharedCandleSubs = new Map<string, SharedSub>();

export function getInstrumentById(
  id: string,
  customInstruments: Record<string, Instrument> = {}
): Instrument {
  const known = CORE_INSTRUMENTS.find((i) => i.id === id) ?? customInstruments[id];
  if (known) return known;
  return buildDynamicBinanceInstrument(id);
}

export function resolveProvider(
  instrument: Instrument,
  sourceMode: 'auto' | 'binance' | 'local' | 'low-bandwidth'
): MarketDataProvider {
  if (sourceMode === 'local') return ethiopiaProvider;
  if (instrument.provider === 'ethiopia-local') return ethiopiaProvider;
  return binanceProvider;
}

export async function loadHistoricalCandlesWithMeta(
  instrument: Instrument,
  timeframe: Timeframe,
  sourceMode: 'auto' | 'binance' | 'local' | 'low-bandwidth',
  lowBandwidth: boolean
): Promise<CandleFetchResult> {
  const provider = resolveProvider(instrument, sourceMode);
  const opts = {
    instrument,
    timeframe,
    tzOffsetHours: 0,
    lowBandwidth: lowBandwidth || sourceMode === 'low-bandwidth',
  };
  if (provider.fetchCandlesWithMeta) {
    return provider.fetchCandlesWithMeta(opts);
  }
  const candles = normalizeCandles(await provider.fetchCandles(opts));
  const provenance: FeedProvenance = {
    sourceType: provider.id === 'ethiopia-local' ? 'simulated' : 'live',
    providerLabel: provider.id === 'ethiopia-local' ? 'Local Reference Model' : 'Binance Spot',
    fetchedAt: Date.now(),
    candleCount: candles.length,
  };
  return { candles, provenance };
}

export async function loadHistoricalCandles(
  instrument: Instrument,
  timeframe: Timeframe,
  sourceMode: 'auto' | 'binance' | 'local' | 'low-bandwidth',
  lowBandwidth: boolean
): Promise<Candle[]> {
  const res = await loadHistoricalCandlesWithMeta(
    instrument,
    timeframe,
    sourceMode,
    lowBandwidth
  );
  return res.candles;
}

// Fetch deeper history (up to ~1500 bars) via endTime pagination for Replay & Backtesting
export async function loadEarlierCandles(
  instrument: Instrument,
  timeframe: Timeframe,
  sourceMode: 'auto' | 'binance' | 'local' | 'low-bandwidth',
  earliestTimeSec: number
): Promise<Candle[]> {
  const provider = resolveProvider(instrument, sourceMode);
  if (provider.id !== 'binance' || !provider.fetchCandlesWithMeta) return [];
  const res = await provider.fetchCandlesWithMeta({
    instrument,
    timeframe,
    tzOffsetHours: 0,
    endTimeMs: earliestTimeSec * 1000 - 1,
    limit: 500,
  });
  return res.candles;
}

export function subscribeLiveCandles(
  instrument: Instrument,
  timeframe: Timeframe,
  sourceMode: 'auto' | 'binance' | 'local' | 'low-bandwidth',
  lowBandwidth: boolean,
  onCandle: (c: Candle) => void,
  onStatus: (s: FeedStatus) => void
): () => void {
  const eco = lowBandwidth || sourceMode === 'low-bandwidth';
  const key = `${instrument.id}:${timeframe}:${sourceMode}:${eco ? 1 : 0}`;
  let entry = sharedCandleSubs.get(key);

  if (!entry) {
    const provider = resolveProvider(instrument, sourceMode);
    const listeners = new Set<(c: Candle) => void>();
    const statusListeners = new Set<(s: FeedStatus) => void>();
    const createdEntry: SharedSub = {
      listeners,
      statusListeners,
      lastStatus: 'connecting',
      cleanup: () => {},
    };
    sharedCandleSubs.set(key, createdEntry);

    createdEntry.cleanup = provider.subscribeCandles(
      {
        instrument,
        timeframe,
        tzOffsetHours: 0,
        lowBandwidth: eco,
      },
      (c) => {
        createdEntry.listeners.forEach((fn) => fn(c));
      },
      (st) => {
        createdEntry.lastStatus = st;
        createdEntry.statusListeners.forEach((fn) => fn(st));
      }
    );
    entry = createdEntry;
  }

  entry.listeners.add(onCandle);
  entry.statusListeners.add(onStatus);
  onStatus(entry.lastStatus);

  return () => {
    const current = sharedCandleSubs.get(key);
    if (!current) return;
    current.listeners.delete(onCandle);
    current.statusListeners.delete(onStatus);
    if (current.listeners.size === 0 && current.statusListeners.size === 0) {
      current.cleanup();
      sharedCandleSubs.delete(key);
    }
  };
}

export function subscribeWatchlistQuotes(
  instruments: Instrument[],
  sourceMode: 'auto' | 'binance' | 'local' | 'low-bandwidth',
  lowBandwidth: boolean,
  onQuote: (q: TickerQuote) => void
): () => void {
  const eco = lowBandwidth || sourceMode === 'low-bandwidth';
  const binanceList =
    sourceMode === 'local'
      ? []
      : instruments.filter((i) => i.provider === 'binance');
  const localList =
    sourceMode === 'local'
      ? instruments
      : instruments.filter((i) => i.provider === 'ethiopia-local');

  const unsubA = binanceList.length
    ? binanceProvider.subscribeQuotes(binanceList, onQuote, eco)
    : () => {};
  const unsubB = localList.length
    ? ethiopiaProvider.subscribeQuotes(localList, onQuote, eco)
    : () => {};

  return () => {
    unsubA();
    unsubB();
  };
}

export function subscribeOrderFlow(
  instrument: Instrument,
  sourceMode: 'auto' | 'binance' | 'local' | 'low-bandwidth',
  onDepth: (snapshot: OrderBookSnapshot) => void,
  onTrade: (trade: AggTradeItem) => void,
  onStatus: (state: 'connecting' | 'live' | 'unavailable') => void
): () => void {
  const provider = resolveProvider(instrument, sourceMode);
  if (provider.id !== 'binance') {
    onStatus('unavailable');
    return () => {};
  }
  return binanceProvider.subscribeOrderFlow(instrument, onDepth, onTrade, onStatus);
}

export async function fetchScannerTickers(
  symbols: string[]
): Promise<Record<string, TickerQuote>> {
  const instruments = symbols.map((id) => getInstrumentById(id));
  return binanceProvider.fetchQuotes(instruments);
}

export async function searchMarketCatalog(query: string): Promise<Instrument[]> {
  const q = query.trim().toUpperCase();
  const baseMatches = CORE_INSTRUMENTS.filter(
    (inst) =>
      !q ||
      inst.id.toUpperCase().includes(q) ||
      inst.symbol.toUpperCase().includes(q) ||
      inst.displayName.toUpperCase().includes(q)
  );

  if (!q) return baseMatches;

  if (!cachedBinancePairs) {
    cachedBinancePairs = await binanceProvider.searchAllUsdtSymbols();
  }

  const knownIds = new Set(baseMatches.map((i) => i.id));
  const extraMatches: Instrument[] = [];
  for (const sym of cachedBinancePairs) {
    if (knownIds.has(sym)) continue;
    if (sym.includes(q)) {
      extraMatches.push(buildDynamicBinanceInstrument(sym));
      if (extraMatches.length >= 12) break;
    }
  }

  return [...baseMatches, ...extraMatches];
}
