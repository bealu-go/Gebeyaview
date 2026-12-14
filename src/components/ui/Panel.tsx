import React from 'react';

export interface PanelProps {
  children: React.ReactNode;
  className?: string;
}

export const Panel: React.FC<PanelProps> = ({ children, className = '' }) => {
  return (
    <section
      className={`glass-surface border-[var(--border-subtle)] flex flex-col min-h-0 min-w-0 ${className}`}
    >
      {children}
    </section>
  );
};
