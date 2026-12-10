import { ForexFactoryEvent } from '../types/market';

const FF_FEED_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';

function nyTodayUtcSeconds(nyHour: number, nyMin: number, dayOffset = 0): number {
  const now = new Date();
  const utcDayStart = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + dayOffset,
    0,
    0,
    0
  );
  // NY EST is UTC-5, so nyHour:nyMin EST = (nyHour + 5):nyMin UTC
  return Math.floor(utcDayStart / 1000) + (nyHour + 5) * 3600 + nyMin * 60;
}

function buildBuiltinForexFactoryEvents(): ForexFactoryEvent[] {
  return [
    {
      id: 'ff-1',
      title: 'Asian Session Open · Tokyo & London Pre-Open Liquidity',
      country: 'JPY',
      dateUtcSeconds: nyTodayUtcSeconds(1, 0, 0), // 1:00 AM NY -> 3:00 ከጠዋት Ethiopia
      impact: 'Medium',
      forecast: '0.25%',
      previous: '0.25%',
    },
    {
      id: 'ff-2',
      title: 'German & Eurozone CPI Flash Estimate y/y',
      country: 'EUR',
      dateUtcSeconds: nyTodayUtcSeconds(5, 0, 0), // 5:00 AM NY -> 7:00 ከሰዓት Ethiopia
      impact: 'High',
      forecast: '2.3%',
      previous: '2.2%',
      actual: '2.3%',
    },
    {
      id: 'ff-3',
      title: 'USD Core CPI m/m & Unemployment Claims',
      country: 'USD',
      dateUtcSeconds: nyTodayUtcSeconds(8, 30, 0), // 8:30 AM NY -> 10:30 ከሰዓት Ethiopia
      impact: 'High',
      forecast: '0.3%',
      previous: '0.3%',
    },
    {
      id: 'ff-4',
      title: 'NY Equities Open & Gold Spot Fix (9:30 NY)',
      country: 'USD',
      dateUtcSeconds: nyTodayUtcSeconds(9, 30, 0), // 9:30 AM NY -> 11:30 ከሰዓት Ethiopia
      impact: 'High',
      forecast: '242K',
      previous: '238K',
    },
    {
      id: 'ff-5',
      title: 'ISM Services PMI & Factory Orders m/m',
      country: 'USD',
      dateUtcSeconds: nyTodayUtcSeconds(10, 0, 0), // 10:00 AM NY -> 12:00 አመሻሽ Ethiopia
      impact: 'High',
      forecast: '53.4',
      previous: '52.9',
    },
    {
      id: 'ff-6',
      title: 'Crude Oil Inventories (EIA Weekly)',
      country: 'USD',
      dateUtcSeconds: nyTodayUtcSeconds(10, 30, 0), // 10:30 AM NY -> 12:30 አመሻሽ Ethiopia
      impact: 'Medium',
      forecast: '-1.4M',
      previous: '-2.1M',
    },
    {
      id: 'ff-7',
      title: 'FOMC Rate Statement & Fed Chair Press Briefing',
      country: 'USD',
      dateUtcSeconds: nyTodayUtcSeconds(14, 0, 0), // 2:00 PM NY -> 4:00 አመሻሽ Ethiopia
      impact: 'High',
      forecast: '4.50%',
      previous: '4.75%',
    },
    {
      id: 'ff-8',
      title: 'BoE Monetary Policy Summary & MPC Vote',
      country: 'GBP',
      dateUtcSeconds: nyTodayUtcSeconds(7, 0, 1), // Tomorrow 7:00 AM NY -> 9:00 ከሰዓት
      impact: 'High',
      forecast: '4.75%',
      previous: '4.75%',
    },
    {
      id: 'ff-9',
      title: 'Non-Farm Employment Change (NFP) & Avg Hourly Earnings',
      country: 'USD',
      dateUtcSeconds: nyTodayUtcSeconds(8, 30, 1),
      impact: 'High',
      forecast: '195K',
      previous: '182K',
    },
    {
      id: 'ff-10',
      title: 'Prelim UoM Consumer Sentiment & Inflation Expectations',
      country: 'USD',
      dateUtcSeconds: nyTodayUtcSeconds(10, 0, 1),
      impact: 'Medium',
      forecast: '73.2',
      previous: '71.8',
    },
  ];
}

export async function fetchForexFactoryEvents(): Promise<{
  events: ForexFactoryEvent[];
  sourceLabel: 'Live Calendar' | 'Built-in Calendar';
}> {
  const parseEvents = (data: Array<{
    title: string;
    country: string;
    date: string;
    impact: string;
    forecast?: string;
    previous?: string;
    actual?: string;
  }>): ForexFactoryEvent[] =>
    data
      .filter((item) => item.impact === 'High' || item.impact === 'Medium' || item.impact === 'Low')
      .slice(0, 40)
      .map((item, idx) => ({
        id: `ff-live-${idx}`,
        title: item.title,
        country: item.country,
        dateUtcSeconds: Math.floor(new Date(item.date).getTime() / 1000),
        impact: item.impact as 'High' | 'Medium' | 'Low',
        forecast: item.forecast || '--',
        previous: item.previous || '--',
        actual: item.actual || undefined,
      }));

  try {
    const proxyRes = await fetch('/api/news');
    if (proxyRes.ok) {
      const json = (await proxyRes.json()) as { events?: any[] };
      if (Array.isArray(json.events) && json.events.length > 0) {
        const mapped = parseEvents(json.events);
        if (mapped.length > 0) {
          return { events: mapped, sourceLabel: 'Live Calendar' };
        }
      }
    }
  } catch {
    // Fall through to direct fetch
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(FF_FEED_URL, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) throw new Error('Feed error');
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) throw new Error('Empty feed');
    const mapped = parseEvents(data);
    if (mapped.length === 0) throw new Error('No events');
    return { events: mapped, sourceLabel: 'Live Calendar' };
  } catch {
    return { events: buildBuiltinForexFactoryEvents(), sourceLabel: 'Built-in Calendar' };
  }
}
