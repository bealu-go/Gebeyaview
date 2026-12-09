export type ThemeMode = 'dark' | 'light';
export type LanguageCode = 'en' | 'am';
export type Timeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d' | '1w';
export type ChartType = 'candles' | 'hollow' | 'bar' | 'line' | 'area';
export type DataSourceMode = 'auto' | 'binance' | 'local' | 'low-bandwidth';
export type ProviderId = 'binance' | 'ethiopia-local';

export type AssetClass = 'Crypto' | 'Commodities';
export type MarketSector = 'Precious Metals' | 'Layer 1' | 'Major Pairs';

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

export type PriceScaleModeType = 'normal' | 'log' | 'percentage' | 'indexed100';
export type ScalePosition = 'right' | 'left';
export type GridMode = 'both' | 'vert' | 'horz' | 'none';
export type LineStyleMode = 'solid' | 'dashed' | 'dotted';
export type MagnetMode = 'off' | 'weak' | 'strong' | 'magnet';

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
  showPrevCloseLine: boolean;
  precisionMode: 'auto' | '2' | '4' | '6';

  // Status Line
  statusShowSymbol: boolean;
  statusShowChange: boolean;
  statusShowOhlc: boolean;
  statusShowBarChange: boolean;
  statusShowVolume: boolean;
  statusShowIndicators: boolean;
  statusShowIndicatorValues: boolean;

  // Scales & Lines
  scaleMode: PriceScaleModeType;
  scalePosition: ScalePosition;
  invertScale: boolean;
  autoScale: boolean;
  showLastPriceLabel: boolean;
  showCountdown: boolean;
  marginTop: number;
  marginBottom: number;
  rightOffsetBars: number;
  barSpacing: number;
  showSeconds: boolean;

  // Canvas & Crosshair
  bgType: 'solid' | 'gradient';
  customBgColor: string;
  customBgColor2: string;
  gridMode: GridMode;
  gridColor: string;
  crosshairStyle: LineStyleMode;
  crosshairColor: string;
  magnetMode: MagnetMode;
  scaleFontSize: number;
  scaleTextColor: string;
  showWatermark: boolean;
  showSessionBreaks: boolean;

  // Behavior
  confirmClearDrawings: boolean;
}

export interface IndicatorSettings {
  sma20: boolean;
  sma50: boolean;
  sma200: boolean;
  ema9: boolean;
  ema20: boolean;
  ema50: boolean;
  bollinger: boolean;
  vwap: boolean;
  rsi14: boolean;
  macd: boolean;
  stochastic: boolean;
  atr14: boolean;
  asianSession: boolean;
}

export interface AsianSessionSettings {
  utcOffsetHours: number;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  midnightHour: number;
  midnightMinute: number;
  daysBack: number;
  fillColor: string;
  fillOpacity: number;
  borderColor: string;
  showBorder: boolean;
  showArhArl: boolean;
  arhColor: string;
  arlColor: string;
  showMidnightOpen: boolean;
  midnightOpenColor: string;
}

export type DrawingToolMode =
  | 'crosshair'
  | 'dot'
  | 'eraser'
  | 'trendline'
  | 'ray'
  | 'extended'
  | 'infoline'
  | 'hline'
  | 'hray'
  | 'vline'
  | 'crossline'
  | 'channel'
  | 'pitchfork'
  | 'fib'
  | 'fibext'
  | 'rect'
  | 'ellipse'
  | 'triangle'
  | 'brush'
  | 'highlighter'
  | 'path'
  | 'arrow'
  | 'text'
  | 'callout'
  | 'pricelabel'
  | 'long'
  | 'short'
  | 'range'
  | 'measure';

export interface IndicatorColorSettings {
  sma20: string;
  sma50: string;
  sma200: string;
  ema9: string;
  ema20: string;
  ema50: string;
  bollinger: string;
  vwap: string;
  rsi14: string;
  macdLine: string;
  macdSignal: string;
  stochK: string;
  stochD: string;
  atr14: string;
}

export interface ChartPoint {
  time: number;
  price: number;
}

export interface DrawingStyleProps {
  color: string;
  lineWidth?: number;
  lineStyle?: LineStyleMode;
}

export interface TwoPointDrawing extends DrawingStyleProps {
  id: string;
  type:
    | 'trendline'
    | 'ray'
    | 'extended'
    | 'infoline'
    | 'fib'
    | 'rect'
    | 'ellipse'
    | 'arrow'
    | 'range';
  p1: ChartPoint;
  p2: ChartPoint;
}

export interface ThreePointDrawing extends DrawingStyleProps {
  id: string;
  type: 'channel' | 'fibext' | 'triangle' | 'pitchfork';
  p1: ChartPoint;
  p2: ChartPoint;
  p3: ChartPoint;
}

export interface SingleLevelDrawing extends DrawingStyleProps {
  id: string;
  type: 'hline' | 'hray' | 'vline' | 'crossline' | 'pricelabel';
  p1: ChartPoint;
  label?: string;
}

export interface PolyDrawing extends DrawingStyleProps {
  id: string;
  type: 'brush' | 'highlighter' | 'path';
  points: ChartPoint[];
}

export interface TextDrawing extends DrawingStyleProps {
  id: string;
  type: 'text' | 'callout';
  p1: ChartPoint;
  p2?: ChartPoint;
  text: string;
}

export interface PositionDrawing extends DrawingStyleProps {
  id: string;
  type: 'long' | 'short';
  entry: ChartPoint;
  endTime: number;
  tpPrice: number;
  slPrice: number;
}

export type ChartDrawing =
  | TwoPointDrawing
  | ThreePointDrawing
  | SingleLevelDrawing
  | PolyDrawing
  | TextDrawing
  | PositionDrawing;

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
