import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import { Button } from '../ui/Button';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: { section: string; items: { label: string; keys: string }[] }[] = [
  {
    section: 'Chart & Navigation',
    items: [
      { label: 'Quick Symbol Search', keys: 'Type A–Z  or  Ctrl + K  or  /' },
      { label: 'Step Watchlist Symbol Up / Down', keys: '↑  /  ↓  /  Space' },
      { label: 'Quick Change Interval', keys: 'Type 0–9  or  ,' },
      { label: 'Go to Date & Time', keys: 'Alt + G' },
      { label: 'Scroll Bars Left / Right', keys: '←  /  →  (Ctrl for fast)' },
      { label: 'Zoom In / Out', keys: '+  /  -' },
      { label: 'Reset Chart View', keys: 'Alt + R  (or double-click axis)' },
      { label: 'Add Alert at Price', keys: 'Alt + A' },
      { label: 'Open Chart Settings', keys: 'Ctrl + ,' },
    ],
  },
  {
    section: 'Scale & View',
    items: [
      { label: 'Toggle Logarithmic Scale', keys: 'Alt + L' },
      { label: 'Toggle Percentage Scale', keys: 'Alt + P' },
      { label: 'Invert Price Scale', keys: 'Alt + I' },
      { label: 'Hide / Show All Drawings', keys: 'Ctrl + Alt + H' },
      { label: 'Restore Maximized Split Pane', keys: 'Esc  (or double-click pane header)' },
    ],
  },
  {
    section: 'Drawing Tools & Modifiers',
    items: [
      { label: 'Straight / 45° / 90° Angle Lock', keys: 'Hold Shift + Draw / Resize' },
      { label: '1:1 Square / Circle Lock', keys: 'Hold Shift + Draw / Resize Shape' },
      { label: 'Axis-Locked Move (Horiz / Vert)', keys: 'Hold Shift + Drag Drawing' },
      { label: 'Temporary Magnet Snap Override', keys: 'Hold Ctrl / Cmd + Draw' },
      { label: 'Clone & Drag Copy', keys: 'Ctrl / Cmd + Drag Drawing' },
      { label: 'Quick Measure Ruler', keys: 'Shift + Click / Drag Chart' },
      { label: 'Undo / Redo Drawing', keys: 'Ctrl + Z  /  Ctrl + Y' },
      { label: 'Trend Line / Horizontal Line / Ray', keys: 'Alt + T  /  Alt + H  /  Alt + J' },
      { label: 'Vertical Line / Cross Line / Fib / Rect', keys: 'Alt + V / C / F / Shift + R' },
      { label: 'Cancel Tool / Deselect / Delete', keys: 'Esc  /  Delete' },
    ],
  },
  {
    section: 'Paper Trading',
    items: [
      { label: 'Open Order Ticket (Risk % & Brackets)', keys: 'Shift + T' },
      { label: 'Quick Buy Order', keys: 'Alt + Shift + B' },
      { label: 'Quick Sell Order', keys: 'Alt + Shift + S' },
    ],
  },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  open,
  onClose,
}) => {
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
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      className="fixed inset-0 z-[90] glass-backdrop flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[480px] max-h-[82vh] rounded-[var(--radius-lg)] glass-modal flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[var(--color-accent)]" />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)] m-0">
              Keyboard shortcuts
            </h2>
          </div>
          <Button size="xs" onClick={onClose} aria-label="Close shortcuts">
            <X className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {SHORTCUTS.map((grp) => (
            <div key={grp.section} className="space-y-1.5">
              <div className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {grp.section}
              </div>
              <div className="divide-y divide-[var(--border-subtle)]/60">
                {grp.items.map((item) => (
                  <div
                    key={item.label}
                    className="py-2 flex items-center justify-between gap-2 text-[13px]"
                  >
                    <span className="text-[var(--text-primary)]">{item.label}</span>
                    <kbd className="px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] text-[var(--text-secondary)] shrink-0">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
