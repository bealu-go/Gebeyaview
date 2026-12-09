import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  AsianSessionSettings,
  ChartDrawing,
  ChartSettings,
  ChartType,
  CustomChartEvent,
  DataSourceMode,
  DrawingToolMode,
  DrawingTemplate,
  IndicatorColorSettings,
  IndicatorSettings,
  IndicatorTemplate,
  LanguageCode,
  PineScriptItem,
  PriceAlert,
  SavedLayout,
  ScreenerPreset,
  SimulatedPosition,
  SplitLayoutMode,
  ThemeMode,
  Timeframe,
} from '../types/market';
import { TimezoneId } from '../utils/timezone';

export const DEFAULT_ASIAN_SESSION_SETTINGS: AsianSessionSettings = {
  utcOffsetHours: -5,
  startHour: 19,
  startMinute: 0,
  endHour: 0,
  endMinute: 0,
  midnightHour: 0,
  midnightMinute: 0,
  daysBack: 1,
  fillColor: '#2962ff',
  fillOpacity: 0.14,
  borderColor: '#2962ff',
  showBorder: false,
  showArhArl: true,
  arhColor: '#089981',
  arlColor: '#f23645',
  showMidnightOpen: true,
  midnightOpenColor: '#f59e0b',
};

export const DEFAULT_INDICATOR_COLORS: IndicatorColorSettings = {
  sma20: '#eab308',
  sma50: '#f97316',
  sma200: '#ec4899',
  ema9: '#22c55e',
  ema20: '#0ea5e9',
  ema50: '#3b82f6',
  wma20: '#14b8a6',
  hma20: '#84cc16',
  bollinger: '#06b6d4',
  keltner: '#6366f1',
  donchian: '#f43f5e',
  vwap: '#a855f7',
  psar: '#facc15',
  supertrend: '#10b981',
  pivots: '#94a3b8',
  rsi14: '#a855f7',
  macdLine: '#3b82f6',
  macdSignal: '#f59e0b',
  stochK: '#3b82f6',
  stochD: '#f59e0b',
  cci20: '#14b8a6',
  williamsR: '#ec4899',
  atr14: '#06b6d4',
  obv: '#22c55e',
  ao: '#089981',
};

export const DEFAULT_CHART_SETTINGS: ChartSettings = {
  bodyVisible: true,
  upColor: '#089981',
  downColor: '#f23645',
  borderVisible: true,
  borderUpColor: '#089981',
  borderDownColor: '#f23645',
  wickVisible: true,
  wickUpColor: '#089981',
  wickDownColor: '#f23645',
  colorBasedOnPrevClose: false,
  showExtendedHours: false,
  dataAdjustment: 'regular',
  showDividends: true,
  showLastPriceLine: true,
  lastPriceLineColor: '',
  lastPriceLineStyle: 'dotted',
  showHighLowLines: false,
  highLineColor: '#089981',
  lowLineColor: '#f23645',
  showPrevCloseLine: false,
  prevCloseLineColor: '#787b86',
  showBidAskLines: false,
  bidColor: '#2962ff',
  askColor: '#f23645',
  symbolLabelFormat: 'symbol',
  precisionMode: 'auto',

  statusShowSymbol: true,
  statusShowChange: true,
  statusShowOhlc: true,
  statusShowBarChange: true,
  statusShowVolume: false,
  statusShowIndicators: true,
  statusShowIndicatorInputs: true,
  statusShowIndicatorValues: true,
  statusBgEnabled: false,
  statusBgColor: '#0b0e14',
  statusBgOpacity: 65,

  scaleMode: 'normal',
  scalePosition: 'right',
  scalesStackMode: 'auto',
  scaleButtonsMode: 'always',
  showCurrencyLabel: true,
  lockPriceToBarRatio: false,
  priceToBarRatio: 0.5,
  scalePriceOnly: false,
  invertScale: false,
  autoScale: true,
  showSymbolScaleLabel: false,
  showLastPriceLabel: true,
  showPrevCloseLabel: false,
  showHighLowLabels: false,
  showIndicatorScaleLabels: false,
  noOverlappingLabels: true,
  showPlusButton: true,
  showCountdown: true,
  marginTop: 8,
  marginBottom: 18,
  rightOffsetBars: 8,
  barSpacing: 7,
  showSeconds: false,
  showWeekdays: true,
  dateFormat: 'MMM DD',
  timeFormat: '24h',
  pinToLeftOnInterval: false,

  bgType: 'solid',
  customBgColor: '',
  customBgColor2: '',
  gridMode: 'both',
  gridColor: '',
  vertGridColor: '',
  horzGridColor: '',
  crosshairStyle: 'dashed',
  crosshairColor: '',
  magnetMode: 'off',
  scaleFontSize: 11,
  scaleTextColor: '',
  showWatermark: false,
  watermarkText: '',
  watermarkColor: '',
  watermarkOpacity: 7,
  showSessionBreaks: false,
  sessionBreakColor: '#828ea6',
  sessionBreakOpacity: 25,
  sessionBreakWidth: 1,
  sessionBreakStyle: 'dashed',

  showPositionsOnChart: true,
  showOrdersOnChart: true,
  showReverseButton: true,
  showBrackets: true,
  pnlDisplayMode: 'money',
  oneClickTrading: false,
  executionSounds: true,
  tradeNotifications: true,

  showAlertLines: true,
  showEarningsMarkers: false,
  earningsColor: '#3b82f6',
  showSplitsMarkers: false,
  splitsColor: '#a855f7',
  showDividendMarkers: false,
  dividendColor: '#089981',
  showEconomicMarkers: true,
  economicColor: '#f59e0b',

  confirmClearDrawings: false,
};

export interface TerminalState {
  // Appearance & localization
  theme: ThemeMode;
  language: LanguageCode;
  timezoneId: TimezoneId;
  showGrid: boolean;
  upColor: string;
  downColor: string;
  chartSettings: ChartSettings;

  // Data source & bandwidth
  dataSource: DataSourceMode;
  lowBandwidth: boolean;

  // Chart state & Split Layout
  activeSymbol: string;
  timeframe: Timeframe;
  chartType: ChartType;
  showVolume: boolean;
  splitMode: SplitLayoutMode;
  splitSymbols: string[];
  savedLayouts: SavedLayout[];
  indicators: IndicatorSettings;
  indicatorColors: IndicatorColorSettings;
  indicatorTemplates: IndicatorTemplate[];
  asianSessionSettings: AsianSessionSettings;

  // Drawing tools & floating favorites state
  drawingToolbarOpen: boolean;
  drawingTool: DrawingToolMode;
  stayInDrawingMode: boolean;
  drawingsLocked: boolean;
  drawingsHidden: boolean;
  drawingsBySymbol: Record<string, ChartDrawing[]>;
  drawingTemplates: DrawingTemplate[];
  favoriteTools: DrawingToolMode[];
  favoritesBarOpen: boolean;
  favoritesBarPos: { x: number; y: number };

  // Alerts, Trading, Events, Screener, Scripts
  alerts: PriceAlert[];
  positions: SimulatedPosition[];
  customEvents: CustomChartEvent[];
  screenerPresets: ScreenerPreset[];
  scripts: PineScriptItem[];

  // Right-side Watchlist (multi-watchlist support)
  watchlistOpen: boolean;
  watchlistWidth: number;
  watchlist: string[];
  watchlistsByName: Record<string, string[]>;
  activeWatchlistName: string;
  pinnedSymbols: string[];

  // Built-in Forex Factory News panel
  newsOpen: boolean;
  newsHeight: number;

  // Actions
  setTheme: (theme: ThemeMode) => void;
  setLanguage: (language: LanguageCode) => void;
  setTimezoneId: (tz: TimezoneId) => void;
  setShowGrid: (show: boolean) => void;
  setUpColor: (color: string) => void;
  setDownColor: (color: string) => void;
  updateChartSettings: (patch: Partial<ChartSettings>) => void;
  setDataSource: (mode: DataSourceMode) => void;
  setLowBandwidth: (enabled: boolean) => void;

  setActiveSymbol: (symbolId: string) => void;
  setTimeframe: (tf: Timeframe) => void;
  setChartType: (type: ChartType) => void;
  toggleVolume: () => void;
  setSplitMode: (mode: SplitLayoutMode) => void;
  setSplitSymbol: (paneIndex: number, symbolId: string) => void;
  saveLayout: (name: string) => void;
  loadLayout: (id: string) => void;
  deleteLayout: (id: string) => void;

  toggleIndicator: (key: keyof IndicatorSettings) => void;
  updateIndicatorColors: (patch: Partial<IndicatorColorSettings>) => void;
  saveIndicatorTemplate: (name: string, interval?: Timeframe | 'any') => void;
  applyIndicatorTemplate: (id: string) => void;
  deleteIndicatorTemplate: (id: string) => void;
  updateAsianSessionSettings: (patch: Partial<AsianSessionSettings>) => void;

  setDrawingToolbarOpen: (open: boolean) => void;
  toggleDrawingToolbar: () => void;
  setDrawingTool: (tool: DrawingToolMode) => void;
  toggleStayInDrawingMode: () => void;
  toggleDrawingsLocked: () => void;
  setDrawingsLocked: (locked: boolean) => void;
  toggleDrawingsHidden: () => void;
  addDrawing: (symbolId: string, drawing: ChartDrawing) => void;
  updateDrawing: (symbolId: string, drawing: ChartDrawing) => void;
  removeDrawing: (symbolId: string, drawingId: string) => void;
  reorderDrawing: (
    symbolId: string,
    drawingId: string,
    action: 'front' | 'back' | 'up' | 'down'
  ) => void;
  undoLastDrawing: (symbolId: string) => void;
  clearDrawings: (symbolId: string) => void;
  saveDrawingTemplate: (tpl: DrawingTemplate) => void;
  deleteDrawingTemplate: (id: string) => void;
  toggleFavoriteTool: (tool: DrawingToolMode) => void;
  toggleFavoritesBar: () => void;
  setFavoritesBarPos: (pos: { x: number; y: number }) => void;

  // Alerts, Trading, Events, Screener, Scripts actions
  addAlert: (alert: PriceAlert) => void;
  updateAlert: (alert: PriceAlert) => void;
  removeAlert: (id: string) => void;
  addPosition: (pos: SimulatedPosition) => void;
  reversePosition: (id: string, currentPrice: number) => void;
  closePosition: (id: string) => void;
  addCustomEvent: (ev: CustomChartEvent) => void;
  removeCustomEvent: (id: string) => void;
  saveScreenerPreset: (preset: ScreenerPreset) => void;
  deleteScreenerPreset: (id: string) => void;
  saveScript: (script: PineScriptItem) => void;
  deleteScript: (id: string) => void;

  setWatchlistOpen: (open: boolean) => void;
  toggleWatchlist: () => void;
  setWatchlistWidth: (width: number) => void;
  addSymbolToWatchlist: (symbolId: string) => void;
  removeSymbolFromWatchlist: (symbolId: string) => void;
  togglePinSymbol: (symbolId: string) => void;
  reorderWatchlist: (fromIndex: number, toIndex: number) => void;
  switchWatchlist: (name: string) => void;
  createWatchlist: (name: string) => void;

  setNewsOpen: (open: boolean) => void;
  toggleNews: () => void;
  setNewsHeight: (height: number) => void;

  resetPreferences: () => void;
}

const DEFAULT_WATCHLIST = [
  'PAXGUSDT',
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'XRPUSDT',
];

const DEFAULT_PINNED = ['PAXGUSDT', 'BTCUSDT'];

const DEFAULT_SCRIPTS: PineScriptItem[] = [
  {
    id: 'script-ema-ribbon',
    name: 'Dual EMA Cross (9 / 21)',
    kind: 'strategy',
    code: 'fast = ema(close, 9)\nslow = ema(close, 21)\nstrategy.entry("Long", crossover(fast, slow))\nstrategy.exit("Short", crossunder(fast, slow))',
    enabled: false,
  },
];

const INITIAL_SETTINGS = {
  theme: 'dark' as ThemeMode,
  language: 'en' as LanguageCode,
  timezoneId: 'ethiopia' as TimezoneId,
  showGrid: true,
  upColor: '#089981',
  downColor: '#f23645',
  chartSettings: DEFAULT_CHART_SETTINGS,
  dataSource: 'auto' as DataSourceMode,
  lowBandwidth: false,
  activeSymbol: 'PAXGUSDT',
  timeframe: '15m' as Timeframe,
  chartType: 'candles' as ChartType,
  showVolume: true,
  splitMode: '1x1' as SplitLayoutMode,
  splitSymbols: ['PAXGUSDT', 'BTCUSDT', 'ETHUSDT', 'SOLUSDT'],
  savedLayouts: [] as SavedLayout[],
  indicators: {
    sma20: false,
    sma50: false,
    sma200: false,
    ema9: false,
    ema20: false,
    ema50: false,
    wma20: false,
    hma20: false,
    bollinger: false,
    keltner: false,
    donchian: false,
    vwap: false,
    psar: false,
    supertrend: false,
    pivots: false,
    rsi14: false,
    macd: false,
    stochastic: false,
    cci20: false,
    williamsR: false,
    atr14: false,
    obv: false,
    ao: false,
    asianSession: false,
  },
  indicatorColors: DEFAULT_INDICATOR_COLORS,
  indicatorTemplates: [] as IndicatorTemplate[],
  asianSessionSettings: DEFAULT_ASIAN_SESSION_SETTINGS,
  drawingToolbarOpen: true,
  drawingTool: 'crosshair' as DrawingToolMode,
  stayInDrawingMode: false,
  // Drawings always unlocked by default so users can flexibly move them
  drawingsLocked: false,
  drawingsHidden: false,
  drawingsBySymbol: {} as Record<string, ChartDrawing[]>,
  drawingTemplates: [] as DrawingTemplate[],
  favoriteTools: ['trendline', 'hline', 'fib', 'rect', 'long'] as DrawingToolMode[],
  favoritesBarOpen: true,
  favoritesBarPos: { x: 64, y: 66 },
  alerts: [] as PriceAlert[],
  positions: [] as SimulatedPosition[],
  customEvents: [] as CustomChartEvent[],
  screenerPresets: [] as ScreenerPreset[],
  scripts: DEFAULT_SCRIPTS,
  watchlistOpen: typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  watchlistWidth: 310,
  watchlist: DEFAULT_WATCHLIST,
  watchlistsByName: { Main: DEFAULT_WATCHLIST } as Record<string, string[]>,
  activeWatchlistName: 'Main',
  pinnedSymbols: DEFAULT_PINNED,
  newsOpen: false,
  newsHeight: 200,
};

export const useTerminalStore = create<TerminalState>()(
  persist(
    (set) => ({
      ...INITIAL_SETTINGS,

      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setTimezoneId: (timezoneId) => set({ timezoneId }),
      setShowGrid: (showGrid) =>
        set((s) => ({
          showGrid,
          chartSettings: { ...s.chartSettings, gridMode: showGrid ? 'both' : 'none' },
        })),
      setUpColor: (upColor) =>
        set((s) => ({
          upColor,
          chartSettings: {
            ...s.chartSettings,
            upColor,
            borderUpColor: upColor,
            wickUpColor: upColor,
          },
        })),
      setDownColor: (downColor) =>
        set((s) => ({
          downColor,
          chartSettings: {
            ...s.chartSettings,
            downColor,
            borderDownColor: downColor,
            wickDownColor: downColor,
          },
        })),
      updateChartSettings: (patch) =>
        set((s) => {
          const next = { ...s.chartSettings, ...patch };
          return {
            chartSettings: next,
            upColor: next.upColor,
            downColor: next.downColor,
            showGrid: next.gridMode !== 'none',
          };
        }),
      setDataSource: (dataSource) => set({ dataSource }),
      setLowBandwidth: (lowBandwidth) => set({ lowBandwidth }),

      setActiveSymbol: (activeSymbol) => set({ activeSymbol }),
      setTimeframe: (timeframe) => set({ timeframe }),
      setChartType: (chartType) => set({ chartType }),
      toggleVolume: () => set((s) => ({ showVolume: !s.showVolume })),
      setSplitMode: (splitMode) => set({ splitMode }),
      setSplitSymbol: (paneIndex, symbolId) =>
        set((s) => {
          const next = [...s.splitSymbols];
          next[paneIndex] = symbolId;
          return { splitSymbols: next };
        }),
      saveLayout: (name) =>
        set((s) => ({
          savedLayouts: [
            {
              id: `layout-${Date.now()}`,
              name: name.trim() || `Layout ${s.savedLayouts.length + 1}`,
              splitMode: s.splitMode,
              activeSymbol: s.activeSymbol,
              timeframe: s.timeframe,
              chartType: s.chartType,
              indicators: { ...s.indicators },
              updatedAt: Date.now(),
            },
            ...s.savedLayouts,
          ],
        })),
      loadLayout: (id) =>
        set((s) => {
          const found = s.savedLayouts.find((l) => l.id === id);
          if (!found) return s;
          return {
            splitMode: found.splitMode,
            activeSymbol: found.activeSymbol,
            timeframe: found.timeframe,
            chartType: found.chartType,
            indicators: { ...s.indicators, ...found.indicators },
          };
        }),
      deleteLayout: (id) =>
        set((s) => ({
          savedLayouts: s.savedLayouts.filter((l) => l.id !== id),
        })),

      toggleIndicator: (key) =>
        set((s) => ({
          indicators: { ...s.indicators, [key]: !s.indicators[key] },
        })),
      updateIndicatorColors: (patch) =>
        set((s) => ({
          indicatorColors: { ...s.indicatorColors, ...patch },
        })),
      saveIndicatorTemplate: (name, interval = 'any') =>
        set((s) => ({
          indicatorTemplates: [
            {
              id: `ind-tpl-${Date.now()}`,
              name: name.trim() || `Template ${s.indicatorTemplates.length + 1}`,
              interval,
              indicators: { ...s.indicators },
              indicatorColors: { ...s.indicatorColors },
            },
            ...s.indicatorTemplates,
          ],
        })),
      applyIndicatorTemplate: (id) =>
        set((s) => {
          const tpl = s.indicatorTemplates.find((t) => t.id === id);
          if (!tpl) return s;
          return {
            indicators: { ...tpl.indicators },
            indicatorColors: { ...tpl.indicatorColors },
            timeframe:
              tpl.interval && tpl.interval !== 'any' ? tpl.interval : s.timeframe,
          };
        }),
      deleteIndicatorTemplate: (id) =>
        set((s) => ({
          indicatorTemplates: s.indicatorTemplates.filter((t) => t.id !== id),
        })),
      updateAsianSessionSettings: (patch) =>
        set((s) => ({
          asianSessionSettings: { ...s.asianSessionSettings, ...patch },
        })),

      setDrawingToolbarOpen: () => set({ drawingToolbarOpen: true }),
      toggleDrawingToolbar: () => set({ drawingToolbarOpen: true }),
      setDrawingTool: (drawingTool) => set({ drawingTool }),
      toggleStayInDrawingMode: () =>
        set((s) => ({ stayInDrawingMode: !s.stayInDrawingMode })),
      toggleDrawingsLocked: () =>
        set((s) => ({ drawingsLocked: !s.drawingsLocked })),
      setDrawingsLocked: (drawingsLocked) => set({ drawingsLocked }),
      toggleDrawingsHidden: () =>
        set((s) => ({ drawingsHidden: !s.drawingsHidden })),

      addDrawing: (symbolId, drawing) =>
        set((s) => ({
          drawingsBySymbol: {
            ...s.drawingsBySymbol,
            [symbolId]: [...(s.drawingsBySymbol[symbolId] ?? []), drawing],
          },
        })),
      updateDrawing: (symbolId, drawing) =>
        set((s) => ({
          drawingsBySymbol: {
            ...s.drawingsBySymbol,
            [symbolId]: (s.drawingsBySymbol[symbolId] ?? []).map((d) =>
              d.id === drawing.id ? drawing : d
            ),
          },
        })),
      removeDrawing: (symbolId, drawingId) =>
        set((s) => ({
          drawingsBySymbol: {
            ...s.drawingsBySymbol,
            [symbolId]: (s.drawingsBySymbol[symbolId] ?? []).filter(
              (d) => d.id !== drawingId
            ),
          },
        })),
      reorderDrawing: (symbolId, drawingId, action) =>
        set((s) => {
          const arr = [...(s.drawingsBySymbol[symbolId] ?? [])];
          const idx = arr.findIndex((d) => d.id === drawingId);
          if (idx < 0) return s;
          const [item] = arr.splice(idx, 1);
          if (action === 'front') arr.push(item);
          else if (action === 'back') arr.unshift(item);
          else if (action === 'up') arr.splice(Math.min(arr.length, idx + 1), 0, item);
          else if (action === 'down') arr.splice(Math.max(0, idx - 1), 0, item);
          return {
            drawingsBySymbol: {
              ...s.drawingsBySymbol,
              [symbolId]: arr,
            },
          };
        }),
      undoLastDrawing: (symbolId) =>
        set((s) => {
          const arr = s.drawingsBySymbol[symbolId] ?? [];
          if (arr.length === 0) return s;
          return {
            drawingsBySymbol: {
              ...s.drawingsBySymbol,
              [symbolId]: arr.slice(0, -1),
            },
          };
        }),
      clearDrawings: (symbolId) =>
        set((s) => ({
          drawingsBySymbol: {
            ...s.drawingsBySymbol,
            [symbolId]: [],
          },
        })),
      saveDrawingTemplate: (tpl) =>
        set((s) => ({
          drawingTemplates: [
            tpl,
            ...s.drawingTemplates.filter((t) => t.id !== tpl.id),
          ],
        })),
      deleteDrawingTemplate: (id) =>
        set((s) => ({
          drawingTemplates: s.drawingTemplates.filter((t) => t.id !== id),
        })),
      toggleFavoriteTool: (tool) =>
        set((s) => {
          const exists = s.favoriteTools.includes(tool);
          const next = exists
            ? s.favoriteTools.filter((t) => t !== tool)
            : [...s.favoriteTools, tool];
          return {
            favoriteTools: next,
            favoritesBarOpen: next.length > 0 ? true : s.favoritesBarOpen,
          };
        }),
      toggleFavoritesBar: () =>
        set((s) => ({ favoritesBarOpen: !s.favoritesBarOpen })),
      setFavoritesBarPos: (favoritesBarPos) => set({ favoritesBarPos }),

      addAlert: (alert) => set((s) => ({ alerts: [alert, ...s.alerts] })),
      updateAlert: (alert) =>
        set((s) => ({
          alerts: s.alerts.map((a) => (a.id === alert.id ? alert : a)),
        })),
      removeAlert: (id) =>
        set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) })),
      addPosition: (pos) => set((s) => ({ positions: [pos, ...s.positions] })),
      reversePosition: (id, currentPrice) =>
        set((s) => ({
          positions: s.positions.map((p) => {
            if (p.id !== id) return p;
            const nextSide = p.side === 'long' ? 'short' : 'long';
            return {
              ...p,
              side: nextSide,
              entryPrice: currentPrice,
              tpPrice: p.slPrice,
              slPrice: p.tpPrice,
              openedAt: Date.now(),
            };
          }),
        })),
      closePosition: (id) =>
        set((s) => ({ positions: s.positions.filter((p) => p.id !== id) })),
      addCustomEvent: (ev) =>
        set((s) => ({ customEvents: [ev, ...s.customEvents] })),
      removeCustomEvent: (id) =>
        set((s) => ({
          customEvents: s.customEvents.filter((e) => e.id !== id),
        })),
      saveScreenerPreset: (preset) =>
        set((s) => ({
          screenerPresets: [
            preset,
            ...s.screenerPresets.filter((p) => p.id !== preset.id),
          ],
        })),
      deleteScreenerPreset: (id) =>
        set((s) => ({
          screenerPresets: s.screenerPresets.filter((p) => p.id !== id),
        })),
      saveScript: (script) =>
        set((s) => {
          const exists = s.scripts.some((x) => x.id === script.id);
          return {
            scripts: exists
              ? s.scripts.map((x) => (x.id === script.id ? script : x))
              : [script, ...s.scripts],
          };
        }),
      deleteScript: (id) =>
        set((s) => ({ scripts: s.scripts.filter((x) => x.id !== id) })),

      setWatchlistOpen: (watchlistOpen) => set({ watchlistOpen }),
      toggleWatchlist: () => set((s) => ({ watchlistOpen: !s.watchlistOpen })),
      setWatchlistWidth: (width) =>
        set({ watchlistWidth: Math.min(440, Math.max(240, width)) }),

      addSymbolToWatchlist: (symbolId) =>
        set((s) => {
          const next = s.watchlist.includes(symbolId)
            ? s.watchlist
            : [...s.watchlist, symbolId];
          return {
            activeSymbol: symbolId,
            watchlist: next,
            watchlistsByName: {
              ...s.watchlistsByName,
              [s.activeWatchlistName]: next,
            },
          };
        }),

      removeSymbolFromWatchlist: (symbolId) =>
        set((s) => {
          if (s.watchlist.length <= 1) return s;
          const nextWatchlist = s.watchlist.filter((x) => x !== symbolId);
          const nextPinned = s.pinnedSymbols.filter((x) => x !== symbolId);
          const nextActive =
            s.activeSymbol === symbolId ? nextWatchlist[0] : s.activeSymbol;
          return {
            watchlist: nextWatchlist,
            watchlistsByName: {
              ...s.watchlistsByName,
              [s.activeWatchlistName]: nextWatchlist,
            },
            pinnedSymbols: nextPinned,
            activeSymbol: nextActive,
          };
        }),

      togglePinSymbol: (symbolId) =>
        set((s) => ({
          pinnedSymbols: s.pinnedSymbols.includes(symbolId)
            ? s.pinnedSymbols.filter((x) => x !== symbolId)
            : [symbolId, ...s.pinnedSymbols],
        })),

      reorderWatchlist: (fromIndex, toIndex) =>
        set((s) => {
          if (
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= s.watchlist.length ||
            toIndex >= s.watchlist.length ||
            fromIndex === toIndex
          ) {
            return s;
          }
          const next = [...s.watchlist];
          const [moved] = next.splice(fromIndex, 1);
          next.splice(toIndex, 0, moved);
          return {
            watchlist: next,
            watchlistsByName: {
              ...s.watchlistsByName,
              [s.activeWatchlistName]: next,
            },
          };
        }),

      switchWatchlist: (name) =>
        set((s) => {
          const list = s.watchlistsByName[name];
          if (!list) return s;
          return {
            activeWatchlistName: name,
            watchlist: list,
          };
        }),

      createWatchlist: (name) =>
        set((s) => {
          const clean = name.trim();
          if (!clean) return s;
          const base = s.watchlistsByName[clean] ?? [...DEFAULT_WATCHLIST];
          return {
            activeWatchlistName: clean,
            watchlist: base,
            watchlistsByName: {
              ...s.watchlistsByName,
              [clean]: base,
            },
          };
        }),

      setNewsOpen: (newsOpen) => set({ newsOpen }),
      toggleNews: () => set((s) => ({ newsOpen: !s.newsOpen })),
      setNewsHeight: (height) =>
        set({ newsHeight: Math.min(380, Math.max(130, height)) }),

      resetPreferences: () =>
        set((s) => ({
          ...INITIAL_SETTINGS,
          chartSettings: { ...DEFAULT_CHART_SETTINGS },
          indicatorColors: { ...DEFAULT_INDICATOR_COLORS },
          asianSessionSettings: { ...DEFAULT_ASIAN_SESSION_SETTINGS },
          watchlist: [...DEFAULT_WATCHLIST],
          pinnedSymbols: [...DEFAULT_PINNED],
          drawingsBySymbol: s.drawingsBySymbol,
          alerts: s.alerts,
          drawingTemplates: s.drawingTemplates,
          indicatorTemplates: s.indicatorTemplates,
        })),
    }),
    {
      name: 'gebeya.terminal.v4',
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<TerminalState>;
        return {
          ...currentState,
          ...persisted,
          drawingToolbarOpen: true,
          chartSettings: {
            ...currentState.chartSettings,
            ...(persisted.chartSettings ?? {}),
          },
          indicators: {
            ...currentState.indicators,
            ...(persisted.indicators ?? {}),
          },
          indicatorColors: {
            ...currentState.indicatorColors,
            ...(persisted.indicatorColors ?? {}),
          },
          asianSessionSettings: {
            ...currentState.asianSessionSettings,
            ...(persisted.asianSessionSettings ?? {}),
          },
          drawingsBySymbol: persisted.drawingsBySymbol ?? currentState.drawingsBySymbol,
        };
      },
    }
  )
);
