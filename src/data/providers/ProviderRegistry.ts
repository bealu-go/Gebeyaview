import {
  Candle,
  DataSourceMode,
  FeedStatus,
  Instrument,
  TickerQuote,
  Timeframe,
} from '../../types/market';
import { buildDynamicBinanceInstrument, CORE_INSTRUMENTS } from '../catalog';
import { BinanceProvider } from './BinanceProvider';
import { EthiopianLocalProvider } from './EthiopianLocalProvider';
import { MarketDataProvider } from './MarketDataProvider';

const binanceProvider = new BinanceProvider();
const ethiopiaProvider = new EthiopianLocalProvider();

let cachedBinancePairs: string[] | null = null;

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
  sourceMode: DataSourceMode
): MarketDataProvider {
  if (sourceMode === 'local') return ethiopiaProvider;
  if (instrument.provider === 'ethiopia-local') return ethiopiaProvider;
  return binanceProvider;
}

export async function loadHistoricalCandles(
  instrument: Instrument,
  timeframe: Timeframe,
  sourceMode: DataSourceMode,
  lowBandwidth: boolean
): Promise<Candle[]> {
  const provider = resolveProvider(instrument, sourceMode);
  return provider.fetchCandles({
    instrument,
    timeframe,
    tzOffsetHours: 0,
    lowBandwidth: lowBandwidth || sourceMode === 'low-bandwidth',
  });
}

export function subscribeLiveCandles(
  instrument: Instrument,
  timeframe: Timeframe,
  sourceMode: DataSourceMode,
  lowBandwidth: boolean,
  onCandle: (c: Candle) => void,
  onStatus: (s: FeedStatus) => void
): () => void {
  const provider = resolveProvider(instrument, sourceMode);
  return provider.subscribeCandles(
    {
      instrument,
      timeframe,
      tzOffsetHours: 0,
      lowBandwidth: lowBandwidth || sourceMode === 'low-bandwidth',
    },
    onCandle,
    onStatus
  );
}

export function subscribeWatchlistQuotes(
  instruments: Instrument[],
  sourceMode: DataSourceMode,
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
      if (extraMatches.length >= 10) break;
    }
  }

  return [...baseMatches, ...extraMatches];
}
