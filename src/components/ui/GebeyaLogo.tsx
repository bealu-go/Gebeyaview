import React from 'react';

export type GebeyaColorway = 'brand' | 'teal' | 'blue' | 'gold' | 'violet' | 'coral' | 'mono';

const COLORWAY_HEX: Record<GebeyaColorway, string> = {
  brand: 'var(--color-brand-teal)',
  teal: 'var(--color-brand-teal)',
  blue: '#2962ff',
  gold: '#d4a017',
  violet: '#8b5cf6',
  coral: '#ef4444',
  mono: 'currentColor',
};

interface GebeyaLogoProps {
  size?: number;
  className?: string;
  colorway?: GebeyaColorway;
  showWordmark?: boolean;
  stacked?: boolean;
}

/**
 * Approved Gebeya (ገበያ) hexagonal G + ascending market arrow monogram
 * rendered in pure white (dark theme) or pure black (light theme).
 */
export const GebeyaLogo: React.FC<GebeyaLogoProps> = ({
  size = 22,
  className = '',
  colorway = 'brand',
  showWordmark = false,
  stacked = false,
}) => {
  const fill = COLORWAY_HEX[colorway];

  const mark = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      {/* Outer hexagonal G wrap */}
      <path
        d="M88 28L52 9L12 31V68L52 91V79L23 62V38L52 22L88 40V28Z"
        fill={fill}
        stroke={fill}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Inner ascending '1' / candle stem */}
      <path
        d="M52 35L36 44V51L40 53V67L52 74V35Z"
        fill={fill}
        stroke={fill}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Right breakout 'P' chevron */}
      <path
        d="M61 34L88 49V61L73 70V79L61 86V61L76 54L61 46V34Z"
        fill={fill}
        stroke={fill}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (!showWordmark) {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 ${className}`}
        style={{ width: size, height: size }}
      >
        {mark}
      </span>
    );
  }

  if (stacked) {
    return (
      <div className={`inline-flex flex-col items-center gap-1.5 select-none ${className}`}>
        {mark}
        <div className="text-center leading-tight">
          <div className="text-[16px] font-bold tracking-tight text-[var(--color-brand-teal)]">
            Gebeya
          </div>
          <div className="text-[14px] font-semibold text-[var(--text-secondary)]">
            ገበያ
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-1.5 select-none ${className}`}>
      {mark}
      <span className="text-[13.5px] font-bold tracking-tight text-[var(--color-brand-teal)] whitespace-nowrap">
        GEBEYA
      </span>
      <span className="text-[12px] font-semibold text-[var(--text-secondary)] whitespace-nowrap">
        ገበያ
      </span>
    </div>
  );
};
