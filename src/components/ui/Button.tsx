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
  const hasCustomPadding = /\b(?:px|p)-/.test(className);
  const sizeClasses =
    size === 'xs'
      ? `h-8 sm:h-7 ${hasCustomPadding ? '' : 'px-2.5'} text-[12.5px] sm:text-[12px]`
      : size === 'sm'
      ? `h-9 sm:h-8 ${hasCustomPadding ? '' : 'px-3'} text-[13.5px] sm:text-[13px]`
      : `h-10 sm:h-9 ${hasCustomPadding ? '' : 'px-4'} text-[14.5px] sm:text-[14px]`;

  const variantClasses = active
    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] border border-transparent'
    : variant === 'primary'
    ? 'bg-[var(--color-accent)] text-[var(--text-inverse)] hover:bg-[var(--color-accent-hover)] border border-transparent font-medium'
    : variant === 'secondary'
    ? 'bg-[var(--bg-elevated)] backdrop-blur-md text-[var(--text-primary)] border border-[var(--border-default)] shadow-[inset_0_1px_0_var(--glass-highlight)] hover:bg-[var(--bg-hover)]'
    : variant === 'danger'
    ? 'bg-[var(--color-bear-soft)] text-[var(--color-bear)] border border-transparent hover:opacity-90'
    : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-transparent';

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-sm)] font-medium whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.97] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${sizeClasses} ${variantClasses} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
