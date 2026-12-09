import React, { useEffect, useRef, useState } from 'react';
import { Palette } from 'lucide-react';

export type ColorPresetCategory =
  | 'canvas'
  | 'bull'
  | 'bear'
  | 'indicator'
  | 'session'
  | 'drawing';

const PRESETS: Record<ColorPresetCategory, string[]> = {
  canvas: [
    '#0b0e14',
    '#131722',
    '#1e222d',
    '#0f172a',
    '#18181b',
    '#000000',
    '#ffffff',
    '#f8fafc',
    '#f1f5f9',
    '#e2e8f0',
    '#d1d5db',
    '#1e293b',
  ],
  bull: [
    '#089981',
    '#26a69a',
    '#22c55e',
    '#10b981',
    '#00e676',
    '#2962ff',
    '#06b6d4',
    '#38bdf8',
    '#facc15',
    '#ffffff',
  ],
  bear: [
    '#f23645',
    '#ef5350',
    '#ef4444',
    '#dc2626',
    '#ec4899',
    '#f97316',
    '#f59e0b',
    '#a855f7',
    '#6366f1',
    '#787b86',
  ],
  indicator: [
    '#2962ff',
    '#3b82f6',
    '#0ea5e9',
    '#06b6d4',
    '#22c55e',
    '#089981',
    '#eab308',
    '#f59e0b',
    '#f97316',
    '#f23645',
    '#ec4899',
    '#a855f7',
    '#ffffff',
    '#787b86',
  ],
  session: [
    '#2962ff',
    '#089981',
    '#f23645',
    '#f59e0b',
    '#eab308',
    '#a855f7',
    '#06b6d4',
    '#22c55e',
    '#ec4899',
    '#64748b',
  ],
  drawing: [
    '#2962ff',
    '#f59e0b',
    '#eab308',
    '#089981',
    '#f23645',
    '#06b6d4',
    '#a855f7',
    '#ec4899',
    '#ffffff',
    '#787b86',
  ],
};

interface ColorPickerPopoverProps {
  value: string;
  fallbackColor?: string;
  onChange: (color: string) => void;
  presetCategory: ColorPresetCategory;
  allowAuto?: boolean;
  ariaLabel: string;
  compact?: boolean;
}

export const ColorPickerPopover: React.FC<ColorPickerPopoverProps> = ({
  value,
  fallbackColor = '#2962ff',
  onChange,
  presetCategory,
  allowAuto = false,
  ariaLabel,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const effectiveColor = value || fallbackColor;
  const presets = PRESETS[presetCategory];

  const updatePosition = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const popW = 204;
    const popH = 152;
    const left = Math.max(
      8,
      Math.min(window.innerWidth - popW - 8, rect.right - popW)
    );
    const fitsBelow = rect.bottom + popH + 8 <= window.innerHeight;
    const top = fitsBelow
      ? rect.bottom + 6
      : Math.max(8, rect.top - popH - 6);
    setCoords({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popRef.current &&
        !popRef.current.contains(target) &&
        btnRef.current &&
        !btnRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onScroll = () => updatePosition();
    document.addEventListener('mousedown', onDocDown);
    window.addEventListener('resize', onScroll);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        title={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={`${
          compact ? 'w-6 h-5' : 'w-7 h-6'
        } rounded-[var(--radius-sm)] border border-[var(--border-strong)] cursor-pointer shrink-0 transition-transform hover:scale-105 relative overflow-hidden`}
        style={{ backgroundColor: effectiveColor }}
      >
        {allowAuto && !value && (
          <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold text-white/90 bg-black/25">
            A
          </span>
        )}
      </button>

      {open && (
        <div
          ref={popRef}
          style={{ top: coords.top, left: coords.left }}
          className="fixed z-[80] w-[204px] rounded-[var(--radius-md)] bg-[var(--bg-popover)] border border-[var(--border-subtle)] shadow-[var(--shadow-popover)] p-2.5 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Suggested Colors
            </span>
            <span className="text-[10px] font-mono-num text-[var(--text-muted)]">
              {value ? value.toUpperCase() : 'AUTO'}
            </span>
          </div>

          <div className="grid grid-cols-6 gap-1.5">
            {presets.map((col) => {
              const selected =
                effectiveColor.toLowerCase() === col.toLowerCase() &&
                (!allowAuto || Boolean(value));
              return (
                <button
                  key={col}
                  type="button"
                  title={col}
                  aria-label={`Select color ${col}`}
                  onClick={() => {
                    onChange(col);
                    setOpen(false);
                  }}
                  className={`w-6 h-6 rounded-[var(--radius-sm)] border cursor-pointer transition-transform hover:scale-110 ${
                    selected
                      ? 'ring-2 ring-[var(--color-accent)] border-white'
                      : 'border-[var(--border-default)]'
                  }`}
                  style={{ backgroundColor: col }}
                />
              );
            })}
          </div>

          <div className="pt-1.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-1.5">
            <label className="flex items-center gap-1.5 px-2 py-1 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] hover:border-[var(--border-strong)] cursor-pointer text-[11px] text-[var(--text-primary)]">
              <Palette className="w-3 h-3 text-[var(--text-secondary)]" />
              <span>Custom</span>
              <input
                type="color"
                aria-label={`${ariaLabel} custom`}
                value={effectiveColor}
                onChange={(e) => onChange(e.target.value)}
                className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
              />
            </label>

            {allowAuto && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className={`px-2 py-1 rounded-[var(--radius-sm)] text-[11px] cursor-pointer transition-colors ${
                  !value
                    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Auto
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
};
