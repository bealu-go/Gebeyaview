import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  CandlestickChart,
  LineChart,
  List,
  Maximize2,
  Moon,
  Newspaper,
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
  onOpenSearch: () => void;
  onOpenSettings: () => void;
  onOpenAsianSettings: () => void;
  onFitChart: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeInstrument,
  feedStatus,
  onOpenSearch,
  onOpenSettings,
  onOpenAsianSettings,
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

  const chartTypes: { id: ChartType; label: string; icon: React.ReactNode }[] = [
    { id: 'candles', label: 'Candles', icon: <CandlestickChart className="w-3.5 h-3.5" /> },
    { id: 'hollow', label: 'Hollow Candles', icon: <CandlestickChart className="w-3.5 h-3.5 opacity-70" /> },
    { id: 'bar', label: 'Bars', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'line', label: 'Line', icon: <LineChart className="w-3.5 h-3.5" /> },
    { id: 'area', label: 'Area', icon: <Activity className="w-3.5 h-3.5" /> },
  ];

  const indicatorItems: { key: keyof IndicatorSettings; label: string }[] = [
    { key: 'sma20', label: 'SMA 20' },
    { key: 'sma50', label: 'SMA 50' },
    { key: 'sma200', label: 'SMA 200' },
    { key: 'ema9', label: 'EMA 9' },
    { key: 'ema20', label: 'EMA 20' },
    { key: 'ema50', label: 'EMA 50' },
    { key: 'bollinger', label: 'BB (20, 2)' },
    { key: 'vwap', label: 'VWAP' },
    { key: 'rsi14', label: 'RSI (14)' },
    { key: 'macd', label: 'MACD' },
    { key: 'stochastic', label: 'Stoch (14, 3)' },
    { key: 'atr14', label: 'ATR (14)' },
  ];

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

        {/* Mobile compact timeframe dropdown (keeps header single-row) */}
        <div className="md:hidden">
          <Select
            aria-label="Timeframe"
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value as Timeframe)}
            options={TIMEFRAMES.map((tf) => ({ value: tf.id, label: tf.label }))}
            className="h-7 text-[11px] font-mono-num px-1.5"
          />
        </div>

        {/* Desktop inline timeframe buttons */}
        <nav
          aria-label="Timeframe selector"
          className="hidden md:flex items-center gap-0.5 shrink-0"
        >
          {TIMEFRAMES.map((tf) => (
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
        {/* Desktop timezone readout + selector */}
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

        {/* Consolidated Chart Tools Popover (keeps chart uncluttered) */}
        <div className="relative" ref={toolsRef}>
          <Tooltip label="Chart tools & indicators">
            <Button
              size="xs"
              active={toolsOpen || activeToolsCount > 0}
              onClick={() => setToolsOpen((v) => !v)}
              aria-label="Chart tools"
              className="h-7 px-2"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tools</span>
            </Button>
          </Tooltip>

          {toolsOpen && (
            <div className="fixed sm:absolute right-2 sm:right-0 top-11 sm:top-full sm:mt-1.5 w-72 max-h-[75vh] overflow-y-auto overscroll-contain rounded-[var(--radius-md)] bg-[var(--bg-popover)] shadow-[var(--shadow-popover)] p-2.5 z-50 space-y-2.5">
              {/* Mobile timezone quick selector inside Tools */}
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
                      className="h-7"
                    >
                      {ct.icon}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Quick Actions */}
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-[var(--text-muted)]">
                  Scale & Workspace
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button
                    size="xs"
                    active={showVolume}
                    onClick={toggleVolume}
                    className="h-7"
                  >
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

              {/* All Indicators including Asian Session Settings by - Gebeyaview */}
              <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
                <div className="text-[11px] font-medium text-[var(--text-muted)]">
                  Indicators
                </div>

                {/* Featured Session Indicator */}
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
                        className={`flex items-center justify-between px-2 py-1.5 rounded-[var(--radius-sm)] text-[11px] cursor-pointer transition-colors ${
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

        {/* Top-Right Watchlist Toggle */}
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
