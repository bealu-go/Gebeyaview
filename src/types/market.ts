export type ThemeMode = 'dark' | 'light';
export type LanguageCode = 'en' | 'am';
export type Timeframe = '1s' | '5s' | '15s' | '1m' | '5m' | '15m' | '30m' | '1h' | '2h' | '4h' | '1d' | '1w';
export type ChartType =
  | 'candles'
  | 'hollow'
  | 'bar'
  | 'line'
  | 'area'
  | 'heikin_ashi'
  | 'baseline'
  | 'renko'
  | 'kagi'
  | 'line_break';
export type DataSourceMode = 'auto' | 'binance' | 'local' | 'low-bandwidth';
export type ProviderId = 'binance' | 'ethiopia-local';

export type AssetClass = 'Crypto' | 'Commodities' | 'Forex' | 'Indices' | 'Stocks';
export type MarketSector = 'Precious Metals' | 'Layer 1' | 'Major Pairs' | 'Equities';

export interface UserAccount {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarColor: string;
  plan: 'Basic' | 'Pro' | 'Plus';
  bio: string;
  joinedAt: number;
  followers: number;
  following: number;
  ideasCount: number;
  scriptsCount: number;
  passwordHash: string;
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

export type FeedSourceType = 'live' | 'delayed' | 'historical' | 'simulated';

export interface FeedProvenance {
  sourceType: FeedSourceType;
  providerLabel: string;
  fallbackReason?: string;
  fetchedAt: number;
  candleCount: number;
}

export interface AggTradeItem {
  id: number;
  price: number;
  qty: number;
  quoteQty: number;
  time: number;
  isBuyerMaker: boolean; // true = seller-aggressor (hit bid), false = buyer-aggressor (lifted ask)
}

export type PriceScaleModeType = 'normal' | 'log' | 'percentage' | 'indexed100';
export type ScalePosition = 'right' | 'left';
export type GridMode = 'both' | 'vert' | 'horz' | 'none';
export type LineStyleMode = 'solid' | 'dashed' | 'dotted' | 'dashdot';
export type MagnetMode = 'off' | 'weak' | 'strong' | 'magnet';
export type PrecisionMode =
  | 'auto'
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '8'
  | '10'
  | '12'
  | '15'
  | '1/2'
  | '1/4'
  | '1/8'
  | '1/16'
  | '1/32';

export interface ChartSettings {
  // Symbol & Candles
  bodyVisible: boolean;
  upColor: string;
  downColor: string;
  borderVisible: boolean;
  borderUpColor: string;
  borderDownColor: string;
  wickVisible: boolean;
  wickUpColor: string;
  wickDownColor: string;
  colorBasedOnPrevClose: boolean;
  showExtendedHours: boolean;
  dataAdjustment: 'regular' | 'extended' | 'backadjusted' | 'dividend';
  showDividends: boolean;
  showLastPriceLine: boolean;
  lastPriceLineColor: string;
  lastPriceLineStyle: LineStyleMode;
  showHighLowLines: boolean;
  highLineColor: string;
  lowLineColor: string;
  showPrevCloseLine: boolean;
  prevCloseLineColor: string;
  showBidAskLines: boolean;
  bidColor: string;
  askColor: string;
  symbolLabelFormat: 'symbol' | 'name' | 'both';
  precisionMode: PrecisionMode;

  // Status Line
  statusShowSymbol: boolean;
  statusShowChange: boolean;
  statusShowOhlc: boolean;
  statusShowBarChange: boolean;
  statusShowVolume: boolean;
  statusShowIndicators: boolean;
  statusShowIndicatorInputs: boolean;
  statusShowIndicatorValues: boolean;
  statusBgEnabled: boolean;
  statusBgColor: string;
  statusBgOpacity: number;

  // Scales & Lines
  scaleMode: PriceScaleModeType;
  scalePosition: ScalePosition;
  scalesStackMode: 'auto' | 'stack_left' | 'stack_right';
  scaleButtonsMode: 'hover' | 'always' | 'hidden';
  showCurrencyLabel: boolean;
  lockPriceToBarRatio: boolean;
  priceToBarRatio: number;
  scalePriceOnly: boolean;
  invertScale: boolean;
  autoScale: boolean;
  showSymbolScaleLabel: boolean;
  showLastPriceLabel: boolean;
  showPrevCloseLabel: boolean;
  showHighLowLabels: boolean;
  showIndicatorScaleLabels: boolean;
  noOverlappingLabels: boolean;
  showPlusButton: boolean;
  showCountdown: boolean;
  marginTop: number;
  marginBottom: number;
  rightOffsetBars: number;
  barSpacing: number;
  showSeconds: boolean;
  showWeekdays: boolean;
  dateFormat: 'MMM DD' | 'YYYY-MM-DD' | 'DD/MM/YY';
  timeFormat: '24h' | '12h';
  pinToLeftOnInterval: boolean;

  // Canvas & Crosshair
  bgType: 'solid' | 'gradient';
  customBgColor: string;
  customBgColor2: string;
  gridMode: GridMode;
  gridColor: string;
  vertGridColor: string;
  horzGridColor: string;
  crosshairStyle: LineStyleMode;
  crosshairColor: string;
  magnetMode: MagnetMode;
  scaleFontSize: number;
  scaleTextColor: string;
  showWatermark: boolean;
  watermarkText: string;
  watermarkColor: string;
  watermarkOpacity: number;
  showSessionBreaks: boolean;
  sessionBreakColor: string;
  sessionBreakOpacity: number;
  sessionBreakWidth: number;
  sessionBreakStyle: LineStyleMode;

  // Trading tab
  showPositionsOnChart: boolean;
  showOrdersOnChart: boolean;
  showReverseButton: boolean;
  showBrackets: boolean;
  pnlDisplayMode: 'money' | 'ticks' | 'percent';
  oneClickTrading: boolean;
  executionSounds: boolean;
  tradeNotifications: boolean;

  // Alerts & Events tab
  showAlertLines: boolean;
  showEarningsMarkers: boolean;
  earningsColor: string;
  showSplitsMarkers: boolean;
  splitsColor: string;
  showDividendMarkers: boolean;
  dividendColor: string;
  showEconomicMarkers: boolean;
  economicColor: string;

  // Behavior
  confirmClearDrawings: boolean;
  paperStartingBalance: number;
  defaultRiskPct: number;
}

export interface IndicatorSettings {
  sma20: boolean;
  sma50: boolean;
  sma200: boolean;
  ema9: boolean;
  ema20: boolean;
  ema50: boolean;
  wma20: boolean;
  hma20: boolean;
  bollinger: boolean;
  keltner: boolean;
  donchian: boolean;
  vwap: boolean;
  psar: boolean;
  supertrend: boolean;
  pivots: boolean;
  rsi14: boolean;
  macd: boolean;
  stochastic: boolean;
  cci20: boolean;
  williamsR: boolean;
  atr14: boolean;
  obv: boolean;
  ao: boolean;
  asianSession: boolean;
  volumeProfile: boolean;
  sessionVolumeProfile: boolean;
  keyLevels: boolean;
  marketStructure: boolean;
}

export type IndicatorPlotType = 'line' | 'histogram' | 'area' | 'circles';

export interface IndicatorConfigEntry {
  period: number;
  period2?: number;
  mult?: number;
  source?: 'close' | 'open' | 'high' | 'low' | 'hl2';
  color: string;
  color2?: string;
  lineWidth: number;
  opacity: number;
  plotType: IndicatorPlotType;
}

export interface IndicatorColorSettings {
  sma20: string;
  sma50: string;
  sma200: string;
  ema9: string;
  ema20: string;
  ema50: string;
  wma20: string;
  hma20: string;
  bollinger: string;
  keltner: string;
  donchian: string;
  vwap: string;
  psar: string;
  supertrend: string;
  pivots: string;
  rsi14: string;
  macdLine: string;
  macdSignal: string;
  stochK: string;
  stochD: string;
  cci20: string;
  williamsR: string;
  atr14: string;
  obv: string;
  ao: string;
}

export interface IndicatorTemplate {
  id: string;
  name: string;
  interval?: Timeframe | 'any';
  indicators: IndicatorSettings;
  indicatorColors: IndicatorColorSettings;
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
  | 'arrow_cursor'
  | 'eraser'
  | 'trendline'
  | 'ray'
  | 'extended'
  | 'infoline'
  | 'trendangle'
  | 'hline'
  | 'hray'
  | 'vline'
  | 'crossline'
  | 'channel'
  | 'regression'
  | 'flatchannel'
  | 'disjoint'
  | 'pitchfork'
  | 'andrews'
  | 'cdpitchfork'
  | 'fib'
  | 'fibext'
  | 'fibtime'
  | 'fibspeed'
  | 'fibfan'
  | 'fibchannel'
  | 'fibarc'
  | 'fibspiral'
  | 'gannbox'
  | 'gannfan'
  | 'gannsquare'
  | 'gannswing'
  | 'rect'
  | 'rect90'
  | 'ellipse'
  | 'triangle'
  | 'brush'
  | 'highlighter'
  | 'path'
  | 'arrow'
  | 'text'
  | 'callout'
  | 'pricelabel'
  | 'pricenote'
  | 'emoji'
  | 'headshoulders'
  | 'headshoulders_inv'
  | 'headshoulders_sloped'
  | 'headshoulders_complex'
  | 'elliott_impulse'
  | 'elliott_corr'
  | 'elliott_zigzag'
  | 'elliott_flat'
  | 'elliott_triangle'
  | 'elliott_wedge'
  | 'elliott_combo'
  | 'long'
  | 'short'
  | 'pricerange'
  | 'daterange'
  | 'range'
  | 'cycleline'
  | 'cycleband'
  | 'anchored_vwap'
  | 'anchored_vp'
  | 'measure';

export type MarkerEndStyle = 'none' | 'arrow' | 'circle' | 'square' | 'cross';

export interface ChartPoint {
  time: number;
  price: number;
}

export interface DrawingStyleProps {
  color: string;
  opacity?: number; // 0-100
  lineWidth?: number; // 1-20
  lineStyle?: LineStyleMode;
  startMarker?: MarkerEndStyle;
  endMarker?: MarkerEndStyle;
  extendLeft?: boolean;
  extendRight?: boolean;
  showPriceLabels?: boolean;
  priceLabelColor?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  fillVisible?: boolean;
  fillColor?: string;
  fillOpacity?: number; // 0-100
  borderVisible?: boolean;
  borderColor?: string;
  borderWidth?: number;
  borderStyle?: LineStyleMode;
  textColor?: string;
  alignV?: 'top' | 'middle' | 'bottom';
  alignH?: 'left' | 'center' | 'right';
  labelBgVisible?: boolean;
  labelBgColor?: string;
  labelBgOpacity?: number;
  showStats?: boolean;
  label?: string;
  visibleIntervals?: Timeframe[] | 'all' | 'current';
  createdInterval?: Timeframe;
  locked?: boolean;
  folderId?: string;
}

export interface TwoPointDrawing extends DrawingStyleProps {
  id: string;
  type:
    | 'trendline'
    | 'ray'
    | 'extended'
    | 'infoline'
    | 'trendangle'
    | 'fib'
    | 'fibtime'
    | 'fibspeed'
    | 'fibfan'
    | 'fibarc'
    | 'fibspiral'
    | 'gannbox'
    | 'gannfan'
    | 'gannsquare'
    | 'gannswing'
    | 'regression'
    | 'rect'
    | 'ellipse'
    | 'arrow'
    | 'pricerange'
    | 'daterange'
    | 'range'
    | 'cycleline'
    | 'cycleband'
    | 'anchored_vp';
  p1: ChartPoint;
  p2: ChartPoint;
}

export interface ThreePointDrawing extends DrawingStyleProps {
  id: string;
  type:
    | 'channel'
    | 'flatchannel'
    | 'disjoint'
    | 'fibext'
    | 'fibchannel'
    | 'rect90'
    | 'triangle'
    | 'pitchfork'
    | 'andrews'
    | 'cdpitchfork';
  p1: ChartPoint;
  p2: ChartPoint;
  p3: ChartPoint;
}

export interface SingleLevelDrawing extends DrawingStyleProps {
  id: string;
  type: 'hline' | 'hray' | 'vline' | 'crossline' | 'pricelabel' | 'pricenote' | 'anchored_vwap';
  p1: ChartPoint;
  label?: string;
}

export interface PolyDrawing extends DrawingStyleProps {
  id: string;
  type:
    | 'brush'
    | 'highlighter'
    | 'path'
    | 'headshoulders'
    | 'headshoulders_inv'
    | 'headshoulders_sloped'
    | 'headshoulders_complex'
    | 'elliott_impulse'
    | 'elliott_corr'
    | 'elliott_zigzag'
    | 'elliott_flat'
    | 'elliott_triangle'
    | 'elliott_wedge'
    | 'elliott_combo';
  points: ChartPoint[];
}

export interface TextDrawing extends DrawingStyleProps {
  id: string;
  type: 'text' | 'callout' | 'emoji';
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
  accountSize?: number;
  riskPct?: number;
  qty?: number;
  compactMode?: boolean;
  alwaysShowStats?: boolean;
}

export type ChartDrawing =
  | TwoPointDrawing
  | ThreePointDrawing
  | SingleLevelDrawing
  | PolyDrawing
  | TextDrawing
  | PositionDrawing;

export interface DrawingTemplate {
  id: string;
  name: string;
  drawingType: string;
  style: DrawingStyleProps;
}

export type AlertConditionType = 'price' | 'pct_change' | 'volume' | 'indicator' | 'drawing' | 'strategy';
export type AlertOperator =
  | 'cross_above'
  | 'cross_below'
  | 'greater_than'
  | 'less_than'
  | 'entering'
  | 'exiting'
  | 'inside'
  | 'outside';
export type AlertFrequency = 'once' | 'every_time' | 'once_per_bar_close' | 'once_per_minute';

export interface PriceAlert {
  id: string;
  symbolId: string;
  name: string;
  conditionType: AlertConditionType;
  operator: AlertOperator;
  value: number;
  value2?: number;
  indicatorKey?: keyof IndicatorSettings;
  drawingId?: string;
  frequency: AlertFrequency;
  durationMonths: 1 | 2 | 0; // 0 = unlimited
  notifyPopup: boolean;
  notifyEmail: boolean;
  notifySms: boolean;
  notifyPush: boolean;
  webhookUrl: string;
  active: boolean;
  triggeredCount: number;
  lastTriggeredAt?: number;
  lastBarTime?: number;
  createdAt: number;
}

export interface AlertHistoryEntry {
  id: string;
  alertId: string;
  symbolId: string;
  alertName: string;
  triggerValue: number;
  message: string;
  triggeredAt: number;
  webhookStatus?: string;
}

export interface SimulatedPosition {
  id: string;
  symbolId: string;
  side: 'long' | 'short';
  size: number;
  entryPrice: number;
  tpPrice?: number;
  slPrice?: number;
  openedAt: number;
}

export interface ReplayTrade {
  id: string;
  symbolId: string;
  side: 'long' | 'short';
  size: number;
  entryTime: number;
  entryPrice: number;
  exitTime?: number;
  exitPrice?: number;
  commissionPaid: number;
  realizedPnl?: number;
}

export interface CustomChartEvent {
  id: string;
  symbolId: string;
  time: number;
  kind: 'earnings' | 'split' | 'dividend' | 'economic' | 'custom';
  title: string;
  color?: string;
}

export interface PineScriptItem {
  id: string;
  name: string;
  kind: 'indicator' | 'strategy' | 'screener';
  code: string;
  enabled: boolean;
}

export interface SavedLayout {
  id: string;
  name: string;
  splitMode: SplitLayoutMode;
  splitSymbols?: string[];
  activeSymbol: string;
  timeframe: Timeframe;
  chartType: ChartType;
  indicators: IndicatorSettings;
  indicatorColors?: IndicatorColorSettings;
  chartSettings?: ChartSettings;
  compareSymbols?: CompareOverlayItem[];
  asianSessionSettings?: AsianSessionSettings;
  updatedAt: number;
}

export interface ScreenerPreset {
  id: string;
  name: string;
  assetFilter: AssetClass | 'all';
  minRsi?: number;
  maxRsi?: number;
  minChangePct?: number;
  sortBy: 'symbol' | 'price' | 'changePct24h' | 'volume24h' | 'rsi' | 'rvol';
  sortDir: 'asc' | 'desc';
}

export type SplitLayoutMode = '1x1' | '2x1' | '1x2' | '2x2' | '3x2';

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

export type WatchlistFlagColor = 'red' | 'green' | 'blue' | 'orange' | 'purple';

export interface CompareOverlayItem {
  symbolId: string;
  color: string;
  visible: boolean;
}

export interface DrawingFolder {
  id: string;
  name: string;
  hidden?: boolean;
  locked?: boolean;
  collapsed?: boolean;
}

export interface PendingOrder {
  id: string;
  symbolId: string;
  side: 'long' | 'short';
  orderType: 'limit' | 'stop' | 'stop_limit';
  limitPrice: number;
  stopPrice?: number;
  stopTriggered?: boolean;
  size: number;
  tpPrice?: number;
  slPrice?: number;
  status: 'working' | 'filled' | 'cancelled';
  createdAt: number;
}

export interface ClosedPaperTrade {
  id: string;
  symbolId: string;
  side: 'long' | 'short';
  size: number;
  entryPrice: number;
  exitPrice: number;
  openedAt: number;
  closedAt: number;
  realizedPnl: number;
  rMultiple?: number;
  setupTag?: string;
  notes?: string;
}

