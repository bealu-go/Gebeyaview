import React from 'react';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
}

export const Select: React.FC<SelectProps> = ({ options, className = '', ...rest }) => {
  return (
    <select
      className={`h-8 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] px-2.5 text-[12px] text-[var(--text-primary)] focus:border-[var(--color-accent)] focus:outline-none cursor-pointer ${className}`}
      {...rest}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
};
