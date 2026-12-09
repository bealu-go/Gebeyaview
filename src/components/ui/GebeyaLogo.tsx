import React from 'react';

interface GebeyaLogoProps {
  size?: number;
  className?: string;
}

export const GebeyaLogo: React.FC<GebeyaLogoProps> = ({
  size = 20,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden bg-[var(--color-accent-soft)] border border-[var(--color-accent)]/40 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="12" cy="12" r="11" fill="#131a29" />
        {/* Stylized ascending market bars inside circular mark */}
        <path
          d="M7 15.5V11.5M12 16.5V8.5M17 14V6.5"
          stroke="#2962ff"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="17" cy="6.5" r="1.4" fill="#089981" />
      </svg>
    </span>
  );
};
