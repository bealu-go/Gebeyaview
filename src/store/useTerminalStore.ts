import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  AlertHistoryEntry,
  AsianSessionSettings,
  ChartDrawing,
  ChartSettings,
  ChartType,
  ClosedPaperTrade,
  CompareOverlayItem,
  CustomChartEvent,
  DataSourceMode,
  DrawingFolder,
  DrawingToolMode,
  DrawingTemplate,
  IndicatorColorSettings,
  IndicatorSettings,
  IndicatorTemplate,
  LanguageCode,
  PendingOrder,
  PineScriptItem,
  PriceAlert,
  SavedLayout,
  ScreenerPreset,
  SimulatedPosition,
  SplitLayoutMode,
  ThemeMode,
  Timeframe,
  UserAccount,
  WatchlistFlagColor,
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
  showExtendedHours: true,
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
  statusBgColor: '',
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
  scaleFontSize: 12,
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

  paperStartingBalance: 10000,
  defaultRiskPct: 1,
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

  // Persistent TradingView-style Account & Session
  currentUser: UserAccount | null;
  accounts: UserAccount[];

  // Chart state & Split Layout
  activeSymbol: string;
  timeframe: Timeframe;
  chartType: ChartType;
  showVolume: boolean;
  splitMode: SplitLayoutMode;
  splitSymbols: string[];
  syncCrosshair: boolean;
  syncTimeframe: boolean;
  savedLayouts: SavedLayout[];
  activeLayoutId: string | null;
  activeLayoutName: string;
  layoutAutosave: boolean;
  layoutShareEnabled: boolean;
  indicators: IndicatorSettings;
  indicatorColors: IndicatorColorSettings;
  indicatorTemplates: IndicatorTemplate[];
  asianSessionSettings: AsianSessionSettings;
  indicatorsHidden: boolean;
  positionsHidden: boolean;
  lockVerticalCursorByTime: boolean;

  // Drawing tools & floating favorites state
  drawingToolbarOpen: boolean;
  drawingsPanelVisible: boolean;
  drawingTool: DrawingToolMode;
  stayInDrawingMode: boolean;
  drawingsLocked: boolean;
  drawingsHidden: boolean;
  drawingsBySymbol: Record<string, ChartDrawing[]>;
  redoBySymbol: Record<string, ChartDrawing[]>;
  undoStackBySymbol: Record<string, ChartDrawing[][]>;
  redoStackBySymbol: Record<string, ChartDrawing[][]>;
  drawingTemplates: DrawingTemplate[];
  favoriteTools: DrawingToolMode[];
  favoriteTimeframes: Timeframe[];
  favoritesBarOpen: boolean;
  favoritesBarPos: { x: number; y: number };

  // Alerts, Trading, Events, Screener, Scripts
  alerts: PriceAlert[];
  alertHistory: AlertHistoryEntry[];
  unreadAlertsCount: number;
  positions: SimulatedPosition[];
  pendingOrders: PendingOrder[];
  closedTrades: ClosedPaperTrade[];
  paperBalance: number;
  tradingDrawerOpen: boolean;
  compareSymbols: CompareOverlayItem[];
  drawingFoldersBySymbol: Record<string, DrawingFolder[]>;
  customEvents: CustomChartEvent[];
  screenerPresets: ScreenerPreset[];
  scripts: PineScriptItem[];

  // Right-side Watchlist, Order Flow & Data Window
  watchlistOpen: boolean;
  watchlistWidth: number;
  rightPanelTab: 'watchlist' | 'orderflow' | 'data';
  watchlist: string[];
  watchlistsByName: Record<string, string[]>;
  activeWatchlistName: string;
  pinnedSymbols: string[];
  watchlistFlags: Record<string, WatchlistFlagColor | undefined>;

  // Built-in Forex Factory News panel
  newsOpen: boolean;
  newsHeight: number;

  // Account Actions
  signUp: (payload: { username: string; email: string; password: string }) => { ok: boolean; error?: string };
  signIn: (payload: { identifier: string; password: string }) => { ok: boolean; error?: string };
  signOut: () => void;
  updateProfile: (patch: Partial<Pick<UserAccount, 'displayName' | 'bio' | 'avatarColor'>>) => void;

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
  setSyncCrosshair: (sync: boolean) => void;
  setSyncTimeframe: (sync: boolean) => void;
  saveLayout: (name: string) => void;
  updateActiveLayoutSnapshot: () => void;
  loadLayout: (id: string) => void;
  renameLayout: (id: string, name: string) => void;
  deleteLayout: (id: string) => void;
  setActiveLayoutName: (name: string) => void;
  setLayoutAutosave: (enabled: boolean) => void;
  setLayoutShareEnabled: (enabled: boolean) => void;

  toggleIndicator: (key: keyof IndicatorSettings) => void;
  resetAllIndicators: () => void;
  toggleIndicatorsHidden: () => void;
  togglePositionsHidden: () => void;
  setLockVerticalCursorByTime: (locked: boolean) => void;
  updateIndicatorColors: (patch: Partial<IndicatorColorSettings>) => void;
  saveIndicatorTemplate: (name: string, interval?: Timeframe | 'any') => void;
  applyIndicatorTemplate: (id: string) => void;
  deleteIndicatorTemplate: (id: string) => void;
  updateAsianSessionSettings: (patch: Partial<AsianSessionSettings>) => void;

  setDrawingToolbarOpen: (open: boolean) => void;
  toggleDrawingToolbar: () => void;
  setDrawingsPanelVisible: (visible: boolean) => void;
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
  redoLastDrawing: (symbolId: string) => void;
  clearDrawings: (symbolId: string) => void;
  saveDrawingTemplate: (tpl: DrawingTemplate) => void;
  deleteDrawingTemplate: (id: string) => void;
  toggleFavoriteTool: (tool: DrawingToolMode) => void;
  toggleFavoriteTimeframe: (tf: Timeframe) => void;
  toggleFavoritesBar: () => void;
  setFavoritesBarPos: (pos: { x: number; y: number }) => void;

  // Alerts, Trading, Events, Screener, Scripts actions
  addAlert: (alert: PriceAlert) => void;
  updateAlert: (alert: PriceAlert) => void;
  removeAlert: (id: string) => void;
  addAlertHistory: (entry: AlertHistoryEntry) => void;
  clearAlertHistory: () => void;
  markAlertsRead: () => void;
  addPosition: (pos: SimulatedPosition) => { ok: boolean; error?: string };
  updatePosition: (
    id: string,
    patch: Partial<Pick<SimulatedPosition, 'tpPrice' | 'slPrice' | 'entryPrice' | 'size'>>
  ) => void;
  reversePosition: (id: string, currentPrice: number) => void;
  closePosition: (id: string, exitPrice?: number) => void;
  placePendingOrder: (order: PendingOrder) => { ok: boolean; error?: string };
  updatePendingOrder: (
    id: string,
    patch: Partial<
      Pick<PendingOrder, 'limitPrice' | 'stopPrice' | 'stopTriggered' | 'tpPrice' | 'slPrice' | 'size' | 'status'>
    >
  ) => void;
  cancelPendingOrder: (id: string) => void;
  fillPendingOrder: (id: string, fillPrice: number) => void;
  updateTradeJournal: (id: string, setupTag: string, notes: string) => void;
  clearClosedTrades: () => void;
  resetPaperAccount: (startingBalance?: number) => void;
  setTradingDrawerOpen: (open: boolean) => void;
  toggleTradingDrawer: () => void;

  // Compare overlays
  addCompareSymbol: (symbolId: string) => void;
  removeCompareSymbol: (symbolId: string) => void;
  toggleCompareSymbol: (symbolId: string) => void;

  // Drawing folders
  createDrawingFolder: (symbolId: string, name: string) => string;
  renameDrawingFolder: (symbolId: string, folderId: string, name: string) => void;
  toggleDrawingFolderHidden: (symbolId: string, folderId: string) => void;
  toggleDrawingFolderLocked: (symbolId: string, folderId: string) => void;
  deleteDrawingFolder: (symbolId: string, folderId: string) => void;
  assignDrawingFolder: (symbolId: string, drawingId: string, folderId?: string) => void;

  addCustomEvent: (ev: CustomChartEvent) => void;
  removeCustomEvent: (id: string) => void;
  saveScreenerPreset: (preset: ScreenerPreset) => void;
  deleteScreenerPreset: (id: string) => void;
  saveScript: (script: PineScriptItem) => void;
  deleteScript: (id: string) => void;

  setWatchlistOpen: (open: boolean) => void;
  toggleWatchlist: () => void;
  setWatchlistWidth: (width: number) => void;
  setRightPanelTab: (tab: 'watchlist' | 'orderflow' | 'data') => void;
  addSymbolToWatchlist: (symbolId: string) => void;
  toggleWatchlistSymbol: (symbolId: string) => void;
  removeSymbolFromWatchlist: (symbolId: string) => void;
  togglePinSymbol: (symbolId: string) => void;
  setWatchlistFlag: (symbolId: string, flag?: WatchlistFlagColor) => void;
  reorderWatchlist: (fromIndex: number, toIndex: number) => void;
  switchWatchlist: (name: string) => void;
  createWatchlist: (name: string) => void;
  renameWatchlist: (oldName: string, newName: string) => void;
  deleteWatchlist: (name: string) => void;

  setNewsOpen: (open: boolean) => void;
  toggleNews: () => void;
  setNewsHeight: (height: number) => void;

  exportWorkspaceBackup: () => string;
  importWorkspaceBackup: (json: string) => { ok: boolean; error?: string };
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
  currentUser: null as UserAccount | null,
  accounts: [] as UserAccount[],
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
  splitSymbols: ['PAXGUSDT', 'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT'],
  syncCrosshair: true,
  syncTimeframe: true,
  savedLayouts: [] as SavedLayout[],
  activeLayoutId: null as string | null,
  activeLayoutName: 'Unnamed',
  layoutAutosave: true,
  layoutShareEnabled: false,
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
    volumeProfile: false,
    sessionVolumeProfile: false,
    keyLevels: false,
    marketStructure: false,
  },
  indicatorColors: DEFAULT_INDICATOR_COLORS,
  indicatorTemplates: [] as IndicatorTemplate[],
  asianSessionSettings: DEFAULT_ASIAN_SESSION_SETTINGS,
  indicatorsHidden: false,
  positionsHidden: false,
  lockVerticalCursorByTime: false,
  drawingToolbarOpen: true,
  drawingsPanelVisible: true,
  drawingTool: 'crosshair' as DrawingToolMode,
  stayInDrawingMode: false,
  // Drawings always unlocked by default so users can flexibly move them
  drawingsLocked: false,
  drawingsHidden: false,
  drawingsBySymbol: {} as Record<string, ChartDrawing[]>,
  redoBySymbol: {} as Record<string, ChartDrawing[]>,
  undoStackBySymbol: {} as Record<string, ChartDrawing[][]>,
  redoStackBySymbol: {} as Record<string, ChartDrawing[][]>,
  drawingTemplates: [] as DrawingTemplate[],
  favoriteTools: ['trendline', 'hline', 'fib', 'rect', 'long'] as DrawingToolMode[],
  favoriteTimeframes: ['1m', '5m', '15m', '30m', '1h', '2h', '4h', '1d', '1w'] as Timeframe[],
  favoritesBarOpen: true,
  favoritesBarPos: { x: 64, y: 108 },
  alerts: [] as PriceAlert[],
  alertHistory: [] as AlertHistoryEntry[],
  unreadAlertsCount: 0,
  positions: [] as SimulatedPosition[],
  pendingOrders: [] as PendingOrder[],
  closedTrades: [] as ClosedPaperTrade[],
  paperBalance: 10000,
  tradingDrawerOpen: false,
  compareSymbols: [] as CompareOverlayItem[],
  drawingFoldersBySymbol: {} as Record<string, DrawingFolder[]>,
  customEvents: [] as CustomChartEvent[],
  screenerPresets: [] as ScreenerPreset[],
  scripts: DEFAULT_SCRIPTS,
  watchlistOpen: typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  watchlistWidth: 310,
  rightPanelTab: 'watchlist' as 'watchlist' | 'orderflow' | 'data',
  watchlist: DEFAULT_WATCHLIST,
  watchlistsByName: { Main: DEFAULT_WATCHLIST } as Record<string, string[]>,
  activeWatchlistName: 'Main',
  pinnedSymbols: DEFAULT_PINNED,
  watchlistFlags: {} as Record<string, WatchlistFlagColor | undefined>,
  newsOpen: false,
  newsHeight: 200,
};

const safeStorage = createJSONStorage(() => ({
  getItem: (name: string): string | null => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(name) : null;
    } catch {
      return null;
    }
  },
  setItem: (name: string, value: string): void => {
    try {
      if (typeof window !== 'undefined') window.localStorage.setItem(name, value);
    } catch {
      // ignore storage quota or restricted iframe errors
    }
  },
  removeItem: (name: string): void => {
    try {
      if (typeof window !== 'undefined') window.localStorage.removeItem(name);
    } catch {
      // ignore
    }
  },
}));

const PAPER_MAX_LEVERAGE = 10;
let lastUndoEditKey = '';
let lastUndoEditAt = 0;

function simpleHash(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

const AVATAR_COLORS = ['#9333ea', '#00a87e', '#2962ff', '#d97706', '#e11d48', '#0284c7'];

export const useTerminalStore = create<TerminalState>()(
  persist(
    (set, get) => ({
      ...INITIAL_SETTINGS,

      signUp: ({ username, email, password }) => {
        const cleanUser = username.trim().replace(/^@/, '');
        const cleanEmail = email.trim().toLowerCase();
        if (cleanUser.length < 2) return { ok: false, error: 'Username must be at least 2 characters.' };
        if (!cleanEmail.includes('@')) return { ok: false, error: 'Please enter a valid email address.' };
        if (password.length < 4) return { ok: false, error: 'Password must be at least 4 characters.' };
        const state = get();
        if (state.accounts.some((a) => a.username.toLowerCase() === cleanUser.toLowerCase())) {
          return { ok: false, error: 'Username already exists.' };
        }
        if (state.accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
          return { ok: false, error: 'Email is already registered.' };
        }
        const account: UserAccount = {
          id: `usr-${Date.now()}`,
          username: cleanUser,
          email: cleanEmail,
          displayName: cleanUser,
          avatarColor: AVATAR_COLORS[state.accounts.length % AVATAR_COLORS.length],
          plan: 'Basic',
          bio: 'Ethiopian & global markets trader on GebeyaView.',
          joinedAt: Date.now(),
          followers: 0,
          following: 0,
          ideasCount: 0,
          scriptsCount: state.scripts.length,
          passwordHash: simpleHash(password),
        };
        set({
          accounts: [...state.accounts, account],
          currentUser: account,
        });
        return { ok: true };
      },

      signIn: ({ identifier, password }) => {
        const cleanId = identifier.trim().toLowerCase().replace(/^@/, '');
        if (!cleanId || !password) return { ok: false, error: 'Enter your username/email and password.' };
        const state = get();
        const found = state.accounts.find(
          (a) => a.username.toLowerCase() === cleanId || a.email.toLowerCase() === cleanId
        );
        if (!found) {
          return { ok: false, error: 'No account found with that username or email.' };
        }
        if (found.passwordHash !== simpleHash(password)) {
          return { ok: false, error: 'Incorrect password.' };
        }
        set({ currentUser: found });
        return { ok: true };
      },

      signOut: () => set({ currentUser: null }),

      updateProfile: (patch) =>
        set((s) => {
          if (!s.currentUser) return s;
          const updated: UserAccount = { ...s.currentUser, ...patch };
          return {
            currentUser: updated,
            accounts: s.accounts.map((a) => (a.id === updated.id ? updated : a)),
          };
        }),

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
          if (s.splitSymbols[paneIndex] === symbolId) return s;
          const next = [...s.splitSymbols];
          next[paneIndex] = symbolId;
          return { splitSymbols: next };
        }),
      setSyncCrosshair: (syncCrosshair) => set({ syncCrosshair }),
      setSyncTimeframe: (syncTimeframe) => set({ syncTimeframe }),
      saveLayout: (name) =>
        set((s) => {
          const id = `layout-${Date.now()}`;
          const finalName = name.trim() || `Layout ${s.savedLayouts.length + 1}`;
          return {
            activeLayoutId: id,
            activeLayoutName: finalName,
            savedLayouts: [
              {
                id,
                name: finalName,
                splitMode: s.splitMode,
                splitSymbols: [...s.splitSymbols],
                activeSymbol: s.activeSymbol,
                timeframe: s.timeframe,
                chartType: s.chartType,
                indicators: { ...s.indicators },
                indicatorColors: { ...s.indicatorColors },
                chartSettings: { ...s.chartSettings },
                compareSymbols: s.compareSymbols.map((c) => ({ ...c })),
                asianSessionSettings: { ...s.asianSessionSettings },
                updatedAt: Date.now(),
              },
              ...s.savedLayouts,
            ],
          };
        }),
      updateActiveLayoutSnapshot: () =>
        set((s) => {
          if (!s.activeLayoutId) return s;
          return {
            savedLayouts: s.savedLayouts.map((l) =>
              l.id === s.activeLayoutId
                ? {
                    ...l,
                    splitMode: s.splitMode,
                    splitSymbols: [...s.splitSymbols],
                    activeSymbol: s.activeSymbol,
                    timeframe: s.timeframe,
                    chartType: s.chartType,
                    indicators: { ...s.indicators },
                    indicatorColors: { ...s.indicatorColors },
                    chartSettings: { ...s.chartSettings },
                    compareSymbols: s.compareSymbols.map((c) => ({ ...c })),
                    asianSessionSettings: { ...s.asianSessionSettings },
                    updatedAt: Date.now(),
                  }
                : l
            ),
          };
        }),
      loadLayout: (id) =>
        set((s) => {
          const found = s.savedLayouts.find((l) => l.id === id);
          if (!found) return s;
          return {
            activeLayoutId: found.id,
            activeLayoutName: found.name,
            splitMode: found.splitMode,
            splitSymbols:
              Array.isArray(found.splitSymbols) && found.splitSymbols.length >= 6
                ? [...found.splitSymbols]
                : s.splitSymbols,
            activeSymbol: found.activeSymbol,
            timeframe: found.timeframe,
            chartType: found.chartType,
            indicators: { ...s.indicators, ...found.indicators },
            indicatorColors: found.indicatorColors
              ? { ...s.indicatorColors, ...found.indicatorColors }
              : s.indicatorColors,
            chartSettings: found.chartSettings
              ? { ...s.chartSettings, ...found.chartSettings }
              : s.chartSettings,
            compareSymbols: Array.isArray(found.compareSymbols)
              ? found.compareSymbols.map((c) => ({ ...c }))
              : s.compareSymbols,
            asianSessionSettings: found.asianSessionSettings
              ? { ...s.asianSessionSettings, ...found.asianSessionSettings }
              : s.asianSessionSettings,
          };
        }),
      renameLayout: (id, name) =>
        set((s) => {
          const clean = name.trim();
          if (!clean) return s;
          return {
            activeLayoutName: s.activeLayoutId === id ? clean : s.activeLayoutName,
            savedLayouts: s.savedLayouts.map((l) =>
              l.id === id ? { ...l, name: clean, updatedAt: Date.now() } : l
            ),
          };
        }),
      deleteLayout: (id) =>
        set((s) => ({
          activeLayoutId: s.activeLayoutId === id ? null : s.activeLayoutId,
          activeLayoutName: s.activeLayoutId === id ? 'Unnamed' : s.activeLayoutName,
          savedLayouts: s.savedLayouts.filter((l) => l.id !== id),
        })),
      setActiveLayoutName: (activeLayoutName) => set({ activeLayoutName }),
      setLayoutAutosave: (layoutAutosave) => set({ layoutAutosave }),
      setLayoutShareEnabled: (layoutShareEnabled) => set({ layoutShareEnabled }),

      toggleIndicator: (key) =>
        set((s) => ({
          indicators: { ...s.indicators, [key]: !s.indicators[key] },
        })),
      resetAllIndicators: () =>
        set({
          indicators: { ...INITIAL_SETTINGS.indicators },
        }),
      toggleIndicatorsHidden: () =>
        set((s) => ({ indicatorsHidden: !s.indicatorsHidden })),
      togglePositionsHidden: () =>
        set((s) => ({ positionsHidden: !s.positionsHidden })),
      setLockVerticalCursorByTime: (lockVerticalCursorByTime) =>
        set({ lockVerticalCursorByTime }),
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
      setDrawingsPanelVisible: (drawingsPanelVisible) => set({ drawingsPanelVisible }),
      setDrawingTool: (drawingTool) => set({ drawingTool }),
      toggleStayInDrawingMode: () =>
        set((s) => ({ stayInDrawingMode: !s.stayInDrawingMode })),
      toggleDrawingsLocked: () =>
        set((s) => ({ drawingsLocked: !s.drawingsLocked })),
      setDrawingsLocked: (drawingsLocked) => set({ drawingsLocked }),
      toggleDrawingsHidden: () =>
        set((s) => ({ drawingsHidden: !s.drawingsHidden })),

      addDrawing: (symbolId, drawing) =>
        set((s) => {
          const cur = s.drawingsBySymbol[symbolId] ?? [];
          const prevStack = (s.undoStackBySymbol[symbolId] ?? []).slice(-39);
          return {
            drawingsBySymbol: {
              ...s.drawingsBySymbol,
              [symbolId]: [...cur, drawing],
            },
            undoStackBySymbol: {
              ...s.undoStackBySymbol,
              [symbolId]: [...prevStack, cur],
            },
            redoStackBySymbol: {
              ...s.redoStackBySymbol,
              [symbolId]: [],
            },
            redoBySymbol: {
              ...s.redoBySymbol,
              [symbolId]: [],
            },
          };
        }),
      updateDrawing: (symbolId, drawing) =>
        set((s) => {
          const cur = s.drawingsBySymbol[symbolId] ?? [];
          const now = Date.now();
          const editKey = `${symbolId}:${drawing.id}`;
          const shouldPushSnapshot =
            editKey !== lastUndoEditKey || now - lastUndoEditAt > 450;
          lastUndoEditKey = editKey;
          lastUndoEditAt = now;
          const prevStack = s.undoStackBySymbol[symbolId] ?? [];
          return {
            drawingsBySymbol: {
              ...s.drawingsBySymbol,
              [symbolId]: cur.map((d) => (d.id === drawing.id ? drawing : d)),
            },
            undoStackBySymbol: shouldPushSnapshot
              ? {
                  ...s.undoStackBySymbol,
                  [symbolId]: [...prevStack.slice(-39), cur],
                }
              : s.undoStackBySymbol,
            redoStackBySymbol: shouldPushSnapshot
              ? { ...s.redoStackBySymbol, [symbolId]: [] }
              : s.redoStackBySymbol,
          };
        }),
      removeDrawing: (symbolId, drawingId) =>
        set((s) => {
          const cur = s.drawingsBySymbol[symbolId] ?? [];
          const removed = cur.find((d) => d.id === drawingId);
          if (!removed) return s;
          const prevStack = (s.undoStackBySymbol[symbolId] ?? []).slice(-39);
          return {
            drawingsBySymbol: {
              ...s.drawingsBySymbol,
              [symbolId]: cur.filter((d) => d.id !== drawingId),
            },
            undoStackBySymbol: {
              ...s.undoStackBySymbol,
              [symbolId]: [...prevStack, cur],
            },
            redoStackBySymbol: {
              ...s.redoStackBySymbol,
              [symbolId]: [],
            },
          };
        }),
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
          const cur = s.drawingsBySymbol[symbolId] ?? [];
          const stack = s.undoStackBySymbol[symbolId] ?? [];
          if (stack.length > 0) {
            const prevSnapshot = stack[stack.length - 1];
            const redoStack = (s.redoStackBySymbol[symbolId] ?? []).slice(-39);
            return {
              drawingsBySymbol: {
                ...s.drawingsBySymbol,
                [symbolId]: prevSnapshot,
              },
              undoStackBySymbol: {
                ...s.undoStackBySymbol,
                [symbolId]: stack.slice(0, -1),
              },
              redoStackBySymbol: {
                ...s.redoStackBySymbol,
                [symbolId]: [...redoStack, cur],
              },
            };
          }
          if (cur.length === 0) return s;
          const last = cur[cur.length - 1];
          return {
            drawingsBySymbol: {
              ...s.drawingsBySymbol,
              [symbolId]: cur.slice(0, -1),
            },
            redoBySymbol: {
              ...s.redoBySymbol,
              [symbolId]: [...(s.redoBySymbol[symbolId] ?? []), last],
            },
          };
        }),
      redoLastDrawing: (symbolId) =>
        set((s) => {
          const cur = s.drawingsBySymbol[symbolId] ?? [];
          const rStack = s.redoStackBySymbol[symbolId] ?? [];
          if (rStack.length > 0) {
            const nextSnapshot = rStack[rStack.length - 1];
            const uStack = (s.undoStackBySymbol[symbolId] ?? []).slice(-39);
            return {
              drawingsBySymbol: {
                ...s.drawingsBySymbol,
                [symbolId]: nextSnapshot,
              },
              undoStackBySymbol: {
                ...s.undoStackBySymbol,
                [symbolId]: [...uStack, cur],
              },
              redoStackBySymbol: {
                ...s.redoStackBySymbol,
                [symbolId]: rStack.slice(0, -1),
              },
            };
          }
          const rArr = s.redoBySymbol[symbolId] ?? [];
          if (rArr.length === 0) return s;
          const item = rArr[rArr.length - 1];
          return {
            drawingsBySymbol: {
              ...s.drawingsBySymbol,
              [symbolId]: [...cur, item],
            },
            redoBySymbol: {
              ...s.redoBySymbol,
              [symbolId]: rArr.slice(0, -1),
            },
          };
        }),
      clearDrawings: (symbolId) =>
        set((s) => {
          const cur = s.drawingsBySymbol[symbolId] ?? [];
          const prevStack = (s.undoStackBySymbol[symbolId] ?? []).slice(-39);
          return {
            drawingsBySymbol: {
              ...s.drawingsBySymbol,
              [symbolId]: [],
            },
            undoStackBySymbol: cur.length > 0
              ? { ...s.undoStackBySymbol, [symbolId]: [...prevStack, cur] }
              : s.undoStackBySymbol,
            redoStackBySymbol: {
              ...s.redoStackBySymbol,
              [symbolId]: [],
            },
            redoBySymbol: {
              ...s.redoBySymbol,
              [symbolId]: [],
            },
          };
        }),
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
      toggleFavoriteTimeframe: (tf) =>
        set((s) => {
          const exists = s.favoriteTimeframes.includes(tf);
          if (exists && s.favoriteTimeframes.length <= 1) return s;
          const next = exists
            ? s.favoriteTimeframes.filter((t) => t !== tf)
            : [...s.favoriteTimeframes, tf];
          return { favoriteTimeframes: next };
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
      addAlertHistory: (entry) =>
        set((s) => ({
          alertHistory: [entry, ...s.alertHistory].slice(0, 100),
          unreadAlertsCount: s.unreadAlertsCount + 1,
        })),
      clearAlertHistory: () => set({ alertHistory: [], unreadAlertsCount: 0 }),
      markAlertsRead: () => set({ unreadAlertsCount: 0 }),
      addPosition: (pos) => {
        const s = get();
        if (!Number.isFinite(pos.size) || pos.size <= 0 || !Number.isFinite(pos.entryPrice) || pos.entryPrice <= 0) {
          return { ok: false, error: 'Invalid order size or price.' };
        }
        const usedMargin = s.positions.reduce(
          (acc, p) => acc + (p.size * p.entryPrice) / PAPER_MAX_LEVERAGE,
          0
        );
        const reqMargin = (pos.size * pos.entryPrice) / PAPER_MAX_LEVERAGE;
        const available = s.paperBalance - usedMargin;
        if (s.paperBalance <= 0 || reqMargin > available) {
          return {
            ok: false,
            error: `Insufficient paper buying power (needs $${reqMargin.toFixed(0)} margin at ${PAPER_MAX_LEVERAGE}x, $${Math.max(0, available).toFixed(0)} free).`,
          };
        }
        set((st) => ({ positions: [pos, ...st.positions] }));
        return { ok: true };
      },
      updatePosition: (id, patch) =>
        set((s) => ({
          positions: s.positions.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),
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
      closePosition: (id, exitPrice) =>
        set((s) => {
          const pos = s.positions.find((p) => p.id === id);
          if (!pos) return s;
          const finalExit = exitPrice !== undefined && Number.isFinite(exitPrice) ? exitPrice : pos.entryPrice;
          const diff =
            pos.side === 'long'
              ? finalExit - pos.entryPrice
              : pos.entryPrice - finalExit;
          const realizedPnl = diff * pos.size;
          const riskPerUnit = pos.slPrice !== undefined ? Math.abs(pos.entryPrice - pos.slPrice) : 0;
          const rMultiple = riskPerUnit > 0 ? diff / riskPerUnit : undefined;
          const trade: ClosedPaperTrade = {
            id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            symbolId: pos.symbolId,
            side: pos.side,
            size: pos.size,
            entryPrice: pos.entryPrice,
            exitPrice: finalExit,
            openedAt: pos.openedAt,
            closedAt: Date.now(),
            realizedPnl,
            rMultiple,
          };
          return {
            positions: s.positions.filter((p) => p.id !== id),
            closedTrades: [trade, ...s.closedTrades].slice(0, 250),
            paperBalance: s.paperBalance + realizedPnl,
          };
        }),
      placePendingOrder: (order) => {
        const s = get();
        const refPx = order.limitPrice || order.stopPrice || 0;
        if (!Number.isFinite(order.size) || order.size <= 0 || refPx <= 0) {
          return { ok: false, error: 'Invalid pending order size or price.' };
        }
        const usedMargin = s.positions.reduce(
          (acc, p) => acc + (p.size * p.entryPrice) / PAPER_MAX_LEVERAGE,
          0
        );
        const reqMargin = (order.size * refPx) / PAPER_MAX_LEVERAGE;
        if (s.paperBalance <= 0 || reqMargin > s.paperBalance - usedMargin) {
          return {
            ok: false,
            error: `Insufficient paper buying power for order ($${reqMargin.toFixed(0)} margin required).`,
          };
        }
        set((st) => ({ pendingOrders: [order, ...st.pendingOrders] }));
        return { ok: true };
      },
      updatePendingOrder: (id, patch) =>
        set((s) => ({
          pendingOrders: s.pendingOrders.map((o) => (o.id === id ? { ...o, ...patch } : o)),
        })),
      cancelPendingOrder: (id) =>
        set((s) => ({
          pendingOrders: s.pendingOrders.filter((o) => o.id !== id),
        })),
      fillPendingOrder: (id, fillPrice) =>
        set((s) => {
          const ord = s.pendingOrders.find((o) => o.id === id && o.status === 'working');
          if (!ord) return s;
          const pos: SimulatedPosition = {
            id: `pos-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            symbolId: ord.symbolId,
            side: ord.side,
            size: ord.size,
            entryPrice: fillPrice,
            tpPrice: ord.tpPrice,
            slPrice: ord.slPrice,
            openedAt: Date.now(),
          };
          return {
            pendingOrders: s.pendingOrders.filter((o) => o.id !== id),
            positions: [pos, ...s.positions],
          };
        }),
      updateTradeJournal: (id, setupTag, notes) =>
        set((s) => ({
          closedTrades: s.closedTrades.map((t) =>
            t.id === id ? { ...t, setupTag, notes } : t
          ),
        })),
      clearClosedTrades: () => set({ closedTrades: [] }),
      resetPaperAccount: (startingBalance) =>
        set((s) => {
          const bal = startingBalance ?? s.chartSettings.paperStartingBalance ?? 10000;
          return {
            paperBalance: bal,
            positions: [],
            pendingOrders: [],
            closedTrades: [],
            chartSettings: { ...s.chartSettings, paperStartingBalance: bal },
          };
        }),
      setTradingDrawerOpen: (tradingDrawerOpen) => set({ tradingDrawerOpen }),
      toggleTradingDrawer: () =>
        set((s) => ({ tradingDrawerOpen: !s.tradingDrawerOpen })),

      addCompareSymbol: (symbolId) =>
        set((s) => {
          if (s.compareSymbols.some((c) => c.symbolId === symbolId)) return s;
          const palette = ['#f59e0b', '#06b6d4', '#ec4899', '#a855f7'];
          const color = palette[s.compareSymbols.length % palette.length];
          return {
            compareSymbols: [
              ...s.compareSymbols.slice(0, 3),
              { symbolId, color, visible: true },
            ],
          };
        }),
      removeCompareSymbol: (symbolId) =>
        set((s) => ({
          compareSymbols: s.compareSymbols.filter((c) => c.symbolId !== symbolId),
        })),
      toggleCompareSymbol: (symbolId) =>
        set((s) => ({
          compareSymbols: s.compareSymbols.map((c) =>
            c.symbolId === symbolId ? { ...c, visible: !c.visible } : c
          ),
        })),

      createDrawingFolder: (symbolId, name) => {
        const id = `fld-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const clean = name.trim() || 'Analysis Group';
        set((s) => ({
          drawingFoldersBySymbol: {
            ...s.drawingFoldersBySymbol,
            [symbolId]: [
              ...(s.drawingFoldersBySymbol[symbolId] ?? []),
              { id, name: clean },
            ],
          },
        }));
        return id;
      },
      renameDrawingFolder: (symbolId, folderId, name) =>
        set((s) => ({
          drawingFoldersBySymbol: {
            ...s.drawingFoldersBySymbol,
            [symbolId]: (s.drawingFoldersBySymbol[symbolId] ?? []).map((f) =>
              f.id === folderId ? { ...f, name: name.trim() || f.name } : f
            ),
          },
        })),
      toggleDrawingFolderHidden: (symbolId, folderId) =>
        set((s) => ({
          drawingFoldersBySymbol: {
            ...s.drawingFoldersBySymbol,
            [symbolId]: (s.drawingFoldersBySymbol[symbolId] ?? []).map((f) =>
              f.id === folderId ? { ...f, hidden: !f.hidden } : f
            ),
          },
        })),
      toggleDrawingFolderLocked: (symbolId, folderId) =>
        set((s) => ({
          drawingFoldersBySymbol: {
            ...s.drawingFoldersBySymbol,
            [symbolId]: (s.drawingFoldersBySymbol[symbolId] ?? []).map((f) =>
              f.id === folderId ? { ...f, locked: !f.locked } : f
            ),
          },
        })),
      deleteDrawingFolder: (symbolId, folderId) =>
        set((s) => ({
          drawingFoldersBySymbol: {
            ...s.drawingFoldersBySymbol,
            [symbolId]: (s.drawingFoldersBySymbol[symbolId] ?? []).filter(
              (f) => f.id !== folderId
            ),
          },
          drawingsBySymbol: {
            ...s.drawingsBySymbol,
            [symbolId]: (s.drawingsBySymbol[symbolId] ?? []).map((d) =>
              d.folderId === folderId ? { ...d, folderId: undefined } : d
            ),
          },
        })),
      assignDrawingFolder: (symbolId, drawingId, folderId) =>
        set((s) => ({
          drawingsBySymbol: {
            ...s.drawingsBySymbol,
            [symbolId]: (s.drawingsBySymbol[symbolId] ?? []).map((d) =>
              d.id === drawingId ? { ...d, folderId } : d
            ),
          },
        })),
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
      setRightPanelTab: (rightPanelTab) => set({ rightPanelTab }),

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

      toggleWatchlistSymbol: (symbolId) =>
        set((s) => {
          const exists = s.watchlist.includes(symbolId);
          if (exists && s.watchlist.length <= 1) return s;
          const next = exists
            ? s.watchlist.filter((x) => x !== symbolId)
            : [...s.watchlist, symbolId];
          return {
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

      setWatchlistFlag: (symbolId, flag) =>
        set((s) => {
          const next = { ...s.watchlistFlags };
          if (!flag) delete next[symbolId];
          else next[symbolId] = flag;
          return { watchlistFlags: next };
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

      renameWatchlist: (oldName, newName) =>
        set((s) => {
          const clean = newName.trim();
          if (!clean || clean === oldName || !s.watchlistsByName[oldName]) return s;
          if (s.watchlistsByName[clean]) return s;
          const nextMap = { ...s.watchlistsByName };
          nextMap[clean] = nextMap[oldName];
          delete nextMap[oldName];
          return {
            watchlistsByName: nextMap,
            activeWatchlistName: s.activeWatchlistName === oldName ? clean : s.activeWatchlistName,
          };
        }),

      deleteWatchlist: (name) =>
        set((s) => {
          const names = Object.keys(s.watchlistsByName);
          if (names.length <= 1 || !s.watchlistsByName[name]) return s;
          const nextMap = { ...s.watchlistsByName };
          delete nextMap[name];
          const remaining = Object.keys(nextMap);
          const nextActive =
            s.activeWatchlistName === name ? remaining[0] : s.activeWatchlistName;
          return {
            watchlistsByName: nextMap,
            activeWatchlistName: nextActive,
            watchlist: nextMap[nextActive] ?? [...DEFAULT_WATCHLIST],
          };
        }),

      setNewsOpen: (newsOpen) => set({ newsOpen }),
      toggleNews: () => set((s) => ({ newsOpen: !s.newsOpen })),
      setNewsHeight: (height) =>
        set({ newsHeight: Math.min(380, Math.max(130, height)) }),

      exportWorkspaceBackup: () => {
        const s = get();
        const payload = {
          version: 4,
          exportedAt: Date.now(),
          theme: s.theme,
          language: s.language,
          timezoneId: s.timezoneId,
          upColor: s.upColor,
          downColor: s.downColor,
          chartSettings: s.chartSettings,
          indicators: s.indicators,
          indicatorColors: s.indicatorColors,
          indicatorTemplates: s.indicatorTemplates,
          asianSessionSettings: s.asianSessionSettings,
          drawingsBySymbol: s.drawingsBySymbol,
          drawingFoldersBySymbol: s.drawingFoldersBySymbol,
          drawingTemplates: s.drawingTemplates,
          favoriteTools: s.favoriteTools,
          favoriteTimeframes: s.favoriteTimeframes,
          watchlist: s.watchlist,
          watchlistsByName: s.watchlistsByName,
          activeWatchlistName: s.activeWatchlistName,
          pinnedSymbols: s.pinnedSymbols,
          watchlistFlags: s.watchlistFlags,
          alerts: s.alerts,
          scripts: s.scripts,
          savedLayouts: s.savedLayouts,
        };
        return JSON.stringify(payload, null, 2);
      },

      importWorkspaceBackup: (jsonStr) => {
        try {
          const parsed = JSON.parse(jsonStr) as Partial<TerminalState>;
          if (!parsed || typeof parsed !== 'object') {
            return { ok: false, error: 'Invalid backup file format.' };
          }
          set((s) => ({
            ...s,
            theme: parsed.theme ?? s.theme,
            language: parsed.language ?? s.language,
            timezoneId: parsed.timezoneId ?? s.timezoneId,
            upColor: parsed.upColor ?? s.upColor,
            downColor: parsed.downColor ?? s.downColor,
            chartSettings: parsed.chartSettings
              ? { ...s.chartSettings, ...parsed.chartSettings }
              : s.chartSettings,
            indicators: parsed.indicators
              ? { ...s.indicators, ...parsed.indicators }
              : s.indicators,
            indicatorColors: parsed.indicatorColors
              ? { ...s.indicatorColors, ...parsed.indicatorColors }
              : s.indicatorColors,
            indicatorTemplates: parsed.indicatorTemplates ?? s.indicatorTemplates,
            asianSessionSettings: parsed.asianSessionSettings
              ? { ...s.asianSessionSettings, ...parsed.asianSessionSettings }
              : s.asianSessionSettings,
            drawingsBySymbol: parsed.drawingsBySymbol ?? s.drawingsBySymbol,
            drawingFoldersBySymbol:
              parsed.drawingFoldersBySymbol ?? s.drawingFoldersBySymbol,
            drawingTemplates: parsed.drawingTemplates ?? s.drawingTemplates,
            favoriteTools: parsed.favoriteTools ?? s.favoriteTools,
            favoriteTimeframes: parsed.favoriteTimeframes ?? s.favoriteTimeframes,
            watchlist: parsed.watchlist ?? s.watchlist,
            watchlistsByName: parsed.watchlistsByName ?? s.watchlistsByName,
            activeWatchlistName: parsed.activeWatchlistName ?? s.activeWatchlistName,
            pinnedSymbols: parsed.pinnedSymbols ?? s.pinnedSymbols,
            watchlistFlags: parsed.watchlistFlags ?? s.watchlistFlags,
            alerts: parsed.alerts ?? s.alerts,
            scripts: parsed.scripts ?? s.scripts,
            savedLayouts: parsed.savedLayouts ?? s.savedLayouts,
          }));
          return { ok: true };
        } catch {
          return { ok: false, error: 'Could not parse JSON backup file.' };
        }
      },

      resetPreferences: () =>
        set((s) => ({
          ...INITIAL_SETTINGS,
          chartSettings: { ...DEFAULT_CHART_SETTINGS },
          indicatorColors: { ...DEFAULT_INDICATOR_COLORS },
          asianSessionSettings: { ...DEFAULT_ASIAN_SESSION_SETTINGS },
          watchlist: [...DEFAULT_WATCHLIST],
          pinnedSymbols: [...DEFAULT_PINNED],
          drawingsBySymbol: s.drawingsBySymbol,
          drawingFoldersBySymbol: s.drawingFoldersBySymbol,
          alerts: s.alerts,
          drawingTemplates: s.drawingTemplates,
          indicatorTemplates: s.indicatorTemplates,
        })),
    }),
    {
      name: 'gebeya.terminal.v4',
      storage: safeStorage,
      partialize: (state) => {
        const {
          undoStackBySymbol: _u,
          redoStackBySymbol: _r,
          ...rest
        } = state;
        return rest;
      },
      merge: (persistedState, currentState) => {
        const persisted =
          persistedState && typeof persistedState === 'object'
            ? (persistedState as Partial<TerminalState>)
            : {};
        const arrOr = <T,>(val: unknown, fallback: T[]): T[] =>
          Array.isArray(val) ? (val as T[]) : fallback;
        const objOr = <T extends Record<string, unknown>>(val: unknown, fallback: T): T =>
          val && typeof val === 'object' && !Array.isArray(val) ? (val as T) : fallback;

        const safeWatchlist = arrOr(persisted.watchlist, currentState.watchlist).filter(
          (x): x is string => typeof x === 'string' && x.length > 0
        );
        const rawWlMap = objOr(persisted.watchlistsByName, currentState.watchlistsByName);
        const safeWlMap: Record<string, string[]> = {};
        for (const [k, v] of Object.entries(rawWlMap)) {
          if (Array.isArray(v)) safeWlMap[k] = v.filter((x): x is string => typeof x === 'string');
        }
        if (Object.keys(safeWlMap).length === 0) {
          safeWlMap.Main = safeWatchlist.length > 0 ? safeWatchlist : [...DEFAULT_WATCHLIST];
        }
        const safeActiveWlName =
          typeof persisted.activeWatchlistName === 'string' && safeWlMap[persisted.activeWatchlistName]
            ? persisted.activeWatchlistName
            : Object.keys(safeWlMap)[0];

        return {
          ...currentState,
          ...persisted,
          drawingToolbarOpen: true,
          accounts: arrOr(persisted.accounts, currentState.accounts),
          savedLayouts: arrOr(persisted.savedLayouts, currentState.savedLayouts),
          indicatorTemplates: arrOr(persisted.indicatorTemplates, currentState.indicatorTemplates),
          drawingTemplates: arrOr(persisted.drawingTemplates, currentState.drawingTemplates),
          favoriteTools: arrOr(persisted.favoriteTools, currentState.favoriteTools),
          favoriteTimeframes: arrOr(persisted.favoriteTimeframes, currentState.favoriteTimeframes),
          alerts: arrOr(persisted.alerts, currentState.alerts),
          alertHistory: arrOr(persisted.alertHistory, currentState.alertHistory),
          positions: arrOr(persisted.positions, currentState.positions),
          pendingOrders: arrOr(persisted.pendingOrders, currentState.pendingOrders),
          closedTrades: arrOr(persisted.closedTrades, currentState.closedTrades),
          compareSymbols: arrOr(persisted.compareSymbols, currentState.compareSymbols),
          customEvents: arrOr(persisted.customEvents, currentState.customEvents),
          screenerPresets: arrOr(persisted.screenerPresets, currentState.screenerPresets),
          scripts: arrOr(persisted.scripts, currentState.scripts),
          pinnedSymbols: arrOr(persisted.pinnedSymbols, currentState.pinnedSymbols),
          watchlist: safeWatchlist.length > 0 ? safeWatchlist : [...DEFAULT_WATCHLIST],
          watchlistsByName: safeWlMap,
          activeWatchlistName: safeActiveWlName,
          paperBalance:
            typeof persisted.paperBalance === 'number' && Number.isFinite(persisted.paperBalance)
              ? persisted.paperBalance
              : currentState.paperBalance,
          chartSettings: {
            ...currentState.chartSettings,
            ...objOr(persisted.chartSettings, {}),
          },
          indicators: {
            ...currentState.indicators,
            ...objOr(persisted.indicators, {}),
          },
          indicatorColors: {
            ...currentState.indicatorColors,
            ...objOr(persisted.indicatorColors, {}),
          },
          asianSessionSettings: {
            ...currentState.asianSessionSettings,
            ...objOr(persisted.asianSessionSettings, {}),
          },
          drawingsBySymbol: objOr(persisted.drawingsBySymbol, currentState.drawingsBySymbol),
          drawingFoldersBySymbol: objOr(
            persisted.drawingFoldersBySymbol,
            currentState.drawingFoldersBySymbol
          ),
          watchlistFlags: objOr(persisted.watchlistFlags, currentState.watchlistFlags),
          splitSymbols:
            Array.isArray(persisted.splitSymbols) && persisted.splitSymbols.length >= 6
              ? persisted.splitSymbols
              : [
                  ...(Array.isArray(persisted.splitSymbols) ? persisted.splitSymbols : []),
                  ...currentState.splitSymbols.slice(
                    Array.isArray(persisted.splitSymbols) ? persisted.splitSymbols.length : 0
                  ),
                ].slice(0, 6),
        };
      },
    }
  )
);
