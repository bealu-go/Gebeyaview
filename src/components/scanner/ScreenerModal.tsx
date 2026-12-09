import React, { useMemo, useState } from 'react';
import { Filter, Save, Trash2, X } from 'lucide-react';
import { CORE_INSTRUMENTS } from '../../data/catalog';
import { useTerminalStore } from '../../store/useTerminalStore';
import { AssetClass, ScreenerPreset, TickerQuote } from '../../types/market';
import { formatCompactVolume, formatPrice } from '../../utils/indicators';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';

interface ScreenerModalProps {
  open: boolean;
  quotes: Record<string, TickerQuote>;
  onClose: () => void;
}

export const ScreenerModal: React.FC<ScreenerModalProps> = ({
  open,
  quotes,
  onClose,
}) => {
  const {
    setActiveSymbol,
    screenerPresets,
    saveScreenerPreset,
    deleteScreenerPreset,
  } = useTerminalStore();

  const [assetFilter, setAssetFilter] = useState<AssetClass | 'all'>('all');
  const [minChangePct, setMinChangePct] = useState('');
  const [minRsi, setMinRsi] = useState('');
  const [maxRsi, setMaxRsi] = useState('');
  const [sortBy, setSortBy] = useState<ScreenerPreset['sortBy']>('changePct24h');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [presetName, setPresetName] = useState('');

  const rows = useMemo(() => {
    const minC = minChangePct === '' ? -Infinity : Number(minChangePct);
    const rMin = minRsi === '' ? -Infinity : Number(minRsi);
    const rMax = maxRsi === '' ? Infinity : Number(maxRsi);

    const list = CORE_INSTRUMENTS.filter(
      (inst) => assetFilter === 'all' || inst.assetClass === assetFilter
    ).map((inst) => {
      const q = quotes[inst.id];
      const price = q?.price ?? inst.referencePrice ?? 0;
      const changePct24h = q?.changePct24h ?? 0;
      const volume24h = q?.volume24h ?? 0;
      // Deterministic lightweight RSI estimate from 24h momentum & volatility
      const vol = Math.max(0.5, q?.volatilityPct ?? 2);
      const rsi = Math.max(12, Math.min(88, 50 + (changePct24h / vol) * 14));
      return { inst, price, changePct24h, volume24h, rsi };
    });

    const filtered = list.filter(
      (r) =>
        r.changePct24h >= minC &&
        r.rsi >= rMin &&
        r.rsi <= rMax
    );

    filtered.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'symbol') cmp = a.inst.symbol.localeCompare(b.inst.symbol);
      else if (sortBy === 'price') cmp = a.price - b.price;
      else if (sortBy === 'volume24h') cmp = a.volume24h - b.volume24h;
      else if (sortBy === 'rsi') cmp = a.rsi - b.rsi;
      else cmp = a.changePct24h - b.changePct24h;
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return filtered;
  }, [assetFilter, minChangePct, minRsi, maxRsi, sortBy, sortDir, quotes]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Market Screener"
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[780px] max-h-[86vh] rounded-[var(--radius-lg)] bg-[var(--bg-popover)] border border-[var(--border-subtle)] shadow-[var(--shadow-modal)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[var(--color-accent)]" />
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)] m-0">
              Multi-Market Screener
            </h2>
          </div>
          <Button size="xs" onClick={onClose} aria-label="Close">
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Filter Bar */}
        <div className="p-3 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Asset Class"
              value={assetFilter}
              onChange={(e) => setAssetFilter(e.target.value as AssetClass | 'all')}
              options={[
                { value: 'all', label: 'All Markets' },
                { value: 'Crypto', label: 'Crypto' },
                { value: 'Commodities', label: 'Commodities' },
                { value: 'Forex', label: 'Forex' },
                { value: 'Indices', label: 'Indices' },
                { value: 'Stocks', label: 'Stocks' },
              ]}
              className="w-32"
            />
            <input
              type="number"
              step="0.1"
              placeholder="Min 24h %"
              value={minChangePct}
              onChange={(e) => setMinChangePct(e.target.value)}
              className="w-24 h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px] font-mono-num"
            />
            <input
              type="number"
              placeholder="Min RSI"
              value={minRsi}
              onChange={(e) => setMinRsi(e.target.value)}
              className="w-20 h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px] font-mono-num"
            />
            <input
              type="number"
              placeholder="Max RSI"
              value={maxRsi}
              onChange={(e) => setMaxRsi(e.target.value)}
              className="w-20 h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px] font-mono-num"
            />
            <Select
              aria-label="Sort by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ScreenerPreset['sortBy'])}
              options={[
                { value: 'changePct24h', label: 'Sort: 24h %' },
                { value: 'price', label: 'Sort: Price' },
                { value: 'volume24h', label: 'Sort: Volume' },
                { value: 'rsi', label: 'Sort: RSI' },
                { value: 'symbol', label: 'Sort: Symbol' },
              ]}
              className="w-32"
            />
            <Button
              size="xs"
              onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
            >
              {sortDir === 'desc' ? 'Desc' : 'Asc'}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Save filter preset..."
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              className="w-44 h-7 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
            />
            <Button
              size="xs"
              variant="secondary"
              onClick={() => {
                saveScreenerPreset({
                  id: `scr-${Date.now()}`,
                  name: presetName.trim() || `Scan ${screenerPresets.length + 1}`,
                  assetFilter,
                  minChangePct: minChangePct === '' ? undefined : Number(minChangePct),
                  minRsi: minRsi === '' ? undefined : Number(minRsi),
                  maxRsi: maxRsi === '' ? undefined : Number(maxRsi),
                  sortBy,
                  sortDir,
                });
                setPresetName('');
              }}
            >
              <Save className="w-3 h-3" />
              <span>Save</span>
            </Button>

            {screenerPresets.map((p) => (
              <div
                key={p.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px]"
              >
                <button
                  type="button"
                  onClick={() => {
                    setAssetFilter(p.assetFilter);
                    setMinChangePct(p.minChangePct !== undefined ? String(p.minChangePct) : '');
                    setMinRsi(p.minRsi !== undefined ? String(p.minRsi) : '');
                    setMaxRsi(p.maxRsi !== undefined ? String(p.maxRsi) : '');
                    setSortBy(p.sortBy);
                    setSortDir(p.sortDir);
                  }}
                  className="hover:text-[var(--color-accent)] cursor-pointer"
                >
                  {p.name}
                </button>
                <button
                  type="button"
                  onClick={() => deleteScreenerPreset(p.id)}
                  className="text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Results Table */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse text-[12px]">
            <thead className="sticky top-0 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
              <tr>
                <th className="py-2 px-3">Symbol</th>
                <th className="py-2 px-2">Class</th>
                <th className="py-2 px-2 text-right">Last</th>
                <th className="py-2 px-2 text-right">24h %</th>
                <th className="py-2 px-2 text-right">Est. RSI (14)</th>
                <th className="py-2 px-3 text-right">Volume</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]/40">
              {rows.map(({ inst, price, changePct24h, volume24h, rsi }) => {
                const isUp = changePct24h >= 0;
                return (
                  <tr
                    key={inst.id}
                    onClick={() => {
                      setActiveSymbol(inst.id);
                      onClose();
                    }}
                    className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                  >
                    <td className="py-2 px-3 font-semibold text-[var(--text-primary)]">
                      {inst.symbol}
                      <span className="ml-1.5 text-[10px] font-normal text-[var(--text-muted)]">
                        {inst.exchange}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-[11px] text-[var(--text-secondary)]">
                      {inst.assetClass}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num">
                      {formatPrice(price)}
                    </td>
                    <td
                      className={`py-2 px-2 text-right font-mono-num font-medium ${
                        isUp ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                      }`}
                    >
                      {isUp ? '+' : ''}
                      {changePct24h.toFixed(2)}%
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num text-[var(--text-secondary)]">
                      {rsi.toFixed(1)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num text-[var(--text-muted)]">
                      {formatCompactVolume(volume24h)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
