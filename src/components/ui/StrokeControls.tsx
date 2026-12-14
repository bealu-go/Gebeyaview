import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { LineStyleMode } from '../../types/market';

const WIDTH_OPTIONS = [1, 2, 3, 4];
const WIDE_WIDTH_OPTIONS = [1, 2, 3, 4, 6, 8];

const STYLE_OPTIONS: { id: LineStyleMode; label: string; dash?: string }[] = [
  { id: 'solid', label: 'Solid' },
  { id: 'dashed', label: 'Dashed', dash: '6 4' },
  { id: 'dotted', label: 'Dotted', dash: '2 3' },
  { id: 'dashdot', label: 'Dash-dot', dash: '7 3 2 3' },
];

export const StrokeLinePreview: React.FC<{
  width?: number;
  style?: LineStyleMode;
  className?: string;
}> = ({ width = 1.5, style = 'solid', className = 'w-8 h-3' }) => {
  const dash = STYLE_OPTIONS.find((s) => s.id === style)?.dash;
  return (
    <svg viewBox="0 0 36 12" className={className} aria-hidden="true">
      <line
        x1="2"
        y1="6"
        x2="34"
        y2="6"
        stroke="currentColor"
        strokeWidth={Math.min(8, Math.max(1, width))}
        strokeDasharray={dash}
        strokeLinecap="round"
      />
    </svg>
  );
};

interface WidthPickerProps {
  value: number;
  onChange: (w: number) => void;
  compact?: boolean;
  showCompactLabel?: boolean;
  allowWide?: boolean;
  ariaLabel?: string;
}

export const StrokeWidthPicker: React.FC<WidthPickerProps> = ({
  value,
  onChange,
  compact = false,
  showCompactLabel = false,
  allowWide = false,
  ariaLabel = 'Line thickness',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const widthOptions = allowWide ? WIDE_WIDTH_OPTIONS : WIDTH_OPTIONS;
  const maxWidth = allowWide ? 8 : 4;
  const rounded = Math.max(1, Math.min(maxWidth, Math.round(value || 1.5)));

  const updatePos = () => {
    if (!btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const w = 132;
    const h = widthOptions.length * 34 + 12;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left));
    const top = r.bottom + h + 8 <= window.innerHeight ? r.bottom + 5 : Math.max(8, r.top - h - 5);
    setCoords({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    updatePos();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(t) &&
        btnRef.current &&
        !btnRef.current.contains(t)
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
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        title={`${rounded}px`}
        onClick={() => setOpen((v) => !v)}
        className={`${
          compact
            ? 'h-6 px-1.5 gap-1 rounded-[5px]'
            : 'h-8 px-2.5 gap-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] hover:border-[var(--border-strong)]'
        } inline-flex items-center justify-between text-[var(--text-primary)] cursor-pointer transition-colors ${
          compact && open
            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
            : compact
            ? 'hover:bg-[var(--bg-hover)]'
            : ''
        }`}
      >
        <StrokeLinePreview width={rounded} className={compact ? 'w-5 h-3' : 'w-8 h-3'} />
        {(!compact || showCompactLabel) && (
          <span
            className={`font-mono-num ${
              compact ? 'text-[11px]' : 'text-[12px]'
            } text-[var(--text-secondary)]`}
          >
            {rounded}px
          </span>
        )}
        <ChevronDown className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: coords.top, left: coords.left }}
            onPointerDown={(e) => e.stopPropagation()}
            className="gebeya-drawing-ui pointer-events-auto fixed z-[140] w-[132px] rounded-[var(--radius-md)] glass-menu py-1 select-none"
          >
            {widthOptions.map((lw) => {
              const active = rounded === lw;
              return (
                <button
                  key={lw}
                  type="button"
                  onClick={() => {
                    onChange(lw);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 flex items-center justify-between gap-2 text-[12.5px] cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <StrokeLinePreview width={lw} className="w-12 h-3" />
                  <span className="font-mono-num text-[11.5px]">{lw}px</span>
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
};

interface StylePickerProps {
  value: LineStyleMode;
  onChange: (style: LineStyleMode) => void;
  compact?: boolean;
  ariaLabel?: string;
}

export const StrokeStylePicker: React.FC<StylePickerProps> = ({
  value,
  onChange,
  compact = false,
  ariaLabel = 'Line style',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const currentOpt = STYLE_OPTIONS.find((s) => s.id === value) ?? STYLE_OPTIONS[0];

  const updatePos = () => {
    if (!btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const w = 152;
    const h = 152;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left));
    const top = r.bottom + h + 8 <= window.innerHeight ? r.bottom + 5 : Math.max(8, r.top - h - 5);
    setCoords({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    updatePos();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(t) &&
        btnRef.current &&
        !btnRef.current.contains(t)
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
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        title={currentOpt.label}
        onClick={() => setOpen((v) => !v)}
        className={`${
          compact
            ? 'h-6 px-1.5 gap-1 rounded-[5px]'
            : 'h-8 px-2.5 gap-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] hover:border-[var(--border-strong)]'
        } inline-flex items-center justify-between text-[var(--text-primary)] cursor-pointer transition-colors ${
          compact && open
            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
            : compact
            ? 'hover:bg-[var(--bg-hover)]'
            : ''
        }`}
      >
        <StrokeLinePreview width={2} style={currentOpt.id} className={compact ? 'w-6 h-3' : 'w-9 h-3'} />
        {!compact && <span className="text-[12.5px]">{currentOpt.label}</span>}
        <ChevronDown className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: coords.top, left: coords.left }}
            onPointerDown={(e) => e.stopPropagation()}
            className="gebeya-drawing-ui pointer-events-auto fixed z-[140] w-[152px] rounded-[var(--radius-md)] glass-menu py-1 select-none"
          >
            {STYLE_OPTIONS.map((opt) => {
              const active = opt.id === currentOpt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onChange(opt.id);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 flex items-center justify-between gap-2.5 text-[12.5px] cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <StrokeLinePreview width={2} style={opt.id} className="w-7 h-3 shrink-0" />
                    <span>{opt.label}</span>
                  </span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
};
