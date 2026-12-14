import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  History,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { CORE_INSTRUMENTS, TIMEFRAMES } from './data/catalog';
import {
  getInstrumentById,
  loadEarlierCandles,
  loadHistoricalCandlesWithMeta,
  subscribeLiveCandles,
  subscribeWatchlistQuotes,
} from './data/providers/ProviderRegistry';
import { normalizeCandles } from './data/providers/MarketDataProvider';
import { AuthModal } from './components/auth/AuthModal';
import { KeyboardShortcutsModal } from './components/auth/KeyboardShortcutsModal';
import { ProfileModal } from './components/auth/ProfileModal';
import { AlertLogModal } from './components/chart/AlertLogModal';
import { AlertsModal } from './components/chart/AlertsModal';
import { ChartWorkspace } from './components/chart/ChartWorkspace';
import { DrawingToolbar } from './components/chart/DrawingToolbar';
import { FloatingFavoritesBar } from './components/chart/FloatingFavoritesBar';
import { ObjectTreeModal } from './components/chart/ObjectTreeModal';
import { ChangeIntervalModal, GoToDateModal } from './components/chart/QuickJumpModals';
import { ScriptStudioModal } from './components/chart/ScriptStudioModal';
import { TopBar } from './components/layout/TopBar';
import { ForexFactoryNews } from './components/news/ForexFactoryNews';
import { ScreenerModal } from './components/scanner/ScreenerModal';
import { SettingsModal, SettingsTab } from './components/settings/SettingsModal';
import { OrderTicketModal } from './components/trading/OrderTicketModal';
import { TradingDrawer } from './components/trading/TradingDrawer';
import { SymbolSearchModal } from './components/watchlist/SymbolSearchModal';
import { WatchlistPanel } from './components/watchlist/WatchlistPanel';
import { WatchlistRail } from './components/watchlist/WatchlistRail';
import { useTerminalStore } from './store/useTerminalStore';
import {
  Candle,
  FeedProvenance,
  FeedStatus,
  ReplayTrade,
  TickerQuote,
  Timeframe,
} from './types/market';
import { playTerminalBeep } from './utils/chartTransforms';
import {
  computeATR,
  computeCCI,
  computeEMA,
  computeMACD,
  computeRSI,
  computeSMA,
} from './utils/indicators';

const EMPTY_REPLAY_TRADES: ReplayTrade[] = [];

interface SplitPaneLoaderProps {
  paneIndex: number;
  symbolId: string;
  quote?: TickerQuote;
  fitSignal: number;
  zoomRequest: { seq: number; dir: 'in' | 'out' } | null;
  panRequest?: { seq: number; bars: number } | null;
  goToTimeRequest?: { seq: number; timeSec: number } | null;
  isActivePane: boolean;
  isMaximizedPane?: boolean;
  hidden?: boolean;
  syncedCrosshairTime: number | null;
  onCrosshairTimeChange: (paneIdx: number, timeSec: number | null) => void;
  onChangePaneSymbol: (symbolId: string) => void;
  onFocusPane: () => void;
  onToggleMaximizePane?: () => void;
  onOpenGoToDate?: () => void;
  onQuickAlert: (price: number) => void;
  onOpenOrderTicket?: (price?: number) => void;
  onResetView: () => void;
  onOpenObjectTree: () => void;
  onOpenSettings: (tab?: SettingsTab) => void;
  onNotify: (msg: string) => void;
}

const SplitPaneChart: React.FC<SplitPaneLoaderProps> = ({
  paneIndex,
  symbolId,
  quote,
  fitSignal,
  zoomRequest,
  panRequest,
  goToTimeRequest,
  isActivePane,
  isMaximizedPane = false,
  hidden = false,
  syncedCrosshairTime,
  onCrosshairTimeChange,
  onChangePaneSymbol,
  onFocusPane,
  onToggleMaximizePane,
  onOpenGoToDate,
  onQuickAlert,
  onOpenOrderTicket,
  onResetView,
  onOpenObjectTree,
  onOpenSettings,
  onNotify,
}) => {
  const { timeframe, syncTimeframe, dataSource, lowBandwidth } = useTerminalStore();
  const [localTimeframe, setLocalTimeframe] = useState<Timeframe>(timeframe);
  const effectiveTimeframe = syncTimeframe ? timeframe : localTimeframe;

  const [paneCandles, setPaneCandles] = useState<Candle[]>([]);
  const [paneProvenance, setPaneProvenance] = useState<FeedProvenance | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const inst = useMemo(() => getInstrumentById(symbolId), [symbolId]);

  useEffect(() => {
    if (syncTimeframe) setLocalTimeframe(timeframe);
  }, [syncTimeframe, timeframe]);

  useEffect(() => {
    let active = true;
    let unsub = () => {};
    setLoading(true);
    setPaneCandles([]);
    setPaneProvenance(undefined);
    loadHistoricalCandlesWithMeta(inst, effectiveTimeframe, dataSource, lowBandwidth).then((res) => {
      if (!active) return;
      setPaneCandles(res.candles);
      setPaneProvenance(res.provenance);
      setLoading(false);

      unsub = subscribeLiveCandles(
        inst,
        effectiveTimeframe,
        dataSource,
        lowBandwidth,
        (tick) => {
          if (!active) return;
          setPaneCandles((prev) => {
            if (prev.length === 0) return [tick];
            const last = prev[prev.length - 1];
            if (tick.time === last.time) {
              const next = prev.slice();
              next[next.length - 1] = tick;
              return next;
            }
            if (tick.time > last.time) return [...prev, tick];
            return prev;
          });
        },
        () => {}
      );
    });
    return () => {
      active = false;
      unsub();
    };
  }, [inst, effectiveTimeframe, dataSource, lowBandwidth]);

  return (
    <div
      className={`${hidden ? 'hidden' : 'flex'} flex-1 min-w-0 min-h-0 flex-col border ${
        isActivePane ? 'border-[var(--color-accent)]/60' : 'border-[var(--border-subtle)]'
      }`}
    >
      <ChartWorkspace
        instrument={inst}
        candles={paneCandles}
        loading={loading}
        quote={quote}
        provenance={paneProvenance}
        fitSignal={fitSignal}
        zoomRequest={zoomRequest}
        panRequest={panRequest}
        goToTimeRequest={goToTimeRequest}
        isActivePane={isActivePane}
        isSplitPane
        isMaximizedPane={isMaximizedPane}
        paneTimeframe={effectiveTimeframe}
        onChangePaneSymbol={onChangePaneSymbol}
        onChangePaneTimeframe={setLocalTimeframe}
        syncedCrosshairTime={syncedCrosshairTime}
        onCrosshairTimeChange={(t) => onCrosshairTimeChange(paneIndex, t)}
        onFocusPane={onFocusPane}
        onToggleMaximizePane={onToggleMaximizePane}
        onOpenGoToDate={onOpenGoToDate}
        onQuickAlert={onQuickAlert}
        onOpenOrderTicket={onOpenOrderTicket}
        onResetView={onResetView}
        onOpenObjectTree={onOpenObjectTree}
        onOpenSettings={(t) => onOpenSettings(t)}
        onNotify={onNotify}
      />
    </div>
  );
};

export const App: React.FC = () => {
  const {
    theme,
    upColor,
    downColor,
    dataSource,
    lowBandwidth,
    activeSymbol,
    setActiveSymbol,
    timeframe,
    setTimeframe,
    splitMode,
    splitSymbols,
    setSplitSymbol,
    syncCrosshair,
    chartType,
    indicators,
    indicatorColors,
    asianSessionSettings,
    activeLayoutId,
    activeLayoutName,
    layoutAutosave,
    saveLayout,
    updateActiveLayoutSnapshot,
    watchlistOpen,
    setWatchlistOpen,
    watchlist,
    pinnedSymbols,
    alerts,
    updateAlert,
    addAlertHistory,
    drawingsBySymbol,
    chartSettings,
    updateChartSettings,
    drawingsPanelVisible,
    drawingsHidden,
    toggleDrawingsHidden,
    setDrawingTool,
    addPosition,
    positions,
    pendingOrders,
    updatePendingOrder,
    fillPendingOrder,
    closePosition,
    tradingDrawerOpen,
    compareSymbols,
  } = useTerminalStore();

  const [candles, setCandles] = useState<Candle[]>([]);
  const [provenance, setProvenance] = useState<FeedProvenance | undefined>(undefined);
  const [chartLoading, setChartLoading] = useState(true);
  const [feedStatus, setFeedStatus] = useState<FeedStatus>('connecting');
  const [quotes, setQuotes] = useState<Record<string, TickerQuote>>({});
  const prevQuotePriceRef = useRef<Record<string, number>>({});
  const alertCandlesCacheRef = useRef<Record<string, { fetchedAt: number; candles: Candle[] }>>({});
  const processedExecIdsRef = useRef<Set<string>>(new Set());

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInitialQuery, setSearchInitialQuery] = useState('');
  const [intervalLauncher, setIntervalLauncher] = useState<{ open: boolean; initialQuery: string }>({
    open: false,
    initialQuery: '',
  });
  const [goToDateOpen, setGoToDateOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('symbol');
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alertLogOpen, setAlertLogOpen] = useState(false);
  const [orderTicketState, setOrderTicketState] = useState<{
    open: boolean;
    initialPrice?: number;
  }>({ open: false });
  const [quickAlertPrice, setQuickAlertPrice] = useState<number | undefined>(undefined);
  const [screenerOpen, setScreenerOpen] = useState(false);
  const [scriptsOpen, setScriptsOpen] = useState(false);
  const [objectTreeOpen, setObjectTreeOpen] = useState(false);
  const [authModal, setAuthModal] = useState<{ open: boolean; mode: 'signin' | 'signup' }>({
    open: false,
    mode: 'signin',
  });
  const [profileOpen, setProfileOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [mobileDrawOpen, setMobileDrawOpen] = useState(false);
  const [hoveredBarTime, setHoveredBarTime] = useState<number | null>(null);

  const [activePaneIdx, setActivePaneIdx] = useState(0);
  const [maximizedPaneIdx, setMaximizedPaneIdx] = useState<number | null>(null);
  const [crosshairSync, setCrosshairSync] = useState<{
    time: number | null;
    sourcePane: number;
  }>({ time: null, sourcePane: -1 });
  const [fitSignal, setFitSignal] = useState(0);
  const [zoomRequest, setZoomRequest] = useState<{
    seq: number;
    dir: 'in' | 'out';
  } | null>(null);
  const [panRequest, setPanRequest] = useState<{
    seq: number;
    bars: number;
  } | null>(null);
  const [goToTimeRequest, setGoToTimeRequest] = useState<{
    seq: number;
    timeSec: number;
  } | null>(null);

  // Bar Replay & Isolated Replay Paper Trading Ledger
  const [replayActive, setReplayActive] = useState(false);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replayIndex, setReplayIndex] = useState(120);
  const [replaySpeedMs, setReplaySpeedMs] = useState(450);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [replayTrades, setReplayTrades] = useState<ReplayTrade[]>([]);
  const [replayCommissionPct] = useState(0.05);
  const [replaySlippageBps] = useState(2);

  // Toast notifications
  const [toastMessages, setToastMessages] = useState<{ id: string; text: string }[]>([]);
  const mainAreaRef = useRef<HTMLElement>(null);

  const pushToast = useCallback((text: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToastMessages((prev) => [{ id, text }, ...prev.slice(0, 3)]);
    window.setTimeout(() => {
      setToastMessages((prev) => prev.filter((x) => x.id !== id));
    }, 3600);
  }, []);

  const activeInstrument = useMemo(
    () => getInstrumentById(activeSymbol),
    [activeSymbol]
  );

  const pane0Symbol =
    splitMode === '1x1' ? activeSymbol : splitSymbols[0] || activeSymbol;
  const pane0Instrument = useMemo(
    () => getInstrumentById(pane0Symbol),
    [pane0Symbol]
  );

  // Parse optional ?symbol=...&tf=... deep-link query params on startup
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const symParam = params.get('symbol')?.trim();
      const tfParam = params.get('tf')?.trim() as Timeframe | null;
      if (symParam) {
        const match = CORE_INSTRUMENTS.find(
          (i) =>
            i.id.toUpperCase() === symParam.toUpperCase() ||
            i.symbol.toUpperCase() === symParam.toUpperCase()
        );
        setActiveSymbol(match ? match.id : symParam.toUpperCase());
      }
      if (tfParam && TIMEFRAMES.some((t) => t.id === tfParam)) {
        setTimeframe(tfParam);
      }
    } catch {
      // ignore invalid URL search params
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced Layout Autosave when enabled
  useEffect(() => {
    if (!layoutAutosave || !activeLayoutId) return;
    const tid = window.setTimeout(() => {
      updateActiveLayoutSnapshot();
    }, 1200);
    return () => window.clearTimeout(tid);
  }, [
    layoutAutosave,
    activeLayoutId,
    splitMode,
    splitSymbols,
    activeSymbol,
    timeframe,
    chartType,
    indicators,
    indicatorColors,
    chartSettings,
    compareSymbols,
    asianSessionSettings,
    updateActiveLayoutSnapshot,
  ]);

  // Sync CSS theme tokens
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.style.setProperty('--color-bull', upColor);
    root.style.setProperty('--color-bear', downColor);
  }, [theme, upColor, downColor]);

  const prevSplitModeRef = useRef(splitMode);
  useEffect(() => {
    if (prevSplitModeRef.current === '1x1' && splitMode !== '1x1') {
      setSplitSymbol(0, activeSymbol);
    }
    prevSplitModeRef.current = splitMode;
  }, [splitMode, activeSymbol, setSplitSymbol]);

  // Keep focused split pane synced when user selects a symbol from watchlist/search
  useEffect(() => {
    if (splitMode !== '1x1') {
      setSplitSymbol(activePaneIdx, activeSymbol);
    }
  }, [activeSymbol, splitMode, activePaneIdx, setSplitSymbol]);

  const currentPrice =
    quotes[activeInstrument.id]?.price ??
    (candles.length > 0 ? candles[candles.length - 1].close : 0);

  // Clear maximized pane and reset activePaneIdx when switching back to single-chart mode
  useEffect(() => {
    if (splitMode === '1x1') {
      setMaximizedPaneIdx(null);
      setActivePaneIdx(0);
    }
  }, [splitMode]);

  const anyModalOpen =
    searchOpen ||
    intervalLauncher.open ||
    goToDateOpen ||
    settingsOpen ||
    alertsOpen ||
    alertLogOpen ||
    orderTicketState.open ||
    screenerOpen ||
    scriptsOpen ||
    objectTreeOpen ||
    authModal.open ||
    profileOpen ||
    shortcutsOpen;

  // Global keyboard shortcuts (TradingView parity)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (activeLayoutId) {
          updateActiveLayoutSnapshot();
          pushToast(`Saved layout "${activeLayoutName}"`);
        } else {
          saveLayout(activeLayoutName || 'Workspace 1');
          pushToast(`Saved layout "${activeLayoutName || 'Workspace 1'}"`);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchInitialQuery('');
        setSearchOpen((v) => !v);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault();
        setSettingsTab('symbol');
        setSettingsOpen(true);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.altKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        toggleDrawingsHidden();
        pushToast(drawingsHidden ? 'Drawings shown' : 'Drawings hidden');
        return;
      }

      if (inInput) return;

      if (e.key === 'Escape' && maximizedPaneIdx !== null && !anyModalOpen) {
        setMaximizedPaneIdx(null);
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        setSearchInitialQuery('');
        setSearchOpen(true);
        return;
      }

      if (e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'r' && e.shiftKey) {
          e.preventDefault();
          setDrawingTool('rect');
        } else if (k === 'r') {
          e.preventDefault();
          setFitSignal((n) => n + 1);
        } else if (k === 'g') {
          e.preventDefault();
          setGoToDateOpen(true);
        } else if (k === 'l') {
          e.preventDefault();
          const nextMode = chartSettings.scaleMode === 'log' ? 'normal' : 'log';
          updateChartSettings({ scaleMode: nextMode });
          pushToast(nextMode === 'log' ? 'Logarithmic scale ON' : 'Regular scale');
        } else if (k === 'p') {
          e.preventDefault();
          const nextMode = chartSettings.scaleMode === 'percentage' ? 'normal' : 'percentage';
          updateChartSettings({ scaleMode: nextMode });
          pushToast(nextMode === 'percentage' ? 'Percentage scale ON' : 'Regular scale');
        } else if (k === 'i') {
          e.preventDefault();
          const nextInv = !chartSettings.invertScale;
          updateChartSettings({ invertScale: nextInv });
          pushToast(nextInv ? 'Inverted price scale ON' : 'Normal price scale');
        } else if (k === 'a') {
          e.preventDefault();
          setQuickAlertPrice(currentPrice || undefined);
          setAlertsOpen(true);
        } else if (k === 't') {
          e.preventDefault();
          setDrawingTool('trendline');
        } else if (k === 'h') {
          e.preventDefault();
          setDrawingTool('hline');
        } else if (k === 'j') {
          e.preventDefault();
          setDrawingTool('hray');
        } else if (k === 'v') {
          e.preventDefault();
          setDrawingTool('vline');
        } else if (k === 'c') {
          e.preventDefault();
          setDrawingTool('crossline');
        } else if (k === 'f') {
          e.preventDefault();
          setDrawingTool('fib');
        } else if (k === 'b' && e.shiftKey && currentPrice > 0) {
          e.preventDefault();
          const offset = currentPrice * 0.008;
          const res = addPosition({
            id: `pos-${Date.now()}`,
            symbolId: activeInstrument.id,
            side: 'long',
            size: 1,
            entryPrice: currentPrice,
            tpPrice: currentPrice + offset,
            slPrice: currentPrice - offset * 0.5,
            openedAt: Date.now(),
          });
          if (!res.ok) {
            pushToast(res.error ?? 'Insufficient buying power.');
            return;
          }
          if (chartSettings.executionSounds) playTerminalBeep('trade');
          pushToast(`Buy 1 ${activeInstrument.symbol} @ ${currentPrice.toFixed(2)}`);
        } else if (k === 's' && e.shiftKey && currentPrice > 0) {
          e.preventDefault();
          const offset = currentPrice * 0.008;
          const res = addPosition({
            id: `pos-${Date.now()}`,
            symbolId: activeInstrument.id,
            side: 'short',
            size: 1,
            entryPrice: currentPrice,
            tpPrice: currentPrice - offset,
            slPrice: currentPrice + offset * 0.5,
            openedAt: Date.now(),
          });
          if (!res.ok) {
            pushToast(res.error ?? 'Insufficient buying power.');
            return;
          }
          if (chartSettings.executionSounds) playTerminalBeep('trade');
          pushToast(`Sell 1 ${activeInstrument.symbol} @ ${currentPrice.toFixed(2)}`);
        }
        return;
      }

      if (anyModalOpen) return;

      // Full Order Ticket shortcut (Shift + T)
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        setOrderTicketState({ open: true, initialPrice: currentPrice || undefined });
        return;
      }

      // Watchlist symbol stepping (ArrowUp / ArrowDown / Space)
      if (
        !e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === 'ArrowUp' || e.key === 'ArrowDown' || (e.key === ' ' && target?.tagName !== 'BUTTON'))
      ) {
        if (watchlist.length > 0) {
          e.preventDefault();
          const curIdx = watchlist.indexOf(activeSymbol);
          const delta = e.key === 'ArrowUp' ? -1 : 1;
          const nextIdx =
            curIdx === -1 ? 0 : (curIdx + delta + watchlist.length) % watchlist.length;
          setActiveSymbol(watchlist[nextIdx]);
          return;
        }
      }

      // Keyboard bar panning (Left/Right arrows, Ctrl+Arrows for fast jump)
      if (!e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        const step = e.ctrlKey || e.metaKey ? 24 : 4;
        setPanRequest((prev) => ({
          seq: (prev?.seq ?? 0) + 1,
          bars: e.key === 'ArrowLeft' ? -step : step,
        }));
        return;
      }

      // Keyboard chart zoom (+ / = / -)
      if (!e.ctrlKey && !e.metaKey) {
        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          setZoomRequest((prev) => ({ seq: (prev?.seq ?? 0) + 1, dir: 'in' }));
          return;
        }
        if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          setZoomRequest((prev) => ({ seq: (prev?.seq ?? 0) + 1, dir: 'out' }));
          return;
        }
        if (e.key === ',') {
          e.preventDefault();
          setIntervalLauncher({ open: true, initialQuery: '' });
          return;
        }
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          setIntervalLauncher({ open: true, initialQuery: e.key });
          return;
        }
        if (/^[a-zA-Z]$/.test(e.key)) {
          e.preventDefault();
          setSearchInitialQuery(e.key.toUpperCase());
          setSearchOpen(true);
          return;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    anyModalOpen,
    maximizedPaneIdx,
    currentPrice,
    activeSymbol,
    setActiveSymbol,
    watchlist,
    activeInstrument.id,
    activeInstrument.symbol,
    chartSettings.executionSounds,
    chartSettings.scaleMode,
    chartSettings.invertScale,
    drawingsHidden,
    updateChartSettings,
    activeLayoutId,
    activeLayoutName,
    saveLayout,
    updateActiveLayoutSnapshot,
    toggleDrawingsHidden,
    setDrawingTool,
    addPosition,
    pushToast,
  ]);

  // Load chart candles + provenance & subscribe live ticks for Pane 0
  const prevLoadedSymbolRef = useRef<string>(pane0Instrument.id);
  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    setChartLoading(true);
    // Keep existing bars visible during same-symbol timeframe switches to avoid blank flicker
    if (prevLoadedSymbolRef.current !== pane0Instrument.id) {
      prevLoadedSymbolRef.current = pane0Instrument.id;
      setCandles([]);
      setProvenance(undefined);
    }
    setFeedStatus('connecting');

    loadHistoricalCandlesWithMeta(
      pane0Instrument,
      timeframe,
      dataSource,
      lowBandwidth
    ).then((res) => {
      if (!active) return;
      setCandles(res.candles);
      setProvenance(res.provenance);
      setReplayIndex(Math.max(30, Math.floor(res.candles.length * 0.65)));
      setReplayTrades([]);
      setChartLoading(false);

      unsubscribe = subscribeLiveCandles(
        pane0Instrument,
        timeframe,
        dataSource,
        lowBandwidth,
        (tick) => {
          if (!active) return;
          setCandles((prev) => {
            if (prev.length === 0) return [tick];
            const last = prev[prev.length - 1];
            if (tick.time === last.time) {
              const next = prev.slice();
              next[next.length - 1] = tick;
              return next;
            }
            if (tick.time > last.time) {
              return [...prev, tick];
            }
            return prev;
          });
        },
        (st) => {
          if (active) setFeedStatus(st);
        }
      );
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [pane0Instrument, timeframe, dataSource, lowBandwidth]);

  // Bar Replay playback timer
  useEffect(() => {
    if (!replayActive || !replayPlaying) return;
    const id = window.setInterval(() => {
      setReplayIndex((idx) => {
        if (idx >= candles.length) {
          setReplayPlaying(false);
          return candles.length;
        }
        return idx + 1;
      });
    }, replaySpeedMs);
    return () => window.clearInterval(id);
  }, [replayActive, replayPlaying, replaySpeedMs, candles.length]);

  // Background candle cache refresh for non-active alert symbols requiring OHLC
  useEffect(() => {
      const extraSymbols = Array.from(
        new Set(
          alerts
            .filter(
              (a) =>
                a.active &&
                a.symbolId !== pane0Instrument.id &&
                (a.conditionType === 'indicator' || a.conditionType === 'volume')
            )
            .map((a) => a.symbolId)
        )
      );
      if (extraSymbols.length === 0) return;
      let mounted = true;
      const refresh = async () => {
        for (const sym of extraSymbols) {
          const cache = alertCandlesCacheRef.current[sym];
          if (cache && Date.now() - cache.fetchedAt < 25000) continue;
          try {
            const res = await loadHistoricalCandlesWithMeta(
              getInstrumentById(sym),
              timeframe,
              dataSource,
              lowBandwidth
            );
            if (mounted && res.candles.length > 0) {
              alertCandlesCacheRef.current[sym] = {
                fetchedAt: Date.now(),
                candles: res.candles,
              };
            }
          } catch {
            // ignore transient alert background fetch failures
          }
        }
      };
      refresh();
      const timer = window.setInterval(refresh, 30000);
      return () => {
        mounted = false;
        window.clearInterval(timer);
      };
    }, [alerts, pane0Instrument.id, timeframe, dataSource, lowBandwidth]);

    // Intelligent Multi-Symbol Alert Evaluator
    useEffect(() => {
      if (alerts.length === 0) return;
      const now = Date.now();

      const triggerWebhook = async (
        webhookUrl: string,
        payload: {
          symbol: string;
          alertName: string;
          condition: string;
          value: number;
          triggeredAt: number;
        }
      ): Promise<string | undefined> => {
        if (!webhookUrl) return undefined;
        try {
          const res = await fetch('/api/alerts/webhook', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: webhookUrl, ...payload }),
          });
          const data = (await res.json().catch(() => ({}))) as { status?: number; error?: string };
          return res.ok ? `HTTP ${data.status ?? 200}` : `Err: ${data.error ?? res.status}`;
        } catch {
          return 'Delivery failed';
        }
      };

      for (const al of alerts) {
        if (!al.active) continue;
        if (
          al.durationMonths > 0 &&
          now > al.createdAt + al.durationMonths * 30 * 86400 * 1000
        ) {
          updateAlert({ ...al, active: false });
          continue;
        }
        if (
          al.frequency === 'once_per_minute' &&
          al.lastTriggeredAt &&
          now - al.lastTriggeredAt < 60000
        ) {
          continue;
        }

        const symCandles =
          al.symbolId === pane0Instrument.id
            ? candles
            : alertCandlesCacheRef.current[al.symbolId]?.candles ?? [];
      const quote = quotes[al.symbolId];
      const evalClosedBar = al.frequency === 'once_per_bar_close';
      const evalCandles =
        evalClosedBar && symCandles.length >= 2
          ? symCandles.slice(0, symCandles.length - 1)
          : symCandles;

      let curVal: number | null = null;
      let prevVal: number | null = null;
      const barTime =
        evalCandles.length > 0
          ? evalCandles[evalCandles.length - 1].time
          : Math.floor(now / 60000);

      if (al.conditionType === 'pct_change') {
        if (quote) {
          curVal = quote.changePct24h;
          prevVal = quote.changePct24h;
        }
      } else if (al.conditionType === 'volume') {
        if (evalCandles.length >= 22) {
          const last = evalCandles[evalCandles.length - 1];
          const prev = evalCandles[evalCandles.length - 2];
          const lookback = evalCandles.slice(evalCandles.length - 21, evalCandles.length - 1);
          const avgVol = lookback.reduce((s, b) => s + b.volume, 0) / lookback.length;
          if (avgVol > 0) {
            curVal = last.volume / avgVol;
            prevVal = prev.volume / avgVol;
          }
        }
      } else if (al.conditionType === 'indicator' && al.indicatorKey && evalCandles.length >= 30) {
        if (al.indicatorKey === 'macd') {
          const pts = computeMACD(evalCandles, 12, 26, 9);
          if (pts.length >= 2) {
            curVal = pts[pts.length - 1].histogram;
            prevVal = pts[pts.length - 2].histogram;
          }
        } else {
          const pts =
            al.indicatorKey === 'rsi14'
              ? computeRSI(evalCandles, 14)
              : al.indicatorKey === 'ema20'
              ? computeEMA(evalCandles, 20)
              : al.indicatorKey === 'cci20'
              ? computeCCI(evalCandles, 20)
              : al.indicatorKey === 'atr14'
              ? computeATR(evalCandles, 14)
              : computeSMA(evalCandles, 20);
          if (pts.length >= 2) {
            curVal = pts[pts.length - 1].value;
            prevVal = pts[pts.length - 2].value;
          }
        }
      } else {
        // 'price' or 'drawing'
        if (evalCandles.length >= 2) {
          curVal = evalCandles[evalCandles.length - 1].close;
          prevVal = evalCandles[evalCandles.length - 2].close;
        } else if (!evalClosedBar && quote) {
          curVal = quote.price;
          prevVal = prevQuotePriceRef.current[al.symbolId] ?? quote.price;
        }
      }

      if (curVal === null || prevVal === null) continue;

      if (evalClosedBar && (symCandles.length < 3 || al.lastBarTime === barTime)) {
        continue;
      }

      let v1 = al.value;
      if (al.conditionType === 'drawing' && al.drawingId) {
        const drw = (drawingsBySymbol[al.symbolId] ?? []).find((d) => d.id === al.drawingId);
        if (drw && 'p1' in drw) {
          if ('p2' in drw && drw.p2 && drw.p2.time !== drw.p1.time) {
            const slope = (drw.p2.price - drw.p1.price) / (drw.p2.time - drw.p1.time);
            v1 = drw.p1.price + slope * (barTime - drw.p1.time);
          } else {
            v1 = drw.p1.price;
          }
        }
      }

      const v2 = al.value2 ?? v1;
      const lo = Math.min(v1, v2);
      const hi = Math.max(v1, v2);

      let hit = false;
      if (al.operator === 'cross_above') hit = prevVal <= v1 && curVal > v1;
      else if (al.operator === 'cross_below') hit = prevVal >= v1 && curVal < v1;
      else if (al.operator === 'greater_than') hit = curVal > v1;
      else if (al.operator === 'less_than') hit = curVal < v1;
      else if (al.operator === 'inside') hit = curVal >= lo && curVal <= hi;
      else if (al.operator === 'outside') hit = curVal < lo || curVal > hi;
      else if (al.operator === 'entering')
        hit = (prevVal < lo || prevVal > hi) && curVal >= lo && curVal <= hi;
      else if (al.operator === 'exiting')
        hit = prevVal >= lo && prevVal <= hi && (curVal < lo || curVal > hi);

      if (hit && (!al.lastTriggeredAt || now - al.lastTriggeredAt > 5000)) {
        updateAlert({
          ...al,
          active: al.frequency === 'once' ? false : al.active,
          triggeredCount: al.triggeredCount + 1,
          lastTriggeredAt: now,
          lastBarTime: barTime,
        });

        const msg = `${al.symbolId} triggered ${al.conditionType} @ ${curVal.toFixed(4)}`;
        if (al.notifyPopup) {
          pushToast(`Alert: ${al.name} (${curVal.toFixed(2)})`);
        }
        if (
          al.notifyPush &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(`GebeyaView Alert · ${al.symbolId}`, { body: `${al.name} (${curVal.toFixed(4)})` });
          } catch {
            // ignore notification errors in restricted iframes
          }
        }
        if (chartSettings.executionSounds) {
          playTerminalBeep('alert');
        }

        const entryId = `ah-${now}-${Math.random().toString(36).slice(2, 6)}`;
        if (al.webhookUrl) {
          triggerWebhook(al.webhookUrl, {
            symbol: al.symbolId,
            alertName: al.name,
            condition: `${al.conditionType} ${al.operator}`,
            value: curVal,
            triggeredAt: now,
          }).then((whStatus) => {
            addAlertHistory({
              id: entryId,
              alertId: al.id,
              symbolId: al.symbolId,
              alertName: al.name,
              triggerValue: curVal,
              message: msg,
              triggeredAt: now,
              webhookStatus: whStatus,
            });
          });
        } else {
          addAlertHistory({
            id: entryId,
            alertId: al.id,
            symbolId: al.symbolId,
            alertName: al.name,
            triggerValue: curVal,
            message: msg,
            triggeredAt: now,
          });
        }
      }
    }

    for (const q of Object.values(quotes)) {
      prevQuotePriceRef.current[q.id] = q.price;
    }
  }, [
    candles,
    quotes,
    alerts,
    pane0Instrument.id,
    drawingsBySymbol,
    updateAlert,
    addAlertHistory,
    chartSettings.executionSounds,
    pushToast,
  ]);

  // Subscribe watchlist + alert + compare symbols quotes
  const allTrackedInstruments = useMemo(() => {
    const ids = new Set<string>([
      ...CORE_INSTRUMENTS.map((i) => i.id),
      ...pinnedSymbols,
      ...watchlist,
      ...splitSymbols,
      ...compareSymbols.map((c) => c.symbolId),
      ...alerts.filter((a) => a.active).map((a) => a.symbolId),
      activeSymbol,
    ]);
    return Array.from(ids).map((id) => getInstrumentById(id));
  }, [watchlist, pinnedSymbols, splitSymbols, compareSymbols, alerts, activeSymbol]);

  useEffect(() => {
    const unsub = subscribeWatchlistQuotes(
      allTrackedInstruments,
      dataSource,
      lowBandwidth,
      (q) => {
        setQuotes((prev) => ({ ...prev, [q.id]: q }));
      }
    );
    return () => unsub();
  }, [allTrackedInstruments, dataSource, lowBandwidth]);

  const displayCandles = useMemo(() => {
    if (!replayActive) return candles;
    return candles.slice(0, Math.max(20, Math.min(candles.length, replayIndex)));
  }, [candles, replayActive, replayIndex]);

  // Auto-execute working Limit/Stop/Stop-Limit orders & open Position SL/TP brackets
  useEffect(() => {
    const lastActiveBar =
      displayCandles.length > 0 ? displayCandles[displayCandles.length - 1] : null;

    for (const ord of pendingOrders) {
      if (ord.status !== 'working') continue;
      if (processedExecIdsRef.current.has(`ord:${ord.id}`)) continue;
      const q = quotes[ord.symbolId];
      const useBar = ord.symbolId === pane0Instrument.id && lastActiveBar;
      const lo = useBar ? lastActiveBar.low : q?.price;
      const hi = useBar ? lastActiveBar.high : q?.price;
      const mark = useBar ? lastActiveBar.close : q?.price;
      if (lo === undefined || hi === undefined || mark === undefined) continue;

      let filledPrice: number | null = null;
      if (ord.orderType === 'limit' && ord.limitPrice !== undefined) {
        if (ord.side === 'long' && lo <= ord.limitPrice) {
          filledPrice = Math.min(ord.limitPrice, mark);
        } else if (ord.side === 'short' && hi >= ord.limitPrice) {
          filledPrice = Math.max(ord.limitPrice, mark);
        }
      } else if (ord.orderType === 'stop' && ord.stopPrice !== undefined) {
        if (ord.side === 'long' && hi >= ord.stopPrice) {
          filledPrice = Math.max(ord.stopPrice, mark);
        } else if (ord.side === 'short' && lo <= ord.stopPrice) {
          filledPrice = Math.min(ord.stopPrice, mark);
        }
      } else if (
        ord.orderType === 'stop_limit' &&
        ord.stopPrice !== undefined &&
        ord.limitPrice !== undefined
      ) {
        let triggered = Boolean(ord.stopTriggered);
        if (!triggered) {
          const stopHit =
            ord.side === 'long' ? hi >= ord.stopPrice : lo <= ord.stopPrice;
          if (stopHit) {
            triggered = true;
            updatePendingOrder(ord.id, { stopTriggered: true });
            if (chartSettings.tradeNotifications) {
              pushToast(
                `Stop triggered for ${ord.symbolId} — resting limit @ ${ord.limitPrice.toFixed(2)}`
              );
            }
          }
        }
        if (triggered) {
          if (ord.side === 'long' && lo <= ord.limitPrice) {
            filledPrice = Math.min(ord.limitPrice, mark);
          } else if (ord.side === 'short' && hi >= ord.limitPrice) {
            filledPrice = Math.max(ord.limitPrice, mark);
          }
        }
      }

      if (filledPrice !== null) {
        processedExecIdsRef.current.add(`ord:${ord.id}`);
        fillPendingOrder(ord.id, filledPrice);
        if (chartSettings.executionSounds) playTerminalBeep('trade');
        if (chartSettings.tradeNotifications) {
          pushToast(
            `Filled ${ord.side.toUpperCase()} ${ord.orderType.replace('_', '-')} ${ord.symbolId} @ ${filledPrice.toFixed(2)}`
          );
        }
      }
    }

    for (const pos of positions) {
      if (processedExecIdsRef.current.has(`pos:${pos.id}`)) continue;
      const q = quotes[pos.symbolId];
      const useBar = pos.symbolId === pane0Instrument.id && lastActiveBar;
      const lo = useBar ? lastActiveBar.low : q?.price;
      const hi = useBar ? lastActiveBar.high : q?.price;
      if (lo === undefined || hi === undefined) continue;

      let exitPx: number | null = null;
      let reason = '';
      if (pos.slPrice !== undefined) {
        if (pos.side === 'long' && lo <= pos.slPrice) {
          exitPx = pos.slPrice;
          reason = 'SL';
        } else if (pos.side === 'short' && hi >= pos.slPrice) {
          exitPx = pos.slPrice;
          reason = 'SL';
        }
      }
      if (exitPx === null && pos.tpPrice !== undefined) {
        if (pos.side === 'long' && hi >= pos.tpPrice) {
          exitPx = pos.tpPrice;
          reason = 'TP';
        } else if (pos.side === 'short' && lo <= pos.tpPrice) {
          exitPx = pos.tpPrice;
          reason = 'TP';
        }
      }

      if (exitPx !== null) {
        processedExecIdsRef.current.add(`pos:${pos.id}`);
        closePosition(pos.id, exitPx);
        if (chartSettings.executionSounds) playTerminalBeep('trade');
        if (chartSettings.tradeNotifications) {
          pushToast(`${reason} hit on ${pos.symbolId} @ ${exitPx.toFixed(2)}`);
        }
      }
    }
  }, [
    displayCandles,
    quotes,
    pendingOrders,
    positions,
    pane0Instrument.id,
    updatePendingOrder,
    fillPendingOrder,
    closePosition,
    chartSettings.executionSounds,
    chartSettings.tradeNotifications,
    pushToast,
  ]);

  const lastReplayBar =
    displayCandles.length > 0 ? displayCandles[displayCandles.length - 1] : null;

  const openReplayTrade = useMemo(
    () => replayTrades.find((t) => t.exitTime === undefined) ?? null,
    [replayTrades]
  );

  const replayStats = useMemo(() => {
    const closed = replayTrades.filter((t) => t.realizedPnl !== undefined);
    const realized = closed.reduce((s, t) => s + (t.realizedPnl ?? 0), 0);
    const wins = closed.filter((t) => (t.realizedPnl ?? 0) > 0).length;
    let unrealized = 0;
    if (openReplayTrade && lastReplayBar) {
      const diff =
        openReplayTrade.side === 'long'
          ? lastReplayBar.close - openReplayTrade.entryPrice
          : openReplayTrade.entryPrice - lastReplayBar.close;
      unrealized = diff * openReplayTrade.size;
    }
    return {
      equity: 10000 + realized + unrealized,
      realized,
      unrealized,
      closedCount: closed.length,
      winRate: closed.length > 0 ? (wins / closed.length) * 100 : 0,
    };
  }, [replayTrades, openReplayTrade, lastReplayBar]);

  const handleReplayOrder = (side: 'long' | 'short') => {
    if (!lastReplayBar) return;
    const slipFrac = replaySlippageBps / 10000;
    const commFrac = replayCommissionPct / 100;
    const size = Number((1000 / Math.max(1e-6, lastReplayBar.close)).toFixed(4));
    const fillPx =
      side === 'long'
        ? lastReplayBar.close * (1 + slipFrac)
        : lastReplayBar.close * (1 - slipFrac);

    if (openReplayTrade) {
      if (openReplayTrade.side === side) {
        pushToast(`Already in Replay ${side.toUpperCase()} position`);
        return;
      }
      // Close existing trade first
      const exitPx = fillPx;
      const exitFee = exitPx * openReplayTrade.size * commFrac;
      const rawPnl =
        openReplayTrade.side === 'long'
          ? (exitPx - openReplayTrade.entryPrice) * openReplayTrade.size
          : (openReplayTrade.entryPrice - exitPx) * openReplayTrade.size;
      const realizedPnl = rawPnl - openReplayTrade.commissionPaid - exitFee;
      setReplayTrades((prev) =>
        prev.map((t) =>
          t.id === openReplayTrade.id
            ? {
                ...t,
                exitTime: lastReplayBar.time,
                exitPrice: exitPx,
                commissionPaid: t.commissionPaid + exitFee,
                realizedPnl,
              }
            : t
        )
      );
      if (chartSettings.executionSounds) playTerminalBeep('trade');
      pushToast(
        `Closed Replay ${openReplayTrade.side.toUpperCase()} (${realizedPnl >= 0 ? '+' : ''}$${realizedPnl.toFixed(2)})`
      );
      return;
    }

    const entryFee = fillPx * size * commFrac;
    setReplayTrades((prev) => [
      ...prev,
      {
        id: `rp-${Date.now()}`,
        symbolId: activeInstrument.id,
        side,
        size,
        entryTime: lastReplayBar.time,
        entryPrice: fillPx,
        commissionPaid: entryFee,
      },
    ]);
    if (chartSettings.executionSounds) playTerminalBeep('trade');
    pushToast(`Replay ${side.toUpperCase()} ${size} @ ${fillPx.toFixed(2)}`);
  };

  const handleCloseReplayTrade = () => {
    if (!openReplayTrade || !lastReplayBar) return;
    const slipFrac = replaySlippageBps / 10000;
    const commFrac = replayCommissionPct / 100;
    const exitPx =
      openReplayTrade.side === 'long'
        ? lastReplayBar.close * (1 - slipFrac)
        : lastReplayBar.close * (1 + slipFrac);
    const exitFee = exitPx * openReplayTrade.size * commFrac;
    const rawPnl =
      openReplayTrade.side === 'long'
        ? (exitPx - openReplayTrade.entryPrice) * openReplayTrade.size
        : (openReplayTrade.entryPrice - exitPx) * openReplayTrade.size;
    const realizedPnl = rawPnl - openReplayTrade.commissionPaid - exitFee;

    setReplayTrades((prev) =>
      prev.map((t) =>
        t.id === openReplayTrade.id
          ? {
              ...t,
              exitTime: lastReplayBar.time,
              exitPrice: exitPx,
              commissionPaid: t.commissionPaid + exitFee,
              realizedPnl,
            }
          : t
      )
    );
    pushToast(`Replay Closed: ${realizedPnl >= 0 ? '+' : ''}$${realizedPnl.toFixed(2)}`);
  };

  const handleAutoLoadEarlierBars = useCallback(async () => {
    if (replayActive || candles.length === 0 || loadingEarlier || pane0Instrument.provider !== 'binance') {
      return;
    }
    setLoadingEarlier(true);
    try {
      const earlier = await loadEarlierCandles(
        pane0Instrument,
        timeframe,
        dataSource,
        candles[0].time
      );
      if (earlier.length > 0) {
        setCandles((prev) => normalizeCandles([...earlier, ...prev]));
      }
    } finally {
      setLoadingEarlier(false);
    }
  }, [replayActive, candles, loadingEarlier, pane0Instrument, timeframe, dataSource]);

  const handleLoadEarlierReplayBars = async () => {
    if (candles.length === 0 || loadingEarlier) return;
    setLoadingEarlier(true);
    try {
      const earlier = await loadEarlierCandles(
        activeInstrument,
        timeframe,
        dataSource,
        candles[0].time
      );
      if (earlier.length === 0) {
        pushToast('No earlier bars available for this feed');
      } else {
        const merged = normalizeCandles([...earlier, ...candles]);
        const addedCount = Math.max(0, merged.length - candles.length);
        setCandles(merged);
        setReplayIndex((idx) => idx + addedCount);
        pushToast(`Loaded ${addedCount} earlier candles (${merged.length} total)`);
      }
    } finally {
      setLoadingEarlier(false);
    }
  };

  const handleScreenshot = () => {
    const container = mainAreaRef.current;
    if (!container) return;
    const canvases = Array.from(container.querySelectorAll('canvas'));
    if (canvases.length === 0) return;
    const rect = container.getBoundingClientRect();
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(rect.width));
    out.height = Math.max(1, Math.round(rect.height));
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = theme === 'dark' ? '#000000' : '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    for (const cv of canvases) {
      const r = cv.getBoundingClientRect();
      try {
        ctx.drawImage(
          cv,
          r.left - rect.left,
          r.top - rect.top,
          r.width,
          r.height
        );
      } catch {
        // ignore tainted canvases
      }
    }
    const link = document.createElement('a');
    link.download = `gebeya-${activeInstrument.symbol}-${timeframe}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    pushToast('Saved chart snapshot PNG');
  };

  const splitGridClass =
    maximizedPaneIdx !== null
      ? 'flex flex-col'
      : splitMode === '2x1'
      ? 'grid grid-cols-1 md:grid-cols-2 grid-rows-2 md:grid-rows-1'
      : splitMode === '1x2'
      ? 'grid grid-cols-1 grid-rows-2'
      : splitMode === '2x2'
      ? 'grid grid-cols-1 md:grid-cols-2 grid-rows-4 md:grid-rows-2'
      : splitMode === '3x2'
      ? 'grid grid-cols-1 md:grid-cols-3 grid-rows-6 md:grid-rows-2'
      : 'flex flex-col';

  const paneCount =
    splitMode === '3x2'
      ? 6
      : splitMode === '2x2'
      ? 4
      : splitMode === '2x1' || splitMode === '1x2'
      ? 2
      : 1;

  const handlePaneCrosshairChange = useCallback((paneIdx: number, t: number | null) => {
    setCrosshairSync((prev) =>
      prev.time === t && prev.sourcePane === paneIdx ? prev : { time: t, sourcePane: paneIdx }
    );
    if (paneIdx === activePaneIdx) {
      setHoveredBarTime((prev) => (prev === t ? prev : t));
    }
  }, [activePaneIdx]);

  return (
    <div className="h-full w-full flex flex-col bg-transparent text-[var(--text-primary)] overflow-hidden">
      <TopBar
        activeInstrument={activeInstrument}
        feedStatus={feedStatus}
        provenance={provenance}
        replayActive={replayActive}
        candles={displayCandles}
        mobileDrawOpen={mobileDrawOpen}
        onToggleMobileDraw={() => setMobileDrawOpen((v) => !v)}
        onOpenSearch={() => {
          setSearchInitialQuery('');
          setSearchOpen(true);
        }}
        onOpenSettings={() => {
          setSettingsTab('symbol');
          setSettingsOpen(true);
        }}
        onOpenAsianSettings={() => {
          setSettingsTab('asian');
          setSettingsOpen(true);
        }}
        onOpenDataSettings={() => {
          setSettingsTab('data');
          setSettingsOpen(true);
        }}
        onOpenAlerts={() => {
          setQuickAlertPrice(currentPrice || undefined);
          setAlertsOpen(true);
        }}
        onOpenAlertLog={() => setAlertLogOpen(true)}
        onOpenScreener={() => setScreenerOpen(true)}
        onOpenScripts={() => setScriptsOpen(true)}
        onToggleReplay={() => {
          setReplayActive((v) => {
            if (!v) {
              setReplayIndex(Math.max(30, Math.floor(candles.length * 0.65)));
              setReplayPlaying(false);
            } else {
              setReplayPlaying(false);
            }
            return !v;
          });
        }}
        onTakeScreenshot={handleScreenshot}
        onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onNotify={pushToast}
      />

      {/* Toast Stack */}
      {toastMessages.length > 0 && (
        <div className="fixed top-12 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-sm z-[95] flex flex-col gap-1.5 pointer-events-none">
          {toastMessages.map((tm) => (
            <div
              key={tm.id}
              className="pointer-events-auto tv-animate-toast flex items-center gap-2 px-3 py-2.5 rounded-[var(--radius-md)] glass-menu border border-[var(--color-accent)]/60 text-[13px]"
            >
              <Bell className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
              <span className="flex-1 min-w-0 truncate">{tm.text}</span>
              <button
                type="button"
                onClick={() =>
                  setToastMessages((prev) => prev.filter((x) => x.id !== tm.id))
                }
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer ml-1 p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Left Drawing Rail + Chart Workspace(s) + Right Watchlist */}
      <div className="flex-1 min-h-0 min-w-0 flex overflow-hidden relative">
        {drawingsPanelVisible && (
          <div className="hidden md:flex h-full shrink-0">
            <DrawingToolbar
              activeSymbol={activeInstrument.id}
              onZoom={(dir) => setZoomRequest((prev) => ({ seq: (prev?.seq ?? 0) + 1, dir }))}
              onOpenSettings={() => {
                setSettingsTab('symbol');
                setSettingsOpen(true);
              }}
              onOpenObjectTree={() => setObjectTreeOpen(true)}
            />
          </div>
        )}

        {/* Mobile Floating Left Drawing Rail */}
        {mobileDrawOpen && (
          <>
            <div
              className="md:hidden fixed inset-0 top-11 z-30 bg-black/25"
              onClick={() => setMobileDrawOpen(false)}
              aria-hidden="true"
            />
            <div className="md:hidden fixed inset-y-0 left-0 top-11 z-40 flex">
              <DrawingToolbar
                activeSymbol={activeInstrument.id}
                onZoom={(dir) => setZoomRequest((prev) => ({ seq: (prev?.seq ?? 0) + 1, dir }))}
                onOpenSettings={() => {
                  setMobileDrawOpen(false);
                  setSettingsTab('symbol');
                  setSettingsOpen(true);
                }}
                onOpenObjectTree={() => {
                  setMobileDrawOpen(false);
                  setObjectTreeOpen(true);
                }}
              />
            </div>
          </>
        )}

        <main
          ref={mainAreaRef}
          className={`flex-1 min-w-0 min-h-0 overflow-hidden relative ${splitGridClass}`}
        >
          <div
            className={`${
              maximizedPaneIdx !== null && maximizedPaneIdx !== 0 ? 'hidden' : 'flex'
            } flex-1 min-w-0 min-h-0 flex-col ${
              paneCount > 1
                ? activePaneIdx === 0
                  ? 'border border-[var(--color-accent)]/60'
                  : 'border border-[var(--border-subtle)]'
                : ''
            }`}
          >
            <ChartWorkspace
              instrument={pane0Instrument}
              candles={displayCandles}
              loading={chartLoading}
              quote={quotes[pane0Instrument.id]}
              provenance={provenance}
              fitSignal={fitSignal}
              zoomRequest={zoomRequest}
              panRequest={activePaneIdx === 0 ? panRequest : null}
              goToTimeRequest={activePaneIdx === 0 ? goToTimeRequest : null}
              isActivePane={activePaneIdx === 0}
              isSplitPane={paneCount > 1}
              isMaximizedPane={maximizedPaneIdx === 0}
              onChangePaneSymbol={(sym) => {
                setSplitSymbol(0, sym);
                if (activePaneIdx === 0 || splitMode === '1x1') {
                  setActiveSymbol(sym);
                }
              }}
              syncedCrosshairTime={
                syncCrosshair && paneCount > 1 && crosshairSync.sourcePane !== 0
                  ? crosshairSync.time
                  : null
              }
              onCrosshairTimeChange={(t) => handlePaneCrosshairChange(0, t)}
              replayTrades={replayActive ? replayTrades : EMPTY_REPLAY_TRADES}
              onFocusPane={() => {
                setActivePaneIdx(0);
                setActiveSymbol(pane0Symbol);
              }}
              onToggleMaximizePane={() =>
                setMaximizedPaneIdx((cur) => (cur === 0 ? null : 0))
              }
              onOpenGoToDate={() => setGoToDateOpen(true)}
              onQuickAlert={(p) => {
                setQuickAlertPrice(p);
                setAlertsOpen(true);
              }}
              onOpenOrderTicket={(p) =>
                setOrderTicketState({
                  open: true,
                  initialPrice: p ?? (quotes[pane0Instrument.id]?.price || currentPrice || undefined),
                })
              }
              onResetView={() => setFitSignal((n) => n + 1)}
              onOpenObjectTree={() => setObjectTreeOpen(true)}
              onOpenSettings={(tab) => {
                setSettingsTab(tab ?? 'symbol');
                setSettingsOpen(true);
              }}
              onNotify={pushToast}
              onLoadEarlierHistory={handleAutoLoadEarlierBars}
              replayActive={replayActive}
            />
          </div>

          {paneCount > 1 &&
            Array.from({ length: paneCount - 1 }).map((_, idx) => {
              const pIdx = idx + 1;
              const sym = splitSymbols[pIdx] ?? CORE_INSTRUMENTS[pIdx % CORE_INSTRUMENTS.length].id;
              return (
                <SplitPaneChart
                  key={pIdx}
                  paneIndex={pIdx}
                  symbolId={sym}
                  quote={quotes[sym]}
                  fitSignal={fitSignal}
                  zoomRequest={zoomRequest}
                  panRequest={activePaneIdx === pIdx ? panRequest : null}
                  goToTimeRequest={activePaneIdx === pIdx ? goToTimeRequest : null}
                  isActivePane={activePaneIdx === pIdx}
                  isMaximizedPane={maximizedPaneIdx === pIdx}
                  hidden={maximizedPaneIdx !== null && maximizedPaneIdx !== pIdx}
                  syncedCrosshairTime={
                    syncCrosshair && crosshairSync.sourcePane !== pIdx ? crosshairSync.time : null
                  }
                  onCrosshairTimeChange={handlePaneCrosshairChange}
                  onChangePaneSymbol={(nextSym) => setSplitSymbol(pIdx, nextSym)}
                  onFocusPane={() => {
                    setActivePaneIdx(pIdx);
                    setActiveSymbol(sym);
                  }}
                  onToggleMaximizePane={() =>
                    setMaximizedPaneIdx((cur) => (cur === pIdx ? null : pIdx))
                  }
                  onOpenGoToDate={() => setGoToDateOpen(true)}
                  onQuickAlert={(p) => {
                    setQuickAlertPrice(p);
                    setAlertsOpen(true);
                  }}
                  onOpenOrderTicket={(p) =>
                    setOrderTicketState({
                      open: true,
                      initialPrice: p ?? (quotes[sym]?.price || currentPrice || undefined),
                    })
                  }
                  onResetView={() => setFitSignal((n) => n + 1)}
                  onOpenObjectTree={() => setObjectTreeOpen(true)}
                  onOpenSettings={(tab) => {
                    setSettingsTab(tab ?? 'symbol');
                    setSettingsOpen(true);
                  }}
                  onNotify={pushToast}
                />
              );
            })}

          {/* Bar Replay + Isolated Paper Trading Dock */}
          {replayActive && (
            <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-16px)] px-3 py-2 rounded-[var(--radius-md)] glass-menu flex flex-col gap-1.5 text-[12px] select-none">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="font-semibold text-[#f59e0b]">Bar Replay</span>

                {activeInstrument.provider === 'binance' && (
                  <button
                    type="button"
                    disabled={loadingEarlier}
                    onClick={handleLoadEarlierReplayBars}
                    title="Load 500 earlier historical candles"
                    className="px-2 py-1 rounded bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <History className="w-3 h-3" />
                    <span>{loadingEarlier ? 'Loading...' : '+500 Bars'}</span>
                  </button>
                )}

                <button
                  type="button"
                  title="Step Back"
                  onClick={() => setReplayIndex((i) => Math.max(20, i - 1))}
                  className="p-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title={replayPlaying ? 'Pause' : 'Play'}
                  onClick={() => setReplayPlaying((p) => !p)}
                  className="p-1.5 rounded bg-[var(--color-accent)] text-white cursor-pointer"
                >
                  {replayPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  title="Step Forward"
                  onClick={() => setReplayIndex((i) => Math.min(candles.length, i + 1))}
                  className="p-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                <select
                  aria-label="Replay speed"
                  value={replaySpeedMs}
                  onChange={(e) => setReplaySpeedMs(Number(e.target.value))}
                  className="h-7 px-1.5 rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[11.5px] font-mono-num"
                >
                  <option value={800}>0.5x</option>
                  <option value={450}>1x</option>
                  <option value={200}>2x</option>
                  <option value={80}>5x</option>
                </select>

                <input
                  type="range"
                  aria-label="Replay candle scrubber"
                  min={Math.min(20, candles.length)}
                  max={Math.max(20, candles.length)}
                  value={Math.min(candles.length, replayIndex)}
                  onChange={(e) => {
                    setReplayPlaying(false);
                    setReplayIndex(Number(e.target.value));
                  }}
                  className="w-28 sm:w-40 accent-[#f59e0b] cursor-pointer"
                />

                <span className="font-mono-num text-[var(--text-muted)] text-[11px]">
                  {displayCandles.length}/{candles.length}
                  {lastReplayBar
                    ? ` · ${new Date(lastReplayBar.time * 1000).toLocaleDateString()}`
                    : ''}
                </span>

                <button
                  type="button"
                  title="Reset Replay"
                  onClick={() => {
                    setReplayPlaying(false);
                    setReplayIndex(Math.max(20, Math.floor(candles.length * 0.5)));
                    setReplayTrades([]);
                  }}
                  className="p-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Exit Replay"
                  onClick={() => {
                    setReplayPlaying(false);
                    setReplayActive(false);
                  }}
                  className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--color-bear)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Isolated Replay Execution & P&L Row */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1 border-t border-[var(--border-subtle)]/60 text-[11.5px]">
                <button
                  type="button"
                  onClick={() => handleReplayOrder('long')}
                  className="px-2.5 py-1 rounded bg-[var(--color-bull)] text-white font-semibold cursor-pointer hover:opacity-90"
                >
                  Sim Buy
                </button>
                <button
                  type="button"
                  onClick={() => handleReplayOrder('short')}
                  className="px-2.5 py-1 rounded bg-[var(--color-bear)] text-white font-semibold cursor-pointer hover:opacity-90"
                >
                  Sim Sell
                </button>
                {openReplayTrade && (
                  <button
                    type="button"
                    onClick={handleCloseReplayTrade}
                    className="px-2 py-1 rounded bg-amber-500/20 text-amber-400 font-semibold cursor-pointer"
                  >
                    Close {openReplayTrade.side.toUpperCase()}
                  </button>
                )}
                <span className="font-mono-num text-[var(--text-secondary)]">
                  Equity:{' '}
                  <strong className="text-[var(--text-primary)]">
                    ${replayStats.equity.toFixed(2)}
                  </strong>
                </span>
                <span
                  className={`font-mono-num font-semibold ${
                    replayStats.realized + replayStats.unrealized >= 0
                      ? 'text-[var(--color-bull)]'
                      : 'text-[var(--color-bear)]'
                  }`}
                >
                  P&L:{' '}
                  {replayStats.realized + replayStats.unrealized >= 0 ? '+' : ''}
                  ${(replayStats.realized + replayStats.unrealized).toFixed(2)}
                </span>
                <span className="font-mono-num text-[var(--text-muted)]">
                  {replayStats.closedCount} trades · {replayStats.winRate.toFixed(0)}% win
                </span>
              </div>
            </div>
          )}
        </main>

        {/* Desktop Watchlist / Collapsed Right Strip */}
        <div className="hidden md:flex h-full shrink-0">
          {watchlistOpen ? (
            <WatchlistPanel
              quotes={quotes}
              activeCandles={displayCandles}
              hoveredTime={hoveredBarTime}
              onOpenSearch={() => {
                setSearchInitialQuery('');
                setSearchOpen(true);
              }}
            />
          ) : (
            <WatchlistRail quotes={quotes} />
          )}
        </div>

        {/* Mobile Right-Side Watchlist Drawer */}
        {watchlistOpen && (
          <div className="md:hidden fixed inset-0 top-11 z-40 flex justify-end glass-backdrop overscroll-contain overflow-hidden">
            <div className="flex-1" onClick={() => setWatchlistOpen(false)} />
            <div className="h-full w-[88vw] max-w-[380px] touch-auto overscroll-contain tv-animate-drawer-right">
              <WatchlistPanel
                quotes={quotes}
                activeCandles={displayCandles}
                hoveredTime={hoveredBarTime}
                onOpenSearch={() => {
                  setSearchInitialQuery('');
                  setSearchOpen(true);
                }}
                isDrawer
              />
            </div>
          </div>
        )}
      </div>

      {tradingDrawerOpen && (
        <TradingDrawer
          quotes={quotes}
          onOpenOrderTicket={() =>
            setOrderTicketState({ open: true, initialPrice: currentPrice || undefined })
          }
          onSelectSymbol={(sym) => setActiveSymbol(sym)}
          onNotify={pushToast}
        />
      )}

      <FloatingFavoritesBar />
      <ForexFactoryNews />
      <SymbolSearchModal
        open={searchOpen}
        initialQuery={searchInitialQuery}
        onClose={() => {
          setSearchOpen(false);
          setSearchInitialQuery('');
        }}
      />
      <ChangeIntervalModal
        open={intervalLauncher.open}
        initialQuery={intervalLauncher.initialQuery}
        currentTimeframe={timeframe}
        onSelect={(tf) => {
          setTimeframe(tf);
          pushToast(`Interval changed to ${tf.toUpperCase()}`);
        }}
        onClose={() => setIntervalLauncher({ open: false, initialQuery: '' })}
      />
      <GoToDateModal
        open={goToDateOpen}
        candles={displayCandles}
        onJumpToTime={(timeSec) =>
          setGoToTimeRequest((prev) => ({ seq: (prev?.seq ?? 0) + 1, timeSec }))
        }
        onClose={() => setGoToDateOpen(false)}
      />
      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
      />
      <AlertsModal
        open={alertsOpen}
        symbolId={activeInstrument.id}
        symbolLabel={activeInstrument.symbol}
        currentPrice={currentPrice}
        initialPrice={quickAlertPrice}
        onClose={() => setAlertsOpen(false)}
      />
      <AlertLogModal
        open={alertLogOpen}
        onClose={() => setAlertLogOpen(false)}
        onSelectSymbol={(sym) => setActiveSymbol(sym)}
      />
      {orderTicketState.open && (
        <OrderTicketModal
          instrument={activeInstrument}
          lastPrice={currentPrice}
          initialPrice={orderTicketState.initialPrice}
          onClose={() => setOrderTicketState({ open: false })}
          onNotify={pushToast}
        />
      )}
      <ScreenerModal
        open={screenerOpen}
        quotes={quotes}
        onClose={() => setScreenerOpen(false)}
      />
      <ScriptStudioModal
        open={scriptsOpen}
        symbolLabel={activeInstrument.symbol}
        candles={candles}
        onClose={() => setScriptsOpen(false)}
      />
      <ObjectTreeModal
        open={objectTreeOpen}
        symbolId={activeInstrument.id}
        symbolLabel={activeInstrument.symbol}
        quotes={quotes}
        currentPrice={currentPrice}
        onClose={() => setObjectTreeOpen(false)}
        onOpenSettingsTab={(tab) => {
          setSettingsTab(tab);
          setSettingsOpen(true);
        }}
      />
      <AuthModal
        open={authModal.open}
        initialMode={authModal.mode}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
      />
      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
      />
      <KeyboardShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
};

export default App;
