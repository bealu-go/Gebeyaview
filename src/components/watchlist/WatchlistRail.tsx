import React from 'react';
import { Activity, BarChart3, PanelRightOpen } from 'lucide-react';
import { getInstrumentById } from '../../data/providers/ProviderRegistry';
import { t } from '../../i18n/translations';
import { useTerminalStore } from '../../store/useTerminalStore';
import { TickerQuote } from '../../types/market';
import { Tooltip } from '../ui/Tooltip';

interface WatchlistRailProps {
  quotes: Record<string, TickerQuote>;
}

export const WatchlistRail: React.FC<WatchlistRailProps> = ({ quotes }) => {
  const {
    language,
    activeSymbol,
    setActiveSymbol,
    setWatchlistOpen,
    setRightPanelTab,
    pinnedSymbols,
    watchlist,
  } = useTerminalStore();

  const orderedIds = Array.from(new Set([...pinnedSymbols, ...watchlist]));

  return (
    <aside
      aria-label="Collapsed watchlist rail"
      className="w-[var(--rail-width)] glass-bar border-l border-[var(--border-subtle)] flex flex-col items-center shrink-0 select-none"
    >
      <div className="w-full border-b border-[var(--border-subtle)] flex flex-col items-center py-1.5 gap-1 shrink-0">
        <Tooltip label={t(language, 'expandWatchlist')} side="left">
          <button
            type="button"
            onClick={() => {
              setRightPanelTab('watchlist');
              setWatchlistOpen(true);
            }}
            aria-label={t(language, 'expandWatchlist')}
            className="w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
          >
            <PanelRightOpen className="w-4 h-4" />
          </button>
        </Tooltip>
        <Tooltip label="Live DOM & Tape" side="left">
          <button
            type="button"
            onClick={() => {
              setRightPanelTab('orderflow');
              setWatchlistOpen(true);
            }}
            aria-label="Open DOM and Order Flow"
            className="w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--color-accent)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
          >
            <Activity className="w-4 h-4" />
          </button>
        </Tooltip>
        <Tooltip label="Data Window" side="left">
          <button
            type="button"
            onClick={() => {
              setRightPanelTab('data');
              setWatchlistOpen(true);
            }}
            aria-label="Open Data Window"
            className="w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--color-accent)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
          >
            <BarChart3 className="w-4 h-4" />
          </button>
        </Tooltip>
      </div>

      <div className="flex-1 w-full overflow-y-auto py-1.5 flex flex-col items-center gap-1">
        {orderedIds.map((id) => {
          const inst = getInstrumentById(id);
          const q = quotes[id];
          const isActive = id === activeSymbol;
          const pct = q?.changePct24h ?? 0;
          const isUp = pct >= 0;

          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveSymbol(id)}
              title={`${inst.symbol} · ${inst.displayName}`}
              className={`w-10 py-1.5 px-0.5 rounded-[var(--radius-sm)] flex flex-col items-center justify-center cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
                  : 'hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]'
              }`}
            >
              <span className="text-[11.5px] font-semibold tracking-tight truncate max-w-full">
                {inst.shortCode}
              </span>
              <span
                className={`font-mono-num text-[10.5px] leading-tight ${
                  q
                    ? isUp
                      ? 'text-[var(--color-bull)]'
                      : 'text-[var(--color-bear)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {q ? `${isUp ? '+' : ''}${pct.toFixed(1)}%` : '--'}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
};
