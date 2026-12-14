import React, { useEffect, useState } from 'react';
import { Calculator, ShieldAlert, TrendingDown, TrendingUp, X } from 'lucide-react';
import { useTerminalStore } from '../../store/useTerminalStore';
import { Instrument } from '../../types/market';
import { playTerminalBeep } from '../../utils/chartTransforms';
import { precisionFor } from '../../utils/indicators';
import { Button } from '../ui/Button';

interface OrderTicketModalProps {
  instrument: Instrument;
  lastPrice: number;
  initialPrice?: number;
  initialSide?: 'long' | 'short';
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

export const OrderTicketModal: React.FC<OrderTicketModalProps> = ({
  instrument,
  lastPrice,
  initialPrice,
  initialSide = 'long',
  onClose,
  onNotify,
}) => {
  const {
    paperBalance,
    chartSettings,
    addPosition,
    placePendingOrder,
  } = useTerminalStore();

  const refPrice = initialPrice ?? lastPrice;
  const prec = precisionFor(refPrice || 100);
  const step = Math.pow(10, -prec);

  const [side, setSide] = useState<'long' | 'short'>(initialSide);
  const [orderType, setOrderType] = useState<'market' | 'limit' | 'stop' | 'stop_limit'>(
    initialPrice && Math.abs(initialPrice - lastPrice) > step * 2 ? 'limit' : 'market'
  );
  const [entryInput, setEntryInput] = useState(() => refPrice.toFixed(prec));
  const [stopTriggerInput, setStopTriggerInput] = useState(() => refPrice.toFixed(prec));

  const defaultOffset = refPrice * 0.01;
  const [slInput, setSlInput] = useState(() =>
    (initialSide === 'long' ? refPrice - defaultOffset * 0.5 : refPrice + defaultOffset * 0.5).toFixed(prec)
  );
  const [tpInput, setTpInput] = useState(() =>
    (initialSide === 'long' ? refPrice + defaultOffset : refPrice - defaultOffset).toFixed(prec)
  );

  const [sizingMode, setSizingMode] = useState<'units' | 'riskPct' | 'riskUsd'>('riskPct');
  const [unitsInput, setUnitsInput] = useState('1');
  const [riskPctInput, setRiskPctInput] = useState(String(chartSettings.defaultRiskPct ?? 1));
  const [riskUsdInput, setRiskUsdInput] = useState(() =>
    ((paperBalance * (chartSettings.defaultRiskPct ?? 1)) / 100).toFixed(2)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const effectiveEntry =
    orderType === 'market' ? lastPrice : Number(entryInput) || lastPrice;
  const parsedSl = slInput.trim() ? Number(slInput) : undefined;
  const parsedTp = tpInput.trim() ? Number(tpInput) : undefined;
  const stopDist =
    parsedSl !== undefined && Number.isFinite(parsedSl)
      ? Math.abs(effectiveEntry - parsedSl)
      : 0;

  let computedSize = Math.max(0.0001, Number(unitsInput) || 1);
  if (sizingMode === 'riskPct') {
    const pct = Math.max(0.05, Number(riskPctInput) || 1);
    const usdRisk = (paperBalance * pct) / 100;
    computedSize = stopDist > 0 ? Math.max(0.0001, Number((usdRisk / stopDist).toFixed(4))) : 1;
  } else if (sizingMode === 'riskUsd') {
    const usdRisk = Math.max(1, Number(riskUsdInput) || 50);
    computedSize = stopDist > 0 ? Math.max(0.0001, Number((usdRisk / stopDist).toFixed(4))) : 1;
  }

  const notional = computedSize * effectiveEntry;
  const riskDollar = stopDist > 0 ? stopDist * computedSize : 0;
  const rewardDist =
    parsedTp !== undefined && Number.isFinite(parsedTp)
      ? Math.abs(parsedTp - effectiveEntry)
      : 0;
  const rrRatio = stopDist > 0 && rewardDist > 0 ? rewardDist / stopDist : 0;

  const handleSideSwitch = (nextSide: 'long' | 'short') => {
    setSide(nextSide);
    const base = effectiveEntry || lastPrice;
    const off = base * 0.01;
    setTpInput((nextSide === 'long' ? base + off : base - off).toFixed(prec));
    setSlInput((nextSide === 'long' ? base - off * 0.5 : base + off * 0.5).toFixed(prec));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!Number.isFinite(effectiveEntry) || effectiveEntry <= 0) return;

    if (orderType === 'market') {
      const res = addPosition({
        id: `pos-${Date.now()}`,
        symbolId: instrument.id,
        side,
        size: computedSize,
        entryPrice: lastPrice,
        tpPrice: parsedTp,
        slPrice: parsedSl,
        openedAt: Date.now(),
      });
      if (!res.ok) {
        const msg = res.error ?? 'Insufficient buying power.';
        setErrorMsg(msg);
        onNotify?.(msg);
        return;
      }
      if (chartSettings.executionSounds) playTerminalBeep('trade');
      onNotify?.(
        `Filled ${side === 'long' ? 'BUY' : 'SELL'} ${computedSize} ${instrument.symbol} @ ${lastPrice.toFixed(prec)}`
      );
    } else {
      const limitPrice = effectiveEntry;
      const stopPrice =
        orderType === 'stop'
          ? effectiveEntry
          : orderType === 'stop_limit'
          ? Number(stopTriggerInput) || effectiveEntry
          : undefined;
      const res = placePendingOrder({
        id: `ord-${Date.now()}`,
        symbolId: instrument.id,
        side,
        orderType,
        size: computedSize,
        limitPrice,
        stopPrice,
        tpPrice: parsedTp,
        slPrice: parsedSl,
        createdAt: Date.now(),
        status: 'working',
      });
      if (!res.ok) {
        const msg = res.error ?? 'Insufficient buying power.';
        setErrorMsg(msg);
        onNotify?.(msg);
        return;
      }
      onNotify?.(
        `Placed ${side === 'long' ? 'BUY' : 'SELL'} ${orderType.toUpperCase()} ${computedSize} ${instrument.symbol} @ ${effectiveEntry.toFixed(prec)}`
      );
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Order ticket"
      className="fixed inset-0 z-[95] glass-backdrop flex items-center justify-center p-3"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[440px] rounded-[var(--radius-lg)] glass-modal overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div>
            <div className="text-[14px] font-semibold text-[var(--text-primary)]">
              Order Ticket · {instrument.symbol}
            </div>
            <div className="text-[11px] font-mono-num text-[var(--text-muted)]">
              Mark {lastPrice.toFixed(prec)} · Equity ${paperBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
          <Button size="xs" type="button" onClick={onClose} aria-label="Close order ticket">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-4 space-y-3.5 text-[12.5px]">
          {/* Buy / Sell Segmented Control */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => handleSideSwitch('long')}
              className={`h-8 rounded-[var(--radius-sm)] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                side === 'long'
                  ? 'bg-[var(--color-bull)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Buy / Long</span>
            </button>
            <button
              type="button"
              onClick={() => handleSideSwitch('short')}
              className={`h-8 rounded-[var(--radius-sm)] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                side === 'short'
                  ? 'bg-[var(--color-bear)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <TrendingDown className="w-3.5 h-3.5" />
              <span>Sell / Short</span>
            </button>
          </div>

          {/* Order Type */}
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: 'market', label: 'Market' },
                { id: 'limit', label: 'Limit' },
                { id: 'stop', label: 'Stop' },
                { id: 'stop_limit', label: 'Stop Limit' },
              ] as const
            ).map((ot) => (
              <button
                key={ot.id}
                type="button"
                onClick={() => setOrderType(ot.id)}
                className={`h-7 rounded-[var(--radius-sm)] text-[11.5px] font-medium cursor-pointer border transition-colors ${
                  orderType === ot.id
                    ? 'bg-[var(--color-accent-soft)] border-[var(--color-accent)]/50 text-[var(--color-accent)]'
                    : 'bg-[var(--bg-input)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {ot.label}
              </button>
            ))}
          </div>

          {/* Entry / Trigger Prices */}
          {orderType !== 'market' && (
            <div className={`grid gap-2.5 ${orderType === 'stop_limit' ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {orderType === 'stop_limit' && (
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Stop Trigger</span>
                  <input
                    type="number"
                    step="any"
                    value={stopTriggerInput}
                    onChange={(e) => setStopTriggerInput(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12.5px]"
                  />
                </label>
              )}
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--text-muted)]">
                  {orderType === 'stop' ? 'Stop Price' : 'Limit Price'}
                </span>
                <input
                  type="number"
                  step="any"
                  value={entryInput}
                  onChange={(e) => setEntryInput(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12.5px]"
                />
              </label>
            </div>
          )}

          {/* SL & TP Brackets */}
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--color-bear)] font-medium">Stop Loss</span>
              <input
                type="number"
                step="any"
                value={slInput}
                onChange={(e) => setSlInput(e.target.value)}
                placeholder="Required for Risk-%"
                className="w-full h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12.5px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--color-bull)] font-medium">Take Profit</span>
              <input
                type="number"
                step="any"
                value={tpInput}
                onChange={(e) => setTpInput(e.target.value)}
                placeholder="Optional target"
                className="w-full h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12.5px]"
              />
            </label>
          </div>

          {/* Position Size / Risk-% Calculator */}
          <div className="p-3 rounded-[var(--radius-md)] bg-[var(--bg-elevated)]/65 border border-[var(--border-subtle)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text-primary)]">
                <Calculator className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                <span>Position Sizing</span>
              </span>
              <div className="flex items-center gap-1 text-[11px]">
                {(
                  [
                    { id: 'riskPct', label: 'Risk %' },
                    { id: 'riskUsd', label: 'Risk $' },
                    { id: 'units', label: 'Units' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSizingMode(m.id)}
                    className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                      sizingMode === m.id
                        ? 'bg-[var(--color-accent)] text-white font-medium'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {sizingMode === 'riskPct' && (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.1"
                  min="0.05"
                  value={riskPctInput}
                  onChange={(e) => setRiskPctInput(e.target.value)}
                  className="flex-1 h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12.5px]"
                />
                {[0.5, 1, 2].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setRiskPctInput(String(pct))}
                    className="h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num text-[11px] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            )}

            {sizingMode === 'riskUsd' && (
              <input
                type="number"
                step="any"
                min="1"
                value={riskUsdInput}
                onChange={(e) => setRiskUsdInput(e.target.value)}
                className="w-full h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12.5px]"
              />
            )}

            {sizingMode === 'units' && (
              <input
                type="number"
                step="any"
                min="0.0001"
                value={unitsInput}
                onChange={(e) => setUnitsInput(e.target.value)}
                className="w-full h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12.5px]"
              />
            )}

            {sizingMode !== 'units' && stopDist <= 0 && (
              <div className="flex items-center gap-1.5 text-[11px] text-[#f59e0b]">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>Set a Stop Loss distance to auto-calculate exact position size.</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[var(--border-subtle)] text-[11px]">
              <div>
                <div className="text-[var(--text-muted)]">Calc Units</div>
                <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {computedSize}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Risk ($)</div>
                <div className="font-mono-num font-semibold text-[var(--color-bear)]">
                  ${riskDollar.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">R : R Ratio</div>
                <div className="font-mono-num font-semibold text-[var(--color-bull)]">
                  {rrRatio > 0 ? `1 : ${rrRatio.toFixed(2)}` : '—'}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono-num text-[var(--text-muted)]">
            <span>Est. Notional</span>
            <span className="text-[var(--text-primary)]">
              ${notional.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          {errorMsg && (
            <div className="px-2.5 py-2 rounded-[var(--radius-sm)] bg-[var(--color-bear-soft)] border border-[var(--color-bear)]/40 text-[11.5px] text-[var(--color-bear)] font-medium">
              {errorMsg}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 flex items-center justify-end gap-2">
          <Button type="button" size="sm" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            variant="primary"
            className={
              side === 'long'
                ? 'bg-[var(--color-bull)] hover:bg-[var(--color-bull)]/90'
                : 'bg-[var(--color-bear)] hover:bg-[var(--color-bear)]/90'
            }
          >
            {orderType === 'market'
              ? `${side === 'long' ? 'Buy' : 'Sell'} ${computedSize} Market`
              : `Place ${side === 'long' ? 'Buy' : 'Sell'} ${orderType.replace('_', ' ')}`}
          </Button>
        </div>
      </form>
    </div>
  );
};
