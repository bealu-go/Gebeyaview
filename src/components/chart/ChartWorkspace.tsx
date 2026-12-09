import React, { useEffect, useMemo, useState } from 'react';
import { TIMEFRAMES } from '../../data/catalog';
import { useTerminalStore } from '../../store/useTerminalStore';
import { Candle, Instrument, TickerQuote } from '../../types/market';
import {
  computeATR,
  computeEMA,
  computeRSI,
  computeSMA,
  computeVWAP,
  formatCompactVolume,
  formatPrice,
  precisionFor,
} from '../../utils/indicators';
import { LightweightChartCanvas } from './LightweightChartCanvas';

interface ChartWorkspaceProps {
  instrument: Instrument;
  candles: Candle[];
  loading: boolean;
  quote?: TickerQuote;
  fitSignal: number;
  zoomRequest: { seq: number; dir: 'in' | 'out' } | null;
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
    drawingTool,
    setDrawingTool,
    stayInDrawingMode,
    drawingsLocked,
    drawingsHidden,
    drawingsBySymbol,
    addDrawing,
    updateDrawing,
    removeDrawing,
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
  const barPrec = activeBar
    ? chartSettings.precisionMode === 'auto'
      ? precisionFor(activeBar.close)
      : Number(chartSettings.precisionMode)
    : 2;
  const barPrevClose = prevBar?.close ?? activeBar?.open ?? 0;
  const barDelta = activeBar ? activeBar.close - barPrevClose : 0;
  const barDeltaPct = barPrevClose ? (barDelta / barPrevClose) * 100 : 0;
  const barBull = barDelta >= 0;

  // Compute live latest indicator readouts for Status Line
  const indicatorBadges = useMemo(() => {
    const items: { label: string; value?: string; color: string }[] = [];
    const showVal = chartSettings.statusShowIndicatorValues && candles.length > 0;
    const lastOf = (arr: { value: number }[], p = barPrec) =>
      arr.length > 0 ? arr[arr.length - 1].value.toFixed(p) : undefined;

    if (indicators.sma20) {
      items.push({
        label: 'SMA 20',
        value: showVal ? lastOf(computeSMA(candles, 20)) : undefined,
        color: indicatorColors.sma20,
      });
    }
    if (indicators.sma50) {
      items.push({
        label: 'SMA 50',
        value: showVal ? lastOf(computeSMA(candles, 50)) : undefined,
        color: indicatorColors.sma50,
      });
    }
    if (indicators.sma200) {
      items.push({
        label: 'SMA 200',
        value: showVal ? lastOf(computeSMA(candles, 200)) : undefined,
        color: indicatorColors.sma200,
      });
    }
    if (indicators.ema9) {
      items.push({
        label: 'EMA 9',
        value: showVal ? lastOf(computeEMA(candles, 9)) : undefined,
        color: indicatorColors.ema9,
      });
    }
    if (indicators.ema20) {
      items.push({
        label: 'EMA 20',
        value: showVal ? lastOf(computeEMA(candles, 20)) : undefined,
        color: indicatorColors.ema20,
      });
    }
    if (indicators.ema50) {
      items.push({
        label: 'EMA 50',
        value: showVal ? lastOf(computeEMA(candles, 50)) : undefined,
        color: indicatorColors.ema50,
      });
    }
    if (indicators.bollinger) {
      items.push({ label: 'BB (20, 2)', color: indicatorColors.bollinger });
    }
    if (indicators.vwap) {
      items.push({
        label: 'VWAP',
        value: showVal ? lastOf(computeVWAP(candles)) : undefined,
        color: indicatorColors.vwap,
      });
    }
    if (indicators.rsi14) {
      items.push({
        label: 'RSI 14',
        value: showVal ? lastOf(computeRSI(candles, 14), 1) : undefined,
        color: indicatorColors.rsi14,
      });
    }
    if (indicators.macd) {
      items.push({ label: 'MACD', color: indicatorColors.macdLine });
    }
    if (indicators.stochastic) {
      items.push({ label: 'Stoch (14, 3)', color: indicatorColors.stochK });
    }
    if (indicators.atr14) {
      items.push({
        label: 'ATR 14',
        value: showVal ? lastOf(computeATR(candles, 14)) : undefined,
        color: indicatorColors.atr14,
      });
    }
    if (indicators.asianSession) {
      items.push({
        label: 'Asian Session Settings by - Gebeyaview',
        color: asianSessionSettings.arhColor,
      });
    }
    return items;
  }, [
    indicators,
    indicatorColors,
    asianSessionSettings.arhColor,
    chartSettings.statusShowIndicatorValues,
    candles,
    barPrec,
  ]);

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[var(--bg-canvas)] relative">
      {/* Optional Chart Watermark */}
      {chartSettings.showWatermark && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none z-[5] opacity-[0.065]">
          <div className="text-[36px] sm:text-[54px] font-bold tracking-tight text-[var(--text-primary)] leading-none">
            {instrument.symbol}
          </div>
          <div className="text-[16px] sm:text-[22px] font-mono-num font-semibold text-[var(--text-primary)] mt-1">
            {timeframe.toUpperCase()} · {instrument.exchange}
          </div>
        </div>
      )}

      {/* Status Line Overlay inside chart (controlled by Status Line settings) */}
      <div className="absolute top-2 left-2.5 z-10 pointer-events-none max-w-[calc(100%-88px)]">
        {(chartSettings.statusShowSymbol || chartSettings.statusShowChange) && (
          <div className="flex items-baseline gap-2 flex-wrap">
            {chartSettings.statusShowSymbol && (
              <>
                <span className="text-[13px] font-bold text-[var(--text-primary)]">
                  {instrument.symbol}
                </span>
                <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                  {timeframe.toUpperCase()}
                </span>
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
            {chartSettings.showCountdown && countdown && (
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
                    {activeBar.open.toFixed(barPrec)}
                  </span>
                </span>
                <span className="text-[var(--text-muted)]">
                  H{' '}
                  <span className={barBull ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'}>
                    {activeBar.high.toFixed(barPrec)}
                  </span>
                </span>
                <span className="text-[var(--text-muted)]">
                  L{' '}
                  <span className={barBull ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'}>
                    {activeBar.low.toFixed(barPrec)}
                  </span>
                </span>
                <span className="text-[var(--text-muted)]">
                  C{' '}
                  <span className={barBull ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'}>
                    {activeBar.close.toFixed(barPrec)}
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
                {barDeltaPct.toFixed(2)}%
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
      </div>

      {/* TradingView-style bottom-right quick scale controls */}
      <div
        className={`absolute bottom-1 ${
          chartSettings.scalePosition === 'right' ? 'right-16' : 'right-3'
        } z-20 flex items-center gap-1 px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-surface)]/80 backdrop-blur border border-[var(--border-subtle)]/70`}
      >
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
          onUndoDrawing={() => undoLastDrawing(instrument.id)}
          onSetDrawingTool={setDrawingTool}
          onHoverCandle={(c, prev) => setHovered({ candle: c, prev })}
        />
      )}
    </div>
  );
};
