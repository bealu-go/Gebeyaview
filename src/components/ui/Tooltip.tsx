import React, { useState } from 'react';

export interface TooltipProps {
  label: string;
  children: React.ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  wrapperClassName?: string;
}

export const Tooltip: React.FC<TooltipProps> = ({
  label,
  children,
  side = 'bottom',
  wrapperClassName = 'relative inline-flex',
}) => {
  const [open, setOpen] = useState(false);

  const posClass =
    side === 'top'
      ? 'bottom-full left-1/2 -translate-x-1/2 mb-1.5'
      : side === 'left'
      ? 'right-full top-1/2 -translate-y-1/2 mr-1.5'
      : side === 'right'
      ? 'left-full top-1/2 -translate-y-1/2 ml-1.5'
      : 'top-full left-1/2 -translate-x-1/2 mt-1.5';

  return (
    <div
      className={wrapperClassName}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onPointerDown={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && (
        <div
          role="tooltip"
          className={`hidden md:block pointer-events-none absolute z-50 px-2 py-1 rounded-[var(--radius-sm)] bg-[var(--bg-popover)] text-[var(--text-primary)] text-[11px] font-medium whitespace-nowrap shadow-[var(--shadow-popover)] ${posClass}`}
        >
          {label}
        </div>
      )}
    </div>
  );
};
