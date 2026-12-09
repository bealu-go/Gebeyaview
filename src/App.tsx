import React, { useEffect, useMemo, useState } from 'react';
import { CORE_INSTRUMENTS } from './data/catalog';
import {
  getInstrumentById,
  loadHistoricalCandles,
  subscribeLiveCandles,
  subscribeWatchlistQuotes,
} from './data/providers/ProviderRegistry';
import { ChartWorkspace } from './components/chart/ChartWorkspace';
import { DrawingToolbar } from './components/chart/DrawingToolbar';
import { FloatingFavoritesBar } from './components/chart/FloatingFavoritesBar';
import { TopBar } from './components/layout/TopBar';
import { ForexFactoryNews } from './components/news/ForexFactoryNews';
import { SettingsModal, SettingsTab } from './components/settings/SettingsModal';
import { SymbolSearchModal } from './components/watchlist/SymbolSearchModal';
import { WatchlistPanel } from './components/watchlist/WatchlistPanel';
import { WatchlistRail } from './components/watchlist/WatchlistRail';
import { useTerminalStore } from './store/useTerminalStore';
import { Candle, FeedStatus, TickerQuote } from './types/market';

export const App: React.FC = () => {
  const {
    theme,
    upColor,
    downColor,
    dataSource,
    lowBandwidth,
    activeSymbol,
    timeframe,
    watchlistOpen,
    setWatchlistOpen,
    watchlist,
    pinnedSymbols,
  } = useTerminalStore();

  const [candles, setCandles] = useState<Candle[]>([]);
  const [chartLoading, setChartLoading] = useState(true);
  const [feedStatus, setFeedStatus] = useState<FeedStatus>('connecting');
  const [quotes, setQuotes] = useState<Record<string, TickerQuote>>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('symbol');
  const [fitSignal, setFitSignal] = useState(0);
  const [zoomRequest, setZoomRequest] = useState<{
    seq: number;
    dir: 'in' | 'out';
  } | null>(null);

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

  // Subscribe watchlist quotes
  const allTrackedInstruments = useMemo(() => {
    const ids = new Set<string>([
      ...CORE_INSTRUMENTS.map((i) => i.id),
      ...pinnedSymbols,
      ...watchlist,
      activeSymbol,
    ]);
    return Array.from(ids).map((id) => getInstrumentById(id));
  }, [watchlist, pinnedSymbols, activeSymbol]);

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

  return (
    <div className="h-full w-full flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden">
      <TopBar
        activeInstrument={activeInstrument}
        feedStatus={feedStatus}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSettings={() => {
          setSettingsTab('symbol');
          setSettingsOpen(true);
        }}
        onOpenAsianSettings={() => {
          setSettingsTab('asian');
          setSettingsOpen(true);
        }}
        onFitChart={() => setFitSignal((n) => n + 1)}
      />

      {/* Left Drawing Rail + Pure Chart Workspace + Right Watchlist */}
      <div className="flex-1 min-h-0 min-w-0 flex overflow-hidden relative">
        <DrawingToolbar
          activeSymbol={activeInstrument.id}
          onZoom={(dir) => setZoomRequest((prev) => ({ seq: (prev?.seq ?? 0) + 1, dir }))}
          onOpenSettings={() => {
            setSettingsTab('symbol');
            setSettingsOpen(true);
          }}
        />

        <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          <ChartWorkspace
            instrument={activeInstrument}
            candles={candles}
            loading={chartLoading}
            quote={quotes[activeInstrument.id]}
            fitSignal={fitSignal}
            zoomRequest={zoomRequest}
          />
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

        {/* Mobile Right-Side Watchlist Drawer (backdrop locked so background doesn't move) */}
        {watchlistOpen && (
          <div className="md:hidden fixed inset-0 top-10 z-40 flex justify-end bg-black/45 touch-none overflow-hidden">
            <div
              className="flex-1"
              onClick={() => setWatchlistOpen(false)}
            />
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
    </div>
  );
};

export default App;
