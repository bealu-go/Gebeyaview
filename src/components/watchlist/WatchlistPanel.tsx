import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Flag,
  FolderPlus,
  GripVertical,
  PanelRightClose,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { getInstrumentById } from '../../data/providers/ProviderRegistry';
import { t } from '../../i18n/translations';
import { useTerminalStore } from '../../store/useTerminalStore';
import { Candle, TickerQuote, WatchlistFlagColor } from '../../types/market';
import { formatPrice, precisionFor } from '../../utils/indicators';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { DataWindowPanel } from './DataWindowPanel';
import { OrderFlowPanel } from './OrderFlowPanel';

interface WatchlistPanelProps {
  quotes: Record<string, TickerQuote>;
  activeCandles?: Candle[];
  hoveredTime?: number | null;
  onOpenSearch: () => void;
  isDrawer?: boolean;
}

const FLAG_META: { id: WatchlistFlagColor; label: string; hex: string }[] = [
  { id: 'red', label: 'Red', hex: '#f23645' },
  { id: 'green', label: 'Green', hex: '#089981' },
  { id: 'blue', label: 'Blue', hex: '#2962ff' },
  { id: 'orange', label: 'Orange', hex: '#f59e0b' },
  { id: 'purple', label: 'Purple', hex: '#a855f7' },
];

type WatchlistSortMode = 'custom' | 'flag' | 'symbol' | 'price' | 'pct';

export const WatchlistPanel: React.FC<WatchlistPanelProps> = ({
  quotes,
  activeCandles = [],
  hoveredTime = null,
  onOpenSearch,
  isDrawer = false,
}) => {
  const {
    language,
    activeSymbol,
    setActiveSymbol,
    watchlistWidth,
    setWatchlistWidth,
    setWatchlistOpen,
    rightPanelTab,
    setRightPanelTab,
    watchlist,
    watchlistsByName,
    activeWatchlistName,
    switchWatchlist,
    createWatchlist,
    renameWatchlist,
    deleteWatchlist,
    pinnedSymbols,
    watchlistFlags,
    setWatchlistFlag,
    removeSymbolFromWatchlist,
    togglePinSymbol,
    reorderWatchlist,
  } = useTerminalStore();

  const [filterText, setFilterText] = useState('');
  const [flagFilter, setFlagFilter] = useState<WatchlistFlagColor | 'all'>('all');
  const [sortMode, setSortMode] = useState<WatchlistSortMode>('custom');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [creatingList, setCreatingList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [renamingList, setRenamingList] = useState(false);
  const [renameListVal, setRenameListVal] = useState('');
  const prevPricesRef = useRef<Record<string, number>>({});
  const [tickFlashes, setTickFlashes] = useState<Record<string, 'up' | 'down'>>({});

  useEffect(() => {
    const nextFlashes: Record<string, 'up' | 'down'> = {};
    for (const id of watchlist) {
      const p = quotes[id]?.price;
      if (p === undefined || !Number.isFinite(p)) continue;
      const prev = prevPricesRef.current[id];
      if (prev !== undefined && p !== prev) {
        nextFlashes[id] = p > prev ? 'up' : 'down';
      }
      prevPricesRef.current[id] = p;
    }
    if (Object.keys(nextFlashes).length === 0) return;
    setTickFlashes((prev) => ({ ...prev, ...nextFlashes }));
    const tid = window.setTimeout(() => {
      setTickFlashes((prev) => {
        const copy = { ...prev };
        for (const k of Object.keys(nextFlashes)) delete copy[k];
        return copy;
      });
    }, 560);
    return () => window.clearTimeout(tid);
  }, [quotes, watchlist]);

  const handleSelectSymbol = (id: string) => {
    setActiveSymbol(id);
    if (isDrawer) setWatchlistOpen(false);
  };

  // Left-edge resize handle since watchlist is on the right side
  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = watchlistWidth;
    const onMove = (moveEvent: MouseEvent) => {
      setWatchlistWidth(startW + (startX - moveEvent.clientX));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const qUpper = filterText.trim().toUpperCase();

  const orderedSymbols = useMemo(() => {
    const base = [
      ...pinnedSymbols.filter((id) => watchlist.includes(id)),
      ...watchlist.filter((id) => !pinnedSymbols.includes(id)),
    ].filter((id) => {
      if (flagFilter !== 'all' && watchlistFlags[id] !== flagFilter) return false;
      if (!qUpper) return true;
      const inst = getInstrumentById(id);
      return (
        id.toUpperCase().includes(qUpper) ||
        inst.symbol.toUpperCase().includes(qUpper) ||
        inst.displayName.toUpperCase().includes(qUpper)
      );
    });

    if (sortMode === 'custom') return base;
    return [...base].sort((a, b) => {
      if (sortMode === 'symbol') {
        return getInstrumentById(a).symbol.localeCompare(getInstrumentById(b).symbol);
      }
      if (sortMode === 'price') {
        return (quotes[b]?.price ?? 0) - (quotes[a]?.price ?? 0);
      }
      if (sortMode === 'pct') {
        return (quotes[b]?.changePct24h ?? -999) - (quotes[a]?.changePct24h ?? -999);
      }
      if (sortMode === 'flag') {
        const fa = watchlistFlags[a] ?? 'zzz';
        const fb = watchlistFlags[b] ?? 'zzz';
        return fa.localeCompare(fb);
      }
      return 0;
    });
  }, [pinnedSymbols, watchlist, watchlistFlags, flagFilter, qUpper, sortMode, quotes]);

  const listNames = Object.keys(watchlistsByName);
  const activeInst = getInstrumentById(activeSymbol);

  const cycleFlag = (id: string) => {
    const cur = watchlistFlags[id];
    const idx = cur ? FLAG_META.findIndex((f) => f.id === cur) : -1;
    const next = idx + 1 < FLAG_META.length ? FLAG_META[idx + 1].id : undefined;
    setWatchlistFlag(id, next);
  };

  return (
    <aside
      aria-label={t(language, 'watchlist')}
      style={isDrawer ? undefined : { width: watchlistWidth }}
      className={`relative h-full glass-bar border-l border-[var(--border-subtle)] flex flex-col shrink-0 select-none ${
        isDrawer ? 'w-full' : 'w-[300px]'
      }`}
    >
      {!isDrawer && (
        <div
          onMouseDown={startResize}
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize watchlist width"
          className="absolute top-0 left-0 bottom-0 w-1.5 cursor-col-resize hover:bg-[var(--color-accent)]/40 transition-colors z-10"
        />
      )}

      {/* Header with Multi-Watchlist Switcher */}
      <div className="h-11 px-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 min-w-0">
          <Select
            aria-label="Active watchlist"
            value={activeWatchlistName}
            onChange={(e) => {
              switchWatchlist(e.target.value);
              setRenamingList(false);
            }}
            options={listNames.map((n) => ({ value: n, label: n }))}
            className="h-8 text-[13px] font-semibold max-w-[130px]"
          />
          <Button
            size="xs"
            onClick={() => {
              setCreatingList((v) => !v);
              setRenamingList(false);
            }}
            title="New watchlist"
            aria-label="Create new watchlist"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="xs"
            onClick={() => {
              setRenameListVal(activeWatchlistName);
              setRenamingList((v) => !v);
              setCreatingList(false);
            }}
            title="Rename watchlist"
            aria-label="Rename active watchlist"
          >
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          {listNames.length > 1 && (
            <Button
              size="xs"
              onClick={() => {
                setRenamingList(false);
                deleteWatchlist(activeWatchlistName);
              }}
              title={`Delete watchlist "${activeWatchlistName}"`}
              aria-label="Delete active watchlist"
              className="hover:text-[var(--color-bear)]"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            size="xs"
            onClick={onOpenSearch}
            title={t(language, 'addSymbol')}
            aria-label={t(language, 'addSymbol')}
          >
            <Plus className="w-4 h-4" />
          </Button>
          <Button
            size="xs"
            onClick={() => setWatchlistOpen(false)}
            title={t(language, 'collapseWatchlist')}
            aria-label={t(language, 'collapseWatchlist')}
          >
            {isDrawer ? (
              <X className="w-4 h-4" />
            ) : (
              <PanelRightClose className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>

      {creatingList && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newListName.trim()) {
              createWatchlist(newListName.trim());
              setNewListName('');
              setCreatingList(false);
            }
          }}
          className="p-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            placeholder="New watchlist name..."
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            autoFocus
            className="flex-1 h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px]"
          />
          <Button type="submit" size="sm" variant="primary">
            Add
          </Button>
        </form>
      )}

      {renamingList && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (renameListVal.trim()) {
              renameWatchlist(activeWatchlistName, renameListVal.trim());
            }
            setRenamingList(false);
          }}
          className="p-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            placeholder="Rename watchlist..."
            value={renameListVal}
            onChange={(e) => setRenameListVal(e.target.value)}
            autoFocus
            className="flex-1 h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px]"
          />
          <Button type="submit" size="sm" variant="primary">
            Save
          </Button>
          <Button type="button" size="sm" onClick={() => setRenamingList(false)}>
            Cancel
          </Button>
        </form>
      )}

      {/* Right Panel Mode Tabs: Watchlist | DOM & Tape | Data */}
      <div className="px-2 pt-1.5 border-b border-[var(--border-subtle)] flex items-center gap-1 bg-[var(--bg-elevated)]/40 shrink-0">
        <button
          type="button"
          onClick={() => setRightPanelTab('watchlist')}
          className={`flex-1 py-1.5 text-[11.5px] font-medium border-b-2 cursor-pointer transition-colors ${
            rightPanelTab === 'watchlist'
              ? 'border-[var(--color-accent)] text-[var(--color-accent)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Watchlist
        </button>
        <button
          type="button"
          onClick={() => setRightPanelTab('orderflow')}
          className={`flex-1 py-1.5 text-[11.5px] font-medium border-b-2 inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
            rightPanelTab === 'orderflow'
              ? 'border-[var(--color-accent)] text-[var(--color-accent)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>DOM</span>
        </button>
        <button
          type="button"
          onClick={() => setRightPanelTab('data')}
          className={`flex-1 py-1.5 text-[11.5px] font-medium border-b-2 inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
            rightPanelTab === 'data'
              ? 'border-[var(--color-accent)] text-[var(--color-accent)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Data</span>
        </button>
      </div>

      {rightPanelTab === 'orderflow' ? (
        <OrderFlowPanel />
      ) : rightPanelTab === 'data' ? (
        <DataWindowPanel
          symbolLabel={activeInst.symbol}
          candles={activeCandles}
          hoveredTime={hoveredTime}
        />
      ) : (
        <>
          {/* Filter + Flag Filter + Sort controls */}
          <div className="p-2 border-b border-[var(--border-subtle)] space-y-1.5 shrink-0">
            <Input
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              onClear={() => setFilterText('')}
              placeholder="Filter symbols..."
              leftIcon={<Search className="w-4 h-4" />}
            />
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setFlagFilter('all')}
                  className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                    flagFilter === 'all'
                      ? 'bg-[var(--bg-active)] text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  All
                </button>
                {FLAG_META.map((fm) => (
                  <button
                    key={fm.id}
                    type="button"
                    title={`Filter ${fm.label} flag`}
                    onClick={() =>
                      setFlagFilter((prev) => (prev === fm.id ? 'all' : fm.id))
                    }
                    className={`w-4 h-4 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                      flagFilter === fm.id ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: fm.hex }}
                    />
                  </button>
                ))}
              </div>
              <select
                aria-label="Sort watchlist"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as WatchlistSortMode)}
                className="h-6 px-1.5 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] cursor-pointer"
              >
                <option value="custom">Sort: Custom</option>
                <option value="flag">Sort: Flag</option>
                <option value="symbol">Sort: Symbol</option>
                <option value="price">Sort: Price</option>
                <option value="pct">Sort: 24h %</option>
              </select>
            </div>
          </div>

          {/* Column headers */}
          <div className="h-8 px-3 border-b border-[var(--border-subtle)] flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-muted)] shrink-0">
            <span className="flex-1 min-w-0">{t(language, 'symbol')}</span>
            <span className="w-[74px] text-right">{t(language, 'last')}</span>
            <span className="w-[54px] text-right hidden sm:block">{t(language, 'chg')}</span>
            <span className="w-[58px] text-right">{t(language, 'chgPct')}</span>
            <span className="w-11 shrink-0" />
          </div>

          {/* Rows */}
          <div className="flex-1 overflow-y-auto overscroll-contain min-h-0">
            {orderedSymbols.map((id) => {
              const inst = getInstrumentById(id);
              const quote = quotes[id];
              const isActive = id === activeSymbol;
              const isPinned = pinnedSymbols.includes(id);
              const flagColor = watchlistFlags[id];
              const flagHex = FLAG_META.find((f) => f.id === flagColor)?.hex;
              const pct = quote?.changePct24h ?? 0;
              const chg = quote?.change24h ?? 0;
              const isUp = pct >= 0;
              const prec = quote ? precisionFor(quote.price) : 2;
              const rawIdx = watchlist.indexOf(id);

              return (
                <div
                  key={id}
                  draggable={!qUpper && sortMode === 'custom' && flagFilter === 'all'}
                  onDragStart={() => setDragIndex(rawIdx)}
                  onDragOver={(e) => {
                    if (dragIndex !== null) e.preventDefault();
                  }}
                  onDrop={() => {
                    if (dragIndex !== null && rawIdx >= 0) {
                      reorderWatchlist(dragIndex, rawIdx);
                    }
                    setDragIndex(null);
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  onClick={() => handleSelectSymbol(id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectSymbol(id);
                    }
                  }}
                  className={`group min-h-[46px] sm:min-h-[40px] px-2.5 py-1.5 flex items-center gap-1.5 cursor-pointer border-b border-[var(--border-subtle)]/40 transition-colors ${
                    isActive ? 'bg-[var(--bg-active)]' : 'hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {!qUpper && sortMode === 'custom' && flagFilter === 'all' && (
                    <span
                      className="hidden sm:inline-flex text-[var(--text-muted)] opacity-0 group-hover:opacity-70 cursor-grab shrink-0"
                      title="Drag to reorder"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </span>
                  )}

                  <button
                    type="button"
                    title={flagColor ? `Flag: ${flagColor} (click to cycle)` : 'Add color flag'}
                    onClick={(e) => {
                      e.stopPropagation();
                      cycleFlag(id);
                    }}
                    className={`w-4 h-4 flex items-center justify-center rounded cursor-pointer shrink-0 transition-opacity ${
                      flagHex ? 'opacity-100' : 'opacity-25 group-hover:opacity-80'
                    }`}
                  >
                    <Flag
                      className="w-3 h-3"
                      style={flagHex ? { color: flagHex, fill: flagHex } : undefined}
                    />
                  </button>

                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[9.5px] font-bold text-white shrink-0"
                    style={{ backgroundColor: inst.badgeColor }}
                  >
                    {inst.shortCode.slice(0, 2)}
                  </span>

                  <div className="flex-1 min-w-0 flex items-center gap-1">
                    <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                      {inst.symbol}
                    </span>
                    {isPinned && (
                      <Pin className="w-3 h-3 text-[var(--color-accent)] shrink-0" />
                    )}
                  </div>

                  <div
                    className={`w-[74px] text-right font-mono-num text-[12.5px] font-medium text-[var(--text-primary)] px-1 shrink-0 transition-colors ${
                      tickFlashes[id] === 'up'
                        ? 'tv-tick-up'
                        : tickFlashes[id] === 'down'
                        ? 'tv-tick-down'
                        : ''
                    }`}
                  >
                    {quote ? formatPrice(quote.price) : '--'}
                  </div>

                  <div
                    className={`w-[54px] text-right font-mono-num text-[11.5px] shrink-0 hidden sm:block ${
                      quote
                        ? isUp
                          ? 'text-[var(--color-bull)]'
                          : 'text-[var(--color-bear)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {quote ? `${isUp ? '+' : ''}${chg.toFixed(prec)}` : '--'}
                  </div>

                  <div
                    className={`w-[58px] text-right font-mono-num text-[11.5px] font-medium shrink-0 ${
                      quote
                        ? isUp
                          ? 'text-[var(--color-bull)]'
                          : 'text-[var(--color-bear)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {quote ? `${isUp ? '+' : ''}${pct.toFixed(2)}%` : '--'}
                  </div>

                  <div className="w-11 flex items-center justify-end gap-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePinSymbol(id);
                      }}
                      title={isPinned ? 'Unpin' : 'Pin'}
                      aria-label={isPinned ? `Unpin ${inst.symbol}` : `Pin ${inst.symbol}`}
                      className={`p-1 rounded cursor-pointer ${
                        isPinned
                          ? 'text-[var(--color-accent)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    {watchlist.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeSymbolFromWatchlist(id);
                        }}
                        title="Remove"
                        aria-label={`Remove ${inst.symbol}`}
                        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </aside>
  );
};
