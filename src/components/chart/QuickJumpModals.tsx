import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Clock, X } from 'lucide-react';
import { TIMEFRAMES } from '../../data/catalog';
import { Candle, Timeframe } from '../../types/market';
import { Button } from '../ui/Button';

interface ChangeIntervalModalProps {
  open: boolean;
  initialQuery: string;
  currentTimeframe: Timeframe;
  onSelect: (tf: Timeframe) => void;
  onClose: () => void;
}

const INTERVAL_ALIAS_MAP: Record<string, Timeframe> = {
  '1s': '1s',
  '5s': '5s',
  '15s': '15s',
  '1': '1m',
  '1m': '1m',
  '5': '5m',
  '5m': '5m',
  '15': '15m',
  '15m': '15m',
  '30': '30m',
  '30m': '30m',
  '60': '1h',
  '1h': '1h',
  h1: '1h',
  '120': '2h',
  '2h': '2h',
  h2: '2h',
  '240': '4h',
  '4h': '4h',
  h4: '4h',
  d: '1d',
  '1d': '1d',
  w: '1w',
  '1w': '1w',
};

export const ChangeIntervalModal: React.FC<ChangeIntervalModalProps> = ({
  open,
  initialQuery,
  currentTimeframe,
  onSelect,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery(initialQuery);
    const id = window.setTimeout(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }, 15);
    return () => window.clearTimeout(id);
  }, [open, initialQuery]);

  const trimmed = query.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!trimmed) return TIMEFRAMES;
    const exactId = INTERVAL_ALIAS_MAP[trimmed];
    return TIMEFRAMES.filter((tf) => {
      if (exactId && tf.id === exactId) return true;
      return (
        tf.id.toLowerCase().includes(trimmed) ||
        tf.label.toLowerCase().includes(trimmed) ||
        String(tf.seconds / 60).startsWith(trimmed)
      );
    }).sort((a, b) => {
      if (exactId && a.id === exactId) return -1;
      if (exactId && b.id === exactId) return 1;
      return 0;
    });
  }, [trimmed]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const exactId = INTERVAL_ALIAS_MAP[trimmed];
        const picked = exactId ?? matches[0]?.id;
        if (picked) {
          onSelect(picked);
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, trimmed, matches, onSelect, onClose]);

  if (!open) return null;

  const exactResolved = INTERVAL_ALIAS_MAP[trimmed];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Change interval"
      className="fixed inset-0 z-[85] glass-backdrop flex items-start justify-center pt-[16vh] px-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[340px] rounded-[var(--radius-lg)] glass-modal overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--color-accent)]" />
            <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
              Change interval
            </span>
          </div>
          <Button size="xs" onClick={onClose} aria-label="Close interval switcher">
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>

        <div className="p-3.5 space-y-3">
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type 1, 5, 15, 60, 4h, D, W..."
            className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--color-accent)]/70 font-mono-num text-[16px] font-semibold text-center text-[var(--text-primary)] focus:outline-none"
          />

          <div className="text-[11px] text-center text-[var(--text-muted)]">
            {exactResolved
              ? `Press Enter to switch to ${exactResolved.toUpperCase()}`
              : 'Type minutes (e.g. 15, 60, 240) or D / W, then Enter'}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {matches.map((tf) => {
              const active = tf.id === currentTimeframe;
              return (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => {
                    onSelect(tf.id);
                    onClose();
                  }}
                  className={`h-8 rounded-[var(--radius-sm)] font-mono-num text-[12.5px] font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--color-accent)] text-white'
                      : 'bg-[var(--bg-elevated)]/80 text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)]'
                  }`}
                >
                  {tf.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

interface GoToDateModalProps {
  open: boolean;
  candles: Candle[];
  onJumpToTime: (timeSec: number) => void;
  onClose: () => void;
}

export const GoToDateModal: React.FC<GoToDateModalProps> = ({
  open,
  candles,
  onJumpToTime,
  onClose,
}) => {
  const [dateStr, setDateStr] = useState('');
  const [timeStr, setTimeStr] = useState('00:00');

  useEffect(() => {
    if (!open) return;
    const refSec =
      candles.length > 0
        ? candles[Math.max(0, candles.length - 1)].time
        : Math.floor(Date.now() / 1000);
    const d = new Date(refSec * 1000);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const min = String(d.getUTCMinutes()).padStart(2, '0');
    setDateStr(`${yyyy}-${mm}-${dd}`);
    setTimeStr(`${hh}:${min}`);
  }, [open, candles]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const lastSec =
    candles.length > 0 ? candles[candles.length - 1].time : Math.floor(Date.now() / 1000);
  const firstSec = candles.length > 0 ? candles[0].time : lastSec;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateStr) return;
    const parsed = Date.parse(`${dateStr}T${timeStr || '00:00'}:00Z`);
    if (Number.isFinite(parsed)) {
      onJumpToTime(Math.floor(parsed / 1000));
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Go to date and time"
      className="fixed inset-0 z-[85] glass-backdrop flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[380px] rounded-[var(--radius-lg)] glass-modal overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[var(--color-accent)]" />
            <h2 className="text-[14.5px] font-semibold text-[var(--text-primary)] m-0">
              Go to Date & Time
            </h2>
          </div>
          <Button size="xs" onClick={onClose} aria-label="Close go to date">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <form onSubmit={submit} className="p-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11.5px] text-[var(--text-muted)] mb-1">
                Date (UTC)
              </label>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px] font-mono-num text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
              />
            </div>
            <div>
              <label className="block text-[11.5px] text-[var(--text-muted)] mb-1">
                Time (UTC)
              </label>
              <input
                type="time"
                value={timeStr}
                onChange={(e) => setTimeStr(e.target.value)}
                className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px] font-mono-num text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
              />
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[var(--text-muted)] mb-1.5">
              Quick jump
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: 'Start', sec: firstSec },
                { label: '-7D', sec: lastSec - 7 * 86400 },
                { label: '-24H', sec: lastSec - 86400 },
                { label: 'Latest', sec: lastSec },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    onJumpToTime(p.sec);
                    onClose();
                  }}
                  className="h-7 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/80 hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-[11.5px] font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button size="sm" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" variant="primary" type="submit">
              Go to Date
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
