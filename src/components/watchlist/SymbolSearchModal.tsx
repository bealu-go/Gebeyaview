import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { searchMarketCatalog } from '../../data/providers/ProviderRegistry';
import { t } from '../../i18n/translations';
import { useTerminalStore } from '../../store/useTerminalStore';
import { AssetClass, Instrument } from '../../types/market';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface SymbolSearchModalProps {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
}

const CATEGORIES: { id: 'All' | AssetClass; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'Crypto', label: 'Crypto' },
  { id: 'Commodities', label: 'Commodities' },
  { id: 'Forex', label: 'Forex' },
  { id: 'Indices', label: 'Indices' },
  { id: 'Stocks', label: 'Stocks' },
];

export const SymbolSearchModal: React.FC<SymbolSearchModalProps> = ({
  open,
  initialQuery = '',
  onClose,
}) => {
  const { language, watchlist, setActiveSymbol, addSymbolToWatchlist } =
    useTerminalStore();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | AssetClass>('All');
  const [results, setResults] = useState<Instrument[]>([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const watchedSet = useMemo(() => new Set(watchlist), [watchlist]);

  useEffect(() => {
    if (!open) return;
    setQuery(initialQuery);
    setTimeout(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }, 20);
  }, [open, initialQuery]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setSearching(true);
    searchMarketCatalog(query).then((list) => {
      if (!active) return;
      setResults(list);
      setSearching(false);
    });
    return () => {
      active = false;
    };
  }, [query, open]);

  const filteredResults = useMemo(() => {
    if (category === 'All') return results;
    return results.filter((r) => r.assetClass === category);
  }, [results, category]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'Enter' && filteredResults.length > 0) {
        e.preventDefault();
        setActiveSymbol(filteredResults[0].id);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filteredResults, setActiveSymbol, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Symbol search"
      className="fixed inset-0 z-50 glass-backdrop flex items-start justify-center pt-[9vh] px-4 overscroll-contain overflow-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[600px] rounded-[var(--radius-lg)] glass-modal overflow-hidden flex flex-col max-h-[82vh] touch-auto overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] m-0">
            Symbol Search
          </h2>
          <Button size="xs" onClick={onClose} aria-label="Close search">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-3 border-b border-[var(--border-subtle)] space-y-2.5">
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery('')}
            placeholder={t(language, 'searchPlaceholder')}
            leftIcon={<Search className="w-4 h-4" />}
          />

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3 py-1.5 rounded-[var(--radius-sm)] text-[12.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  category === cat.id
                    ? 'bg-[var(--color-accent)] text-white'
                    : 'bg-[var(--bg-elevated)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]/40">
          {searching && filteredResults.length === 0 ? (
            <div className="p-6 text-center text-[13.5px] text-[var(--text-muted)]">
              Searching...
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="p-6 text-center text-[13.5px] text-[var(--text-muted)]">
              {t(language, 'noResults')}
            </div>
          ) : (
            filteredResults.map((inst) => {
              const inWatch = watchedSet.has(inst.id);
              return (
                <div
                  key={inst.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                  onClick={() => {
                    setActiveSymbol(inst.id);
                    onClose();
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                      style={{ backgroundColor: inst.badgeColor }}
                    >
                      {inst.shortCode.slice(0, 3)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                        {inst.symbol}
                      </div>
                      <div className="text-[12px] text-[var(--text-secondary)] truncate">
                        {inst.displayName} · {inst.assetClass} · {inst.exchange}
                      </div>
                    </div>
                  </div>

                  <Button
                    size="xs"
                    variant={inWatch ? 'secondary' : 'primary'}
                    onClick={(e) => {
                      e.stopPropagation();
                      addSymbolToWatchlist(inst.id);
                    }}
                  >
                    {inWatch ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{t(language, 'inWatchlist')}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t(language, 'addToWatchlist')}</span>
                      </>
                    )}
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
