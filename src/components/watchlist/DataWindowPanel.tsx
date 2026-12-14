import React, { useMemo } from 'react';
import { useTerminalStore } from '../../store/useTerminalStore';
import { Candle } from '../../types/market';
import { formatWithPrecision } from '../../utils/chartTransforms';
import {
  computeATR,
  computeAwesomeOscillator,
  computeBollinger,
  computeCCI,
  computeEMA,
  computeHMA,
  computeMACD,
  computeOBV,
  computeRSI,
  computeSMA,
  computeStochastic,
  computeVWAP,
  computeWMA,
  computeWilliamsR,
  formatCompactVolume,
} from '../../utils/indicators';
import { formatTimeInZone } from '../../utils/timezone';

interface DataWindowPanelProps {
  symbolLabel: string;
  candles: Candle[];
  hoveredTime: number | null;
}

export const DataWindowPanel: React.FC<DataWindowPanelProps> = ({
  symbolLabel,
  candles,
  hoveredTime,
}) => {
  const { indicators, indicatorColors, chartSettings, timezoneId } = useTerminalStore();

  const barIndex = useMemo(() => {
    if (candles.length === 0) return -1;
    if (hoveredTime === null) return candles.length - 1;
    const idx = candles.findIndex((c) => c.time === hoveredTime);
    return idx >= 0 ? idx : candles.length - 1;
  }, [candles, hoveredTime]);

  const bar = barIndex >= 0 ? candles[barIndex] : null;
  const prev = barIndex > 0 ? candles[barIndex - 1] : null;

  const indicatorRows = useMemo(() => {
    if (!bar) return [];
    const t = bar.time;
    const prec = chartSettings.precisionMode;
    const rows: { label: string; value: string; color: string }[] = [];

    const valAt = (pts: { time: number; value: number }[], fixed?: number) => {
      const hit = pts.find((p) => p.time === t);
      if (!hit) return '—';
      return fixed !== undefined ? hit.value.toFixed(fixed) : formatWithPrecision(hit.value, prec);
    };

    if (indicators.sma20) rows.push({ label: 'SMA (20)', value: valAt(computeSMA(candles, 20)), color: indicatorColors.sma20 });
    if (indicators.sma50) rows.push({ label: 'SMA (50)', value: valAt(computeSMA(candles, 50)), color: indicatorColors.sma50 });
    if (indicators.sma200) rows.push({ label: 'SMA (200)', value: valAt(computeSMA(candles, 200)), color: indicatorColors.sma200 });
    if (indicators.ema9) rows.push({ label: 'EMA (9)', value: valAt(computeEMA(candles, 9)), color: indicatorColors.ema9 });
    if (indicators.ema20) rows.push({ label: 'EMA (20)', value: valAt(computeEMA(candles, 20)), color: indicatorColors.ema20 });
    if (indicators.ema50) rows.push({ label: 'EMA (50)', value: valAt(computeEMA(candles, 50)), color: indicatorColors.ema50 });
    if (indicators.wma20) rows.push({ label: 'WMA (20)', value: valAt(computeWMA(candles, 20)), color: indicatorColors.wma20 });
    if (indicators.hma20) rows.push({ label: 'HMA (20)', value: valAt(computeHMA(candles, 20)), color: indicatorColors.hma20 });
    if (indicators.vwap) rows.push({ label: 'VWAP', value: valAt(computeVWAP(candles)), color: indicatorColors.vwap });
    if (indicators.bollinger) {
      const bb = computeBollinger(candles, 20, 2);
      rows.push({ label: 'BB Upper', value: valAt(bb.upper), color: indicatorColors.bollinger });
      rows.push({ label: 'BB Lower', value: valAt(bb.lower), color: indicatorColors.bollinger });
    }
    if (indicators.rsi14) rows.push({ label: 'RSI (14)', value: valAt(computeRSI(candles, 14), 2), color: indicatorColors.rsi14 });
    if (indicators.macd) {
      const macd = computeMACD(candles, 12, 26, 9);
      const m = macd.find((p) => p.time === t);
      rows.push({ label: 'MACD', value: m ? m.macd.toFixed(3) : '—', color: indicatorColors.macdLine });
      rows.push({ label: 'MACD Signal', value: m ? m.signal.toFixed(3) : '—', color: indicatorColors.macdSignal });
    }
    if (indicators.stochastic) {
      const st = computeStochastic(candles, 14, 3);
      const s = st.find((p) => p.time === t);
      rows.push({ label: 'Stoch %K / %D', value: s ? `${s.k.toFixed(1)} / ${s.d.toFixed(1)}` : '—', color: indicatorColors.stochK });
    }
    if (indicators.cci20) rows.push({ label: 'CCI (20)', value: valAt(computeCCI(candles, 20), 1), color: indicatorColors.cci20 });
    if (indicators.williamsR) rows.push({ label: 'Williams %R', value: valAt(computeWilliamsR(candles, 14), 1), color: indicatorColors.williamsR });
    if (indicators.atr14) rows.push({ label: 'ATR (14)', value: valAt(computeATR(candles, 14)), color: indicatorColors.atr14 });
    if (indicators.obv) rows.push({ label: 'OBV', value: valAt(computeOBV(candles), 0), color: indicatorColors.obv });
    if (indicators.ao) rows.push({ label: 'Awesome Osc', value: valAt(computeAwesomeOscillator(candles), 2), color: indicatorColors.ao });

    return rows;
  }, [bar, candles, indicators, indicatorColors, chartSettings.precisionMode]);

  if (!bar) {
    return (
      <div className="flex-1 flex items-center justify-center p-4 text-[12px] text-[var(--text-muted)]">
        Hover any bar on the chart to inspect exact OHLCV and indicator values.
      </div>
    );
  }

  const prec = chartSettings.precisionMode;
  const baseClose = prev?.close ?? bar.open;
  const chg = bar.close - baseClose;
  const chgPct = baseClose ? (chg / baseClose) * 100 : 0;
  const range = bar.high - bar.low;
  const bull = bar.close >= bar.open;

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-3 text-[12px]">
      <div className="pb-2 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <span className="font-semibold text-[var(--text-primary)]">{symbolLabel}</span>
        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
          {formatTimeInZone(bar.time, timezoneId)}
        </span>
      </div>

      <div className="space-y-1.5 font-mono-num">
        {(
          [
            ['Open', formatWithPrecision(bar.open, prec)],
            ['High', formatWithPrecision(bar.high, prec)],
            ['Low', formatWithPrecision(bar.low, prec)],
            ['Close', formatWithPrecision(bar.close, prec)],
            [
              'Change',
              `${chg >= 0 ? '+' : ''}${formatWithPrecision(chg, prec)} (${
                chgPct >= 0 ? '+' : ''
              }${chgPct.toFixed(2)}%)`,
            ],
            ['Bar Range', formatWithPrecision(range, prec)],
            ['Volume', formatCompactVolume(bar.volume)],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-2 py-0.5">
            <span className="font-sans text-[var(--text-muted)]">{k}</span>
            <span
              className={
                k === 'Change'
                  ? chg >= 0
                    ? 'text-[var(--color-bull)] font-semibold'
                    : 'text-[var(--color-bear)] font-semibold'
                  : k === 'Close'
                  ? bull
                    ? 'text-[var(--color-bull)] font-semibold'
                    : 'text-[var(--color-bear)] font-semibold'
                  : 'text-[var(--text-primary)]'
              }
            >
              {v}
            </span>
          </div>
        ))}
      </div>

      {indicatorRows.length > 0 && (
        <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Active Indicators
          </div>
          <div className="space-y-1 font-mono-num">
            {indicatorRows.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-2 py-0.5">
                <span className="font-sans text-[var(--text-secondary)] truncate">{row.label}</span>
                <span style={{ color: row.color }} className="font-medium shrink-0">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
