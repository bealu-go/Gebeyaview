import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus } from 'lucide-react';

export type ColorPresetCategory =
  | 'canvas'
  | 'bull'
  | 'bear'
  | 'indicator'
  | 'session'
  | 'drawing';

// TradingView-precision 10x7 color matrix (grayscale row + 6 value tiers across 10 hues)
const SPECTRUM_ROWS: string[][] = [
  ['#ffffff', '#d4d4d8', '#b4b4bc', '#9898a0', '#787880', '#5c5c64', '#424248', '#262626', '#141414', '#000000'],
  ['#f23645', '#ff9800', '#ffeb3b', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63'],
  ['#fccbcd', '#ffe0b2', '#fff9c4', '#c8e6c9', '#ace5dc', '#b2ebf2', '#bbd9fb', '#d1c4e9', '#e1bee7', '#f8bbd0'],
  ['#faa1a4', '#ffcc80', '#fff59d', '#a5d6a7', '#70ccbd', '#80deea', '#90bff9', '#b39ddb', '#ce93d8', '#f48fb1'],
  ['#f77c80', '#ffb74d', '#fff176', '#81c784', '#42bdab', '#4dd0e1', '#5b9cf6', '#9575cd', '#ba68c8', '#f06292'],
  ['#f7525f', '#ffa726', '#ffee58', '#66bb6a', '#26a69a', '#26c6da', '#3179f5', '#7e57c2', '#ab47bc', '#ec407a'],
  ['#b22833', '#e65100', '#fbc02d', '#2e7d32', '#056656', '#00838f', '#1848cc', '#4527a0', '#6a1b9a', '#ad1457'],
  ['#801922', '#bf360c', '#f57f17', '#1b5e20', '#03453a', '#006064', '#0c3299', '#311b92', '#4a148c', '#880e4f'],
];

interface ColorPickerPopoverProps {
  value: string;
  fallbackColor?: string;
  onChange: (color: string) => void;
  presetCategory?: ColorPresetCategory;
  allowAuto?: boolean;
  ariaLabel: string;
  compact?: boolean;
  opacity?: number;
  onOpacityChange?: (opacity: number) => void;
  iconVariant?: 'swatch' | 'stroke' | 'fill' | 'text';
}

export const ColorPickerPopover: React.FC<ColorPickerPopoverProps> = ({
  value,
  fallbackColor = '#2962ff',
  onChange,
  allowAuto = false,
  ariaLabel,
  compact = false,
  opacity,
  onOpacityChange,
  iconVariant = 'swatch',
}) => {
  const [open, setOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(value || fallbackColor);
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const effectiveColor = value || fallbackColor;
  const hasOpacity = typeof opacity === 'number' && typeof onOpacityChange === 'function';

  useEffect(() => {
    setHexDraft(effectiveColor);
  }, [effectiveColor]);

  const updatePosition = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const popW = 248;
    const popH = hasOpacity ? 298 : 246;
    const left = Math.max(
      8,
      Math.min(window.innerWidth - popW - 8, rect.left)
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
    const onDocDown = (e: PointerEvent) => {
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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    const onScroll = () => updatePosition();
    document.addEventListener('pointerdown', onDocDown);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onScroll);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onDocDown);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, hasOpacity]);

  const opacityFrac = hasOpacity ? Math.max(0, Math.min(100, opacity)) / 100 : 1;

  return (
    <>
      {iconVariant === 'swatch' ? (
        <button
          ref={btnRef}
          type="button"
          aria-label={ariaLabel}
          title={ariaLabel}
          onClick={() => setOpen((v) => !v)}
          className={`${
            compact ? 'w-6 h-6' : 'w-7 h-7'
          } rounded-[6px] border cursor-pointer shrink-0 transition-all relative overflow-hidden ${
            open
              ? 'border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/45'
              : 'border-[var(--border-strong)] hover:border-[var(--text-secondary)]'
          }`}
          style={{
            backgroundImage:
              'linear-gradient(45deg, rgba(128,128,128,0.22) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.22) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.22) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.22) 75%)',
            backgroundSize: '8px 8px',
            backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
          }}
        >
          <span
            className="absolute inset-0"
            style={{ backgroundColor: effectiveColor, opacity: opacityFrac }}
          />
          {allowAuto && !value && (
            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-white bg-black/35">
              A
            </span>
          )}
        </button>
      ) : (
        <button
          ref={btnRef}
          type="button"
          aria-label={ariaLabel}
          title={ariaLabel}
          onClick={() => setOpen((v) => !v)}
          className={`w-7 h-7 rounded-[6px] flex flex-col items-center justify-center gap-[2px] cursor-pointer shrink-0 transition-colors ${
            open
              ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
              : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          {iconVariant === 'stroke' && (
            <svg viewBox="0 0 16 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3">
              <path d="M10.8 1.6l2.4 2.4-7.4 7.4-3 .6.6-3z" />
            </svg>
          )}
          {iconVariant === 'fill' && (
            <svg viewBox="0 0 16 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3">
              <path d="M3.2 7.5L8 2.7l4.6 4.6-4.8 4.8z" />
              <path d="M5.5 2l2.5 2.5" />
              <path d="M13.5 9.6c.7.9.9 1.6.9 2.1a1.2 1.2 0 0 1-2.4 0c0-.5.2-1.2.9-2.1z" fill="currentColor" stroke="none" />
            </svg>
          )}
          {iconVariant === 'text' && (
            <span className="text-[12.5px] font-serif font-semibold leading-none tracking-tight">T</span>
          )}
          <span
            className="w-4 h-[2.5px] rounded-full border border-white/15"
            style={{ backgroundColor: effectiveColor, opacity: Math.max(0.25, opacityFrac) }}
          />
        </button>
      )}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popRef}
            style={{ top: coords.top, left: coords.left }}
            onPointerDown={(e) => e.stopPropagation()}
            className="gebeya-drawing-ui pointer-events-auto fixed z-[140] w-[248px] rounded-[var(--radius-md)] glass-menu p-3 space-y-2.5 select-none"
          >
            {/* Spectrum 10x8 Swatch Grid */}
            <div className="space-y-1">
              {SPECTRUM_ROWS.map((row, rIdx) => (
                <div
                  key={rIdx}
                  className={`grid grid-cols-10 gap-1 ${rIdx === 0 ? 'pb-1' : ''}`}
                >
                  {row.map((col) => {
                    const selected =
                      effectiveColor.toLowerCase() === col.toLowerCase() &&
                      (!allowAuto || Boolean(value));
                    return (
                      <button
                        key={`${rIdx}-${col}`}
                        type="button"
                        title={col.toUpperCase()}
                        aria-label={`Select color ${col}`}
                        onClick={() => {
                          onChange(col);
                          if (!hasOpacity) setOpen(false);
                        }}
                        className={`w-[18px] h-[18px] rounded-[3px] cursor-pointer transition-transform hover:scale-110 ${
                          selected
                            ? 'ring-2 ring-white shadow-[0_0_0_1px_#2962ff]'
                            : 'border border-white/10'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <label
                  title="Pick custom color"
                  className="w-6 h-6 rounded-[4px] bg-[var(--bg-input)] border border-[var(--border-default)] hover:border-[var(--border-strong)] flex items-center justify-center cursor-pointer relative overflow-hidden shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--text-primary)] pointer-events-none" />
                  <input
                    type="color"
                    aria-label={`${ariaLabel} custom`}
                    value={/^#[0-9a-f]{6}$/i.test(effectiveColor) ? effectiveColor : '#2962ff'}
                    onChange={(e) => onChange(e.target.value)}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </label>

                <input
                  type="text"
                  aria-label="Hex color code"
                  value={hexDraft.toUpperCase()}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setHexDraft(raw);
                    if (/^#[0-9a-f]{6}$/i.test(raw)) {
                      onChange(raw.toLowerCase());
                    }
                  }}
                  onBlur={() => setHexDraft(effectiveColor)}
                  className="w-[74px] h-6 px-1.5 rounded-[4px] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[11.5px] font-mono-num text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                />
              </div>

              {allowAuto && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    if (!hasOpacity) setOpen(false);
                  }}
                  className={`px-2 h-6 rounded-[4px] text-[11.5px] cursor-pointer transition-colors ${
                    !value
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Auto
                </button>
              )}
            </div>

            {hasOpacity && (
              <div className="pt-1 border-t border-[var(--border-subtle)] space-y-1">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="text-[var(--text-secondary)]">Opacity</span>
                  <span className="font-mono-num text-[var(--text-primary)]">{opacity}%</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    aria-label={`${ariaLabel} opacity`}
                    value={opacity}
                    onChange={(e) => onOpacityChange?.(Number(e.target.value))}
                    className="tv-slider flex-1"
                  />
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
