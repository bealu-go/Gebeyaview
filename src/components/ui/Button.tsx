import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'ghost' | 'secondary' | 'primary' | 'danger';
  size?: 'xs' | 'sm' | 'md';
  active?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'ghost',
  size = 'sm',
  active = false,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const sizeClasses =
    size === 'xs'
      ? 'h-7 px-2 text-[11px]'
      : size === 'sm'
      ? 'h-8 px-2.5 text-[12px]'
      : 'h-9 px-3.5 text-[13px]';

  const variantClasses = active
    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] border border-transparent'
    : variant === 'primary'
    ? 'bg-[var(--color-accent)] text-[var(--text-inverse)] hover:bg-[var(--color-accent-hover)] border border-transparent font-medium'
    : variant === 'secondary'
    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--bg-hover)]'
    : variant === 'danger'
    ? 'bg-[var(--color-bear-soft)] text-[var(--color-bear)] border border-transparent hover:opacity-90'
    : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-transparent';

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-sm)] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${sizeClasses} ${variantClasses} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
