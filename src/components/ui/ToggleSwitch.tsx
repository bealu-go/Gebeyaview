import React from 'react';

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
  disabled = false,
  size = 'md',
}) => {
  const trackCls = size === 'sm' ? 'w-7 h-4' : 'w-8 h-[18px]';
  const knobCls = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`${trackCls} rounded-full p-0.5 transition-colors duration-150 inline-flex items-center shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
        checked
          ? 'bg-[var(--color-accent)] justify-end'
          : 'bg-[var(--border-strong)] justify-start'
      }`}
    >
      <span className={`${knobCls} rounded-full bg-white shadow-sm transition-transform`} />
    </button>
  );
};
