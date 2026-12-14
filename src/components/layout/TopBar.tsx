import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BellPlus,
  Briefcase,
  Camera,
  CandlestickChart,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Download,
  Edit3,
  Filter,
  GitCompare,
  LayoutGrid,
  LineChart,
  List,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Newspaper,
  PenTool,
  Plus,
  Redo2,
  Rewind,
  Save,
  Search,
  Settings,
  Share2,
  Star,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { CORE_INSTRUMENTS, TIMEFRAMES } from '../../data/catalog';
import { t } from '../../i18n/translations';
import { useTerminalStore } from '../../store/useTerminalStore';
import {
  Candle,
  ChartType,
  FeedProvenance,
  FeedStatus,
  IndicatorSettings,
  Instrument,
  SplitLayoutMode,
} from '../../types/market';
import { AccountMenu } from '../auth/AccountMenu';
import { Button } from '../ui/Button';
import { GebeyaLogo } from '../ui/GebeyaLogo';
import { Tooltip } from '../ui/Tooltip';

interface TopBarProps {
  activeInstrument: Instrument;
  feedStatus: FeedStatus;
  provenance?: FeedProvenance;
  replayActive: boolean;
  candles: Candle[];
  mobileDrawOpen?: boolean;
  onToggleMobileDraw?: () => void;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
  onOpenAsianSettings: () => void;
  onOpenDataSettings: () => void;
  onOpenAlerts: () => void;
  onOpenAlertLog: () => void;
  onOpenScreener: () => void;
  onOpenScripts: () => void;
  onToggleReplay: () => void;
  onTakeScreenshot: () => void;
  onOpenAuth: (mode: 'signin' | 'signup') => void;
  onOpenProfile: () => void;
  onOpenShortcuts: () => void;
  onNotify?: (msg: string) => void;
}

type PopoverKey = 'intervals' | 'chartType' | 'indicators' | 'compare' | 'split' | 'layout' | 'mobileMore' | null;

export const TopBar: React.FC<TopBarProps> = ({
  activeInstrument,
  feedStatus,
  provenance,
  replayActive,
  candles,
  mobileDrawOpen = false,
  onToggleMobileDraw,
  onOpenSearch,
  onOpenSettings,
  onOpenAsianSettings,
  onOpenDataSettings,
  onOpenAlerts,
  onOpenAlertLog,
  onOpenScreener,
  onOpenScripts,
  onToggleReplay,
  onTakeScreenshot,
  onOpenAuth,
  onOpenProfile,
  onOpenShortcuts,
  onNotify,
}) => {
  const {
    language,
    timeframe,
    setTimeframe,
    favoriteTimeframes,
    toggleFavoriteTimeframe,
    chartType,
    setChartType,
    showVolume,
    toggleVolume,
    splitMode,
    setSplitMode,
    syncCrosshair,
    setSyncCrosshair,
    syncTimeframe,
    setSyncTimeframe,
    savedLayouts,
    activeLayoutId,
    activeLayoutName,
    layoutAutosave,
    layoutShareEnabled,
    saveLayout,
    loadLayout,
    renameLayout,
    deleteLayout,
    setActiveLayoutName,
    setLayoutAutosave,
    setLayoutShareEnabled,
    indicators,
    toggleIndicator,
    indicatorTemplates,
    saveIndicatorTemplate,
    applyIndicatorTemplate,
    drawingsBySymbol,
    redoBySymbol,
    undoStackBySymbol,
    redoStackBySymbol,
    undoLastDrawing,
    redoLastDrawing,
    watchlistOpen,
    toggleWatchlist,
    newsOpen,
    toggleNews,
    unreadAlertsCount,
    compareSymbols,
    addCompareSymbol,
    removeCompareSymbol,
    tradingDrawerOpen,
    toggleTradingDrawer,
  } = useTerminalStore();

  const [openPopover, setOpenPopover] = useState<PopoverKey>(null);
  const [indSearch, setIndSearch] = useState('');
  const [compareSearch, setCompareSearch] = useState('');
  const [tplName, setTplName] = useState('');
  const [renamingLayout, setRenamingLayout] = useState(false);
  const [layoutRenameVal, setLayoutRenameVal] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onDocDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
        setRenamingLayout(false);
      }
    };
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('pointerdown', onDocDown);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('pointerdown', onDocDown);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const canUndo =
    (undoStackBySymbol[activeInstrument.id] ?? []).length > 0 ||
    (drawingsBySymbol[activeInstrument.id] ?? []).length > 0;
  const canRedo =
    (redoStackBySymbol[activeInstrument.id] ?? []).length > 0 ||
    (redoBySymbol[activeInstrument.id] ?? []).length > 0;
  const activeIndicatorsCount = Object.values(indicators).filter(Boolean).length;

  const chartTypes: { id: ChartType; label: string; icon: React.ReactNode }[] = [
    { id: 'candles', label: 'Candles', icon: <CandlestickChart className="w-[15px] h-[15px]" strokeWidth={1.65} /> },
    { id: 'hollow', label: 'Hollow candles', icon: <CandlestickChart className="w-[15px] h-[15px] opacity-70" strokeWidth={1.65} /> },
    { id: 'heikin_ashi', label: 'Heikin Ashi', icon: <CandlestickChart className="w-[15px] h-[15px] text-[var(--color-bull)]" strokeWidth={1.65} /> },
    { id: 'bar', label: 'Bars', icon: <BarChart3 className="w-[15px] h-[15px]" strokeWidth={1.65} /> },
    { id: 'line', label: 'Line', icon: <LineChart className="w-[15px] h-[15px]" strokeWidth={1.65} /> },
    { id: 'area', label: 'Area', icon: <Activity className="w-[15px] h-[15px]" strokeWidth={1.65} /> },
    { id: 'baseline', label: 'Baseline', icon: <Activity className="w-[15px] h-[15px] opacity-75" strokeWidth={1.65} /> },
    { id: 'renko', label: 'Renko', icon: <LayoutGrid className="w-[15px] h-[15px]" strokeWidth={1.65} /> },
    { id: 'kagi', label: 'Kagi', icon: <LineChart className="w-[15px] h-[15px] opacity-80" strokeWidth={1.65} /> },
    { id: 'line_break', label: 'Line Break', icon: <BarChart3 className="w-[15px] h-[15px] opacity-80" strokeWidth={1.65} /> },
  ];

  const activeChartTypeObj =
    chartTypes.find((c) => c.id === chartType) ?? chartTypes[0];

  const indicatorItems: { key: keyof IndicatorSettings; label: string }[] = [
    { key: 'sma20', label: 'SMA 20' },
    { key: 'sma50', label: 'SMA 50' },
    { key: 'sma200', label: 'SMA 200' },
    { key: 'ema9', label: 'EMA 9' },
    { key: 'ema20', label: 'EMA 20' },
    { key: 'ema50', label: 'EMA 50' },
    { key: 'wma20', label: 'WMA 20' },
    { key: 'hma20', label: 'HMA 20' },
    { key: 'bollinger', label: 'Bollinger Bands (20, 2)' },
    { key: 'keltner', label: 'Keltner Channel (20)' },
    { key: 'donchian', label: 'Donchian Channel (20)' },
    { key: 'vwap', label: 'VWAP' },
    { key: 'psar', label: 'Parabolic SAR' },
    { key: 'supertrend', label: 'Supertrend (10, 3)' },
    { key: 'pivots', label: 'Pivot Points (P/R/S)' },
    { key: 'rsi14', label: 'RSI (14)' },
    { key: 'macd', label: 'MACD (12, 26, 9)' },
    { key: 'stochastic', label: 'Stochastic (14, 3)' },
    { key: 'cci20', label: 'CCI (20)' },
    { key: 'williamsR', label: 'Williams %R (14)' },
    { key: 'atr14', label: 'ATR (14)' },
    { key: 'obv', label: 'On-Balance Volume' },
    { key: 'ao', label: 'Awesome Oscillator' },
    { key: 'volumeProfile', label: 'Volume Profile (Visible Range)' },
    { key: 'sessionVolumeProfile', label: 'Session Volume Profile' },
    { key: 'keyLevels', label: 'Key Levels (PDH / PDL / Killzones)' },
    { key: 'marketStructure', label: 'Market Structure (BOS / CHoCH / FVG)' },
  ];

  const filteredIndicators = useMemo(() => {
    const q = indSearch.trim().toLowerCase();
    if (!q) return indicatorItems;
    return indicatorItems.filter((i) => i.label.toLowerCase().includes(q));
  }, [indSearch]);

  const barTimeframes = useMemo(() => {
    const favSet = new Set(favoriteTimeframes);
    return TIMEFRAMES.filter((tf) => favSet.has(tf.id));
  }, [favoriteTimeframes]);

  const intervalGroups = [
    { label: 'Seconds', items: TIMEFRAMES.filter((tf) => ['1s', '5s', '15s'].includes(tf.id)) },
    { label: 'Minutes', items: TIMEFRAMES.filter((tf) => ['1m', '5m', '15m', '30m'].includes(tf.id)) },
    { label: 'Hours', items: TIMEFRAMES.filter((tf) => ['1h', '2h', '4h'].includes(tf.id)) },
    { label: 'Days & Weeks', items: TIMEFRAMES.filter((tf) => ['1d', '1w'].includes(tf.id)) },
  ];

  const statusDotColor =
    feedStatus === 'live' || feedStatus === 'low-bandwidth'
      ? 'bg-[var(--color-bull)]'
      : feedStatus === 'reconnecting'
      ? 'bg-[var(--color-warning)]'
      : feedStatus === 'offline'
      ? 'bg-[var(--color-bear)]'
      : 'bg-[var(--text-muted)]';

  const handleDownloadCsv = () => {
    if (candles.length === 0) return;
    const header = 'time,open,high,low,close,volume\n';
    const rows = candles
      .map((c) => `${new Date(c.time * 1000).toISOString()},${c.open},${c.high},${c.low},${c.close},${c.volume}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeInstrument.symbol}-${timeframe}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(`Downloaded ${activeInstrument.symbol} (${timeframe}) CSV`);
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const togglePopover = (key: PopoverKey) =>
    setOpenPopover((prev) => (prev === key ? null : key));

  return (
    <header
      ref={headerRef}
      className="h-11 glass-bar border-b border-[var(--border-subtle)] px-1.5 sm:px-2.5 flex items-center justify-between gap-1 shrink-0 select-none z-30"
    >
      {/* Left Toolbar Strip */}
      <div className="flex-1 flex items-center gap-0.5 sm:gap-1 min-w-0">
        <AccountMenu
          onOpenAuth={onOpenAuth}
          onOpenProfile={onOpenProfile}
          onOpenShortcuts={onOpenShortcuts}
          onOpenSettingsData={onOpenDataSettings}
          onBeforeOpen={() => setOpenPopover(null)}
        />

        <div className="hidden md:flex items-center gap-1.5 pl-0.5 pr-1 shrink-0">
          <GebeyaLogo size={19} />
          <span className="hidden 2xl:inline text-[13.5px] font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
            {t(language, 'brandName')}
          </span>
        </div>

        <div className="h-4 w-px bg-[var(--border-subtle)] mx-0.5 shrink-0" />

        {/* Symbol Search + Compare (+) */}
        <div className="flex items-center gap-0.5 min-w-0 flex-1 max-w-[144px] sm:max-w-[220px] md:flex-none md:max-w-none">
          <button
            type="button"
            onClick={onOpenSearch}
            className="w-full md:w-auto min-w-0 h-7 px-1.5 sm:px-2 rounded-[var(--radius-sm)] hover:bg-[var(--bg-hover)] flex items-center gap-1 sm:gap-1.5 text-[12.5px] text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
            aria-label="Global symbol search"
            title="Symbol Search (Ctrl+K or /)"
          >
            <Search className="w-[15px] h-[15px] text-[var(--text-muted)] shrink-0" strokeWidth={1.65} />
            <span className="font-semibold tracking-tight truncate min-w-0">{activeInstrument.symbol}</span>
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotColor}`}
              title={
                provenance
                  ? `Feed: ${feedStatus} (${provenance.providerLabel}${
                      provenance.fallbackReason ? ` · ${provenance.fallbackReason}` : ''
                    })`
                  : `Feed: ${feedStatus}`
              }
            />
          </button>
          <div className="relative hidden md:inline-flex">
            <Tooltip label="Compare / Overlay Symbols (%)">
              <Button
                size="xs"
                active={openPopover === 'compare' || compareSymbols.length > 0}
                onClick={() => togglePopover('compare')}
                aria-label="Compare or add symbol overlay"
                className="h-7 px-1.5 gap-1"
              >
                <GitCompare className="w-[15px] h-[15px]" strokeWidth={1.65} />
                {compareSymbols.length > 0 && (
                  <span className="text-[10.5px] font-mono-num">{compareSymbols.length}</span>
                )}
              </Button>
            </Tooltip>

            {openPopover === 'compare' && (
              <div className="absolute left-0 top-full mt-1.5 w-72 rounded-[var(--radius-md)] glass-menu p-2.5 z-50 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <span>Compare Overlay (% Scale)</span>
                  <span className="font-mono-num">{compareSymbols.length}/3</span>
                </div>
                <input
                  type="text"
                  autoFocus
                  value={compareSearch}
                  onChange={(e) => setCompareSearch(e.target.value)}
                  placeholder="Filter symbol..."
                  className="w-full h-7 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[12px]"
                />
                {compareSymbols.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {compareSymbols.map((cmp) => (
                      <span
                        key={cmp.symbolId}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]"
                      >
                        <span
                          className="w-2 h-2 rounded-xs"
                          style={{ backgroundColor: cmp.color }}
                        />
                        <span>{cmp.symbolId}</span>
                        <button
                          type="button"
                          onClick={() => removeCompareSymbol(cmp.symbolId)}
                          className="text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="max-h-52 overflow-y-auto space-y-0.5">
                  {CORE_INSTRUMENTS.filter(
                    (ci) =>
                      ci.id !== activeInstrument.id &&
                      (!compareSearch.trim() ||
                        ci.symbol.toLowerCase().includes(compareSearch.trim().toLowerCase()) ||
                        ci.displayName.toLowerCase().includes(compareSearch.trim().toLowerCase()))
                  ).map((ci) => {
                    const added = compareSymbols.some((c) => c.symbolId === ci.id);
                    return (
                      <button
                        key={ci.id}
                        type="button"
                        onClick={() => {
                          if (added) {
                            removeCompareSymbol(ci.id);
                          } else {
                            if (compareSymbols.length >= 3) {
                              onNotify?.('Maximum 3 comparison overlays');
                              return;
                            }
                            addCompareSymbol(ci.id);
                          }
                        }}
                        className={`w-full px-2 py-1.5 rounded-[var(--radius-sm)] flex items-center justify-between text-[12px] cursor-pointer ${
                          added
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <span className="truncate">
                          <span className="font-semibold">{ci.symbol}</span>{' '}
                          <span className="text-[var(--text-muted)]">{ci.displayName}</span>
                        </span>
                        {added && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="h-4 w-px bg-[var(--border-subtle)] mx-0.5 shrink-0" />

        {/* Timeframes (compact glassy trigger on phone, pinned bar + popover on md+) */}
        <div className="relative flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            aria-label="Select timeframe"
            onClick={() => togglePopover('intervals')}
            className={`md:hidden h-7 px-1.5 rounded-[var(--radius-sm)] flex items-center gap-0.5 text-[12.5px] font-mono-num font-semibold cursor-pointer transition-colors ${
              openPopover === 'intervals'
                ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <span>{timeframe}</span>
            <ChevronDown className="w-3 h-3 text-[var(--text-muted)] shrink-0" strokeWidth={1.75} />
          </button>

          <div className="hidden md:flex items-center gap-0.5">
            {barTimeframes.map((tf) => (
              <Button
                key={tf.id}
                size="xs"
                active={timeframe === tf.id}
                onClick={() => setTimeframe(tf.id)}
                className="font-mono-num px-1.5 h-7 text-[12px]"
              >
                {tf.label}
              </Button>
            ))}
            <button
              type="button"
              aria-label="All time intervals"
              title="Select interval & favorites"
              onClick={() => togglePopover('intervals')}
              className={`h-7 w-5 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer transition-colors ${
                openPopover === 'intervals'
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ChevronDown className="w-3 h-3" strokeWidth={1.75} />
            </button>
          </div>

          {openPopover === 'intervals' && (
            <div className="fixed md:absolute left-2 md:left-0 top-12 md:top-full md:mt-1.5 w-60 md:w-56 max-w-[calc(100vw-16px)] rounded-[var(--radius-md)] glass-menu py-2 z-50 max-h-[70vh] overflow-y-auto">
              {intervalGroups.map((grp) => (
                <div key={grp.label} className="mb-1.5 last:mb-0">
                  <div className="px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {grp.label}
                  </div>
                  {grp.items.map((tf) => {
                    const isFav = favoriteTimeframes.includes(tf.id);
                    const isActive = timeframe === tf.id;
                    return (
                      <div
                        key={tf.id}
                        className={`px-3.5 py-1.5 flex items-center justify-between text-[13px] ${
                          isActive
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setTimeframe(tf.id);
                            setOpenPopover(null);
                          }}
                          className="flex-1 text-left font-mono-num cursor-pointer"
                        >
                          {tf.label}
                        </button>
                        <button
                          type="button"
                          title={isFav ? 'Remove from bar' : 'Pin to top bar'}
                          onClick={() => toggleFavoriteTimeframe(tf.id)}
                          className={`p-0.5 cursor-pointer ${
                            isFav ? 'text-[#f59e0b]' : 'text-[var(--text-muted)] hover:text-[#f59e0b]'
                          }`}
                        >
                          <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="hidden md:block h-4 w-px bg-[var(--border-subtle)] mx-0.5 shrink-0" />

        {/* Chart Type Dropdown (hidden on phone < md, available in Mobile More Menu) */}
        <div className="relative hidden md:block shrink-0">
          <Tooltip label={`Chart type: ${activeChartTypeObj.label}`}>
            <Button
              size="xs"
              active={openPopover === 'chartType'}
              onClick={() => togglePopover('chartType')}
              aria-label="Chart type"
              className="h-7 px-1.5 gap-0.5"
            >
              {activeChartTypeObj.icon}
              <ChevronDown className="w-3 h-3 text-[var(--text-muted)]" strokeWidth={1.75} />
            </Button>
          </Tooltip>

          {openPopover === 'chartType' && (
            <div className="fixed sm:absolute left-2 sm:left-0 top-12 sm:top-full sm:mt-1.5 w-52 max-w-[calc(100vw-16px)] rounded-[var(--radius-md)] glass-menu py-1.5 z-50">
              {chartTypes.map((ct) => {
                const active = chartType === ct.id;
                return (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => {
                      setChartType(ct.id);
                      setOpenPopover(null);
                    }}
                    className={`w-full px-3.5 py-2 flex items-center justify-between text-[13px] text-left cursor-pointer ${
                      active
                        ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {ct.icon}
                      <span>{ct.label}</span>
                    </span>
                    {active && <Check className="w-3.5 h-3.5" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Indicators & Templates Dropdown */}
        <div className="relative shrink-0">
          <Tooltip label="Indicators & Templates">
            <Button
              size="xs"
              active={openPopover === 'indicators' || activeIndicatorsCount > 0}
              onClick={() => togglePopover('indicators')}
              aria-label="Indicators"
              className="h-7 px-1.5 md:px-2 gap-1"
            >
              <LineChart className="w-[15px] h-[15px] shrink-0" strokeWidth={1.65} />
              <span className="hidden xl:inline text-[12.5px]">Indicators</span>
              {activeIndicatorsCount > 0 && (
                <span className="font-mono-num text-[11px] opacity-85">
                  ({activeIndicatorsCount})
                </span>
              )}
            </Button>
          </Tooltip>

          {openPopover === 'indicators' && (
            <div className="fixed sm:absolute left-2 sm:left-0 top-12 sm:top-full sm:mt-1.5 w-80 max-w-[calc(100vw-16px)] max-h-[76vh] flex flex-col rounded-[var(--radius-md)] glass-menu z-50 overflow-hidden">
              <div className="p-3 border-b border-[var(--border-subtle)] flex items-center gap-2">
                <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={indSearch}
                  onChange={(e) => setIndSearch(e.target.value)}
                  placeholder="Search indicators..."
                  className="flex-1 bg-transparent text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={toggleVolume}
                  className={`px-2.5 py-1 rounded text-[11.5px] font-medium cursor-pointer ${
                    showVolume
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                  }`}
                >
                  Volume
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                {/* Featured Custom Indicator */}
                <div
                  className={`flex items-center justify-between gap-1 px-3 py-2 rounded-[var(--radius-sm)] text-[12.5px] transition-colors ${
                    indicators.asianSession
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                      : 'bg-[var(--bg-elevated)]/70 text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleIndicator('asianSession')}
                    className="flex-1 text-left truncate cursor-pointer"
                  >
                    Asian Session Settings by - Gebeyaview
                  </button>
                  <button
                    type="button"
                    title="Asian Session Settings"
                    onClick={() => {
                      setOpenPopover(null);
                      onOpenAsianSettings();
                    }}
                    className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </div>

                {/* Built-in Technical Indicators */}
                <div className="space-y-0.5">
                  {filteredIndicators.map((item) => {
                    const on = indicators[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleIndicator(item.key)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-[var(--radius-sm)] text-[13px] cursor-pointer transition-colors ${
                          on
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        {on && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {/* Templates Quick Save & Load */}
                <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Indicator Templates
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveIndicatorTemplate(
                        tplName || `Template ${indicatorTemplates.length + 1}`
                      );
                      setTplName('');
                      onNotify?.('Indicator template saved');
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={tplName}
                      onChange={(e) => setTplName(e.target.value)}
                      placeholder="Save current setup..."
                      className="flex-1 h-8 px-2.5 rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[12.5px]"
                    />
                    <Button type="submit" size="xs" variant="primary" className="h-8">
                      <Save className="w-3.5 h-3.5" />
                    </Button>
                  </form>
                  {indicatorTemplates.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {indicatorTemplates.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            applyIndicatorTemplate(tpl.id);
                            setOpenPopover(null);
                          }}
                          className="px-2.5 py-1 rounded bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-[12px] cursor-pointer"
                        >
                          {tpl.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Alert, Alert Log & Replay (desktop) */}
        <Tooltip label="Create Alert (Alt+A)" wrapperClassName="relative hidden md:inline-flex">
          <Button
            size="xs"
            onClick={onOpenAlerts}
            aria-label="Create Alert"
            className="h-7 px-1.5 gap-1"
          >
            <BellPlus className="w-[15px] h-[15px]" strokeWidth={1.65} />
            <span className="hidden xl:inline text-[12.5px]">Alert</span>
          </Button>
        </Tooltip>

        <Tooltip label="Triggered Alert Log" wrapperClassName="relative hidden md:inline-flex">
          <Button
            size="xs"
            onClick={onOpenAlertLog}
            aria-label="Triggered Alert Log"
            className="h-7 w-7 px-0 relative"
          >
            <Bell className="w-[15px] h-[15px]" strokeWidth={1.65} />
            {unreadAlertsCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-1 rounded-full bg-[var(--color-bear)] text-white text-[9px] font-mono-num font-bold flex items-center justify-center">
                {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
              </span>
            )}
          </Button>
        </Tooltip>

        <Tooltip label="Bar Replay" wrapperClassName="relative hidden md:inline-flex">
          <Button
            size="xs"
            active={replayActive}
            onClick={onToggleReplay}
            aria-label="Bar Replay"
            className="h-7 px-1.5 gap-1"
          >
            <Rewind className="w-[15px] h-[15px]" strokeWidth={1.65} />
            <span className="hidden xl:inline text-[12.5px]">Replay</span>
          </Button>
        </Tooltip>

        {/* Undo / Redo (desktop) */}
        <div className="hidden lg:flex items-center gap-0.5 shrink-0">
          <Tooltip label="Undo drawing (Ctrl+Z)">
            <Button
              size="xs"
              disabled={!canUndo}
              onClick={() => undoLastDrawing(activeInstrument.id)}
              aria-label="Undo drawing"
              className="h-7 w-7 px-0"
            >
              <Undo2 className="w-[15px] h-[15px]" strokeWidth={1.65} />
            </Button>
          </Tooltip>
          <Tooltip label="Redo drawing">
            <Button
              size="xs"
              disabled={!canRedo}
              onClick={() => redoLastDrawing(activeInstrument.id)}
              aria-label="Redo drawing"
              className="h-7 w-7 px-0"
            >
              <Redo2 className="w-[15px] h-[15px]" strokeWidth={1.65} />
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* Right Toolbar Strip */}
      <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
        {/* Split Layout Selector */}
        <div className="relative hidden md:block">
          <Tooltip label="Chart grid layout">
            <Button
              size="xs"
              active={openPopover === 'split' || splitMode !== '1x1'}
              onClick={() => togglePopover('split')}
              aria-label="Split chart layout"
              className="h-7 w-7 px-0"
            >
              <LayoutGrid className="w-[15px] h-[15px]" strokeWidth={1.65} />
            </Button>
          </Tooltip>
          {openPopover === 'split' && (
            <div className="absolute right-0 top-full mt-1.5 w-52 rounded-[var(--radius-md)] glass-menu p-2.5 z-50 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] px-1">
                Split View
              </div>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: '1x1', label: '1 Pane' },
                    { id: '2x1', label: '2 Columns' },
                    { id: '1x2', label: '2 Rows' },
                    { id: '2x2', label: '4 Grid' },
                    { id: '3x2', label: '6 Grid' },
                  ] as { id: SplitLayoutMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSplitMode(m.id);
                      setOpenPopover(null);
                    }}
                    className={`px-2 py-2 rounded-[var(--radius-sm)] text-[12px] font-medium cursor-pointer ${
                      splitMode === m.id
                        ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5 text-[12px]">
                <label className="flex items-center justify-between px-1 cursor-pointer text-[var(--text-primary)]">
                  <span>Sync Crosshair</span>
                  <input
                    type="checkbox"
                    checked={syncCrosshair}
                    onChange={(e) => setSyncCrosshair(e.target.checked)}
                    className="accent-[var(--color-accent)] cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between px-1 cursor-pointer text-[var(--text-primary)]">
                  <span>Sync Timeframe</span>
                  <input
                    type="checkbox"
                    checked={syncTimeframe}
                    onChange={(e) => setSyncTimeframe(e.target.checked)}
                    className="accent-[var(--color-accent)] cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Layout Dropdown Menu (desktop; mobile has Layout inside More menu) */}
        <div className="relative hidden md:block">
          <Tooltip label="Manage chart layouts">
            <Button
              size="xs"
              active={openPopover === 'layout'}
              onClick={() => togglePopover('layout')}
              aria-label="Chart layout menu"
              className="h-7 px-2 gap-1 max-w-[140px]"
            >
              <span className="truncate font-medium text-[12px]">
                {activeLayoutName}
              </span>
              <ChevronDown className="w-3 h-3 text-[var(--text-muted)] shrink-0" strokeWidth={1.75} />
            </Button>
          </Tooltip>

          {openPopover === 'layout' && (
            <div className="fixed sm:absolute right-2 sm:right-0 top-12 sm:top-full sm:mt-1.5 w-68 max-w-[calc(100vw-16px)] rounded-[var(--radius-md)] glass-menu py-2 z-50">
              <button
                type="button"
                onClick={() => {
                  const targetName =
                    activeLayoutName === 'Unnamed'
                      ? `${activeInstrument.symbol} ${timeframe}`
                      : activeLayoutName;
                  saveLayout(targetName);
                  setOpenPopover(null);
                  onNotify?.(`Saved layout "${targetName}"`);
                }}
                className="w-full px-3.5 py-2 flex items-center justify-between text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Save className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>Save layout</span>
                </span>
                <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                  Ctrl+S
                </span>
              </button>

              <button
                type="button"
                onClick={() => setLayoutAutosave(!layoutAutosave)}
                className="w-full px-3.5 py-2 flex items-center justify-between text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <span className="pl-6">Autosave</span>
                <span
                  className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                    layoutAutosave
                      ? 'bg-[var(--color-accent)] justify-end'
                      : 'bg-[var(--border-strong)] justify-start'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full bg-white shadow" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !layoutShareEnabled;
                  setLayoutShareEnabled(next);
                  if (next) {
                    const link = `${window.location.origin}/?symbol=${activeInstrument.id}&tf=${timeframe}`;
                    navigator.clipboard?.writeText(link).catch(() => {});
                    onNotify?.('Layout sharing enabled & link copied');
                  }
                }}
                className="w-full px-3.5 py-2 flex items-center justify-between text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Share2 className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>Sharing</span>
                </span>
                <span
                  className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                    layoutShareEnabled
                      ? 'bg-[var(--color-accent)] justify-end'
                      : 'bg-[var(--border-strong)] justify-start'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full bg-white shadow" />
                </span>
              </button>

              <div className="my-1 border-t border-[var(--border-subtle)]" />

              <button
                type="button"
                onClick={() => {
                  const copyName = `${activeLayoutName} (Copy)`;
                  saveLayout(copyName);
                  setOpenPopover(null);
                  onNotify?.(`Created "${copyName}"`);
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
              >
                <Copy className="w-4 h-4 text-[var(--text-secondary)]" />
                <span>Make a copy...</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLayoutRenameVal(activeLayoutName);
                  setRenamingLayout((v) => !v);
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
              >
                <Edit3 className="w-4 h-4 text-[var(--text-secondary)]" />
                <span>Rename...</span>
              </button>

              {renamingLayout && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const clean = layoutRenameVal.trim();
                    if (clean) {
                      if (activeLayoutId) renameLayout(activeLayoutId, clean);
                      else setActiveLayoutName(clean);
                    }
                    setRenamingLayout(false);
                  }}
                  className="px-3 py-1.5 flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    autoFocus
                    value={layoutRenameVal}
                    onChange={(e) => setLayoutRenameVal(e.target.value)}
                    className="flex-1 min-w-0 h-8 px-2.5 rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[12.5px]"
                  />
                  <button
                    type="submit"
                    className="px-2.5 h-8 rounded bg-[var(--color-accent)] text-white text-[12px] cursor-pointer"
                  >
                    Ok
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => {
                  handleDownloadCsv();
                  setOpenPopover(null);
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
              >
                <Download className="w-4 h-4 text-[var(--text-secondary)]" />
                <span>Download chart data...</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveLayoutName('Unnamed');
                  setOpenPopover(null);
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
              >
                <Plus className="w-4 h-4 text-[var(--text-secondary)]" />
                <span>Create new layout</span>
              </button>

              {savedLayouts.length > 0 && (
                <div className="mt-1 pt-1 border-t border-[var(--border-subtle)] max-h-40 overflow-y-auto">
                  <div className="px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Recently used
                  </div>
                  {savedLayouts.map((lay) => (
                    <div
                      key={lay.id}
                      className="px-3.5 py-2 flex items-center justify-between gap-2 text-[13px] hover:bg-[var(--bg-hover)]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          loadLayout(lay.id);
                          setOpenPopover(null);
                        }}
                        className={`flex-1 text-left truncate cursor-pointer ${
                          activeLayoutId === lay.id
                            ? 'text-[var(--color-accent)] font-semibold'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {lay.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteLayout(lay.id)}
                        className="text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <Tooltip label="Market Screener" wrapperClassName="relative hidden lg:inline-flex">
          <Button
            size="xs"
            onClick={onOpenScreener}
            aria-label="Market Screener"
            className="h-7 w-7 px-0"
          >
            <Filter className="w-[15px] h-[15px]" strokeWidth={1.65} />
          </Button>
        </Tooltip>

        <Tooltip label="Script & Strategy Studio" wrapperClassName="relative hidden lg:inline-flex">
          <Button
            size="xs"
            onClick={onOpenScripts}
            aria-label="Script Studio"
            className="h-7 w-7 px-0"
          >
            <Code2 className="w-[15px] h-[15px]" strokeWidth={1.65} />
          </Button>
        </Tooltip>

        <Tooltip label="Paper Trading Drawer" wrapperClassName="relative hidden md:inline-flex">
          <Button
            size="xs"
            active={tradingDrawerOpen}
            onClick={toggleTradingDrawer}
            aria-label="Paper Trading Drawer"
            className="h-7 px-1.5 gap-1"
          >
            <Briefcase className="w-[15px] h-[15px]" strokeWidth={1.65} />
            <span className="hidden 2xl:inline text-[12.5px]">Trade</span>
          </Button>
        </Tooltip>

        <Tooltip label="Forex Factory News" wrapperClassName="relative hidden md:inline-flex">
          <Button
            size="xs"
            active={newsOpen}
            onClick={toggleNews}
            aria-label="Forex Factory News"
            className="h-7 px-2 gap-1"
          >
            <Newspaper className="w-[15px] h-[15px]" strokeWidth={1.65} />
            <span className="hidden 2xl:inline text-[12.5px]">News</span>
          </Button>
        </Tooltip>

        <Tooltip label={t(language, 'settings')} wrapperClassName="relative hidden md:inline-flex">
          <Button
            size="xs"
            onClick={onOpenSettings}
            aria-label={t(language, 'settings')}
            className="h-7 w-7 px-0"
          >
            <Settings className="w-[15px] h-[15px]" strokeWidth={1.65} />
          </Button>
        </Tooltip>

        <Tooltip
          label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen mode'}
          wrapperClassName="relative hidden md:inline-flex"
        >
          <Button
            size="xs"
            active={isFullscreen}
            onClick={handleToggleFullscreen}
            aria-label="Fullscreen mode"
            className="h-7 w-7 px-0"
          >
            {isFullscreen ? (
              <Minimize2 className="w-[15px] h-[15px]" strokeWidth={1.65} />
            ) : (
              <Maximize2 className="w-[15px] h-[15px]" strokeWidth={1.65} />
            )}
          </Button>
        </Tooltip>

        <Tooltip label="Take a snapshot" wrapperClassName="relative hidden md:inline-flex">
          <Button
            size="xs"
            onClick={onTakeScreenshot}
            aria-label="Take a snapshot"
            className="h-7 w-7 px-0"
          >
            <Camera className="w-[15px] h-[15px]" strokeWidth={1.65} />
          </Button>
        </Tooltip>

        {/* Mobile More Tools Menu (Clean 1-tap hub on phones) */}
        <div className="relative md:hidden">
          <Button
            size="xs"
            active={openPopover === 'mobileMore' || mobileDrawOpen}
            onClick={() => togglePopover('mobileMore')}
            aria-label="Chart tools menu"
            className="h-7 w-7 px-0"
          >
            <MoreHorizontal className="w-[15px] h-[15px]" strokeWidth={1.65} />
          </Button>

          {openPopover === 'mobileMore' && (
            <div className="fixed right-2 top-12 w-72 max-w-[calc(100vw-16px)] max-h-[78vh] overflow-y-auto rounded-[var(--radius-md)] glass-menu p-2.5 z-50 space-y-2.5">
              {/* Quick Tool Grid */}
              <div className="grid grid-cols-3 gap-1.5">
                {onToggleMobileDraw && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleMobileDraw();
                      setOpenPopover(null);
                    }}
                    className={`h-12 rounded-[var(--radius-sm)] flex flex-col items-center justify-center gap-1 text-[12px] font-medium cursor-pointer border ${
                      mobileDrawOpen
                        ? 'bg-[var(--color-accent-soft)] border-[var(--color-accent)]/50 text-[var(--color-accent)]'
                        : 'bg-[var(--bg-elevated)]/70 border-[var(--border-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    <PenTool className="w-4 h-4" />
                    <span>Draw</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onOpenAlerts();
                    setOpenPopover(null);
                  }}
                  className="h-12 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)] flex flex-col items-center justify-center gap-1 text-[12px] font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <BellPlus className="w-4 h-4" />
                  <span>Alert</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleReplay();
                    setOpenPopover(null);
                  }}
                  className={`h-12 rounded-[var(--radius-sm)] flex flex-col items-center justify-center gap-1 text-[12px] font-medium cursor-pointer border ${
                    replayActive
                      ? 'bg-[var(--color-accent-soft)] border-[var(--color-accent)]/50 text-[var(--color-accent)]'
                      : 'bg-[var(--bg-elevated)]/70 border-[var(--border-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  <Rewind className="w-4 h-4" />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleNews();
                    setOpenPopover(null);
                  }}
                  className="h-12 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)] flex flex-col items-center justify-center gap-1 text-[12px] font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <Newspaper className="w-4 h-4" />
                  <span>News</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenScreener();
                    setOpenPopover(null);
                  }}
                  className="h-12 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)] flex flex-col items-center justify-center gap-1 text-[12px] font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <Filter className="w-4 h-4" />
                  <span>Screener</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenSettings();
                    setOpenPopover(null);
                  }}
                  className="h-12 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)] flex flex-col items-center justify-center gap-1 text-[12px] font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <Settings className="w-4 h-4" />
                  <span>Settings</span>
                </button>
              </div>

              {/* Chart Style Selector */}
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Chart Style
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {chartTypes.slice(0, 6).map((ct) => (
                    <button
                      key={ct.id}
                      type="button"
                      onClick={() => {
                        setChartType(ct.id);
                        setOpenPopover(null);
                      }}
                      className={`h-9 px-2.5 rounded-[var(--radius-sm)] flex items-center gap-2 text-[12.5px] cursor-pointer ${
                        chartType === ct.id
                          ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {ct.icon}
                      <span className="truncate">{ct.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Secondary Actions */}
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    toggleTradingDrawer();
                    setOpenPopover(null);
                  }}
                  className="w-full h-10 px-2.5 rounded-[var(--radius-sm)] flex items-center gap-2.5 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
                >
                  <Briefcase className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>Paper Trading & Journal</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenAlertLog();
                    setOpenPopover(null);
                  }}
                  className="w-full h-10 px-2.5 rounded-[var(--radius-sm)] flex items-center justify-between text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-[var(--text-secondary)]" />
                    <span>Triggered Alert Log</span>
                  </span>
                  {unreadAlertsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--color-bear)] text-white text-[10px] font-mono-num">
                      {unreadAlertsCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenScripts();
                    setOpenPopover(null);
                  }}
                  className="w-full h-10 px-2.5 rounded-[var(--radius-sm)] flex items-center gap-2.5 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
                >
                  <Code2 className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>Script & Strategy Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetName =
                      activeLayoutName === 'Unnamed'
                        ? `${activeInstrument.symbol} ${timeframe}`
                        : activeLayoutName;
                    saveLayout(targetName);
                    setOpenPopover(null);
                    onNotify?.(`Saved layout "${targetName}"`);
                  }}
                  className="w-full h-10 px-2.5 rounded-[var(--radius-sm)] flex items-center gap-2.5 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
                >
                  <Save className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>Save Layout ({activeLayoutName})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDownloadCsv();
                    setOpenPopover(null);
                  }}
                  className="w-full h-10 px-2.5 rounded-[var(--radius-sm)] flex items-center gap-2.5 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
                >
                  <Download className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>Export CSV Data</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTakeScreenshot();
                    setOpenPopover(null);
                  }}
                  className="w-full h-10 px-2.5 rounded-[var(--radius-sm)] flex items-center gap-2.5 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer text-left"
                >
                  <Camera className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>Save Chart Snapshot</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <Tooltip label={t(language, 'watchlist')}>
          <Button
            size="xs"
            active={watchlistOpen}
            onClick={toggleWatchlist}
            aria-label="Toggle watchlist"
            className="h-7 w-7 px-0"
          >
            <List className="w-[15px] h-[15px]" strokeWidth={1.65} />
          </Button>
        </Tooltip>
      </div>
    </header>
  );
};
