import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { fetchForexFactoryEvents } from '../../data/forexFactory';
import { useTerminalStore } from '../../store/useTerminalStore';
import { ForexFactoryEvent } from '../../types/market';
import { formatTimeInZone } from '../../utils/timezone';
import { Button } from '../ui/Button';

export const ForexFactoryNews: React.FC = () => {
  const { timezoneId, newsOpen, setNewsOpen } = useTerminalStore();

  const [events, setEvents] = useState<ForexFactoryEvent[]>([]);
  const [sourceLabel, setSourceLabel] = useState<string>('Forex Factory');
  const [loading, setLoading] = useState(true);
  const [currencyFilter, setCurrencyFilter] = useState<string>('ALL');
  const [impactFilter, setImpactFilter] = useState<'ALL' | 'High'>('ALL');

  const loadEvents = async () => {
    setLoading(true);
    const res = await fetchForexFactoryEvents();
    setEvents(res.events);
    setSourceLabel(res.sourceLabel);
    setLoading(false);
  };

  useEffect(() => {
    if (newsOpen && events.length === 0) {
      loadEvents();
    }
  }, [newsOpen, events.length]);

  useEffect(() => {
    if (!newsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNewsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [newsOpen, setNewsOpen]);

  const filtered = useMemo(() => {
    return events.filter((ev) => {
      if (currencyFilter !== 'ALL' && ev.country !== currencyFilter) return false;
      if (impactFilter === 'High' && ev.impact !== 'High') return false;
      return true;
    });
  }, [events, currencyFilter, impactFilter]);

  if (!newsOpen) return null;

  const currencies = ['ALL', 'USD', 'EUR', 'GBP', 'JPY'];

  const impactColor = (impact: ForexFactoryEvent['impact']) => {
    if (impact === 'High') return 'text-[var(--color-bear)]';
    if (impact === 'Medium') return 'text-[var(--color-warning)]';
    return 'text-[var(--text-muted)]';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Forex Factory News & Economic Calendar"
      className="fixed inset-0 top-11 z-40 glass-backdrop flex items-center justify-center p-2.5 sm:p-6 overscroll-contain overflow-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) setNewsOpen(false);
      }}
    >
      <div
        className="w-full max-w-[820px] max-h-[84vh] rounded-[var(--radius-lg)] glass-modal flex flex-col overflow-hidden touch-auto overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[15px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
              Forex Factory News
            </span>
            <span className="text-[12.5px] text-[var(--text-muted)]">
              · {sourceLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              size="xs"
              onClick={loadEvents}
              title="Refresh calendar"
              aria-label="Refresh Forex Factory calendar"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
            <Button
              size="xs"
              onClick={() => setNewsOpen(false)}
              title="Close news"
              aria-label="Close Forex Factory news"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="px-4 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {currencies.map((cur) => (
              <Button
                key={cur}
                size="xs"
                active={currencyFilter === cur}
                onClick={() => setCurrencyFilter(cur)}
              >
                {cur}
              </Button>
            ))}
          </div>

          <Button
            size="xs"
            active={impactFilter === 'High'}
            onClick={() =>
              setImpactFilter((f) => (f === 'High' ? 'ALL' : 'High'))
            }
          >
            High Impact Only
          </Button>
        </div>

        {/* Scrollable Economic Calendar Table (only this container scrolls) */}
        <div className="flex-1 overflow-y-auto overscroll-contain min-h-0">
          {loading && filtered.length === 0 ? (
            <div className="p-6 text-center text-[13.5px] text-[var(--text-muted)]">
              Loading economic calendar...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-6 text-center text-[13.5px] text-[var(--text-muted)]">
              No matching economic events for the selected filter.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] text-[12px] font-medium text-[var(--text-muted)]">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">Time</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Cur</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">Impact</th>
                  <th className="py-2.5 px-2.5">Event</th>
                  <th className="py-2.5 px-2.5 text-right whitespace-nowrap hidden sm:table-cell">
                    Actual
                  </th>
                  <th className="py-2.5 px-2.5 text-right whitespace-nowrap hidden sm:table-cell">
                    Forecast
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap hidden md:table-cell">
                    Previous
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]/50">
                {filtered.map((ev) => (
                  <tr key={ev.id} className="min-h-[42px] hover:bg-[var(--bg-hover)]/60">
                    <td className="px-3 py-2 font-mono-num text-[12px] text-[var(--text-secondary)] whitespace-nowrap">
                      {formatTimeInZone(ev.dateUtcSeconds, timezoneId)}
                    </td>
                    <td className="px-2 py-2 font-mono-num text-[12px] font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {ev.country}
                    </td>
                    <td
                      className={`px-2 py-2 text-[12px] font-semibold whitespace-nowrap ${impactColor(
                        ev.impact
                      )}`}
                    >
                      {ev.impact}
                    </td>
                    <td className="px-2.5 py-2 text-[13px] text-[var(--text-primary)]">
                      {ev.title}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono-num text-[12px] font-semibold text-[var(--text-primary)] whitespace-nowrap hidden sm:table-cell">
                      {ev.actual ?? '--'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono-num text-[12px] text-[var(--text-secondary)] whitespace-nowrap hidden sm:table-cell">
                      {ev.forecast}
                    </td>
                    <td className="px-3 py-2 text-right font-mono-num text-[12px] text-[var(--text-muted)] whitespace-nowrap hidden md:table-cell">
                      {ev.previous}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
