import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  options: SelectOption[];
  value?: string;
  onChange?: (e: { target: { value: string } }) => void;
  onValueChange?: (value: string) => void;
  className?: string;
  disabled?: boolean;
  'aria-label'?: string;
  id?: string;
  placeholder?: string;
}

export const Select: React.FC<SelectProps> = ({
  options,
  value,
  onChange,
  onValueChange,
  className = '',
  disabled = false,
  'aria-label': ariaLabel,
  id,
  placeholder = 'Select...',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 140,
  });

  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.value === value);

  const updateCoords = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const width = Math.max(rect.width, 132);
    const estH = Math.min(248, options.length * 34 + 12);
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left));
    const fitsBelow = rect.bottom + estH + 8 <= window.innerHeight;
    const top = fitsBelow
      ? rect.bottom + 4
      : Math.max(8, rect.top - estH - 4);
    setCoords({ top, left, width });
  };

  useEffect(() => {
    if (!open) return;
    updateCoords();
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
    const onScroll = () => updateCoords();

    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onScroll);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, options.length]);

  const handleSelect = (val: string) => {
    setOpen(false);
    onValueChange?.(val);
    onChange?.({ target: { value: val } });
  };

  const hasCustomPadding = /\b(?:px|p)-/.test(className);

  return (
    <>
      <button
        ref={btnRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`h-9 sm:h-8 rounded-[var(--radius-sm)] bg-[var(--bg-input)] backdrop-blur-md border transition-colors inline-flex items-center justify-between gap-2 text-left text-[13.5px] sm:text-[13px] text-[var(--text-primary)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          hasCustomPadding ? '' : 'px-2.5'
        } ${
          open
            ? 'border-[var(--color-accent)] ring-1 ring-[var(--color-accent)]/35'
            : 'border-[var(--border-default)] hover:border-[var(--border-strong)]'
        } ${className}`}
      >
        <span className="truncate">{selectedOption?.label ?? placeholder}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[var(--color-accent)]' : ''
          }`}
        />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            style={{ top: coords.top, left: coords.left, minWidth: coords.width }}
            onPointerDown={(e) => e.stopPropagation()}
            className="gebeya-drawing-ui pointer-events-auto fixed z-[140] max-h-[248px] overflow-y-auto rounded-[var(--radius-md)] glass-menu py-1 select-none"
          >
            {options.map((opt) => {
              const isSel = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSel}
                  onClick={() => handleSelect(opt.value)}
                  className={`w-full px-3 py-1.5 flex items-center justify-between gap-3 text-[13px] text-left cursor-pointer transition-colors ${
                    isSel
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSel && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
};
