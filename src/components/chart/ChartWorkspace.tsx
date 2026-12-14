import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BellPlus,
  Calendar,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import { CORE_INSTRUMENTS, TIMEFRAMES } from '../../data/catalog';
import { fetchForexFactoryEvents } from '../../data/forexFactory';
import { getInstrumentById } from '../../data/providers/ProviderRegistry';
import { useTerminalStore } from '../../store/useTerminalStore';
import {
  Candle,
  ChartDrawing,
  CompareOverlayItem,
  FeedProvenance,
  ForexFactoryEvent,
  IndicatorSettings,
  Instrument,
  ReplayTrade,
  TickerQuote,
  Timeframe,
} from '../../types/market';
import { hexToRgba } from '../../utils/asianSession';
import { formatWithPrecision, playTerminalBeep } from '../../utils/chartTransforms';
import {
  computeATR,
  computeAwesomeOscillator,
  computeCCI,
  computeEMA,
  computeHMA,
  computeOBV,
  computeRSI,
  computeSMA,
  computeSupertrend,
  computeVWAP,
  computeWMA,
  computeWilliamsR,
  formatCompactVolume,
  formatPrice,
} from '../../utils/indicators';
import {
  TIMEZONE_OPTIONS,
  formatTimeInZone,
  getTimezoneOption,
} from '../../utils/timezone';
import { GebeyaLogo } from '../ui/GebeyaLogo';
import { ChartContextMenu } from './ChartContextMenu';
import { LightweightChartCanvas } from './LightweightChartCanvas';

type RangePresetId = '1D' | '5D' | '1M' | '3M' | '6M' | 'YTD' | '1Y' | '5Y' | 'ALL';

const RANGE_PRESETS: { id: RangePresetId; label: string }[] = [
  { id: '1D', label: '1D' },
  { id: '5D', label: '5D' },
  { id: '1M', label: '1M' },
  { id: '3M', label: '3M' },
  { id: '6M', label: '6M' },
  { id: 'YTD', label: 'YTD' },
  { id: '1Y', label: '1Y' },
  { id: '5Y', label: '5Y' },
  { id: 'ALL', label: 'All' },
];

const EMPTY_REPLAY_TRADES: ReplayTrade[] = [];
const EMPTY_COMPARE_SYMBOLS: CompareOverlayItem[] = [];
const EMPTY_DRAWINGS: ChartDrawing[] = [];

interface ChartWorkspaceProps {
  instrument: Instrument;
  candles: Candle[];
  loading: boolean;
  quote?: TickerQuote;
  provenance?: FeedProvenance;
  fitSignal: number;
  zoomRequest: { seq: number; dir: 'in' | 'out' } | null;
  panRequest?: { seq: number; bars: number } | null;
  goToTimeRequest?: { seq: number; timeSec: number } | null;
  isActivePane?: boolean;
  isSplitPane?: boolean;
  isMaximizedPane?: boolean;
  paneTimeframe?: Timeframe;
  onChangePaneSymbol?: (symbolId: string) => void;
  onChangePaneTimeframe?: (tf: Timeframe) => void;
  syncedCrosshairTime?: number | null;
  onCrosshairTimeChange?: (timeSec: number | null) => void;
  replayTrades?: ReplayTrade[];
  onFocusPane?: () => void;
  onToggleMaximizePane?: () => void;
  onOpenGoToDate?: () => void;
  onQuickAlert?: (price: number) => void;
  onOpenOrderTicket?: (price?: number) => void;
  onResetView?: () => void;
  onOpenObjectTree?: () => void;
  onOpenSettings?: (tab?: 'symbol' | 'indicators' | 'asian' | 'trading') => void;
  onNotify?: (message: string) => void;
  onLoadEarlierHistory?: () => void;
  replayActive?: boolean;
}

function formatCountdown(timeframeSeconds: number, latestCandleTimeSec?: number): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const rem =
    latestCandleTimeSec !== undefined && latestCandleTimeSec > 0
      ? Math.max(
          0,
          latestCandleTimeSec +
            timeframeSeconds *
              (Math.floor(Math.max(0, nowSec - latestCandleTimeSec) / timeframeSeconds) + 1) -
            nowSec
        )
      : timeframeSeconds - (nowSec % timeframeSeconds);
  const hrs = Math.floor(rem / 3600);
  const mins = Math.floor((rem % 3600) / 60);
  const secs = rem % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(
      secs
    ).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ChartWorkspace: React.FC<ChartWorkspaceProps> = ({
  instrument,
  candles,
  loading,
  quote,
  provenance,
  fitSignal,
  zoomRequest,
  panRequest,
  goToTimeRequest,
  isActivePane = true,
  isSplitPane = false,
  isMaximizedPane = false,
  paneTimeframe,
  onChangePaneSymbol,
  onChangePaneTimeframe,
  syncedCrosshairTime = null,
  onCrosshairTimeChange,
  replayTrades = EMPTY_REPLAY_TRADES,
  onFocusPane,
  onToggleMaximizePane,
  onOpenGoToDate,
  onQuickAlert,
  onOpenOrderTicket,
  onResetView,
  onOpenObjectTree,
  onOpenSettings,
  onNotify,
  onLoadEarlierHistory,
  replayActive = false,
}) => {
  const {
    theme,
    dataSource,
    lowBandwidth,
    timezoneId,
    setTimezoneId,
    timeframe,
    syncTimeframe,
    chartType,
    showVolume,
    chartSettings,
    updateChartSettings,
    indicators,
    indicatorsHidden,
    toggleIndicatorsHidden,
    toggleIndicator,
    indicatorColors,
    asianSessionSettings,
    scripts,
    alerts,
    positions,
    positionsHidden,
    customEvents,
    addPosition,
    reversePosition,
    closePosition,
    drawingTool,
    setDrawingTool,
    stayInDrawingMode,
    drawingsLocked,
    drawingsHidden,
    drawingsBySymbol,
    addDrawing,
    updateDrawing,
    removeDrawing,
    reorderDrawing,
    undoLastDrawing,
    redoLastDrawing,
    compareSymbols,
    removeCompareSymbol,
    toggleCompareSymbol,
  } = useTerminalStore();

  const [hovered, setHovered] = useState<{
    candle: Candle | null;
    prev: Candle | null;
  }>({ candle: null, prev: null });
  const [countdown, setCountdown] = useState('');
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [activeRange, setActiveRange] = useState<RangePresetId | null>(null);
  const [rangeRequest, setRangeRequest] = useState<{
    seq: number;
    rangeId: RangePresetId;
  } | null>(null);
  const [chartCtxMenu, setChartCtxMenu] = useState<{
    x: number;
    y: number;
    price: number;
    time: number;
  } | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [tzMenuOpen, setTzMenuOpen] = useState(false);
  const [mobileIndExpanded, setMobileIndExpanded] = useState(false);
  const [economicEvents, setEconomicEvents] = useState<ForexFactoryEvent[]>([]);
  const [oneClickQty, setOneClickQty] = useState('1');
  const qtySymbolRef = useRef<string>('');

  useEffect(() => {
    const px = quote?.price ?? (candles.length > 0 ? candles[candles.length - 1].close : 0);
    if (qtySymbolRef.current !== instrument.id && px > 0) {
      qtySymbolRef.current = instrument.id;
      setOneClickQty(px > 10000 ? '0.05' : px > 1000 ? '0.25' : '1');
    }
  }, [instrument.id, quote?.price, candles]);

  const effectiveTimeframe = paneTimeframe ?? timeframe;
  const tfStep = TIMEFRAMES.find((t) => t.id === effectiveTimeframe)?.seconds ?? 900;

  useEffect(() => {
    let cancelled = false;
    fetchForexFactoryEvents()
      .then((res) => {
        if (!cancelled) setEconomicEvents(res.events);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const latestCandleTime = candles.length > 0 ? candles[candles.length - 1].time : undefined;

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
      if (chartSettings.showCountdown) {
        setCountdown(formatCountdown(tfStep, latestCandleTime));
      }
    }, 1000);
    if (chartSettings.showCountdown) {
      setCountdown(formatCountdown(tfStep, latestCandleTime));
    }
    return () => window.clearInterval(id);
  }, [tfStep, chartSettings.showCountdown, latestCandleTime]);

  const latestCandle = candles.length > 0 ? candles[candles.length - 1] : null;
  const prevLatest = candles.length > 1 ? candles[candles.length - 2] : null;
  const activeBar = hovered.candle ?? latestCandle;
  const prevBar = hovered.candle ? hovered.prev : prevLatest;

  const displayPrice = quote?.price ?? latestCandle?.close ?? 0;
  const displayPct = quote?.changePct24h ?? 0;
  const isUp24 = displayPct >= 0;

  const drawings = drawingsBySymbol[instrument.id] ?? EMPTY_DRAWINGS;
  const symbolAlerts = useMemo(
    () => alerts.filter((a) => a.symbolId === instrument.id),
    [alerts, instrument.id]
  );
  const symbolPositions = useMemo(
    () => (positionsHidden ? [] : positions.filter((p) => p.symbolId === instrument.id)),
    [positions, positionsHidden, instrument.id]
  );
  const symbolEvents = useMemo(
    () => customEvents.filter((e) => e.symbolId === instrument.id),
    [customEvents, instrument.id]
  );

  const barPrevClose = prevBar?.close ?? activeBar?.open ?? 0;
  const barDelta = activeBar ? activeBar.close - barPrevClose : 0;
  const barDeltaPct = barPrevClose ? (barDelta / barPrevClose) * 100 : 0;
  const barBull = barDelta >= 0;

  const fmtVal = (p: number) => formatWithPrecision(p, chartSettings.precisionMode);

  // Compute live latest indicator readouts for Status Line
  const indicatorBadges = useMemo(() => {
    const items: {
      key: keyof IndicatorSettings;
      label: string;
      value?: string;
      color: string;
    }[] = [];
    const showVal = chartSettings.statusShowIndicatorValues && candles.length > 0;
    const showInp = chartSettings.statusShowIndicatorInputs;
    const lastOf = (arr: { value: number }[], fixed?: number) => {
      if (arr.length === 0) return undefined;
      const v = arr[arr.length - 1].value;
      return fixed !== undefined
        ? v.toFixed(fixed)
        : formatWithPrecision(v, chartSettings.precisionMode);
    };

    if (indicators.sma20)
      items.push({ key: 'sma20', label: showInp ? 'SMA 20' : 'SMA', value: showVal ? lastOf(computeSMA(candles, 20)) : undefined, color: indicatorColors.sma20 });
    if (indicators.sma50)
      items.push({ key: 'sma50', label: showInp ? 'SMA 50' : 'SMA', value: showVal ? lastOf(computeSMA(candles, 50)) : undefined, color: indicatorColors.sma50 });
    if (indicators.sma200)
      items.push({ key: 'sma200', label: showInp ? 'SMA 200' : 'SMA', value: showVal ? lastOf(computeSMA(candles, 200)) : undefined, color: indicatorColors.sma200 });
    if (indicators.ema9)
      items.push({ key: 'ema9', label: showInp ? 'EMA 9' : 'EMA', value: showVal ? lastOf(computeEMA(candles, 9)) : undefined, color: indicatorColors.ema9 });
    if (indicators.ema20)
      items.push({ key: 'ema20', label: showInp ? 'EMA 20' : 'EMA', value: showVal ? lastOf(computeEMA(candles, 20)) : undefined, color: indicatorColors.ema20 });
    if (indicators.ema50)
      items.push({ key: 'ema50', label: showInp ? 'EMA 50' : 'EMA', value: showVal ? lastOf(computeEMA(candles, 50)) : undefined, color: indicatorColors.ema50 });
    if (indicators.wma20)
      items.push({ key: 'wma20', label: showInp ? 'WMA 20' : 'WMA', value: showVal ? lastOf(computeWMA(candles, 20)) : undefined, color: indicatorColors.wma20 });
    if (indicators.hma20)
      items.push({ key: 'hma20', label: showInp ? 'HMA 20' : 'HMA', value: showVal ? lastOf(computeHMA(candles, 20)) : undefined, color: indicatorColors.hma20 });
    if (indicators.bollinger)
      items.push({ key: 'bollinger', label: showInp ? 'BB (20, 2)' : 'BB', color: indicatorColors.bollinger });
    if (indicators.keltner)
      items.push({ key: 'keltner', label: showInp ? 'KC (20, 1.5)' : 'KC', color: indicatorColors.keltner });
    if (indicators.donchian)
      items.push({ key: 'donchian', label: showInp ? 'DC (20)' : 'DC', color: indicatorColors.donchian });
    if (indicators.vwap)
      items.push({ key: 'vwap', label: 'VWAP', value: showVal ? lastOf(computeVWAP(candles)) : undefined, color: indicatorColors.vwap });
    if (indicators.psar)
      items.push({ key: 'psar', label: 'SAR', color: indicatorColors.psar });
    if (indicators.supertrend)
      items.push({ key: 'supertrend', label: showInp ? 'Supertrend (10, 3)' : 'Supertrend', value: showVal ? lastOf(computeSupertrend(candles)) : undefined, color: indicatorColors.supertrend });
    if (indicators.pivots)
      items.push({ key: 'pivots', label: 'Pivots', color: indicatorColors.pivots });
    if (indicators.rsi14)
      items.push({ key: 'rsi14', label: showInp ? 'RSI 14' : 'RSI', value: showVal ? lastOf(computeRSI(candles, 14), 1) : undefined, color: indicatorColors.rsi14 });
    if (indicators.macd)
      items.push({ key: 'macd', label: showInp ? 'MACD (12, 26, 9)' : 'MACD', color: indicatorColors.macdLine });
    if (indicators.stochastic)
      items.push({ key: 'stochastic', label: showInp ? 'Stoch (14, 3)' : 'Stoch', color: indicatorColors.stochK });
    if (indicators.cci20)
      items.push({ key: 'cci20', label: showInp ? 'CCI 20' : 'CCI', value: showVal ? lastOf(computeCCI(candles, 20), 1) : undefined, color: indicatorColors.cci20 });
    if (indicators.williamsR)
      items.push({ key: 'williamsR', label: showInp ? '%R 14' : '%R', value: showVal ? lastOf(computeWilliamsR(candles, 14), 1) : undefined, color: indicatorColors.williamsR });
    if (indicators.atr14)
      items.push({ key: 'atr14', label: showInp ? 'ATR 14' : 'ATR', value: showVal ? lastOf(computeATR(candles, 14)) : undefined, color: indicatorColors.atr14 });
    if (indicators.obv)
      items.push({ key: 'obv', label: 'OBV', value: showVal ? lastOf(computeOBV(candles), 0) : undefined, color: indicatorColors.obv });
    if (indicators.ao)
      items.push({ key: 'ao', label: 'AO', value: showVal ? lastOf(computeAwesomeOscillator(candles), 2) : undefined, color: indicatorColors.ao });
    if (indicators.volumeProfile)
      items.push({ key: 'volumeProfile', label: 'Volume Profile (VRVP)', color: '#3b82f6' });
    if (indicators.sessionVolumeProfile)
      items.push({ key: 'sessionVolumeProfile', label: 'Session VP', color: '#a855f7' });
    if (indicators.asianSession)
      items.push({ key: 'asianSession', label: 'Asian Session Settings by - Gebeyaview', color: asianSessionSettings.arhColor });
    if (indicators.keyLevels)
      items.push({ key: 'keyLevels', label: 'Key Levels (PDH/PDL/Killzones)', color: '#38bdf8' });
    if (indicators.marketStructure)
      items.push({ key: 'marketStructure', label: 'Market Structure (BOS/CHoCH/FVG)', color: '#089981' });
    return items;
  }, [
    indicators,
    indicatorColors,
    asianSessionSettings.arhColor,
    chartSettings.statusShowIndicatorValues,
    chartSettings.statusShowIndicatorInputs,
    chartSettings.precisionMode,
    candles,
  ]);

  const titleLabel =
    chartSettings.symbolLabelFormat === 'name'
      ? instrument.displayName
      : chartSettings.symbolLabelFormat === 'both'
      ? `${instrument.symbol} · ${instrument.displayName}`
      : instrument.symbol;

  const statusBgStyle = chartSettings.statusBgEnabled
    ? {
        backgroundColor: hexToRgba(
          chartSettings.statusBgColor || (theme === 'light' ? '#ffffff' : '#000000'),
          (chartSettings.statusBgOpacity ?? 65) / 100
        ),
      }
    : undefined;

  const handlePaperOrder = (side: 'long' | 'short', customPrice?: number, size = 1) => {
    const price = customPrice ?? displayPrice;
    if (!price) return;
    const cleanSize = Number.isFinite(size) && size > 0 ? size : 1;
    const offset = price * 0.008;
    const res = addPosition({
      id: `pos-${Date.now()}`,
      symbolId: instrument.id,
      side,
      size: cleanSize,
      entryPrice: price,
      tpPrice: side === 'long' ? price + offset : price - offset,
      slPrice: side === 'long' ? price - offset * 0.5 : price + offset * 0.5,
      openedAt: Date.now(),
    });
    if (!res.ok) {
      onNotify?.(res.error ?? 'Insufficient buying power.');
      return;
    }
    if (chartSettings.executionSounds) playTerminalBeep('trade');
    onNotify?.(
      `${side === 'long' ? 'Buy' : 'Sell'} ${cleanSize} ${instrument.symbol} @ ${fmtVal(price)}`
    );
  };

  const scaleBtnsVisibility =
    chartSettings.scaleButtonsMode === 'hidden'
      ? 'hidden'
      : chartSettings.scaleButtonsMode === 'hover'
      ? 'opacity-100 sm:opacity-0 sm:group-hover/ws:opacity-100 transition-opacity'
      : 'opacity-100';

  const watermarkOpacity = Math.max(
    0.02,
    Math.min(0.4, (chartSettings.watermarkOpacity ?? 7) / 100)
  );

  const spreadHalf = displayPrice * 0.00012;
  const sellBoxPrice = displayPrice - spreadHalf;
  const buyBoxPrice = displayPrice + spreadHalf;
  const spreadAmt = Math.max(0, buyBoxPrice - sellBoxPrice);

  const tzInfo = getTimezoneOption(timezoneId);

  return (
    <div
      onMouseDown={onFocusPane}
      className={`group/ws flex-1 min-w-0 min-h-0 flex flex-col bg-[var(--bg-canvas)] relative ${
        !isActivePane ? 'opacity-95' : ''
      }`}
    >
      {/* Main Chart Canvas Area */}
      <div className="flex-1 min-h-0 flex flex-col relative">
        {/* Optional Currency/Unit Badge above active price scale */}
        {chartSettings.showCurrencyLabel && (
          <div
            className={`absolute top-1.5 z-10 pointer-events-none px-1.5 py-0.5 rounded text-[10px] font-mono-num font-semibold bg-[var(--bg-elevated)]/85 border border-[var(--border-subtle)] text-[var(--text-secondary)] backdrop-blur-sm ${
              chartSettings.scalePosition === 'left' ? 'left-2' : 'right-2'
            }`}
          >
            {instrument.quoteAsset}
          </div>
        )}

        {/* Optional Chart Watermark */}
        {chartSettings.showWatermark && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none z-[5]"
            style={{
              opacity: watermarkOpacity,
              color: chartSettings.watermarkColor || 'var(--text-primary)',
            }}
          >
            <div className="text-[34px] sm:text-[52px] font-bold tracking-tight leading-none">
              {chartSettings.watermarkText || instrument.symbol}
            </div>
            <div className="text-[15px] sm:text-[20px] font-mono-num font-semibold mt-1">
              {timeframe.toUpperCase()} · {instrument.exchange}
            </div>
          </div>
        )}

        {/* Status Line Overlay */}
        <div
          style={statusBgStyle}
          className={`absolute top-2 left-2.5 z-10 pointer-events-none max-w-[calc(100%-82px)] sm:max-w-[calc(100%-104px)] ${
            chartSettings.statusBgEnabled
              ? 'px-2.5 py-1.5 rounded-[var(--radius-sm)] backdrop-blur-sm'
              : ''
          }`}
        >
          {(chartSettings.statusShowSymbol || chartSettings.statusShowChange) && (
            <div className="flex items-baseline gap-2 flex-wrap">
              {chartSettings.statusShowSymbol && (
                <>
                  <span className="text-[14px] sm:text-[15px] font-bold text-[var(--text-primary)]">
                    {titleLabel}
                  </span>
                  <span className="text-[12px] font-mono-num text-[var(--text-muted)]">
                    {effectiveTimeframe.toUpperCase()}
                  </span>
                  {provenance && (
                    <span
                      title={
                        provenance.fallbackReason
                          ? `${provenance.providerLabel} — ${provenance.fallbackReason}`
                          : `${provenance.providerLabel} (${provenance.candleCount} bars)`
                      }
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num font-semibold uppercase tracking-wide ${
                        provenance.sourceType === 'live'
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                          : provenance.sourceType === 'simulated'
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-sky-500/15 text-sky-400'
                      }`}
                    >
                      {provenance.sourceType}
                    </span>
                  )}
                  {replayActive && (
                    <span className="text-[11px] font-semibold text-[#f59e0b]">
                      REPLAY
                    </span>
                  )}
                </>
              )}
              {chartSettings.statusShowChange && displayPrice > 0 && (
                <span
                  className={`text-[13px] sm:text-[13.5px] font-mono-num font-semibold ${
                    isUp24 ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                  }`}
                >
                  {formatPrice(displayPrice)} ({isUp24 ? '+' : ''}
                  {displayPct.toFixed(2)}%)
                </span>
              )}
              {chartSettings.showCountdown && countdown && !replayActive && (
                <span className="hidden sm:inline text-[11.5px] font-mono-num text-[var(--text-muted)]">
                  · {countdown}
                </span>
              )}
            </div>
          )}

          {(isSplitPane || isMaximizedPane) && (onChangePaneSymbol || (!syncTimeframe && onChangePaneTimeframe) || onToggleMaximizePane) && (
            <div
              className="pointer-events-auto flex items-center gap-1 mt-1"
              onDoubleClick={(e) => {
                if ((e.target as HTMLElement).closest('select,button')) return;
                onToggleMaximizePane?.();
              }}
            >
              {onChangePaneSymbol && (
                <select
                  aria-label="Pane symbol"
                  value={instrument.id}
                  onChange={(e) => onChangePaneSymbol(e.target.value)}
                  className="h-6 px-1.5 rounded bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  {CORE_INSTRUMENTS.map((ci) => (
                    <option key={ci.id} value={ci.id}>
                      {ci.symbol}
                    </option>
                  ))}
                  {!CORE_INSTRUMENTS.some((ci) => ci.id === instrument.id) && (
                    <option value={instrument.id}>{instrument.symbol}</option>
                  )}
                </select>
              )}
              {!syncTimeframe && onChangePaneTimeframe && (
                <select
                  aria-label="Pane timeframe"
                  value={effectiveTimeframe}
                  onChange={(e) => onChangePaneTimeframe(e.target.value as Timeframe)}
                  className="h-6 px-1.5 rounded bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] text-[11px] font-mono-num text-[var(--text-secondary)] cursor-pointer"
                >
                  {TIMEFRAMES.map((tf) => (
                    <option key={tf.id} value={tf.id}>
                      {tf.label}
                    </option>
                  ))}
                </select>
              )}
              {onToggleMaximizePane && (
                <button
                  type="button"
                  title={isMaximizedPane ? 'Restore split layout (Esc)' : 'Maximize chart pane'}
                  aria-label={isMaximizedPane ? 'Restore split layout' : 'Maximize chart pane'}
                  onClick={onToggleMaximizePane}
                  className={`h-6 px-1.5 rounded border text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    isMaximizedPane
                      ? 'bg-[var(--color-accent-soft)] border-[var(--color-accent)]/50 text-[var(--color-accent)]'
                      : 'bg-[var(--bg-surface)]/90 border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {isMaximizedPane ? (
                    <Minimize2 className="w-3 h-3" />
                  ) : (
                    <Maximize2 className="w-3 h-3" />
                  )}
                </button>
              )}
            </div>
          )}

          {activeBar && (chartSettings.statusShowOhlc || chartSettings.statusShowVolume) && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] sm:text-[12.5px] font-mono-num mt-0.5">
              {chartSettings.statusShowOhlc && (
                <>
                  <span className="text-[var(--text-muted)]">
                    O{' '}
                    <span className={barBull ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'}>
                      {fmtVal(activeBar.open)}
                    </span>
                  </span>
                  <span className="text-[var(--text-muted)]">
                    H{' '}
                    <span className={barBull ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'}>
                      {fmtVal(activeBar.high)}
                    </span>
                  </span>
                  <span className="text-[var(--text-muted)]">
                    L{' '}
                    <span className={barBull ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'}>
                      {fmtVal(activeBar.low)}
                    </span>
                  </span>
                  <span className="text-[var(--text-muted)]">
                    C{' '}
                    <span className={barBull ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'}>
                      {fmtVal(activeBar.close)}
                    </span>
                  </span>
                </>
              )}
              {chartSettings.statusShowBarChange && (
                <span
                  className={`hidden sm:inline ${
                    barBull ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                  }`}
                >
                  {barDelta >= 0 ? '+' : ''}
                  {fmtVal(barDelta)} ({barDelta >= 0 ? '+' : ''}
                  {barDeltaPct.toFixed(2)}%)
                </span>
              )}
              {chartSettings.statusShowVolume && (
                <span className="hidden sm:inline text-[var(--text-muted)]">
                  Vol {formatCompactVolume(activeBar.volume)}
                </span>
              )}
            </div>
          )}

          {/* TradingView-style SELL | spread | BUY widget + Active Positions */}
          {(chartSettings.oneClickTrading || symbolPositions.length > 0) && (
            <div className="pointer-events-auto flex items-center gap-2 mt-1.5 flex-wrap">
              {chartSettings.oneClickTrading && displayPrice > 0 && (
                <div className="inline-flex items-stretch rounded-[var(--radius-sm)] overflow-hidden border border-[var(--border-default)] glass-bar">
                  <button
                    type="button"
                    onClick={() =>
                      handlePaperOrder('short', sellBoxPrice, Math.max(0.0001, Number(oneClickQty) || 1))
                    }
                    title={`One-click Sell (${oneClickQty} units)`}
                    className="px-2.5 py-1 flex flex-col items-start leading-tight hover:bg-[var(--color-bear-soft)] transition-colors cursor-pointer border-r border-[var(--border-subtle)]"
                  >
                    <span className="text-[12px] font-mono-num font-semibold text-[var(--color-bear)]">
                      {fmtVal(sellBoxPrice)}
                    </span>
                    <span className="text-[10px] font-semibold uppercase text-[var(--color-bear)]/80">
                      SELL
                    </span>
                  </button>
                  <div className="px-1.5 flex flex-col items-center justify-center bg-[var(--bg-elevated)]/60">
                    <input
                      type="number"
                      aria-label="One-click order quantity"
                      step="any"
                      min="0.0001"
                      value={oneClickQty}
                      onChange={(e) => setOneClickQty(e.target.value)}
                      title={`Spread: ${spreadAmt < 1 ? spreadAmt.toFixed(2) : spreadAmt.toFixed(1)}`}
                      className="w-12 h-4 text-center bg-transparent text-[11px] font-mono-num font-semibold text-[var(--text-primary)] focus:outline-none"
                    />
                    <span className="text-[9px] font-mono-num text-[var(--text-muted)] leading-none">
                      qty
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handlePaperOrder('long', buyBoxPrice, Math.max(0.0001, Number(oneClickQty) || 1))
                    }
                    title={`One-click Buy (${oneClickQty} units)`}
                    className="px-2.5 py-1 flex flex-col items-end leading-tight hover:bg-[var(--color-bull-soft)] transition-colors cursor-pointer border-l border-[var(--border-subtle)]"
                  >
                    <span className="text-[12px] font-mono-num font-semibold text-[var(--color-accent)]">
                      {fmtVal(buyBoxPrice)}
                    </span>
                    <span className="text-[10px] font-semibold uppercase text-[var(--color-accent)]/85">
                      BUY
                    </span>
                  </button>
                </div>
              )}

              {symbolPositions.slice(0, 2).map((pos) => {
                const diff =
                  pos.side === 'long'
                    ? displayPrice - pos.entryPrice
                    : pos.entryPrice - displayPrice;
                const pct = pos.entryPrice ? (diff / pos.entryPrice) * 100 : 0;
                const label =
                  chartSettings.pnlDisplayMode === 'percent'
                    ? `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`
                    : chartSettings.pnlDisplayMode === 'ticks'
                    ? `${Math.round(diff * 100)} ticks`
                    : `${diff >= 0 ? '+' : ''}${(diff * pos.size).toFixed(2)}`;
                return (
                  <div
                    key={pos.id}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm)] glass-bar border border-[var(--border-subtle)] text-[11.5px] font-mono-num"
                  >
                    <span
                      className={
                        pos.side === 'long'
                          ? 'text-[var(--color-bull)]'
                          : 'text-[var(--color-bear)]'
                      }
                    >
                      {pos.side.toUpperCase()} {label}
                    </span>
                    {chartSettings.showReverseButton && (
                      <button
                        type="button"
                        title="Reverse position"
                        onClick={() => {
                          reversePosition(pos.id, displayPrice);
                          if (chartSettings.executionSounds) playTerminalBeep('trade');
                        }}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      title="Close position"
                      onClick={() => {
                        closePosition(pos.id, displayPrice > 0 ? displayPrice : pos.entryPrice);
                        if (chartSettings.executionSounds) playTerminalBeep('trade');
                      }}
                      className="text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer px-0.5"
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Active Indicator Legend Rows (Collapsible compact summary on mobile so chart stays open) */}
          {chartSettings.statusShowIndicators && indicatorBadges.length > 0 && (
            <div className="mt-1">
              <button
                type="button"
                onClick={() => setMobileIndExpanded((v) => !v)}
                className="sm:hidden pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-[11.5px] text-[var(--text-secondary)] cursor-pointer"
              >
                <span>Indicators ({indicatorBadges.length})</span>
                <span>{mobileIndExpanded ? '▴' : '▾'}</span>
              </button>

              <div
                className={`${
                  mobileIndExpanded ? 'flex' : 'hidden sm:flex'
                } flex-col items-start gap-0.5 text-[12px] mt-1`}
              >
                {indicatorBadges.map((item) => (
                  <div
                    key={item.key}
                    className={`group/ind pointer-events-auto inline-flex items-center gap-1.5 px-1.5 py-0.5 -ml-1.5 rounded-[var(--radius-sm)] hover:bg-[var(--bg-surface)]/85 transition-colors ${
                      indicatorsHidden ? 'opacity-50' : ''
                    }`}
                  >
                    <span className="text-[var(--text-secondary)]">{item.label}</span>
                    {item.value !== undefined && (
                      <span className="font-mono-num font-medium" style={{ color: item.color }}>
                        {item.value}
                      </span>
                    )}
                    <span className="inline-flex sm:hidden sm:group-hover/ind:inline-flex items-center gap-0.5 ml-1">
                      <button
                        type="button"
                        title={indicatorsHidden ? 'Show indicators' : 'Hide indicators'}
                        onClick={toggleIndicatorsHidden}
                        className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {indicatorsHidden ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {onOpenSettings && (
                        <button
                          type="button"
                          title="Indicator settings"
                          onClick={() =>
                            onOpenSettings(item.key === 'asianSession' ? 'asian' : 'indicators')
                          }
                          className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Settings className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        title="Remove indicator"
                        onClick={() => toggleIndicator(item.key)}
                        className="p-0.5 rounded hover:bg-[var(--color-bear-soft)] text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* Compare Overlay Chips */}
          {!isSplitPane && compareSymbols.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5 pointer-events-auto">
              {compareSymbols.map((cmp) => {
                const inst = getInstrumentById(cmp.symbolId);
                return (
                  <div
                    key={cmp.symbolId}
                    className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-[var(--radius-sm)] glass-bar border border-[var(--border-subtle)] text-[11.5px] ${
                      cmp.visible ? '' : 'opacity-50'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: cmp.color }}
                    />
                    <span className="font-semibold text-[var(--text-primary)]">{inst.symbol}</span>
                    <span className="text-[10.5px] text-[var(--text-muted)]">%</span>
                    <button
                      type="button"
                      title={cmp.visible ? 'Hide comparison' : 'Show comparison'}
                      onClick={() => toggleCompareSymbol(cmp.symbolId)}
                      className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {cmp.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      title="Remove comparison"
                      onClick={() => removeCompareSymbol(cmp.symbolId)}
                      className="p-0.5 text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <LightweightChartCanvas
          symbolId={instrument.id}
          symbolLabel={instrument.symbol}
          displayName={instrument.displayName}
          assetClass={instrument.assetClass}
          timeframe={effectiveTimeframe}
          candles={candles}
          timeframeSeconds={tfStep}
          theme={theme}
          timezoneId={timezoneId}
          chartType={chartType}
          showVolume={showVolume}
          chartSettings={chartSettings}
          indicators={indicators}
          indicatorColors={indicatorColors}
          asianSessionSettings={asianSessionSettings}
          scripts={scripts}
          alerts={symbolAlerts}
          positions={symbolPositions}
          customEvents={symbolEvents}
          economicEvents={economicEvents}
          drawingTool={drawingTool}
          stayInDrawingMode={stayInDrawingMode}
          drawings={drawings}
          drawingsLocked={drawingsLocked}
          drawingsHidden={drawingsHidden}
          indicatorsHidden={indicatorsHidden}
          fitSignal={fitSignal}
          zoomRequest={zoomRequest}
          panRequest={panRequest}
          goToTimeRequest={goToTimeRequest}
          rangeRequest={rangeRequest}
          replayTrades={replayTrades}
          syncedCrosshairTime={syncedCrosshairTime}
          onCrosshairTimeChange={onCrosshairTimeChange}
          dataSource={dataSource}
          lowBandwidth={lowBandwidth}
          compareSymbols={isSplitPane ? EMPTY_COMPARE_SYMBOLS : compareSymbols}
          onQuickAlert={onQuickAlert}
          onOpenSymbolSettings={() => onOpenSettings?.('symbol')}
          onOpenOrderTicketAtPrice={onOpenOrderTicket ? (p) => onOpenOrderTicket(p) : undefined}
          onAddDrawing={(d) => addDrawing(instrument.id, d)}
          onUpdateDrawing={(d) => updateDrawing(instrument.id, d)}
          onRemoveDrawing={(id) => removeDrawing(instrument.id, id)}
          onReorderDrawing={(id, act) => reorderDrawing(instrument.id, id, act)}
          onUndoDrawing={() => undoLastDrawing(instrument.id)}
          onRedoDrawing={() => redoLastDrawing(instrument.id)}
          onSetDrawingTool={setDrawingTool}
          onReversePosition={(id) => reversePosition(id, displayPrice)}
          onHoverCandle={(c, prev) =>
            setHovered((cur) => (cur.candle === c && cur.prev === prev ? cur : { candle: c, prev }))
          }
          onChartContextMenu={(info) => setChartCtxMenu(info)}
          onLoadEarlierHistory={onLoadEarlierHistory}
        />
        {/* TradingView-style Bottom-Left Brand Mark (White in Dark, Black in Light) */}
        <div
          aria-hidden="true"
          className={`absolute bottom-[34px] z-[8] pointer-events-none select-none inline-flex items-center gap-1.5 text-[var(--color-brand-teal)] opacity-90 ${
            chartSettings.scalePosition === 'left' ? 'left-[74px]' : 'left-3'
          }`}
        >
          <GebeyaLogo size={18} />
          <span className="font-bold text-[18px] leading-none tracking-[-0.025em]">
            GebeyaView
          </span>
        </div>

        {chartSettings.showCountdown && countdown && !replayActive && candles.length > 0 && (
          <div
            className={`absolute z-10 pointer-events-none px-1.5 py-0.5 rounded text-[10.5px] font-mono-num font-semibold glass-bar border border-[var(--border-subtle)] text-[var(--text-secondary)] ${
              chartSettings.scalePosition === 'left'
                ? 'bottom-[62px] left-[74px]'
                : 'bottom-8 right-16'
            }`}
          >
            {countdown}
          </div>
        )}
        {loading && candles.length === 0 && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[var(--bg-canvas)]/65 backdrop-blur-md text-[12px] text-[var(--text-muted)] pointer-events-none">
            Loading {instrument.symbol}...
          </div>
        )}
        {loading && candles.length > 0 && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 px-2.5 py-1 rounded-full glass-menu text-[11px] text-[var(--text-muted)] pointer-events-none">
            Updating {instrument.symbol}...
          </div>
        )}
      </div>

      {/* TradingView-style Bottom Range Bar + Live Clock & Scale Toggles */}
      <div className="h-9 sm:h-8 px-2 border-t border-[var(--border-subtle)] glass-bar flex items-center justify-between gap-2 shrink-0 select-none text-[12.5px] sm:text-[12px]">
        {/* Left: Quick Time Range Presets */}
        <div className="flex-1 min-w-0 flex items-center gap-0.5 overflow-x-auto no-scrollbar">
          {RANGE_PRESETS.map((rp) => (
            <button
              key={rp.id}
              type="button"
              onClick={() => {
                setActiveRange(rp.id);
                setRangeRequest((prev) => ({ seq: (prev?.seq ?? 0) + 1, rangeId: rp.id }));
              }}
              className={`px-2 py-1 rounded-[var(--radius-sm)] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                activeRange === rp.id
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {rp.label}
            </button>
          ))}
          {onResetView && (
            <button
              type="button"
              title="Reset chart view (Alt+R)"
              onClick={() => {
                setActiveRange(null);
                onResetView();
              }}
              className="ml-1 p-1.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          {onOpenGoToDate && (
            <button
              type="button"
              title="Go to date & time (Alt+G)"
              aria-label="Go to date"
              onClick={onOpenGoToDate}
              className="px-1.5 py-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span className="hidden lg:inline text-[11.5px]">Go to</span>
            </button>
          )}
        </div>

        {/* Right: Clock + Timezone selector + %, log, auto, + */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setTzMenuOpen((v) => !v)}
              title="Change chart timezone"
              className="px-2 py-1 rounded-[var(--radius-sm)] font-mono-num text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer whitespace-nowrap"
            >
              {formatTimeInZone(nowSec, timezoneId).slice(0, 8)} ({tzInfo.shortLabel})
            </button>
            {tzMenuOpen && (
              <div className="absolute right-0 bottom-full mb-1.5 w-56 rounded-[var(--radius-md)] glass-menu py-1.5 z-50">
                {TIMEZONE_OPTIONS.map((tz) => (
                  <button
                    key={tz.id}
                    type="button"
                    onClick={() => {
                      setTimezoneId(tz.id);
                      setTzMenuOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-[12.5px] flex items-center justify-between hover:bg-[var(--bg-hover)] cursor-pointer ${
                      timezoneId === tz.id
                        ? 'text-[var(--color-accent)] font-semibold'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    <span>{tz.label}</span>
                    <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                      {tz.shortLabel}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={`flex items-center gap-0.5 ${scaleBtnsVisibility}`}>
            {chartSettings.showPlusButton && onQuickAlert && displayPrice > 0 && (
              <button
                type="button"
                title="Add Alert at current price (Alt+A)"
                onClick={() => onQuickAlert(displayPrice)}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer transition-colors flex items-center"
              >
                <BellPlus className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              title="Percentage scale (%)"
              onClick={() =>
                updateChartSettings({
                  scaleMode:
                    chartSettings.scaleMode === 'percentage' ? 'normal' : 'percentage',
                })
              }
              className={`px-2 py-1 rounded font-mono-num cursor-pointer transition-colors ${
                chartSettings.scaleMode === 'percentage'
                  ? 'text-[var(--color-accent)] font-semibold bg-[var(--color-accent-soft)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              %
            </button>
            <button
              type="button"
              title="Logarithmic scale (log)"
              onClick={() =>
                updateChartSettings({
                  scaleMode: chartSettings.scaleMode === 'log' ? 'normal' : 'log',
                })
              }
              className={`px-2 py-1 rounded font-mono-num cursor-pointer transition-colors ${
                chartSettings.scaleMode === 'log'
                  ? 'text-[var(--color-accent)] font-semibold bg-[var(--color-accent-soft)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              log
            </button>
            <button
              type="button"
              title="Auto-scale fits data (auto)"
              onClick={() =>
                updateChartSettings({ autoScale: !chartSettings.autoScale })
              }
              className={`px-2 py-1 rounded font-mono-num cursor-pointer transition-colors ${
                chartSettings.autoScale
                  ? 'text-[var(--color-accent)] font-semibold bg-[var(--color-accent-soft)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              auto
            </button>
          </div>
        </div>
      </div>

      {/* Glassy Right-Click Chart Context Menu */}
      {chartCtxMenu && (
        <ChartContextMenu
          x={chartCtxMenu.x}
          y={chartCtxMenu.y}
          symbolId={instrument.id}
          symbolLabel={instrument.symbol}
          price={chartCtxMenu.price}
          copiedText={copiedText}
          onClose={() => setChartCtxMenu(null)}
          onResetView={() => onResetView?.()}
          onCopyPrice={(formatted) => {
            setCopiedText(formatted);
            navigator.clipboard?.writeText(formatted).catch(() => {});
            onNotify?.(`Copied price ${formatted}`);
          }}
          onPasteAtChart={() => {
            if (!copiedText) return;
            addDrawing(instrument.id, {
              id: `text-${Date.now()}`,
              type: 'text',
              p1: { time: chartCtxMenu.time, price: chartCtxMenu.price },
              text: copiedText,
              color: '#eab308',
              createdInterval: timeframe,
            });
          }}
          onAddAlert={(p) => onQuickAlert?.(p)}
          onQuickOrder={(side, px, size) => handlePaperOrder(side, px, size)}
          onOpenOrderTicket={onOpenOrderTicket ? (p) => onOpenOrderTicket(p) : undefined}
          onOpenObjectTree={() => onOpenObjectTree?.()}
          onOpenSettings={() => onOpenSettings?.('symbol')}
        />
      )}
    </div>
  );
};
