export type ThemeMode = 'dark' | 'light';
export type LanguageCode = 'en' | 'am';
export type Timeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d' | '1w';
export type ChartType = 'candles' | 'bar' | 'line' | 'area';
export type DataSourceMode = 'auto' | 'binance' | 'local' | 'low-bandwidth';
export type ProviderId = 'binance' | 'ethiopia-local';

export type AssetClass = 'Crypto' | 'Commodities';
export type MarketSector = 'Precious Metals' | 'Layer 1' | 'Major Pairs';

export type PriceScaleModeType = 'normal' | 'log' | 'percentage' | 'indexed100';
export type ScalePosition = 'right' | 'left';
export type GridMode = 'both' | 'vert' | 'horz' | 'none';
export type LineStyleMode = 'solid' | 'dashed' | 'dotted';
export type MagnetMode = 'off' | 'magnet';

export interface ChartSettings {
  // Symbol & Candles
  upColor: string;
  downColor: string;
  borderVisible: boolean;
  borderUpColor: string;
  borderDownColor: string;
  wickVisible: boolean;
  wickUpColor: string;
  wickDownColor: string;
  showLastPriceLine: boolean;
  showHighLowLines: boolean;
  precisionMode: 'auto' | '2' | '4' | '6';

  // Status Line
  statusShowSymbol: boolean;
  statusShowChange: boolean;
  statusShowOhlc: boolean;
  statusShowBarChange: boolean;
  statusShowVolume: boolean;
  statusShowIndicators: boolean;

  // Scales & Lines
  scaleMode: PriceScaleModeType;
  scalePosition: ScalePosition;
  invertScale: boolean;
  autoScale: boolean;
  showLastPriceLabel: boolean;
  showCountdown: boolean;
  marginTop: number; // %
  marginBottom: number; // %
  rightOffsetBars: number;
  barSpacing: number;
  showSeconds: boolean;

  // Canvas & Crosshair
  gridMode: GridMode;
  crosshairStyle: LineStyleMode;
  magnetMode: MagnetMode;
  scaleFontSize: number;
  customBgColor: string; // '' = theme default

  // Workspace behavior
  confirmClearDrawings: boolean;
}

export interface Instrument {
  id: string;
  symbol: string;
  displayName: string;
  shortCode: string;
  baseAsset: string;
  quoteAsset: string;
  exchange: string;
  provider: ProviderId;
  assetClass: AssetClass;
  sector: MarketSector;
  badgeColor: string;
  referencePrice?: number;
}

export interface Candle {
  time: number; // Pure UTC UNIX timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TickerQuote {
  id: string;
  price: number;
  open24h: number;
  high24h: number;
  low24h: number;
  change24h: number;
  changePct24h: number;
  volume24h: number;
  quoteVolume24h: number;
  volatilityPct: number;
  updatedAt: number;
}

export interface OrderBookLevel {
  price: number;
  size: number;
  total: number;
}

export interface OrderBookSnapshot {
  symbolId: string;
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  spread: number;
  spreadPct: number;
  updatedAt: number;
}

export type FeedStatus =
  | 'connecting'
  | 'live'
  | 'reference'
  | 'low-bandwidth'
  | 'reconnecting'
  | 'offline';

export interface IndicatorSettings {
  sma20: boolean;
  ema50: boolean;
  bollinger: boolean;
  rsi14: boolean;
  macd: boolean;
}

export type DrawingToolMode = 'crosshair' | 'hline' | 'trendline';

export interface HorizontalDrawing {
  id: string;
  type: 'hline';
  price: number;
  label?: string;
  color: string;
}

export interface TrendlineDrawing {
  id: string;
  type: 'trendline';
  startTime: number;
  startPrice: number;
  endTime: number;
  endPrice: number;
  color: string;
}

export type ChartDrawing = HorizontalDrawing | TrendlineDrawing;

export interface ForexFactoryEvent {
  id: string;
  title: string;
  country: string;
  dateUtcSeconds: number;
  impact: 'High' | 'Medium' | 'Low';
  forecast: string;
  previous: string;
  actual?: string;
}
