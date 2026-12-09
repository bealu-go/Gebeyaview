import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { CORE_INSTRUMENTS } from './data/catalog';
import {
  getInstrumentById,
  loadHistoricalCandles,
  subscribeLiveCandles,
  subscribeWatchlistQuotes,
} from './data/providers/ProviderRegistry';
import { AlertsModal } from './components/chart/AlertsModal';
import { ChartWorkspace } from './components/chart/ChartWorkspace';
import { DrawingToolbar } from './components/chart/DrawingToolbar';
import { FloatingFavoritesBar } from './components/chart/FloatingFavoritesBar';
import { ScriptStudioModal } from './components/chart/ScriptStudioModal';
import { TopBar } from './components/layout/TopBar';
import { ForexFactoryNews } from './components/news/ForexFactoryNews';
import { ScreenerModal } from './components/scanner/ScreenerModal';
import { SettingsModal, SettingsTab } from './components/settings/SettingsModal';
import { SymbolSearchModal } from './components/watchlist/SymbolSearchModal';
import { WatchlistPanel } from './components/watchlist/WatchlistPanel';
import { WatchlistRail } from './components/watchlist/WatchlistRail';
import { useTerminalStore } from './store/useTerminalStore';
import { Candle, FeedStatus, TickerQuote } from './types/market';
import { playTerminalBeep } from './utils/chartTransforms';
import { computeEMA, computeRSI, computeSMA } from './utils/indicators';

interface SplitPaneLoaderProps {
  symbolId: string;
  quote?: TickerQuote;
  fitSignal: number;
  zoomRequest: { seq: number; dir: 'in' | 'out' } | null;
  isActivePane: boolean;
  onFocusPane: () => void;
  onQuickAlert: (price: number) => void;
}

const SplitPaneChart: React.FC<SplitPaneLoaderProps> = ({
  symbolId,
  quote,
  fitSignal,
  zoomRequest,
  isActivePane,
  onFocusPane,
  onQuickAlert,
}) => {
  const { timeframe, dataSource, lowBandwidth } = useTerminalStore();
  const [paneCandles, setPaneCandles] = useState<Candle[]>([]);
  const [loading, setLoading] = useState(true);
  const inst = useMemo(() => getInstrumentById(symbolId), [symbolId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadHistoricalCandles(inst, timeframe, dataSource, lowBandwidth).then((hist) => {
      if (!active) return;
      setPaneCandles(hist);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [inst, timeframe, dataSource, lowBandwidth]);

  return (
    <div
      className={`flex-1 min-w-0 min-h-0 flex flex-col border ${
        isActivePane ? 'border-[var(--color-accent)]/60' : 'border-[var(--border-subtle)]'
      }`}
    >
      <ChartWorkspace
        instrument={inst}
        candles={paneCandles}
        loading={loading}
        quote={quote}
        fitSignal={fitSignal}
        zoomRequest={zoomRequest}
        isActivePane={isActivePane}
        onFocusPane={onFocusPane}
        onQuickAlert={onQuickAlert}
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
    splitMode,
    splitSymbols,
    setSplitSymbol,
    watchlistOpen,
    setWatchlistOpen,
    watchlist,
    pinnedSymbols,
    alerts,
    updateAlert,
    chartSettings,
  } = useTerminalStore();

  const [candles, setCandles] = useState<Candle[]>([]);
  const [chartLoading, setChartLoading] = useState(true);
  const [feedStatus, setFeedStatus] = useState<FeedStatus>('connecting');
  const [quotes, setQuotes] = useState<Record<string, TickerQuote>>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('symbol');
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [quickAlertPrice, setQuickAlertPrice] = useState<number | undefined>(undefined);
  const [screenerOpen, setScreenerOpen] = useState(false);
  const [scriptsOpen, setScriptsOpen] = useState(false);
  const [activePaneIdx, setActivePaneIdx] = useState(0);
  const [fitSignal, setFitSignal] = useState(0);
  const [zoomRequest, setZoomRequest] = useState<{
    seq: number;
    dir: 'in' | 'out';
  } | null>(null);

  // Bar Replay state
  const [replayActive, setReplayActive] = useState(false);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replayIndex, setReplayIndex] = useState(120);
  const [replaySpeedMs, setReplaySpeedMs] = useState(450);

  // Toast notifications for triggered alerts
  const [toastMessages, setToastMessages] = useState<{ id: string; text: string }[]>([]);
  const mainAreaRef = useRef<HTMLElement>(null);

  const activeInstrument = useMemo(
    () => getInstrumentById(activeSymbol),
    [activeSymbol]
  );

  // Sync CSS theme tokens
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.style.setProperty('--color-bull', upColor);
    root.style.setProperty('--color-bear', downColor);
  }, [theme, upColor, downColor]);

  // Keep pane 0 synced with activeSymbol & update active split pane when user picks a symbol
  useEffect(() => {
    if (splitMode !== '1x1' && activePaneIdx > 0) {
      setSplitSymbol(activePaneIdx, activeSymbol);
    }
  }, [activeSymbol, splitMode, activePaneIdx, setSplitSymbol]);

  // Global keyboard shortcut: Cmd/Ctrl + K or /
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Load chart candles & subscribe live ticks
  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    setChartLoading(true);
    setFeedStatus('connecting');

    loadHistoricalCandles(
      activeInstrument,
      timeframe,
      dataSource,
      lowBandwidth
    ).then((hist) => {
      if (!active) return;
      setCandles(hist);
      setReplayIndex(Math.max(30, Math.floor(hist.length * 0.65)));
      setChartLoading(false);

      unsubscribe = subscribeLiveCandles(
        activeInstrument,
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
  }, [activeInstrument, timeframe, dataSource, lowBandwidth]);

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

  // Live Alert Evaluator
  useEffect(() => {
    if (candles.length < 2 || alerts.length === 0) return;
    const last = candles[candles.length - 1];
    const prev = candles[candles.length - 2];
    const now = Date.now();

    for (const al of alerts) {
      if (!al.active || al.symbolId !== activeInstrument.id) continue;
      if (al.frequency === 'once_per_minute' && al.lastTriggeredAt && now - al.lastTriggeredAt < 60000) {
        continue;
      }

      let curVal = last.close;
      let prevVal = prev.close;

      if (al.conditionType === 'indicator' && al.indicatorKey) {
        const pts =
          al.indicatorKey === 'rsi14'
            ? computeRSI(candles, 14)
            : al.indicatorKey === 'ema20'
            ? computeEMA(candles, 20)
            : computeSMA(candles, 20);
        if (pts.length >= 2) {
          curVal = pts[pts.length - 1].value;
          prevVal = pts[pts.length - 2].value;
        }
      }

      const v1 = al.value;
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
      else if (al.operator === 'entering') hit = (prevVal < lo || prevVal > hi) && curVal >= lo && curVal <= hi;
      else if (al.operator === 'exiting') hit = prevVal >= lo && prevVal <= hi && (curVal < lo || curVal > hi);

      if (hit && (!al.lastTriggeredAt || now - al.lastTriggeredAt > 5000)) {
        updateAlert({
          ...al,
          active: al.frequency === 'once' ? false : al.active,
          triggeredCount: al.triggeredCount + 1,
          lastTriggeredAt: now,
        });
        if (al.notifyPopup) {
          const tid = `toast-${now}-${al.id}`;
          setToastMessages((prevToasts) => [
            { id: tid, text: `Alert: ${al.name} (${curVal.toFixed(2)})` },
            ...prevToasts.slice(0, 3),
          ]);
        }
        if (chartSettings.executionSounds) {
          playTerminalBeep('alert');
        }
      }
    }
  }, [candles, alerts, activeInstrument.id, updateAlert, chartSettings.executionSounds]);

  // Subscribe watchlist quotes
  const allTrackedInstruments = useMemo(() => {
    const ids = new Set<string>([
      ...CORE_INSTRUMENTS.map((i) => i.id),
      ...pinnedSymbols,
      ...watchlist,
      ...splitSymbols,
      activeSymbol,
    ]);
    return Array.from(ids).map((id) => getInstrumentById(id));
  }, [watchlist, pinnedSymbols, splitSymbols, activeSymbol]);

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
    ctx.fillStyle = theme === 'dark' ? '#0b0e14' : '#ffffff';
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
  };

  const currentPrice =
    quotes[activeInstrument.id]?.price ??
    (candles.length > 0 ? candles[candles.length - 1].close : 0);

  const splitGridClass =
    splitMode === '2x1'
      ? 'grid grid-cols-2 grid-rows-1'
      : splitMode === '1x2'
      ? 'grid grid-cols-1 grid-rows-2'
      : splitMode === '2x2'
      ? 'grid grid-cols-2 grid-rows-2'
      : 'flex flex-col';

  const paneCount =
    splitMode === '2x2' ? 4 : splitMode === '2x1' || splitMode === '1x2' ? 2 : 1;

  return (
    <div className="h-full w-full flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden">
      <TopBar
        activeInstrument={activeInstrument}
        feedStatus={feedStatus}
        replayActive={replayActive}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSettings={() => {
          setSettingsTab('symbol');
          setSettingsOpen(true);
        }}
        onOpenAsianSettings={() => {
          setSettingsTab('asian');
          setSettingsOpen(true);
        }}
        onOpenAlerts={() => {
          setQuickAlertPrice(undefined);
          setAlertsOpen(true);
        }}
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
        onFitChart={() => setFitSignal((n) => n + 1)}
      />

      {/* Alert Trigger Toast Stack */}
      {toastMessages.length > 0 && (
        <div className="fixed top-12 right-4 z-50 flex flex-col gap-1.5 pointer-events-none">
          {toastMessages.map((tm) => (
            <div
              key={tm.id}
              className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-[var(--radius-md)] bg-[var(--bg-popover)] border border-[var(--color-accent)] shadow-[var(--shadow-popover)] text-[12px]"
            >
              <Bell className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
              <span>{tm.text}</span>
              <button
                type="button"
                onClick={() =>
                  setToastMessages((prev) => prev.filter((x) => x.id !== tm.id))
                }
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer ml-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Left Drawing Rail + Chart Workspace(s) + Right Watchlist */}
      <div className="flex-1 min-h-0 min-w-0 flex overflow-hidden relative">
        <DrawingToolbar
          activeSymbol={activeInstrument.id}
          onZoom={(dir) => setZoomRequest((prev) => ({ seq: (prev?.seq ?? 0) + 1, dir }))}
          onOpenSettings={() => {
            setSettingsTab('symbol');
            setSettingsOpen(true);
          }}
        />

        <main
          ref={mainAreaRef}
          className={`flex-1 min-w-0 min-h-0 overflow-hidden relative ${splitGridClass}`}
        >
          <div
            className={`flex-1 min-w-0 min-h-0 flex flex-col ${
              paneCount > 1
                ? activePaneIdx === 0
                  ? 'border border-[var(--color-accent)]/60'
                  : 'border border-[var(--border-subtle)]'
                : ''
            }`}
          >
            <ChartWorkspace
              instrument={activeInstrument}
              candles={displayCandles}
              loading={chartLoading}
              quote={quotes[activeInstrument.id]}
              fitSignal={fitSignal}
              zoomRequest={zoomRequest}
              isActivePane={activePaneIdx === 0}
              onFocusPane={() => setActivePaneIdx(0)}
              onQuickAlert={(p) => {
                setQuickAlertPrice(p);
                setAlertsOpen(true);
              }}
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
                  symbolId={sym}
                  quote={quotes[sym]}
                  fitSignal={fitSignal}
                  zoomRequest={zoomRequest}
                  isActivePane={activePaneIdx === pIdx}
                  onFocusPane={() => {
                    setActivePaneIdx(pIdx);
                    setActiveSymbol(sym);
                  }}
                  onQuickAlert={(p) => {
                    setQuickAlertPrice(p);
                    setAlertsOpen(true);
                  }}
                />
              );
            })}

          {/* Bar Replay Floating Control Bar */}
          {replayActive && (
            <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-[var(--radius-md)] bg-[var(--bg-popover)] border border-[var(--border-subtle)] shadow-[var(--shadow-popover)] flex items-center gap-2 text-[11px] select-none">
              <span className="font-semibold text-[#f59e0b]">Bar Replay</span>
              <button
                type="button"
                title="Step Back"
                onClick={() => setReplayIndex((i) => Math.max(20, i - 1))}
                className="p-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title={replayPlaying ? 'Pause' : 'Play'}
                onClick={() => setReplayPlaying((p) => !p)}
                className="p-1 rounded bg-[var(--color-accent)] text-white cursor-pointer"
              >
                {replayPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                title="Step Forward"
                onClick={() => setReplayIndex((i) => Math.min(candles.length, i + 1))}
                className="p-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <select
                aria-label="Replay speed"
                value={replaySpeedMs}
                onChange={(e) => setReplaySpeedMs(Number(e.target.value))}
                className="h-6 px-1 rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[10px] font-mono-num"
              >
                <option value={800}>0.5x</option>
                <option value={450}>1x</option>
                <option value={200}>2x</option>
                <option value={80}>5x</option>
              </select>
              <span className="font-mono-num text-[var(--text-muted)]">
                {displayCandles.length}/{candles.length}
              </span>
              <button
                type="button"
                title="Reset Replay"
                onClick={() => {
                  setReplayPlaying(false);
                  setReplayIndex(Math.max(20, Math.floor(candles.length * 0.5)));
                }}
                className="p-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Exit Replay"
                onClick={() => {
                  setReplayPlaying(false);
                  setReplayActive(false);
                }}
                className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--color-bear)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </main>

        {/* Desktop Watchlist / Collapsed Right Strip */}
        <div className="hidden md:flex h-full shrink-0">
          {watchlistOpen ? (
            <WatchlistPanel
              quotes={quotes}
              onOpenSearch={() => setSearchOpen(true)}
            />
          ) : (
            <WatchlistRail quotes={quotes} />
          )}
        </div>

        {/* Mobile Right-Side Watchlist Drawer */}
        {watchlistOpen && (
          <div className="md:hidden fixed inset-0 top-10 z-40 flex justify-end bg-black/45 touch-none overflow-hidden">
            <div className="flex-1" onClick={() => setWatchlistOpen(false)} />
            <div className="h-full touch-auto overscroll-contain">
              <WatchlistPanel
                quotes={quotes}
                onOpenSearch={() => setSearchOpen(true)}
                isDrawer
              />
            </div>
          </div>
        )}
      </div>

      <FloatingFavoritesBar />
      <ForexFactoryNews />
      <SymbolSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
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
    </div>
  );
};

export default App;
