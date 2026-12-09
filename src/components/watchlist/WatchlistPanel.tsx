import React, { useState } from 'react';
import {
  FolderPlus,
  GripVertical,
  PanelRightClose,
  Pin,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { getInstrumentById } from '../../data/providers/ProviderRegistry';
import { t } from '../../i18n/translations';
import { useTerminalStore } from '../../store/useTerminalStore';
import { TickerQuote } from '../../types/market';
import { formatPrice, precisionFor } from '../../utils/indicators';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';

interface WatchlistPanelProps {
  quotes: Record<string, TickerQuote>;
  onOpenSearch: () => void;
  isDrawer?: boolean;
}

export const WatchlistPanel: React.FC<WatchlistPanelProps> = ({
  quotes,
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
    watchlist,
    watchlistsByName,
    activeWatchlistName,
    switchWatchlist,
    createWatchlist,
    pinnedSymbols,
    removeSymbolFromWatchlist,
    togglePinSymbol,
    reorderWatchlist,
  } = useTerminalStore();

  const [filterText, setFilterText] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [creatingList, setCreatingList] = useState(false);
  const [newListName, setNewListName] = useState('');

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
  const matchesFilter = (id: string) => {
    if (!qUpper) return true;
    const inst = getInstrumentById(id);
    return (
      id.toUpperCase().includes(qUpper) ||
      inst.symbol.toUpperCase().includes(qUpper) ||
      inst.displayName.toUpperCase().includes(qUpper)
    );
  };

  const orderedSymbols = [
    ...pinnedSymbols.filter((id) => watchlist.includes(id)),
    ...watchlist.filter((id) => !pinnedSymbols.includes(id)),
  ].filter(matchesFilter);

  const listNames = Object.keys(watchlistsByName);

  return (
    <aside
      aria-label={t(language, 'watchlist')}
      style={isDrawer ? undefined : { width: watchlistWidth }}
      className="relative h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] flex flex-col shrink-0 select-none w-[300px]"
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
      <div className="h-10 px-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-1.5 shrink-0">
        <div className="flex items-center gap-1 min-w-0">
          <Select
            aria-label="Active watchlist"
            value={activeWatchlistName}
            onChange={(e) => switchWatchlist(e.target.value)}
            options={listNames.map((n) => ({ value: n, label: n }))}
            className="h-7 text-[12px] font-semibold max-w-[140px]"
          />
          <Button
            size="xs"
            onClick={() => setCreatingList((v) => !v)}
            title="New watchlist"
            aria-label="Create new watchlist"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </Button>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            size="xs"
            onClick={onOpenSearch}
            title={t(language, 'addSymbol')}
            aria-label={t(language, 'addSymbol')}
          >
            <Plus className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="xs"
            onClick={() => setWatchlistOpen(false)}
            title={t(language, 'collapseWatchlist')}
            aria-label={t(language, 'collapseWatchlist')}
          >
            {isDrawer ? (
              <X className="w-3.5 h-3.5" />
            ) : (
              <PanelRightClose className="w-3.5 h-3.5" />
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
          className="p-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center gap-1.5 shrink-0"
        >
          <input
            type="text"
            placeholder="New watchlist name..."
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            autoFocus
            className="flex-1 h-7 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
          />
          <Button type="submit" size="xs" variant="primary">
            Add
          </Button>
        </form>
      )}

      {/* Filter input */}
      <div className="p-2 border-b border-[var(--border-subtle)] shrink-0">
        <Input
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          onClear={() => setFilterText('')}
          placeholder="Filter symbols..."
          leftIcon={<Search className="w-3.5 h-3.5" />}
        />
      </div>

      {/* Column headers */}
      <div className="h-7 px-3 border-b border-[var(--border-subtle)] flex items-center text-[11px] font-medium text-[var(--text-muted)] shrink-0">
        <span className="flex-1">{t(language, 'symbol')}</span>
        <span className="w-[74px] text-right">{t(language, 'last')}</span>
        <span className="w-[56px] text-right">{t(language, 'chg')}</span>
        <span className="w-[54px] text-right">{t(language, 'chgPct')}</span>
        <span className="w-9" />
      </div>

      {/* Rows */}
      <div className="flex-1 overflow-y-auto overscroll-contain min-h-0">
        {orderedSymbols.map((id) => {
          const inst = getInstrumentById(id);
          const quote = quotes[id];
          const isActive = id === activeSymbol;
          const isPinned = pinnedSymbols.includes(id);
          const pct = quote?.changePct24h ?? 0;
          const chg = quote?.change24h ?? 0;
          const isUp = pct >= 0;
          const prec = quote ? precisionFor(quote.price) : 2;
          const rawIdx = watchlist.indexOf(id);

          return (
            <div
              key={id}
              draggable={!qUpper}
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
              className={`group h-9 px-2.5 flex items-center gap-1.5 cursor-pointer border-b border-[var(--border-subtle)]/40 transition-colors ${
                isActive ? 'bg-[var(--bg-active)]' : 'hover:bg-[var(--bg-hover)]'
              }`}
            >
              {!qUpper && (
                <span
                  className="text-[var(--text-muted)] opacity-0 group-hover:opacity-70 cursor-grab shrink-0"
                  title="Drag to reorder"
                >
                  <GripVertical className="w-3 h-3" />
                </span>
              )}

              <span
                className="w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-white shrink-0"
                style={{ backgroundColor: inst.badgeColor }}
              >
                {inst.shortCode.slice(0, 2)}
              </span>

              <div className="flex-1 min-w-0 flex items-center gap-1">
                <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                  {inst.symbol}
                </span>
                {isPinned && (
                  <Pin className="w-2.5 h-2.5 text-[var(--color-accent)] shrink-0" />
                )}
              </div>

              <div className="w-[74px] text-right font-mono-num text-[12px] font-medium text-[var(--text-primary)] shrink-0">
                {quote ? formatPrice(quote.price) : '--'}
              </div>

              <div
                className={`w-[56px] text-right font-mono-num text-[11px] shrink-0 ${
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
                className={`w-[54px] text-right font-mono-num text-[11px] font-medium shrink-0 ${
                  quote
                    ? isUp
                      ? 'text-[var(--color-bull)]'
                      : 'text-[var(--color-bear)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {quote ? `${isUp ? '+' : ''}${pct.toFixed(2)}%` : '--'}
              </div>

              <div className="w-9 flex items-center justify-end gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePinSymbol(id);
                  }}
                  title={isPinned ? 'Unpin' : 'Pin'}
                  className={`p-0.5 rounded cursor-pointer ${
                    isPinned
                      ? 'text-[var(--color-accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Pin className="w-3 h-3" />
                </button>
                {watchlist.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeSymbolFromWatchlist(id);
                    }}
                    title="Remove"
                    className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
