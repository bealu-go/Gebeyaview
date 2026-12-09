export type TimezoneId = 'ethiopia' | 'ny' | 'utc' | 'eat24' | 'dubai';

export interface TimezoneOption {
  id: TimezoneId;
  label: string;
  shortLabel: string;
  offsetHours: number;
  isEthiopianClock?: boolean;
}

export const TIMEZONE_OPTIONS: TimezoneOption[] = [
  {
    id: 'ethiopia',
    label: 'Ethiopia (ኢትዮጵያ · 12h)',
    shortLabel: 'ET · ኢትዮጵያ',
    offsetHours: 3,
    isEthiopianClock: true,
  },
  {
    id: 'ny',
    label: 'New York (EST · UTC-5)',
    shortLabel: 'NY (UTC-5)',
    offsetHours: -5,
  },
  {
    id: 'utc',
    label: 'London / UTC (UTC+0)',
    shortLabel: 'UTC',
    offsetHours: 0,
  },
  {
    id: 'eat24',
    label: 'East Africa 24h (UTC+3)',
    shortLabel: 'UTC+3',
    offsetHours: 3,
  },
  {
    id: 'dubai',
    label: 'Dubai (UTC+4)',
    shortLabel: 'UTC+4',
    offsetHours: 4,
  },
];

export function getTimezoneOption(id: TimezoneId): TimezoneOption {
  return TIMEZONE_OPTIONS.find((t) => t.id === id) ?? TIMEZONE_OPTIONS[0];
}

/**
 * Formats a UTC UNIX timestamp (in seconds) into Ethiopian traditional 12-hour time:
 * - 1:00 AM NY (UTC-5) = 06:00 UTC = 09:00 EAT -> 3:00 ከጠዋት (ketewat)
 * - 9:30 AM NY (UTC-5) = 14:30 UTC = 17:30 EAT -> 11:30 ከሰዓት (keseat)
 * - After 11:59 ከሰዓት (18:00+ EAT to 05:59 EAT) -> አመሻሽ (ameshash / night)
 */
export function formatEthiopianTime(utcSeconds: number): {
  timeStr: string;
  periodAmharic: string;
  fullStr: string;
  dateStr: string;
} {
  const eatDate = new Date((utcSeconds + 3 * 3600) * 1000);
  const eatHour24 = eatDate.getUTCHours();
  const min = eatDate.getUTCMinutes();
  const mm = String(min).padStart(2, '0');

  // Traditional Ethiopian clock shifts standard hours by 6 hours
  const ethHour = (eatHour24 + 6) % 12 || 12;

  let periodAmharic = 'አመሻሽ';
  if (eatHour24 >= 6 && eatHour24 < 12) {
    periodAmharic = 'ከጠዋት';
  } else if (eatHour24 >= 12 && eatHour24 < 18) {
    periodAmharic = 'ከሰዓት';
  } else {
    periodAmharic = 'አመሻሽ';
  }

  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const dateStr = `${months[eatDate.getUTCMonth()]} ${eatDate.getUTCDate()}`;
  const timeStr = `${ethHour}:${mm}`;

  return {
    timeStr,
    periodAmharic,
    fullStr: `${timeStr} ${periodAmharic}`,
    dateStr,
  };
}

/**
 * Formats a UTC UNIX timestamp (seconds) in the user's selected timezone.
 * Note: Lightweight Charts passes candle.time which already has tzOffsetHours added
 * if shifted, OR we keep candle.time as pure UTC seconds and format via localization!
 */
export function formatTimeInZone(utcSeconds: number, tzId: TimezoneId): string {
  const tz = getTimezoneOption(tzId);
  if (tz.isEthiopianClock) {
    const et = formatEthiopianTime(utcSeconds);
    return `${et.dateStr} · ${et.fullStr}`;
  }
  const d = new Date((utcSeconds + tz.offsetHours * 3600) * 1000);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()} · ${hh}:${mm}`;
}

export function formatShortClockInZone(utcSeconds: number, tzId: TimezoneId): string {
  const tz = getTimezoneOption(tzId);
  if (tz.isEthiopianClock) {
    return formatEthiopianTime(utcSeconds).fullStr;
  }
  const d = new Date((utcSeconds + tz.offsetHours * 3600) * 1000);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
