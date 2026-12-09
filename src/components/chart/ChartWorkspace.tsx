import React, { useEffect, useState } from 'react';
import { TIMEFRAMES } from '../../data/catalog';
import { useTerminalStore } from '../../store/useTerminalStore';
import { Candle, Instrument, TickerQuote } from '../../types/market';
import { formatCompactVolume, formatPrice, precisionFor } from '../../utils/indicators';
import { LightweightChartCanvas } from './LightweightChartCanvas';

interface ChartWorkspaceProps {
  instrument: Instrument;
  candles: Candle[];
  loading: boolean;
  quote?: TickerQuote;
  fitSignal: number;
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
}) => {
  const {
    theme,
    timezoneId,
    timeframe,
    chartType,
    showVolume,
    chartSettings,
    indicators,
    drawingTool,
    setDrawingTool,
    drawingsBySymbol,
    addDrawing,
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

  const activeIndNames = [
    indicators.sma20 ? 'SMA 20' : null,
    indicators.ema50 ? 'EMA 50' : null,
    indicators.bollinger ? 'BB (20, 2)' : null,
    indicators.rsi14 ? 'RSI 14' : null,
    indicators.macd ? 'MACD' : null,
  ].filter(Boolean) as string[];

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[var(--bg-canvas)] relative">
      {/* Status Line Overlay inside chart (controlled by Status Line settings) */}
      <div className="absolute top-2 left-2.5 z-10 pointer-events-none max-w-[calc(100%-70px)]">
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

        {chartSettings.statusShowIndicators && activeIndNames.length > 0 && (
          <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
            {activeIndNames.join(' · ')}
          </div>
        )}
      </div>

      {loading && candles.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-[12px] text-[var(--text-muted)]">
          Loading {instrument.symbol}...
        </div>
      ) : (
        <LightweightChartCanvas
          symbolId={instrument.id}
          candles={candles}
          theme={theme}
          timezoneId={timezoneId}
          chartType={chartType}
          showVolume={showVolume}
          chartSettings={chartSettings}
          indicators={indicators}
          drawingTool={drawingTool}
          drawings={drawings}
          fitSignal={fitSignal}
          onAddDrawing={(d) => addDrawing(instrument.id, d)}
          onSetDrawingTool={setDrawingTool}
          onHoverCandle={(c, prev) => setHovered({ candle: c, prev })}
        />
      )}
    </div>
  );
};
