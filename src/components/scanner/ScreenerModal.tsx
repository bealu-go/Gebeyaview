import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Filter,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { CORE_INSTRUMENTS } from '../../data/catalog';
import {
  fetchScannerTickers,
  getInstrumentById,
  loadHistoricalCandlesWithMeta,
} from '../../data/providers/ProviderRegistry';
import { useTerminalStore } from '../../store/useTerminalStore';
import {
  AssetClass,
  FeedSourceType,
  Instrument,
  ScreenerPreset,
  TickerQuote,
  Timeframe,
} from '../../types/market';
import {
  computeEMA,
  computeMACD,
  computeRSI,
  formatCompactVolume,
  formatPrice,
} from '../../utils/indicators';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';

interface ScreenerModalProps {
  open: boolean;
  quotes: Record<string, TickerQuote>;
  onClose: () => void;
}

const SCANNER_BINANCE_UNIVERSE = [
  'PAXGUSDT',
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'XRPUSDT',
  'ADAUSDT',
  'DOGEUSDT',
  'AVAXUSDT',
  'LINKUSDT',
  'DOTUSDT',
  'TRXUSDT',
  'TONUSDT',
  'NEARUSDT',
  'SUIUSDT',
  'APTUSDT',
  'LTCUSDT',
  'SHIBUSDT',
  'PEPEUSDT',
  'ARBUSDT',
];

type SignalFilter = 'all' | 'oversold' | 'overbought' | 'bull_trend' | 'vol_spike' | 'breakout';

interface ScannedMetrics {
  rsi: number | null;
  ema20: number | null;
  ema50: number | null;
  macdHist: number | null;
  rvol: number | null;
  breakout: '20H Break' | '20L Break' | null;
  sourceType: FeedSourceType;
  lastClose: number | null;
}

export const ScreenerModal: React.FC<ScreenerModalProps> = ({
  open,
  quotes,
  onClose,
}) => {
  const {
    dataSource,
    lowBandwidth,
    watchlist,
    setActiveSymbol,
    toggleWatchlistSymbol,
    screenerPresets,
    saveScreenerPreset,
    deleteScreenerPreset,
  } = useTerminalStore();

  const [query, setQuery] = useState('');
  const [assetFilter, setAssetFilter] = useState<AssetClass | 'all'>('all');
  const [scanTimeframe, setScanTimeframe] = useState<Timeframe>('15m');
  const [signalFilter, setSignalFilter] = useState<SignalFilter>('all');
  const [minChangePct, setMinChangePct] = useState('');
  const [minRsi, setMinRsi] = useState('');
  const [maxRsi, setMaxRsi] = useState('');
  const [sortBy, setSortBy] = useState<ScreenerPreset['sortBy']>('changePct24h');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [presetName, setPresetName] = useState('');

  const [liveTickers, setLiveTickers] = useState<Record<string, TickerQuote>>({});
  const [metricsBySymbol, setMetricsBySymbol] = useState<Record<string, ScannedMetrics>>({});
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState({ done: 0, total: 0 });
  const [lastScannedAt, setLastScannedAt] = useState<number | null>(null);

  const universe = useMemo<Instrument[]>(() => {
    const ids = Array.from(
      new Set<string>([
        ...CORE_INSTRUMENTS.map((i) => i.id),
        ...watchlist,
        ...SCANNER_BINANCE_UNIVERSE,
      ])
    );
    return ids.map((id) => getInstrumentById(id));
  }, [watchlist]);

  const runScan = useCallback(async () => {
    setScanning(true);
    const targets = universe.filter(
      (inst) => assetFilter === 'all' || inst.assetClass === assetFilter
    );
    setScanProgress({ done: 0, total: targets.length });

    try {
      const binanceIds = targets.filter((t) => t.provider === 'binance').map((t) => t.id);
      if (binanceIds.length > 0 && dataSource !== 'local') {
        const fetched = await fetchScannerTickers(binanceIds);
        setLiveTickers((prev) => ({ ...prev, ...fetched }));
      }
    } catch {
      // non-fatal; existing quotes still available
    }

    const batchSize = 5;
    let completed = 0;

    for (let i = 0; i < targets.length; i += batchSize) {
      const batch = targets.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map(async (inst) => {
          try {
            const res = await loadHistoricalCandlesWithMeta(
              inst,
              scanTimeframe,
              dataSource,
              lowBandwidth
            );
            const c = res.candles;
            const rsiArr = computeRSI(c, 14);
            const ema20Arr = computeEMA(c, 20);
            const ema50Arr = computeEMA(c, 50);
            const macdArr = computeMACD(c, 12, 26, 9);

            const rsi = rsiArr.length ? rsiArr[rsiArr.length - 1].value : null;
            const ema20 = ema20Arr.length ? ema20Arr[ema20Arr.length - 1].value : null;
            const ema50 = ema50Arr.length ? ema50Arr[ema50Arr.length - 1].value : null;
            const macdHist = macdArr.length ? macdArr[macdArr.length - 1].histogram : null;

            let rvol: number | null = null;
            let breakout: '20H Break' | '20L Break' | null = null;
            if (c.length >= 22) {
              const last = c[c.length - 1];
              const lookback = c.slice(c.length - 21, c.length - 1);
              const avgVol =
                lookback.reduce((sum, bar) => sum + bar.volume, 0) / lookback.length;
              rvol = avgVol > 0 ? last.volume / avgVol : null;

              let hh = -Infinity;
              let ll = Infinity;
              for (const b of lookback) {
                if (b.high > hh) hh = b.high;
                if (b.low < ll) ll = b.low;
              }
              if (last.close > hh) breakout = '20H Break';
              else if (last.close < ll) breakout = '20L Break';
            }

            return {
              id: inst.id,
              metrics: {
                rsi,
                ema20,
                ema50,
                macdHist,
                rvol,
                breakout,
                sourceType: res.provenance.sourceType,
                lastClose: c.length ? c[c.length - 1].close : null,
              } satisfies ScannedMetrics,
            };
          } catch {
            return null;
          }
        })
      );

      setMetricsBySymbol((prev) => {
        const next = { ...prev };
        for (const r of results) {
          if (r) next[r.id] = r.metrics;
        }
        return next;
      });
      completed += batch.length;
      setScanProgress({ done: completed, total: targets.length });
    }

    setLastScannedAt(Date.now());
    setScanning(false);
  }, [universe, assetFilter, scanTimeframe, dataSource, lowBandwidth]);

  useEffect(() => {
    if (open) {
      runScan();
    }
  }, [open, scanTimeframe, assetFilter, runScan]);

  const rows = useMemo(() => {
    const qText = query.trim().toUpperCase();
    const minC = minChangePct === '' ? -Infinity : Number(minChangePct);
    const rMin = minRsi === '' ? -Infinity : Number(minRsi);
    const rMax = maxRsi === '' ? Infinity : Number(maxRsi);

    const list = universe
      .filter((inst) => assetFilter === 'all' || inst.assetClass === assetFilter)
      .filter(
        (inst) =>
          !qText ||
          inst.symbol.toUpperCase().includes(qText) ||
          inst.displayName.toUpperCase().includes(qText) ||
          inst.id.toUpperCase().includes(qText)
      )
      .map((inst) => {
        const q = liveTickers[inst.id] ?? quotes[inst.id];
        const m = metricsBySymbol[inst.id];
        const price = q?.price ?? m?.lastClose ?? inst.referencePrice ?? 0;
        const changePct24h = q?.changePct24h ?? 0;
        const volume24h = q?.quoteVolume24h ?? q?.volume24h ?? 0;
        const rsi = m?.rsi ?? null;
        const rvol = m?.rvol ?? null;
        const isBullTrend =
          m?.ema20 !== null &&
          m?.ema20 !== undefined &&
          m?.ema50 !== null &&
          m?.ema50 !== undefined
            ? m.ema20 > m.ema50
            : null;
        return {
          inst,
          price,
          changePct24h,
          volume24h,
          rsi,
          rvol,
          isBullTrend,
          macdHist: m?.macdHist ?? null,
          breakout: m?.breakout ?? null,
          sourceType: m?.sourceType ?? (inst.provider === 'ethiopia-local' ? 'simulated' : 'live'),
        };
      });

    const filtered = list.filter((r) => {
      if (r.changePct24h < minC) return false;
      if (rMin > -Infinity && (r.rsi === null || r.rsi < rMin)) return false;
      if (rMax < Infinity && (r.rsi === null || r.rsi > rMax)) return false;
      if (signalFilter === 'oversold' && (r.rsi === null || r.rsi >= 30)) return false;
      if (signalFilter === 'overbought' && (r.rsi === null || r.rsi <= 70)) return false;
      if (signalFilter === 'bull_trend' && (!r.isBullTrend || (r.macdHist ?? -1) <= 0)) return false;
      if (signalFilter === 'vol_spike' && (r.rvol === null || r.rvol < 1.8)) return false;
      if (signalFilter === 'breakout' && r.breakout !== '20H Break') return false;
      return true;
    });

    filtered.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'symbol') cmp = a.inst.symbol.localeCompare(b.inst.symbol);
      else if (sortBy === 'price') cmp = a.price - b.price;
      else if (sortBy === 'volume24h') cmp = a.volume24h - b.volume24h;
      else if (sortBy === 'rsi') cmp = (a.rsi ?? -1) - (b.rsi ?? -1);
      else if (sortBy === 'rvol') cmp = (a.rvol ?? -1) - (b.rvol ?? -1);
      else cmp = a.changePct24h - b.changePct24h;
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return filtered;
  }, [
    universe,
    assetFilter,
    query,
    minChangePct,
    minRsi,
    maxRsi,
    signalFilter,
    sortBy,
    sortDir,
    liveTickers,
    quotes,
    metricsBySymbol,
  ]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Smart Market Scanner"
      className="fixed inset-0 z-50 glass-backdrop flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[980px] max-h-[88vh] rounded-[var(--radius-lg)] glass-modal flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Filter className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)] m-0 truncate">
              Smart Market Scanner
            </h2>
            <span className="hidden sm:inline text-[11.5px] font-mono-num text-[var(--text-muted)]">
              {scanning
                ? `Scanning ${scanProgress.done}/${scanProgress.total}...`
                : lastScannedAt
                ? `${rows.length} matches · Updated ${new Date(lastScannedAt).toLocaleTimeString()}`
                : `${rows.length} instruments`}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="xs"
              variant="secondary"
              onClick={runScan}
              disabled={scanning}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
              <span>{scanning ? 'Scanning' : 'Refresh'}</span>
            </Button>
            <Button size="xs" onClick={onClose} aria-label="Close">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="p-3 bg-[var(--bg-elevated)]/70 border-b border-[var(--border-subtle)] space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[150px] sm:max-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search symbol..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full h-9 sm:h-8 pl-8 pr-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px]"
              />
            </div>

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

            <Select
              aria-label="Scan Timeframe"
              value={scanTimeframe}
              onChange={(e) => setScanTimeframe(e.target.value as Timeframe)}
              options={[
                { value: '15m', label: 'TF: 15m' },
                { value: '1h', label: 'TF: 1h' },
                { value: '4h', label: 'TF: 4h' },
                { value: '1d', label: 'TF: 1D' },
              ]}
              className="w-26"
            />

            <Select
              aria-label="Technical Signal"
              value={signalFilter}
              onChange={(e) => setSignalFilter(e.target.value as SignalFilter)}
              options={[
                { value: 'all', label: 'All Signals' },
                { value: 'bull_trend', label: 'EMA20>50 + MACD+' },
                { value: 'breakout', label: '20-Bar High Break' },
                { value: 'vol_spike', label: 'Unusual Vol (≥1.8x)' },
                { value: 'oversold', label: 'RSI Oversold (<30)' },
                { value: 'overbought', label: 'RSI Overbought (>70)' },
              ]}
              className="w-40"
            />

            <input
              type="number"
              step="0.1"
              placeholder="Min 24h %"
              value={minChangePct}
              onChange={(e) => setMinChangePct(e.target.value)}
              className="w-24 h-9 sm:h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px] font-mono-num"
            />
            <input
              type="number"
              placeholder="Min RSI"
              value={minRsi}
              onChange={(e) => setMinRsi(e.target.value)}
              className="w-20 h-9 sm:h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px] font-mono-num"
            />
            <input
              type="number"
              placeholder="Max RSI"
              value={maxRsi}
              onChange={(e) => setMaxRsi(e.target.value)}
              className="w-20 h-9 sm:h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px] font-mono-num"
            />

            <Select
              aria-label="Sort by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ScreenerPreset['sortBy'])}
              options={[
                { value: 'changePct24h', label: 'Sort: 24h %' },
                { value: 'rvol', label: 'Sort: RVOL' },
                { value: 'rsi', label: 'Sort: RSI(14)' },
                { value: 'volume24h', label: 'Sort: 24h Vol' },
                { value: 'price', label: 'Sort: Price' },
                { value: 'symbol', label: 'Sort: Symbol' },
              ]}
              className="w-34"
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
              placeholder="Save scan preset..."
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              className="flex-1 sm:flex-none sm:w-48 h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px]"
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
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </Button>

            {screenerPresets.map((p) => (
              <div
                key={p.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12px]"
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
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Results Table */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead className="sticky top-0 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] text-[12px] text-[var(--text-muted)] z-10">
              <tr>
                <th className="py-2.5 px-3">Symbol</th>
                <th className="py-2.5 px-2 text-right">Last</th>
                <th className="py-2.5 px-2 text-right">24h %</th>
                <th className="py-2.5 px-2 text-right">RSI (14)</th>
                <th className="py-2.5 px-2 text-right hidden sm:table-cell">RVOL</th>
                <th className="py-2.5 px-2 hidden md:table-cell">Trend / Signal</th>
                <th className="py-2.5 px-2 text-right hidden lg:table-cell">24h Vol</th>
                <th className="py-2.5 px-3 text-right">List</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]/40">
              {rows.map(
                ({
                  inst,
                  price,
                  changePct24h,
                  volume24h,
                  rsi,
                  rvol,
                  isBullTrend,
                  breakout,
                  sourceType,
                }) => {
                  const isUp = changePct24h >= 0;
                  const inList = watchlist.includes(inst.id);
                  return (
                    <tr
                      key={inst.id}
                      onClick={() => {
                        setActiveSymbol(inst.id);
                        onClose();
                      }}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {inst.symbol}
                          </span>
                          {sourceType === 'simulated' && (
                            <span className="px-1 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[9.5px] font-mono-num uppercase">
                              SIM
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] hidden xs:block">
                          {inst.exchange} · {inst.assetClass}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num">
                        {formatPrice(price)}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono-num font-medium ${
                          isUp ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                        }`}
                      >
                        {isUp ? '+' : ''}
                        {changePct24h.toFixed(2)}%
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono-num ${
                          rsi !== null && rsi < 30
                            ? 'text-[var(--color-bull)] font-semibold'
                            : rsi !== null && rsi > 70
                            ? 'text-[var(--color-bear)] font-semibold'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {rsi !== null ? rsi.toFixed(1) : '--'}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono-num hidden sm:table-cell ${
                          rvol !== null && rvol >= 1.8
                            ? 'text-[#f59e0b] font-semibold'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {rvol !== null ? `${rvol.toFixed(2)}x` : '--'}
                      </td>
                      <td className="py-2.5 px-2 hidden md:table-cell">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium">
                          {isBullTrend !== null && (
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                isBullTrend
                                  ? 'bg-[var(--color-bull-soft)] text-[var(--color-bull)]'
                                  : 'bg-[var(--color-bear-soft)] text-[var(--color-bear)]'
                              }`}
                            >
                              {isBullTrend ? 'EMA20>50' : 'EMA20<50'}
                            </span>
                          )}
                          {breakout && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400">
                              {breakout}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-[var(--text-muted)] hidden lg:table-cell">
                        {formatCompactVolume(volume24h)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          title={inList ? 'In watchlist' : 'Add to watchlist'}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleWatchlistSymbol(inst.id);
                          }}
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-[var(--radius-sm)] border cursor-pointer transition-colors ${
                            inList
                              ? 'bg-[var(--color-accent-soft)] border-[var(--color-accent)]/40 text-[var(--color-accent)]'
                              : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {inList ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        </button>
                      </td>
                    </tr>
                  );
                }
              )}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[var(--text-muted)]">
                    No instruments match the current scanner conditions.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
