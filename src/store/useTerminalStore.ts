import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  ChartDrawing,
  ChartSettings,
  ChartType,
  DataSourceMode,
  DrawingToolMode,
  IndicatorSettings,
  LanguageCode,
  ThemeMode,
  Timeframe,
} from '../types/market';
import { TimezoneId } from '../utils/timezone';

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
  precisionMode: 'auto',

  statusShowSymbol: true,
  statusShowChange: true,
  statusShowOhlc: true,
  statusShowBarChange: true,
  statusShowVolume: false,
  statusShowIndicators: true,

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

  gridMode: 'both',
  crosshairStyle: 'dashed',
  magnetMode: 'off',
  scaleFontSize: 11,
  customBgColor: '',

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
  drawingTool: DrawingToolMode;
  drawingsBySymbol: Record<string, ChartDrawing[]>;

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
  setDrawingTool: (tool: DrawingToolMode) => void;
  addDrawing: (symbolId: string, drawing: ChartDrawing) => void;
  clearDrawings: (symbolId: string) => void;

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
    ema50: false,
    bollinger: false,
    rsi14: false,
    macd: false,
  },
  drawingTool: 'crosshair' as DrawingToolMode,
  drawingsBySymbol: {} as Record<string, ChartDrawing[]>,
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
      setDrawingTool: (drawingTool) => set({ drawingTool }),
      addDrawing: (symbolId, drawing) =>
        set((s) => ({
          drawingsBySymbol: {
            ...s.drawingsBySymbol,
            [symbolId]: [...(s.drawingsBySymbol[symbolId] ?? []), drawing],
          },
        })),
      clearDrawings: (symbolId) =>
        set((s) => ({
          drawingsBySymbol: {
            ...s.drawingsBySymbol,
            [symbolId]: [],
          },
        })),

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
        set({
          ...INITIAL_SETTINGS,
          chartSettings: { ...DEFAULT_CHART_SETTINGS },
          watchlist: [...DEFAULT_WATCHLIST],
          pinnedSymbols: [...DEFAULT_PINNED],
        }),
    }),
    {
      name: 'gebeya.terminal.v3',
    }
  )
);
