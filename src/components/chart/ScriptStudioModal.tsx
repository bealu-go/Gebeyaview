import React, { useMemo, useState } from 'react';
import { Code2, Play, Plus, Trash2, X } from 'lucide-react';
import { useTerminalStore } from '../../store/useTerminalStore';
import { Candle, PineScriptItem } from '../../types/market';
import { computeEMA, computeSMA } from '../../utils/indicators';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';

interface ScriptStudioModalProps {
  open: boolean;
  symbolLabel: string;
  candles: Candle[];
  onClose: () => void;
}

interface BacktestSummary {
  trades: number;
  winRate: number;
  netPct: number;
  maxDrawdownPct: number;
  profitFactor: number;
  sharpe: number;
}

function runBacktestOnCode(candles: Candle[], code: string): BacktestSummary | null {
  if (candles.length < 30) return null;
  const matches = Array.from(
    code.matchAll(/\b(sma|ema)\s*\(\s*close\s*,\s*(\d{1,3})\s*\)/gi)
  );
  const fastFn = matches[0]?.[1]?.toLowerCase() === 'sma' ? computeSMA : computeEMA;
  const slowFn = matches[1]?.[1]?.toLowerCase() === 'sma' ? computeSMA : computeEMA;
  const fastP = Math.max(2, Math.min(200, Number(matches[0]?.[2]) || 9));
  const slowP = Math.max(3, Math.min(250, Number(matches[1]?.[2]) || 21));

  const fastMap = new Map(fastFn(candles, fastP).map((p) => [p.time, p.value]));
  const slowMap = new Map(slowFn(candles, slowP).map((p) => [p.time, p.value]));

  let inLong = false;
  let entry = 0;
  const tradeReturns: number[] = [];
  let equity = 100;
  let peak = 100;
  let maxDd = 0;

  for (let i = 1; i < candles.length; i++) {
    const prevT = candles[i - 1].time;
    const curT = candles[i].time;
    const pf = fastMap.get(prevT);
    const ps = slowMap.get(prevT);
    const cf = fastMap.get(curT);
    const cs = slowMap.get(curT);
    if (pf === undefined || ps === undefined || cf === undefined || cs === undefined) continue;

    if (!inLong && pf <= ps && cf > cs) {
      inLong = true;
      entry = candles[i].close;
    } else if (inLong && pf >= ps && cf < cs) {
      inLong = false;
      const ret = ((candles[i].close - entry) / entry) * 100;
      tradeReturns.push(ret);
      equity *= 1 + ret / 100;
      if (equity > peak) peak = equity;
      const dd = ((peak - equity) / peak) * 100;
      if (dd > maxDd) maxDd = dd;
    }
  }

  if (inLong && entry > 0) {
    const ret = ((candles[candles.length - 1].close - entry) / entry) * 100;
    tradeReturns.push(ret);
    equity *= 1 + ret / 100;
  }

  const wins = tradeReturns.filter((r) => r > 0);
  const losses = tradeReturns.filter((r) => r < 0);
  const grossWin = wins.reduce((a, b) => a + b, 0);
  const grossLoss = Math.abs(losses.reduce((a, b) => a + b, 0));
  const mean = tradeReturns.length
    ? tradeReturns.reduce((a, b) => a + b, 0) / tradeReturns.length
    : 0;
  const std =
    tradeReturns.length > 1
      ? Math.sqrt(
          tradeReturns.reduce((a, b) => a + (b - mean) ** 2, 0) /
            tradeReturns.length
        )
      : 1;

  return {
    trades: tradeReturns.length,
    winRate: tradeReturns.length ? (wins.length / tradeReturns.length) * 100 : 0,
    netPct: equity - 100,
    maxDrawdownPct: maxDd,
    profitFactor: grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 9.99 : 0,
    sharpe: std > 0 ? (mean / std) * Math.sqrt(Math.max(1, tradeReturns.length)) : 0,
  };
}

export const ScriptStudioModal: React.FC<ScriptStudioModalProps> = ({
  open,
  symbolLabel,
  candles,
  onClose,
}) => {
  const { scripts, saveScript, deleteScript } = useTerminalStore();
  const [selectedId, setSelectedId] = useState<string>(scripts[0]?.id ?? '');
  const activeScript = scripts.find((s) => s.id === selectedId) ?? scripts[0];

  const [name, setName] = useState(activeScript?.name ?? 'Custom Strategy');
  const [kind, setKind] = useState<PineScriptItem['kind']>(activeScript?.kind ?? 'strategy');
  const [code, setCode] = useState(
    activeScript?.code ?? 'fast = ema(close, 9)\nslow = ema(close, 21)'
  );
  const [enabled, setEnabled] = useState(activeScript?.enabled ?? true);

  const backtest = useMemo(() => runBacktestOnCode(candles, code), [candles, code]);

  if (!open) return null;

  const handleSelect = (sc: PineScriptItem) => {
    setSelectedId(sc.id);
    setName(sc.name);
    setKind(sc.kind);
    setCode(sc.code);
    setEnabled(sc.enabled);
  };

  const handleSaveAndPlot = (togglePlot = true) => {
    const id = activeScript?.id ?? `script-${Date.now()}`;
    const nextEnabled = togglePlot ? true : enabled;
    setEnabled(nextEnabled);
    saveScript({
      id,
      name: name.trim() || 'Untitled Script',
      kind,
      code,
      enabled: nextEnabled,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gebeya Script Studio"
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[760px] max-h-[86vh] rounded-[var(--radius-lg)] bg-[var(--bg-popover)] border border-[var(--border-subtle)] shadow-[var(--shadow-modal)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[var(--color-accent)]" />
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)] m-0">
              Script & Strategy Studio ({symbolLabel})
            </h2>
          </div>
          <Button size="xs" onClick={onClose} aria-label="Close">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          {/* Script list */}
          <div className="sm:w-52 bg-[var(--bg-elevated)] border-b sm:border-b-0 sm:border-r border-[var(--border-subtle)] p-2 space-y-1.5 overflow-y-auto shrink-0">
            <Button
              size="xs"
              variant="secondary"
              onClick={() => {
                const fresh: PineScriptItem = {
                  id: `script-${Date.now()}`,
                  name: `SMA Cross ${scripts.length + 1}`,
                  kind: 'strategy',
                  code: 'fast = sma(close, 10)\nslow = sma(close, 30)\nstrategy.entry("Buy", crossover(fast, slow))',
                  enabled: true,
                };
                saveScript(fresh);
                handleSelect(fresh);
              }}
              className="w-full"
            >
              <Plus className="w-3 h-3" />
              <span>New Script</span>
            </Button>

            {scripts.map((sc) => (
              <div
                key={sc.id}
                onClick={() => handleSelect(sc)}
                className={`px-2 py-1.5 rounded-[var(--radius-sm)] flex items-center justify-between gap-1 text-[11px] cursor-pointer ${
                  activeScript?.id === sc.id
                    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <span className="truncate">{sc.name}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[9px] uppercase text-[var(--text-muted)]">
                    {sc.enabled ? 'ON' : 'OFF'}
                  </span>
                  {scripts.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteScript(sc.id);
                      }}
                      className="text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Editor & Backtester */}
          <div className="flex-1 p-4 flex flex-col gap-3 overflow-y-auto">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="flex-1 min-w-[160px] h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[12px]"
              />
              <Select
                aria-label="Script kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as PineScriptItem['kind'])}
                options={[
                  { value: 'indicator', label: 'Indicator' },
                  { value: 'strategy', label: 'Strategy' },
                  { value: 'screener', label: 'Screener' },
                ]}
                className="w-28"
              />
              <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setEnabled(next);
                    if (activeScript) {
                      saveScript({ ...activeScript, name, kind, code, enabled: next });
                    }
                  }}
                  className="accent-[var(--color-accent)]"
                />
                <span>Show on Chart</span>
              </label>
            </div>

            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={7}
              spellCheck={false}
              className="w-full p-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-default)] font-mono-num text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
            />

            <div className="text-[11px] text-[var(--text-muted)]">
              Supported expressions: <code className="text-[var(--text-primary)]">sma(close, N)</code>,{' '}
              <code className="text-[var(--text-primary)]">ema(close, N)</code>,{' '}
              <code className="text-[var(--text-primary)]">crossover(fast, slow)</code>.
            </div>

            {/* Strategy Backtester Metrics */}
            {backtest && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-center font-mono-num">
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Net P&L</div>
                  <div
                    className={`text-[12px] font-semibold ${
                      backtest.netPct >= 0 ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                    }`}
                  >
                    {backtest.netPct >= 0 ? '+' : ''}
                    {backtest.netPct.toFixed(2)}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Trades</div>
                  <div className="text-[12px] font-semibold">{backtest.trades}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Win Rate</div>
                  <div className="text-[12px] font-semibold">{backtest.winRate.toFixed(1)}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Max DD</div>
                  <div className="text-[12px] font-semibold text-[var(--color-bear)]">
                    -{backtest.maxDrawdownPct.toFixed(2)}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Profit Factor</div>
                  <div className="text-[12px] font-semibold">{backtest.profitFactor.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Sharpe</div>
                  <div className="text-[12px] font-semibold">{backtest.sharpe.toFixed(2)}</div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button size="sm" variant="primary" onClick={() => handleSaveAndPlot(true)}>
                <Play className="w-3.5 h-3.5" />
                <span>Add to Chart & Backtest</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
