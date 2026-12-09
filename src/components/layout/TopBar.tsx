import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Camera,
  CandlestickChart,
  Code2,
  Filter,
  LayoutGrid,
  LineChart,
  List,
  Maximize2,
  Moon,
  Newspaper,
  Rewind,
  Save,
  Search,
  Settings,
  SlidersHorizontal,
  Sun,
  Trash2,
} from 'lucide-react';
import { TIMEFRAMES } from '../../data/catalog';
import { t } from '../../i18n/translations';
import { useTerminalStore } from '../../store/useTerminalStore';
import {
  ChartType,
  FeedStatus,
  IndicatorSettings,
  Instrument,
  SplitLayoutMode,
  Timeframe,
} from '../../types/market';
import {
  TIMEZONE_OPTIONS,
  TimezoneId,
  formatShortClockInZone,
} from '../../utils/timezone';
import { Button } from '../ui/Button';
import { GebeyaLogo } from '../ui/GebeyaLogo';
import { Select } from '../ui/Select';
import { Tooltip } from '../ui/Tooltip';

interface TopBarProps {
  activeInstrument: Instrument;
  feedStatus: FeedStatus;
  replayActive: boolean;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
  onOpenAsianSettings: () => void;
  onOpenAlerts: () => void;
  onOpenScreener: () => void;
  onOpenScripts: () => void;
  onToggleReplay: () => void;
  onTakeScreenshot: () => void;
  onFitChart: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeInstrument,
  feedStatus,
  replayActive,
  onOpenSearch,
  onOpenSettings,
  onOpenAsianSettings,
  onOpenAlerts,
  onOpenScreener,
  onOpenScripts,
  onToggleReplay,
  onTakeScreenshot,
  onFitChart,
}) => {
  const {
    theme,
    setTheme,
    language,
    timezoneId,
    setTimezoneId,
    timeframe,
    setTimeframe,
    chartType,
    setChartType,
    showVolume,
    toggleVolume,
    splitMode,
    setSplitMode,
    savedLayouts,
    saveLayout,
    loadLayout,
    deleteLayout,
    indicators,
    toggleIndicator,
    drawingTool,
    drawingsBySymbol,
    clearDrawings,
    chartSettings,
    watchlistOpen,
    toggleWatchlist,
    newsOpen,
    toggleNews,
  } = useTerminalStore();

  const [toolsOpen, setToolsOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [layoutName, setLayoutName] = useState('');
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const toolsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 10000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
        setConfirmClear(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const drawingsCount = (drawingsBySymbol[activeInstrument.id] ?? []).length;
  const activeToolsCount =
    Object.values(indicators).filter(Boolean).length +
    (drawingTool !== 'crosshair' ? 1 : 0);

  const chartTypes: { id: ChartType; label: string; short: string; icon: React.ReactNode }[] = [
    { id: 'candles', label: 'Candles', short: 'Candles', icon: <CandlestickChart className="w-3.5 h-3.5" /> },
    { id: 'hollow', label: 'Hollow Candles', short: 'Hollow', icon: <CandlestickChart className="w-3.5 h-3.5 opacity-70" /> },
    { id: 'heikin_ashi', label: 'Heikin Ashi', short: 'Heikin', icon: <CandlestickChart className="w-3.5 h-3.5 text-[var(--color-bull)]" /> },
    { id: 'bar', label: 'Bars', short: 'Bars', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'line', label: 'Line', short: 'Line', icon: <LineChart className="w-3.5 h-3.5" /> },
    { id: 'area', label: 'Area', short: 'Area', icon: <Activity className="w-3.5 h-3.5" /> },
    { id: 'baseline', label: 'Baseline', short: 'Base', icon: <Activity className="w-3.5 h-3.5 opacity-75" /> },
    { id: 'renko', label: 'Renko Bricks', short: 'Renko', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { id: 'kagi', label: 'Kagi Chart', short: 'Kagi', icon: <LineChart className="w-3.5 h-3.5 opacity-80" /> },
    { id: 'line_break', label: 'Line Break', short: '3-Line', icon: <BarChart3 className="w-3.5 h-3.5 opacity-80" /> },
  ];

  const indicatorItems: { key: keyof IndicatorSettings; label: string }[] = [
    { key: 'sma20', label: 'SMA 20' },
    { key: 'sma50', label: 'SMA 50' },
    { key: 'sma200', label: 'SMA 200' },
    { key: 'ema9', label: 'EMA 9' },
    { key: 'ema20', label: 'EMA 20' },
    { key: 'ema50', label: 'EMA 50' },
    { key: 'wma20', label: 'WMA 20' },
    { key: 'hma20', label: 'HMA 20' },
    { key: 'bollinger', label: 'BB (20, 2)' },
    { key: 'keltner', label: 'Keltner (20)' },
    { key: 'donchian', label: 'Donchian (20)' },
    { key: 'vwap', label: 'VWAP' },
    { key: 'psar', label: 'Parabolic SAR' },
    { key: 'supertrend', label: 'Supertrend' },
    { key: 'pivots', label: 'Pivots (P/R/S)' },
    { key: 'rsi14', label: 'RSI (14)' },
    { key: 'macd', label: 'MACD' },
    { key: 'stochastic', label: 'Stoch (14, 3)' },
    { key: 'cci20', label: 'CCI (20)' },
    { key: 'williamsR', label: 'Williams %R' },
    { key: 'atr14', label: 'ATR (14)' },
    { key: 'obv', label: 'OBV' },
    { key: 'ao', label: 'Awesome Osc' },
  ];

  const desktopTimeframes = TIMEFRAMES.filter(
    (tf) => !['1s', '5s', '15s'].includes(tf.id)
  );
  const subMinuteTimeframes = TIMEFRAMES.filter((tf) =>
    ['1s', '5s', '15s'].includes(tf.id)
  );

  const statusDotColor =
    feedStatus === 'live' || feedStatus === 'low-bandwidth'
      ? 'bg-[var(--color-bull)]'
      : feedStatus === 'reconnecting'
      ? 'bg-[var(--color-warning)]'
      : feedStatus === 'offline'
      ? 'bg-[var(--color-bear)]'
      : 'bg-[var(--text-muted)]';

  return (
    <header className="h-10 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-2 sm:px-3 flex items-center justify-between gap-1.5 shrink-0 select-none z-30">
      {/* Left: Brand, Symbol Search, Timeframe */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <GebeyaLogo size={20} />
          <span className="text-[13px] font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
            {t(language, 'brandName')}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenSearch}
          className="h-7 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] hover:border-[var(--border-strong)] flex items-center gap-1.5 text-[12px] text-[var(--text-primary)] cursor-pointer whitespace-nowrap shrink-0"
          aria-label="Global symbol search"
        >
          <Search className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
          <span className="font-semibold">{activeInstrument.symbol}</span>
        </button>

        {/* Mobile compact timeframe dropdown */}
        <div className="md:hidden">
          <Select
            aria-label="Timeframe"
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value as Timeframe)}
            options={TIMEFRAMES.map((tf) => ({ value: tf.id, label: tf.label }))}
            className="h-7 text-[11px] font-mono-num px-1.5"
          />
        </div>

        {/* Desktop inline timeframe buttons + compact sub-minute selector */}
        <nav
          aria-label="Timeframe selector"
          className="hidden md:flex items-center gap-0.5 shrink-0"
        >
          <Select
            aria-label="Sub-minute intervals"
            value={subMinuteTimeframes.some((t) => t.id === timeframe) ? timeframe : ''}
            onChange={(e) => {
              if (e.target.value) setTimeframe(e.target.value as Timeframe);
            }}
            options={[
              { value: '', label: 'Sec' },
              ...subMinuteTimeframes.map((tf) => ({ value: tf.id, label: tf.label })),
            ]}
            className="h-7 text-[11px] font-mono-num px-1 w-[52px]"
          />
          {desktopTimeframes.map((tf) => (
            <Button
              key={tf.id}
              size="xs"
              active={timeframe === tf.id}
              onClick={() => setTimeframe(tf.id)}
              className="font-mono-num px-1.5 h-7"
            >
              {tf.label}
            </Button>
          ))}
        </nav>
      </div>

      {/* Right: Compact Tools Menu, Timezone, News, Theme, Settings, Top-Right Watchlist */}
      <div className="flex items-center gap-1 shrink-0">
        <div className="hidden lg:flex items-center gap-1.5 mr-1">
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotColor}`}
            title={feedStatus}
          />
          <span className="font-mono-num text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
            {formatShortClockInZone(nowSec, timezoneId)}
          </span>
          <Select
            aria-label="Timezone"
            value={timezoneId}
            onChange={(e) => setTimezoneId(e.target.value as TimezoneId)}
            options={TIMEZONE_OPTIONS.map((tz) => ({
              value: tz.id,
              label: tz.shortLabel,
            }))}
            className="h-7 text-[11px] px-1.5"
          />
        </div>

        {/* Consolidated Chart Tools Popover */}
        <div className="relative" ref={toolsRef}>
          <Tooltip label="Chart tools, indicators, replay & layouts">
            <Button
              size="xs"
              active={toolsOpen || activeToolsCount > 0 || replayActive || splitMode !== '1x1'}
              onClick={() => setToolsOpen((v) => !v)}
              aria-label="Chart tools"
              className="h-7 px-2"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tools</span>
            </Button>
          </Tooltip>

          {toolsOpen && (
            <div className="fixed sm:absolute right-2 sm:right-0 top-11 sm:top-full sm:mt-1.5 w-80 max-h-[78vh] overflow-y-auto overscroll-contain rounded-[var(--radius-md)] bg-[var(--bg-popover)] border border-[var(--border-subtle)] shadow-[var(--shadow-popover)] p-2.5 z-50 space-y-2.5">
              {/* Mobile timezone quick selector */}
              <div className="lg:hidden space-y-1">
                <div className="text-[11px] font-medium text-[var(--text-muted)]">
                  Timezone ({formatShortClockInZone(nowSec, timezoneId)})
                </div>
                <Select
                  aria-label="Mobile timezone"
                  value={timezoneId}
                  onChange={(e) => setTimezoneId(e.target.value as TimezoneId)}
                  options={TIMEZONE_OPTIONS.map((tz) => ({
                    value: tz.id,
                    label: tz.label,
                  }))}
                  className="w-full h-7 text-[11px]"
                />
              </div>

              {/* Chart type */}
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-[var(--text-muted)]">
                  Chart Type
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {chartTypes.map((ct) => (
                    <Button
                      key={ct.id}
                      size="xs"
                      active={chartType === ct.id}
                      onClick={() => setChartType(ct.id)}
                      title={ct.label}
                      className="h-7 px-1 flex-col gap-0 text-[9px]"
                    >
                      {ct.icon}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Quick Pro Features */}
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-[var(--text-muted)]">
                  Analysis & Workspace
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button size="xs" active={showVolume} onClick={toggleVolume} className="h-7">
                    Vol
                  </Button>
                  <Button
                    size="xs"
                    onClick={() => {
                      onFitChart();
                      setToolsOpen(false);
                    }}
                    className="h-7"
                    title="Fit chart"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Fit</span>
                  </Button>
                  <Button
                    size="xs"
                    active={replayActive}
                    onClick={() => {
                      onToggleReplay();
                      setToolsOpen(false);
                    }}
                    className="h-7"
                  >
                    <Rewind className="w-3 h-3" />
                    <span>Replay</span>
                  </Button>
                  <Button
                    size="xs"
                    onClick={() => {
                      onOpenAlerts();
                      setToolsOpen(false);
                    }}
                    className="h-7"
                  >
                    <Bell className="w-3 h-3" />
                    <span>Alerts</span>
                  </Button>
                  <Button
                    size="xs"
                    onClick={() => {
                      onOpenScreener();
                      setToolsOpen(false);
                    }}
                    className="h-7"
                  >
                    <Filter className="w-3 h-3" />
                    <span>Screener</span>
                  </Button>
                  <Button
                    size="xs"
                    onClick={() => {
                      onOpenScripts();
                      setToolsOpen(false);
                    }}
                    className="h-7"
                  >
                    <Code2 className="w-3 h-3" />
                    <span>Scripts</span>
                  </Button>
                  <Button
                    size="xs"
                    onClick={() => {
                      onTakeScreenshot();
                      setToolsOpen(false);
                    }}
                    className="h-7"
                    title="Save chart PNG"
                  >
                    <Camera className="w-3 h-3" />
                  </Button>
                  {drawingsCount > 0 && (
                    <Button
                      size="xs"
                      variant="danger"
                      onClick={() => {
                        if (chartSettings.confirmClearDrawings && !confirmClear) {
                          setConfirmClear(true);
                          return;
                        }
                        clearDrawings(activeInstrument.id);
                        setConfirmClear(false);
                      }}
                      className="h-7"
                    >
                      <Trash2 className="w-3 h-3" />
                      {confirmClear && <span>Confirm</span>}
                    </Button>
                  )}
                </div>
              </div>

              {/* Split Layout & Saved Layouts */}
              <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    Split Charts
                  </span>
                  <div className="flex items-center gap-1">
                    {(['1x1', '2x1', '1x2', '2x2'] as SplitLayoutMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSplitMode(m)}
                        className={`px-1.5 py-0.5 rounded-[var(--radius-sm)] text-[10px] font-mono-num cursor-pointer ${
                          splitMode === m
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-semibold'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    placeholder="Save layout name..."
                    value={layoutName}
                    onChange={(e) => setLayoutName(e.target.value)}
                    className="flex-1 h-7 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
                  />
                  <Button
                    size="xs"
                    onClick={() => {
                      saveLayout(layoutName || `${activeInstrument.symbol} ${timeframe}`);
                      setLayoutName('');
                    }}
                    className="h-7"
                  >
                    <Save className="w-3 h-3" />
                  </Button>
                </div>

                {savedLayouts.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {savedLayouts.map((lay) => (
                      <div
                        key={lay.id}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[10px]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            loadLayout(lay.id);
                            setToolsOpen(false);
                          }}
                          className="hover:text-[var(--color-accent)] cursor-pointer"
                        >
                          {lay.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteLayout(lay.id)}
                          className="text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* All Indicators including Asian Session Settings by - Gebeyaview */}
              <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
                <div className="text-[11px] font-medium text-[var(--text-muted)]">
                  Indicators ({indicatorItems.length + 1})
                </div>

                <div
                  className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-[var(--radius-sm)] text-[11px] transition-colors ${
                    indicators.asianSession
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleIndicator('asianSession')}
                    className="flex-1 text-left truncate cursor-pointer"
                    title="Asian Session Settings by - Gebeyaview"
                  >
                    Asian Session Settings by - Gebeyaview
                  </button>
                  <button
                    type="button"
                    aria-label="Configure Asian Session Settings"
                    title="Session time & color settings"
                    onClick={() => {
                      setToolsOpen(false);
                      onOpenAsianSettings();
                    }}
                    className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1">
                  {indicatorItems.map((item) => {
                    const on = indicators[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleIndicator(item.key)}
                        className={`flex items-center justify-between px-2 py-1 rounded-[var(--radius-sm)] text-[11px] cursor-pointer transition-colors ${
                          on
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        <span
                          className={`text-[10px] ${
                            on ? 'text-[var(--color-accent)]' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {on ? 'On' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <Tooltip label="Forex Factory News">
          <Button
            size="xs"
            active={newsOpen}
            onClick={toggleNews}
            aria-label="Forex Factory News"
            className="h-7 px-2"
          >
            <Newspaper className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">FF News</span>
          </Button>
        </Tooltip>

        <Tooltip label={theme === 'dark' ? t(language, 'light') : t(language, 'dark')}>
          <Button
            size="xs"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle color theme"
            className="h-7 px-2"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </Button>
        </Tooltip>

        <Tooltip label={t(language, 'settings')}>
          <Button
            size="xs"
            onClick={onOpenSettings}
            aria-label={t(language, 'settings')}
            className="h-7 px-2"
          >
            <Settings className="w-3.5 h-3.5" />
          </Button>
        </Tooltip>

        <Tooltip label={t(language, 'watchlist')}>
          <Button
            size="xs"
            active={watchlistOpen}
            onClick={toggleWatchlist}
            aria-label="Toggle watchlist"
            className="h-7 px-2"
          >
            <List className="w-3.5 h-3.5" />
          </Button>
        </Tooltip>
      </div>
    </header>
  );
};
