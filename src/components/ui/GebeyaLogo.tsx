import React from 'react';

export type GebeyaColorway = 'teal' | 'blue' | 'gold' | 'violet' | 'coral' | 'mono';

const COLORWAY_HEX: Record<GebeyaColorway, string> = {
  teal: '#00c896',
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
 * derived from the official Gebeya colorway specification.
 */
export const GebeyaLogo: React.FC<GebeyaLogoProps> = ({
  size = 22,
  className = '',
  colorway = 'teal',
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
      {/* Left hexagonal G + inner ascending hook & central stem gap */}
      <path
        d="M50 6L12 28V72L50 94V53H44V74L22 61V39L50 23L79 39V28L50 6Z"
        fill={fill}
      />
      <path
        d="M50 31L31 42V55L38 51V46L50 39V69L56 72V35L50 31Z"
        fill={fill}
      />
      {/* Right upward breakout chevron completing the hexagonal G */}
      <path
        d="M62 34L88 49V61L62 76V64L77 55L62 46V34Z"
        fill={fill}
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
          <div className="text-[16px] font-bold tracking-tight text-[var(--text-primary)]">
            Gebeya
          </div>
          <div className="text-[14px] font-semibold text-[var(--color-brand-teal)]">
            ገበያ
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-1.5 select-none ${className}`}>
      {mark}
      <span className="text-[13.5px] font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
        GEBEYA
      </span>
      <span className="text-[12px] font-semibold text-[var(--color-brand-teal)] whitespace-nowrap">
        ገበያ
      </span>
    </div>
  );
};
