import React, { useEffect, useMemo, useState } from 'react';
import { BellPlus, ArrowLeftRight } from 'lucide-react';
import { TIMEFRAMES } from '../../data/catalog';
import { useTerminalStore } from '../../store/useTerminalStore';
import { Candle, Instrument, TickerQuote } from '../../types/market';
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
import { LightweightChartCanvas } from './LightweightChartCanvas';

interface ChartWorkspaceProps {
  instrument: Instrument;
  candles: Candle[];
  loading: boolean;
  quote?: TickerQuote;
  fitSignal: number;
  zoomRequest: { seq: number; dir: 'in' | 'out' } | null;
  isActivePane?: boolean;
  onFocusPane?: () => void;
  onQuickAlert?: (price: number) => void;
  replayActive?: boolean;
}

function formatCountdown(timeframeSeconds: number): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const rem = timeframeSeconds - (nowSec % timeframeSeconds);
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
  fitSignal,
  zoomRequest,
  isActivePane = true,
  onFocusPane,
  onQuickAlert,
  replayActive = false,
}) => {
  const {
    theme,
    timezoneId,
    timeframe,
    chartType,
    showVolume,
    chartSettings,
    updateChartSettings,
    indicators,
    indicatorColors,
    asianSessionSettings,
    scripts,
    alerts,
    positions,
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
  } = useTerminalStore();

  const [hovered, setHovered] = useState<{
    candle: Candle | null;
    prev: Candle | null;
  }>({ candle: null, prev: null });
  const [countdown, setCountdown] = useState('');

  const tfStep = TIMEFRAMES.find((t) => t.id === timeframe)?.seconds ?? 900;

  useEffect(() => {
    if (!chartSettings.showCountdown) return;
    const update = () => setCountdown(formatCountdown(tfStep));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [tfStep, chartSettings.showCountdown]);

  const latestCandle = candles.length > 0 ? candles[candles.length - 1] : null;
  const prevLatest = candles.length > 1 ? candles[candles.length - 2] : null;
  const activeBar = hovered.candle ?? latestCandle;
  const prevBar = hovered.candle ? hovered.prev : prevLatest;

  const displayPrice = quote?.price ?? latestCandle?.close ?? 0;
  const displayPct = quote?.changePct24h ?? 0;
  const isUp24 = displayPct >= 0;

  const drawings = drawingsBySymbol[instrument.id] ?? [];
  const symbolAlerts = useMemo(
    () => alerts.filter((a) => a.symbolId === instrument.id),
    [alerts, instrument.id]
  );
  const symbolPositions = useMemo(
    () => positions.filter((p) => p.symbolId === instrument.id),
    [positions, instrument.id]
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
    const items: { label: string; value?: string; color: string }[] = [];
    const showVal = chartSettings.statusShowIndicatorValues && candles.length > 0;
    const showInp = chartSettings.statusShowIndicatorInputs;
    const lastOf = (arr: { value: number }[], fixed?: number) => {
      if (arr.length === 0) return undefined;
      const v = arr[arr.length - 1].value;
      return fixed !== undefined ? v.toFixed(fixed) : formatWithPrecision(v, chartSettings.precisionMode);
    };

    if (indicators.sma20)
      items.push({ label: showInp ? 'SMA 20' : 'SMA', value: showVal ? lastOf(computeSMA(candles, 20)) : undefined, color: indicatorColors.sma20 });
    if (indicators.sma50)
      items.push({ label: showInp ? 'SMA 50' : 'SMA', value: showVal ? lastOf(computeSMA(candles, 50)) : undefined, color: indicatorColors.sma50 });
    if (indicators.sma200)
      items.push({ label: showInp ? 'SMA 200' : 'SMA', value: showVal ? lastOf(computeSMA(candles, 200)) : undefined, color: indicatorColors.sma200 });
    if (indicators.ema9)
      items.push({ label: showInp ? 'EMA 9' : 'EMA', value: showVal ? lastOf(computeEMA(candles, 9)) : undefined, color: indicatorColors.ema9 });
    if (indicators.ema20)
      items.push({ label: showInp ? 'EMA 20' : 'EMA', value: showVal ? lastOf(computeEMA(candles, 20)) : undefined, color: indicatorColors.ema20 });
    if (indicators.ema50)
      items.push({ label: showInp ? 'EMA 50' : 'EMA', value: showVal ? lastOf(computeEMA(candles, 50)) : undefined, color: indicatorColors.ema50 });
    if (indicators.wma20)
      items.push({ label: showInp ? 'WMA 20' : 'WMA', value: showVal ? lastOf(computeWMA(candles, 20)) : undefined, color: indicatorColors.wma20 });
    if (indicators.hma20)
      items.push({ label: showInp ? 'HMA 20' : 'HMA', value: showVal ? lastOf(computeHMA(candles, 20)) : undefined, color: indicatorColors.hma20 });
    if (indicators.bollinger)
      items.push({ label: showInp ? 'BB (20, 2)' : 'BB', color: indicatorColors.bollinger });
    if (indicators.keltner)
      items.push({ label: showInp ? 'KC (20, 1.5)' : 'KC', color: indicatorColors.keltner });
    if (indicators.donchian)
      items.push({ label: showInp ? 'DC (20)' : 'DC', color: indicatorColors.donchian });
    if (indicators.vwap)
      items.push({ label: 'VWAP', value: showVal ? lastOf(computeVWAP(candles)) : undefined, color: indicatorColors.vwap });
    if (indicators.psar)
      items.push({ label: 'SAR', color: indicatorColors.psar });
    if (indicators.supertrend)
      items.push({ label: showInp ? 'Supertrend (10, 3)' : 'Supertrend', value: showVal ? lastOf(computeSupertrend(candles)) : undefined, color: indicatorColors.supertrend });
    if (indicators.pivots)
      items.push({ label: 'Pivots', color: indicatorColors.pivots });
    if (indicators.rsi14)
      items.push({ label: showInp ? 'RSI 14' : 'RSI', value: showVal ? lastOf(computeRSI(candles, 14), 1) : undefined, color: indicatorColors.rsi14 });
    if (indicators.macd)
      items.push({ label: showInp ? 'MACD (12, 26, 9)' : 'MACD', color: indicatorColors.macdLine });
    if (indicators.stochastic)
      items.push({ label: showInp ? 'Stoch (14, 3)' : 'Stoch', color: indicatorColors.stochK });
    if (indicators.cci20)
      items.push({ label: showInp ? 'CCI 20' : 'CCI', value: showVal ? lastOf(computeCCI(candles, 20), 1) : undefined, color: indicatorColors.cci20 });
    if (indicators.williamsR)
      items.push({ label: showInp ? '%R 14' : '%R', value: showVal ? lastOf(computeWilliamsR(candles, 14), 1) : undefined, color: indicatorColors.williamsR });
    if (indicators.atr14)
      items.push({ label: showInp ? 'ATR 14' : 'ATR', value: showVal ? lastOf(computeATR(candles, 14)) : undefined, color: indicatorColors.atr14 });
    if (indicators.obv)
      items.push({ label: 'OBV', value: showVal ? lastOf(computeOBV(candles), 0) : undefined, color: indicatorColors.obv });
    if (indicators.ao)
      items.push({ label: 'AO', value: showVal ? lastOf(computeAwesomeOscillator(candles), 2) : undefined, color: indicatorColors.ao });
    if (indicators.asianSession)
      items.push({ label: 'Asian Session Settings by - Gebeyaview', color: asianSessionSettings.arhColor });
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
          chartSettings.statusBgColor || '#0b0e14',
          (chartSettings.statusBgOpacity ?? 65) / 100
        ),
      }
    : undefined;

  const handlePaperOrder = (side: 'long' | 'short') => {
    const price = displayPrice;
    if (!price) return;
    const offset = price * 0.008;
    addPosition({
      id: `pos-${Date.now()}`,
      symbolId: instrument.id,
      side,
      size: 1,
      entryPrice: price,
      tpPrice: side === 'long' ? price + offset : price - offset,
      slPrice: side === 'long' ? price - offset * 0.5 : price + offset * 0.5,
      openedAt: Date.now(),
    });
    if (chartSettings.executionSounds) playTerminalBeep('trade');
  };

  const scaleBtnsVisibility =
    chartSettings.scaleButtonsMode === 'hidden'
      ? 'hidden'
      : chartSettings.scaleButtonsMode === 'hover'
      ? 'opacity-0 group-hover/ws:opacity-100 transition-opacity'
      : 'opacity-100';

  const watermarkOpacity = Math.max(0.02, Math.min(0.4, (chartSettings.watermarkOpacity ?? 7) / 100));

  return (
    <div
      onMouseDown={onFocusPane}
      className={`group/ws flex-1 min-w-0 min-h-0 flex flex-col bg-[var(--bg-canvas)] relative ${
        !isActivePane ? 'opacity-95' : ''
      }`}
    >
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
        className={`absolute top-2 left-2.5 z-10 pointer-events-none max-w-[calc(100%-92px)] ${
          chartSettings.statusBgEnabled ? 'px-2 py-1 rounded-[var(--radius-sm)] backdrop-blur-sm' : ''
        }`}
      >
        {(chartSettings.statusShowSymbol || chartSettings.statusShowChange) && (
          <div className="flex items-baseline gap-2 flex-wrap">
            {chartSettings.statusShowSymbol && (
              <>
                <span className="text-[13px] font-bold text-[var(--text-primary)]">
                  {titleLabel}
                </span>
                <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                  {timeframe.toUpperCase()}
                </span>
                {replayActive && (
                  <span className="text-[10px] font-semibold text-[#f59e0b]">
                    REPLAY
                  </span>
                )}
              </>
            )}
            {chartSettings.statusShowChange && displayPrice > 0 && (
              <span
                className={`text-[12px] font-mono-num font-semibold ${
                  isUp24 ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                }`}
              >
                {formatPrice(displayPrice)} ({isUp24 ? '+' : ''}
                {displayPct.toFixed(2)}%)
              </span>
            )}
            {chartSettings.showCountdown && countdown && !replayActive && (
              <span className="text-[10px] font-mono-num text-[var(--text-muted)]">
                · {countdown}
              </span>
            )}
          </div>
        )}

        {activeBar && (chartSettings.statusShowOhlc || chartSettings.statusShowVolume) && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono-num mt-0.5">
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
              <span className="text-[var(--text-muted)]">
                Vol {formatCompactVolume(activeBar.volume)}
              </span>
            )}
          </div>
        )}

        {chartSettings.statusShowIndicators && indicatorBadges.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] mt-0.5">
            {indicatorBadges.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1">
                <span className="text-[var(--text-muted)]">{item.label}</span>
                {item.value !== undefined && (
                  <span className="font-mono-num font-medium" style={{ color: item.color }}>
                    {item.value}
                  </span>
                )}
              </span>
            ))}
          </div>
        )}

        {/* Compact One-Click Paper Trading & Position Pill */}
        {(chartSettings.oneClickTrading || symbolPositions.length > 0) && (
          <div className="pointer-events-auto flex items-center gap-1.5 mt-1.5 flex-wrap">
            {chartSettings.oneClickTrading && displayPrice > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => handlePaperOrder('short')}
                  className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--color-bear)]/90 hover:bg-[var(--color-bear)] text-white text-[10px] font-semibold font-mono-num cursor-pointer"
                >
                  SELL {fmtVal(displayPrice)}
                </button>
                <button
                  type="button"
                  onClick={() => handlePaperOrder('long')}
                  className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--color-bull)]/90 hover:bg-[var(--color-bull)] text-white text-[10px] font-semibold font-mono-num cursor-pointer"
                >
                  BUY {fmtVal(displayPrice)}
                </button>
              </>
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
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] text-[10px] font-mono-num"
                >
                  <span className={pos.side === 'long' ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'}>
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
                      <ArrowLeftRight className="w-2.5 h-2.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Close position"
                    onClick={() => closePosition(pos.id)}
                    className="text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer px-0.5"
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom-right quick scale & + alert controls */}
      <div
        className={`absolute bottom-1 ${
          chartSettings.scalePosition === 'right' ? 'right-16' : 'right-3'
        } z-20 flex items-center gap-1 px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-surface)]/80 backdrop-blur border border-[var(--border-subtle)]/70 ${scaleBtnsVisibility}`}
      >
        {chartSettings.showPlusButton && onQuickAlert && displayPrice > 0 && (
          <button
            type="button"
            title="Quick Add Alert at current price"
            onClick={() => onQuickAlert(displayPrice)}
            className="px-1 py-0.5 text-[10px] text-[var(--text-muted)] hover:text-[var(--color-accent)] cursor-pointer transition-colors flex items-center"
          >
            <BellPlus className="w-3 h-3" />
          </button>
        )}
        <button
          type="button"
          title="Percentage scale (%)"
          onClick={() =>
            updateChartSettings({
              scaleMode: chartSettings.scaleMode === 'percentage' ? 'normal' : 'percentage',
            })
          }
          className={`px-1 py-0.5 text-[10px] font-mono-num rounded cursor-pointer transition-colors ${
            chartSettings.scaleMode === 'percentage'
              ? 'text-[var(--color-accent)] font-semibold bg-[var(--color-accent-soft)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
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
          className={`px-1 py-0.5 text-[10px] font-mono-num rounded cursor-pointer transition-colors ${
            chartSettings.scaleMode === 'log'
              ? 'text-[var(--color-accent)] font-semibold bg-[var(--color-accent-soft)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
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
          className={`px-1 py-0.5 text-[10px] font-mono-num rounded cursor-pointer transition-colors ${
            chartSettings.autoScale
              ? 'text-[var(--color-accent)] font-semibold bg-[var(--color-accent-soft)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          auto
        </button>
      </div>

      {loading && candles.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-[12px] text-[var(--text-muted)]">
          Loading {instrument.symbol}...
        </div>
      ) : (
        <LightweightChartCanvas
          symbolId={instrument.id}
          timeframe={timeframe}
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
          drawingTool={drawingTool}
          stayInDrawingMode={stayInDrawingMode}
          drawings={drawings}
          drawingsLocked={drawingsLocked}
          drawingsHidden={drawingsHidden}
          fitSignal={fitSignal}
          zoomRequest={zoomRequest}
          onAddDrawing={(d) => addDrawing(instrument.id, d)}
          onUpdateDrawing={(d) => updateDrawing(instrument.id, d)}
          onRemoveDrawing={(id) => removeDrawing(instrument.id, id)}
          onReorderDrawing={(id, act) => reorderDrawing(instrument.id, id, act)}
          onUndoDrawing={() => undoLastDrawing(instrument.id)}
          onSetDrawingTool={setDrawingTool}
          onReversePosition={(id) => reversePosition(id, displayPrice)}
          onHoverCandle={(c, prev) => setHovered({ candle: c, prev })}
        />
      )}
    </div>
  );
};
