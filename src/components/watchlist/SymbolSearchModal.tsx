import React, { useEffect, useRef, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { searchMarketCatalog } from '../../data/providers/ProviderRegistry';
import { t } from '../../i18n/translations';
import { useTerminalStore } from '../../store/useTerminalStore';
import { Instrument } from '../../types/market';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface SymbolSearchModalProps {
  open: boolean;
  onClose: () => void;
}

export const SymbolSearchModal: React.FC<SymbolSearchModalProps> = ({
  open,
  onClose,
}) => {
  const { language, watchlist, setActiveSymbol, addSymbolToWatchlist } =
    useTerminalStore();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Instrument[]>([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const watchedSet = new Set(watchlist);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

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

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center pt-[10vh] px-4 touch-none overflow-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[540px] rounded-[var(--radius-lg)] bg-[var(--bg-popover)] shadow-[var(--shadow-modal)] overflow-hidden flex flex-col max-h-[70vh] touch-auto overscroll-contain">
        <div className="p-3 border-b border-[var(--border-subtle)] flex items-center gap-2">
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery('')}
            placeholder={t(language, 'searchPlaceholder')}
            leftIcon={<Search className="w-4 h-4" />}
          />
          <Button size="sm" onClick={onClose} aria-label="Close search">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]/50">
          {searching && results.length === 0 ? (
            <div className="p-6 text-center text-[12px] text-[var(--text-muted)]">
              Searching...
            </div>
          ) : results.length === 0 ? (
            <div className="p-6 text-center text-[12px] text-[var(--text-muted)]">
              {t(language, 'noResults')}
            </div>
          ) : (
            results.map((inst) => {
              const inWatch = watchedSet.has(inst.id);
              return (
                <div
                  key={inst.id}
                  className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)] cursor-pointer"
                  onClick={() => {
                    setActiveSymbol(inst.id);
                    onClose();
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                      style={{ backgroundColor: inst.badgeColor }}
                    >
                      {inst.shortCode.slice(0, 3)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                        {inst.symbol}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">
                        {inst.displayName} · {inst.exchange}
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
                        <Check className="w-3 h-3" />
                        <span>{t(language, 'inWatchlist')}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" />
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
