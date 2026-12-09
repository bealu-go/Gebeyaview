import {
  Candle,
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
}

export interface MarketDataProvider {
  readonly id: string;
  fetchCandles(opts: CandleRequestOptions): Promise<Candle[]>;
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
