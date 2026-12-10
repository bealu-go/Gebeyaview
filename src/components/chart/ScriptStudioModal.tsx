import React, { useMemo, useState } from 'react';
import { Code2, Play, Plus, Sliders, Trash2, X } from 'lucide-react';
import { useTerminalStore } from '../../store/useTerminalStore';
import { Candle, PineScriptItem } from '../../types/market';
import { runFormulaBacktest } from '../../utils/formulaEngine';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { Select } from '../ui/Select';

interface ScriptStudioModalProps {
  open: boolean;
  symbolLabel: string;
  candles: Candle[];
  onClose: () => void;
}

type BuilderSource = 'ema' | 'sma' | 'wma' | 'close' | 'vwap';
type BuilderCond = 'crossover' | 'crossunder' | 'gt' | 'lt';

export const ScriptStudioModal: React.FC<ScriptStudioModalProps> = ({
  open,
  symbolLabel,
  candles,
  onClose,
}) => {
  const { scripts, saveScript, deleteScript } = useTerminalStore();
  const [selectedId, setSelectedId] = useState<string>(scripts[0]?.id ?? '');
  const activeScript = scripts.find((s) => s.id === selectedId) ?? scripts[0];

  const [mode, setMode] = useState<'code' | 'builder'>('code');
  const [name, setName] = useState(activeScript?.name ?? 'Custom Strategy');
  const [kind, setKind] = useState<PineScriptItem['kind']>(activeScript?.kind ?? 'strategy');
  const [code, setCode] = useState(
    activeScript?.code ?? 'fast = ema(close, 9)\nslow = ema(close, 21)\nstrategy.entry("Long", crossover(fast, slow))\nstrategy.exit("Short", crossunder(fast, slow))'
  );
  const [enabled, setEnabled] = useState(activeScript?.enabled ?? true);

  // Commission & Slippage backtest simulation settings
  const [commissionPct, setCommissionPct] = useState('0.05');
  const [slippageBps, setSlippageBps] = useState('2');

  // Visual No-Code Formula Builder state
  const [fastType, setFastType] = useState<BuilderSource>('ema');
  const [fastLen, setFastLen] = useState('9');
  const [slowType, setSlowType] = useState<BuilderSource>('ema');
  const [slowLen, setSlowLen] = useState('21');
  const [entryOp, setEntryOp] = useState<BuilderCond>('crossover');
  const [exitOp, setExitOp] = useState<BuilderCond>('crossunder');

  const backtest = useMemo(
    () =>
      runFormulaBacktest(candles, code, {
        commissionPct: Number(commissionPct) || 0,
        slippageBps: Number(slippageBps) || 0,
      }),
    [candles, code, commissionPct, slippageBps]
  );

  if (!open) return null;

  const handleSelect = (sc: PineScriptItem) => {
    setSelectedId(sc.id);
    setName(sc.name);
    setKind(sc.kind);
    setCode(sc.code);
    setEnabled(sc.enabled);
  };

  const handleSaveAndPlot = (togglePlot = true, customCode?: string) => {
    const id = activeScript?.id ?? `script-${Date.now()}`;
    const nextEnabled = togglePlot ? true : enabled;
    const finalCode = customCode ?? code;
    setEnabled(nextEnabled);
    saveScript({
      id,
      name: name.trim() || 'Untitled Script',
      kind,
      code: finalCode,
      enabled: nextEnabled,
    });
  };

  const handleApplyVisualBuilder = () => {
    const fExpr =
      fastType === 'close'
        ? 'close'
        : fastType === 'vwap'
        ? 'vwap()'
        : `${fastType}(close, ${Math.max(2, Math.min(300, Number(fastLen) || 9))})`;
    const sExpr =
      slowType === 'close'
        ? 'close'
        : slowType === 'vwap'
        ? 'vwap()'
        : `${slowType}(close, ${Math.max(2, Math.min(300, Number(slowLen) || 21))})`;

    const fmtCond = (op: BuilderCond, a: string, b: string) => {
      if (op === 'crossover') return `crossover(${a}, ${b})`;
      if (op === 'crossunder') return `crossunder(${a}, ${b})`;
      if (op === 'gt') return `${a} > ${b}`;
      return `${a} < ${b}`;
    };

    const generated = [
      `fast = ${fExpr}`,
      `slow = ${sExpr}`,
      `strategy.entry("Long", ${fmtCond(entryOp, 'fast', 'slow')})`,
      `strategy.exit("Exit", ${fmtCond(exitOp, 'fast', 'slow')})`,
    ].join('\n');

    setCode(generated);
    setMode('code');
    handleSaveAndPlot(true, generated);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gebeya Script Studio"
      className="fixed inset-0 z-50 glass-backdrop flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[820px] max-h-[88vh] rounded-[var(--radius-lg)] glass-modal flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[var(--color-accent)]" />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)] m-0">
              Script & Strategy Studio ({symbolLabel})
            </h2>
          </div>
          <Button size="xs" onClick={onClose} aria-label="Close">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          {/* Script list */}
          <div className="sm:w-56 bg-[var(--bg-elevated)]/65 border-b sm:border-b-0 sm:border-r border-[var(--border-subtle)] p-2.5 space-y-1.5 overflow-y-auto max-h-40 sm:max-h-none shrink-0">
            <Button
              size="xs"
              variant="secondary"
              onClick={() => {
                const fresh: PineScriptItem = {
                  id: `script-${Date.now()}`,
                  name: `SMA/VWAP Blend ${scripts.length + 1}`,
                  kind: 'strategy',
                  code: 'fast = ema(close, 9)\nslow = sma(close, 21)\nmid = (fast + slow) / 2\nstrategy.entry("Buy", crossover(fast, slow))\nstrategy.exit("Exit", crossunder(fast, slow))',
                  enabled: true,
                };
                saveScript(fresh);
                handleSelect(fresh);
              }}
              className="w-full"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Script</span>
            </Button>

            {scripts.map((sc) => (
              <div
                key={sc.id}
                onClick={() => handleSelect(sc)}
                className={`px-2.5 py-2 rounded-[var(--radius-sm)] flex items-center justify-between gap-1 text-[12.5px] cursor-pointer ${
                  activeScript?.id === sc.id
                    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <span className="truncate">{sc.name}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10.5px] uppercase text-[var(--text-muted)]">
                    {sc.enabled ? 'ON' : 'OFF'}
                  </span>
                  {scripts.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteScript(sc.id);
                      }}
                      className="text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer p-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Editor / Visual Builder & Backtester */}
          <div className="flex-1 p-4 flex flex-col gap-3 overflow-y-auto">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="flex-1 min-w-[150px] h-9 sm:h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px]"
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
              <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5">
                <button
                  type="button"
                  onClick={() => setMode('code')}
                  className={`px-2.5 py-1 rounded text-[12px] font-medium cursor-pointer ${
                    mode === 'code'
                      ? 'bg-[var(--color-accent)] text-white'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Code
                </button>
                <button
                  type="button"
                  onClick={() => setMode('builder')}
                  className={`px-2.5 py-1 rounded text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                    mode === 'builder'
                      ? 'bg-[var(--color-accent)] text-white'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Sliders className="w-3 h-3" />
                  <span>Visual</span>
                </button>
              </div>
              <Checkbox
                label="Show on Chart"
                checked={enabled}
                onChange={(next) => {
                  setEnabled(next);
                  if (activeScript) {
                    saveScript({ ...activeScript, name, kind, code, enabled: next });
                  }
                }}
              />
            </div>

            {mode === 'builder' ? (
              <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)] space-y-3 text-[12.5px]">
                <div className="font-semibold text-[var(--text-primary)]">
                  Visual No-Code Strategy Rule Builder
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] uppercase text-[var(--text-muted)]">
                      Fast Line
                    </label>
                    <div className="flex gap-2">
                      <Select
                        aria-label="Fast source"
                        value={fastType}
                        onChange={(e) => setFastType(e.target.value as BuilderSource)}
                        options={[
                          { value: 'ema', label: 'EMA' },
                          { value: 'sma', label: 'SMA' },
                          { value: 'wma', label: 'WMA' },
                          { value: 'close', label: 'Close Price' },
                          { value: 'vwap', label: 'VWAP' },
                        ]}
                        className="flex-1"
                      />
                      {(fastType === 'ema' || fastType === 'sma' || fastType === 'wma') && (
                        <input
                          type="number"
                          min={2}
                          max={300}
                          value={fastLen}
                          onChange={(e) => setFastLen(e.target.value)}
                          className="w-20 h-8 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num"
                        />
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] uppercase text-[var(--text-muted)]">
                      Slow Line
                    </label>
                    <div className="flex gap-2">
                      <Select
                        aria-label="Slow source"
                        value={slowType}
                        onChange={(e) => setSlowType(e.target.value as BuilderSource)}
                        options={[
                          { value: 'ema', label: 'EMA' },
                          { value: 'sma', label: 'SMA' },
                          { value: 'wma', label: 'WMA' },
                          { value: 'vwap', label: 'VWAP' },
                          { value: 'close', label: 'Close Price' },
                        ]}
                        className="flex-1"
                      />
                      {(slowType === 'ema' || slowType === 'sma' || slowType === 'wma') && (
                        <input
                          type="number"
                          min={2}
                          max={300}
                          value={slowLen}
                          onChange={(e) => setSlowLen(e.target.value)}
                          className="w-20 h-8 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num"
                        />
                      )}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] uppercase text-[var(--text-muted)]">
                      Entry Trigger
                    </label>
                    <Select
                      aria-label="Entry condition"
                      value={entryOp}
                      onChange={(e) => setEntryOp(e.target.value as BuilderCond)}
                      options={[
                        { value: 'crossover', label: 'Fast crosses ABOVE Slow' },
                        { value: 'crossunder', label: 'Fast crosses BELOW Slow' },
                        { value: 'gt', label: 'Fast > Slow' },
                        { value: 'lt', label: 'Fast < Slow' },
                      ]}
                      className="w-full mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] uppercase text-[var(--text-muted)]">
                      Exit Trigger
                    </label>
                    <Select
                      aria-label="Exit condition"
                      value={exitOp}
                      onChange={(e) => setExitOp(e.target.value as BuilderCond)}
                      options={[
                        { value: 'crossunder', label: 'Fast crosses BELOW Slow' },
                        { value: 'crossover', label: 'Fast crosses ABOVE Slow' },
                        { value: 'lt', label: 'Fast < Slow' },
                        { value: 'gt', label: 'Fast > Slow' },
                      ]}
                      className="w-full mt-1"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button size="xs" variant="primary" onClick={handleApplyVisualBuilder}>
                    Generate Script & Backtest
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <textarea
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  rows={7}
                  spellCheck={false}
                  className="w-full p-3 rounded-[var(--radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-default)] font-mono-num text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                />
                <div className="text-[11.5px] text-[var(--text-muted)]">
                  Safe Formula Functions:{' '}
                  <code className="text-[var(--text-primary)]">sma(src, n)</code>,{' '}
                  <code className="text-[var(--text-primary)]">ema(src, n)</code>,{' '}
                  <code className="text-[var(--text-primary)]">wma(src, n)</code>,{' '}
                  <code className="text-[var(--text-primary)]">rsi(src, n)</code>,{' '}
                  <code className="text-[var(--text-primary)]">atr(n)</code>,{' '}
                  <code className="text-[var(--text-primary)]">vwap()</code>,{' '}
                  <code className="text-[var(--text-primary)]">highest/lowest</code>,{' '}
                  <code className="text-[var(--text-primary)]">crossover/crossunder</code>,{' '}
                  <code className="text-[var(--text-primary)]">plot(expr, "Name")</code>
                </div>
              </>
            )}

            {backtest && backtest.errors.length > 0 && (
              <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--color-bear-soft)] border border-[var(--color-bear)]/40 text-[12px] text-[var(--color-bear)] font-mono-num">
                {backtest.errors.map((err, i) => (
                  <div key={i}>{err}</div>
                ))}
              </div>
            )}

            {/* Commission & Slippage Controls */}
            <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--text-secondary)]">
              <label className="inline-flex items-center gap-1.5">
                <span>Commission %:</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="5"
                  value={commissionPct}
                  onChange={(e) => setCommissionPct(e.target.value)}
                  className="w-18 h-7 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num"
                />
              </label>
              <label className="inline-flex items-center gap-1.5">
                <span>Slippage (bps):</span>
                <input
                  type="number"
                  step="1"
                  min="0"
                  max="200"
                  value={slippageBps}
                  onChange={(e) => setSlippageBps(e.target.value)}
                  className="w-18 h-7 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num"
                />
              </label>
              {backtest && (
                <span className="text-[11.5px] text-[var(--text-muted)]">
                  Plotting {backtest.plots.length} overlay series on chart
                </span>
              )}
            </div>

            {/* Strategy Backtester Metrics */}
            {backtest && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 p-3 rounded-[var(--radius-md)] bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)] text-center font-mono-num">
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">Net P&L</div>
                  <div
                    className={`text-[13.5px] font-semibold ${
                      backtest.netPct >= 0 ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                    }`}
                  >
                    {backtest.netPct >= 0 ? '+' : ''}
                    {backtest.netPct.toFixed(2)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">Trades</div>
                  <div className="text-[13.5px] font-semibold">{backtest.trades}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">Win Rate</div>
                  <div className="text-[13.5px] font-semibold">{backtest.winRate.toFixed(1)}%</div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">Max DD</div>
                  <div className="text-[13.5px] font-semibold text-[var(--color-bear)]">
                    -{backtest.maxDrawdownPct.toFixed(2)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">Profit Factor</div>
                  <div className="text-[13.5px] font-semibold">{backtest.profitFactor.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">Sharpe</div>
                  <div className="text-[13.5px] font-semibold">{backtest.sharpe.toFixed(2)}</div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button size="sm" variant="primary" onClick={() => handleSaveAndPlot(true)}>
                <Play className="w-4 h-4" />
                <span>Add to Chart & Backtest</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
