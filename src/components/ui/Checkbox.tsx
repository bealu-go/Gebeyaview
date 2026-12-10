import React from 'react';
import { Check } from 'lucide-react';

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}

export const Checkbox: React.FC<CheckboxProps> = ({
  checked,
  onChange,
  label,
  ariaLabel,
  disabled = false,
  className = '',
}) => {
  return (
    <label
      className={`inline-flex items-center gap-2 select-none ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      } ${className}`}
    >
      <span className="relative inline-flex items-center justify-center shrink-0">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-label={ariaLabel}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={`w-[17px] h-[17px] rounded-[4px] border flex items-center justify-center transition-all duration-150 ${
            checked
              ? 'bg-[var(--color-accent)] border-[var(--color-accent)] text-white shadow-[0_1px_2px_rgba(0,0,0,0.25)]'
              : 'bg-[var(--bg-input)] border-[var(--border-strong)] text-transparent hover:border-[var(--text-secondary)]'
          } peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--color-accent)]/50`}
        >
          <Check className="w-3 h-3 stroke-[2.75]" />
        </span>
      </span>
      {label !== undefined && (
        <span className="text-[13px] text-[var(--text-primary)] leading-tight">{label}</span>
      )}
    </label>
  );
};
