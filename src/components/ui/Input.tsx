import React from 'react';
import { X } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  leftIcon?: React.ReactNode;
  onClear?: () => void;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ leftIcon, onClear, className = '', value, ...rest }, ref) => {
    const hasValue = typeof value === 'string' ? value.length > 0 : false;
    return (
      <div className="relative flex items-center w-full">
        {leftIcon && (
          <span className="pointer-events-none absolute left-2.5 text-[var(--text-muted)] flex items-center">
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          value={value}
          className={`w-full h-10 sm:h-9 rounded-[var(--radius-sm)] bg-[var(--bg-input)] backdrop-blur-md border border-[var(--border-default)] text-[14px] sm:text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--color-accent)] focus:outline-none transition-colors ${
            leftIcon ? 'pl-8' : 'pl-3'
          } ${hasValue && onClear ? 'pr-8' : 'pr-3'} ${className}`}
          {...rest}
        />
        {hasValue && onClear && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear input"
            className="absolute right-1.5 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
