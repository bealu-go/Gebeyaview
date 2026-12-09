import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  AsianSessionSettings,
  ChartDrawing,
  ChartSettings,
  ChartType,
  DataSourceMode,
  DrawingToolMode,
  IndicatorColorSettings,
  IndicatorSettings,
  LanguageCode,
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
  bollinger: '#06b6d4',
  vwap: '#a855f7',
  rsi14: '#a855f7',
  macdLine: '#3b82f6',
  macdSignal: '#f59e0b',
  stochK: '#3b82f6',
  stochD: '#f59e0b',
  atr14: '#06b6d4',
};

export const DEFAULT_CHART_SETTINGS: ChartSettings = {
  upColor: '#089981',
  downColor: '#f23645',
  borderVisible: true,
  borderUpColor: '#089981',
  borderDownColor: '#f23645',
  wickVisible: true,
  wickUpColor: '#089981',
  wickDownColor: '#f23645',
  showLastPriceLine: true,
  showHighLowLines: false,
  showPrevCloseLine: false,
  precisionMode: 'auto',

  statusShowSymbol: true,
  statusShowChange: true,
  statusShowOhlc: true,
  statusShowBarChange: true,
  statusShowVolume: false,
  statusShowIndicators: true,
  statusShowIndicatorValues: true,

  scaleMode: 'normal',
  scalePosition: 'right',
  invertScale: false,
  autoScale: true,
  showLastPriceLabel: true,
  showCountdown: true,
  marginTop: 8,
  marginBottom: 18,
  rightOffsetBars: 8,
  barSpacing: 7,
  showSeconds: false,

  bgType: 'solid',
  customBgColor: '',
  customBgColor2: '',
  gridMode: 'both',
  gridColor: '',
  crosshairStyle: 'dashed',
  crosshairColor: '',
  magnetMode: 'off',
  scaleFontSize: 11,
  scaleTextColor: '',
  showWatermark: false,
  showSessionBreaks: false,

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

  // Chart state
  activeSymbol: string;
  timeframe: Timeframe;
  chartType: ChartType;
  showVolume: boolean;
  indicators: IndicatorSettings;
  indicatorColors: IndicatorColorSettings;
  asianSessionSettings: AsianSessionSettings;

  // Drawing tools & floating favorites state
  drawingToolbarOpen: boolean;
  drawingTool: DrawingToolMode;
  stayInDrawingMode: boolean;
  drawingsLocked: boolean;
  drawingsHidden: boolean;
  drawingsBySymbol: Record<string, ChartDrawing[]>;
  favoriteTools: DrawingToolMode[];
  favoritesBarOpen: boolean;
  favoritesBarPos: { x: number; y: number };

  // Right-side Watchlist (toggled from top-right)
  watchlistOpen: boolean;
  watchlistWidth: number;
  watchlist: string[];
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
  toggleIndicator: (key: keyof IndicatorSettings) => void;
  updateIndicatorColors: (patch: Partial<IndicatorColorSettings>) => void;
  updateAsianSessionSettings: (patch: Partial<AsianSessionSettings>) => void;

  setDrawingToolbarOpen: (open: boolean) => void;
  toggleDrawingToolbar: () => void;
  setDrawingTool: (tool: DrawingToolMode) => void;
  toggleStayInDrawingMode: () => void;
  toggleDrawingsLocked: () => void;
  toggleDrawingsHidden: () => void;
  addDrawing: (symbolId: string, drawing: ChartDrawing) => void;
  updateDrawing: (symbolId: string, drawing: ChartDrawing) => void;
  removeDrawing: (symbolId: string, drawingId: string) => void;
  undoLastDrawing: (symbolId: string) => void;
  clearDrawings: (symbolId: string) => void;
  toggleFavoriteTool: (tool: DrawingToolMode) => void;
  toggleFavoritesBar: () => void;
  setFavoritesBarPos: (pos: { x: number; y: number }) => void;

  setWatchlistOpen: (open: boolean) => void;
  toggleWatchlist: () => void;
  setWatchlistWidth: (width: number) => void;
  addSymbolToWatchlist: (symbolId: string) => void;
  removeSymbolFromWatchlist: (symbolId: string) => void;
  togglePinSymbol: (symbolId: string) => void;
  reorderWatchlist: (fromIndex: number, toIndex: number) => void;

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
  indicators: {
    sma20: false,
    sma50: false,
    sma200: false,
    ema9: false,
    ema20: false,
    ema50: false,
    bollinger: false,
    vwap: false,
    rsi14: false,
    macd: false,
    stochastic: false,
    atr14: false,
    asianSession: false,
  },
  indicatorColors: DEFAULT_INDICATOR_COLORS,
  asianSessionSettings: DEFAULT_ASIAN_SESSION_SETTINGS,
  drawingToolbarOpen: true,
  drawingTool: 'crosshair' as DrawingToolMode,
  stayInDrawingMode: false,
  drawingsLocked: false,
  drawingsHidden: false,
  drawingsBySymbol: {} as Record<string, ChartDrawing[]>,
  favoriteTools: ['trendline', 'hline', 'fib', 'rect', 'long'] as DrawingToolMode[],
  favoritesBarOpen: true,
  favoritesBarPos: { x: 64, y: 66 },
  watchlistOpen: typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  watchlistWidth: 310,
  watchlist: DEFAULT_WATCHLIST,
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
      toggleIndicator: (key) =>
        set((s) => ({
          indicators: { ...s.indicators, [key]: !s.indicators[key] },
        })),
      updateIndicatorColors: (patch) =>
        set((s) => ({
          indicatorColors: { ...s.indicatorColors, ...patch },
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

      setWatchlistOpen: (watchlistOpen) => set({ watchlistOpen }),
      toggleWatchlist: () => set((s) => ({ watchlistOpen: !s.watchlistOpen })),
      setWatchlistWidth: (width) =>
        set({ watchlistWidth: Math.min(440, Math.max(240, width)) }),

      addSymbolToWatchlist: (symbolId) =>
        set((s) => ({
          activeSymbol: symbolId,
          watchlist: s.watchlist.includes(symbolId)
            ? s.watchlist
            : [...s.watchlist, symbolId],
        })),

      removeSymbolFromWatchlist: (symbolId) =>
        set((s) => {
          if (s.watchlist.length <= 1) return s;
          const nextWatchlist = s.watchlist.filter((x) => x !== symbolId);
          const nextPinned = s.pinnedSymbols.filter((x) => x !== symbolId);
          const nextActive =
            s.activeSymbol === symbolId ? nextWatchlist[0] : s.activeSymbol;
          return {
            watchlist: nextWatchlist,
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
          return { watchlist: next };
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
          // Preserve user drawings even on preferences reset unless explicitly cleared
          drawingsBySymbol: s.drawingsBySymbol,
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
