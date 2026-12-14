import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const BINANCE_REST = 'https://api.binance.com/api/v3';
const FOREX_FACTORY_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';

const ALLOWED_INTERVALS = new Set([
  '1s',
  '1m',
  '5m',
  '15m',
  '30m',
  '1h',
  '2h',
  '4h',
  '1d',
  '1w',
]);

const DEFAULT_SCANNER_SYMBOLS = [
  'PAXGUSDT',
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'XRPUSDT',
  'ADAUSDT',
  'DOGEUSDT',
  'AVAXUSDT',
  'LINKUSDT',
  'DOTUSDT',
  'TONUSDT',
  'SUIUSDT',
  'LTCUSDT',
  'TRXUSDT',
  'NEARUSDT',
  'ATOMUSDT',
  'UNIUSDT',
  'APTUSDT',
  'ARBUSDT',
];

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const apiCache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const hit = apiCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    apiCache.delete(key);
    return null;
  }
  return hit.value as T;
}

function setCached<T>(key: string, value: T, ttlMs: number): void {
  if (apiCache.size > 400) {
    const firstKey = apiCache.keys().next().value;
    if (firstKey) apiCache.delete(firstKey);
  }
  apiCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 6000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Upstream HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function isValidSymbol(sym: string): boolean {
  return /^[A-Z0-9]{4,20}$/.test(sym);
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80:')) return true;
    if (lower.startsWith('ff')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateOrBlockedIp(lower.slice(7));
    }
    return false;
  }
  return true;
}

async function validateWebhookTarget(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTP/HTTPS webhook URLs are supported');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Credentials in webhook URL are not allowed');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Private or local hostnames are blocked');
  }
  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('Private or reserved IP targets are blocked');
    }
    return parsed;
  }
  const resolved = await dns.lookup(host, { all: true });
  if (!resolved.length || resolved.some((r) => isPrivateOrBlockedIp(r.address))) {
    throw new Error('Webhook hostname resolves to a blocked network range');
  }
  return parsed;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, serverTime: Date.now() });
  });

  app.get('/api/market/klines', async (req: Request, res: Response) => {
    const symbol = String(req.query.symbol ?? '').trim().toUpperCase();
    const interval = String(req.query.interval ?? '15m').trim();
    const rawLimit = Number(req.query.limit ?? 500);
    const limit = Math.max(10, Math.min(1000, Number.isFinite(rawLimit) ? Math.round(rawLimit) : 500));
    const rawEnd = req.query.endTime !== undefined ? Number(req.query.endTime) : undefined;
    const endTime = rawEnd !== undefined && Number.isFinite(rawEnd) && rawEnd > 0 ? Math.floor(rawEnd) : undefined;

    if (!isValidSymbol(symbol)) {
      res.status(400).json({ error: 'Invalid symbol' });
      return;
    }
    if (!ALLOWED_INTERVALS.has(interval)) {
      res.status(400).json({ error: 'Unsupported interval' });
      return;
    }

    const cacheKey = `klines:${symbol}:${interval}:${limit}:${endTime ?? 'latest'}`;
    const cached = getCached<{ candles: unknown[]; fetchedAt: number }>(cacheKey);
    if (cached) {
      res.json({ ...cached, source: 'binance', cached: true });
      return;
    }

    try {
      const qs = new URLSearchParams({
        symbol,
        interval,
        limit: String(limit),
      });
      if (endTime) qs.set('endTime', String(endTime));

      const raw = await fetchJsonWithTimeout<unknown[][]>(
        `${BINANCE_REST}/klines?${qs.toString()}`
      );
      const candles = raw
        .map((k) => ({
          time: Math.floor(Number(k[0]) / 1000),
          open: Number(k[1]),
          high: Number(k[2]),
          low: Number(k[3]),
          close: Number(k[4]),
          volume: Number(k[5]),
        }))
        .filter(
          (c) =>
            Number.isFinite(c.time) &&
            Number.isFinite(c.open) &&
            Number.isFinite(c.high) &&
            Number.isFinite(c.low) &&
            Number.isFinite(c.close) &&
            Number.isFinite(c.volume)
        );

      const payload = { candles, fetchedAt: Date.now() };
      const ttlMs = interval === '1s' || interval === '1m' || interval === '5m' ? 8000 : 25000;
      setCached(cacheKey, payload, ttlMs);
      res.json({ ...payload, source: 'binance', cached: false });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Market upstream error',
      });
    }
  });

  app.get('/api/market/tickers', async (req: Request, res: Response) => {
    const rawSyms = String(req.query.symbols ?? '').trim();
    const list = rawSyms
      ? rawSyms
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(isValidSymbol)
          .slice(0, 40)
      : DEFAULT_SCANNER_SYMBOLS;

    if (list.length === 0) {
      res.status(400).json({ error: 'No valid symbols requested' });
      return;
    }

    const cacheKey = `tickers:${list.join(',')}`;
    const cached = getCached<{ tickers: unknown[]; fetchedAt: number }>(cacheKey);
    if (cached) {
      res.json({ ...cached, source: 'binance', cached: true });
      return;
    }

    try {
      const url = `${BINANCE_REST}/ticker/24hr?symbols=${encodeURIComponent(
        JSON.stringify(list)
      )}`;
      const arr = await fetchJsonWithTimeout<unknown[]>(url);
      const payload = { tickers: arr, fetchedAt: Date.now() };
      setCached(cacheKey, payload, 5000);
      res.json({ ...payload, source: 'binance', cached: false });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Tickers upstream error',
      });
    }
  });

  app.get('/api/market/depth', async (req: Request, res: Response) => {
    const symbol = String(req.query.symbol ?? '').trim().toUpperCase();
    const rawLimit = Number(req.query.limit ?? 15);
    const limit = Math.max(5, Math.min(20, Number.isFinite(rawLimit) ? Math.round(rawLimit) : 15));

    if (!isValidSymbol(symbol)) {
      res.status(400).json({ error: 'Invalid symbol' });
      return;
    }

    const cacheKey = `depth:${symbol}:${limit}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json({ ...(cached as Record<string, unknown>), cached: true });
      return;
    }

    try {
      const data = await fetchJsonWithTimeout<{
        bids: [string, string][];
        asks: [string, string][];
      }>(`${BINANCE_REST}/depth?symbol=${encodeURIComponent(symbol)}&limit=${limit}`);
      const payload = { ...data, fetchedAt: Date.now(), source: 'binance' };
      setCached(cacheKey, payload, 2000);
      res.json({ ...payload, cached: false });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Depth upstream error',
      });
    }
  });

  app.get('/api/market/symbols', async (_req: Request, res: Response) => {
    const cacheKey = 'symbols:usdt';
    const cached = getCached<{ symbols: string[]; fetchedAt: number }>(cacheKey);
    if (cached) {
      res.json({ ...cached, cached: true });
      return;
    }

    try {
      const arr = await fetchJsonWithTimeout<Array<{ symbol: string }>>(
        `${BINANCE_REST}/ticker/price`
      );
      const symbols = arr
        .map((x) => x.symbol)
        .filter((s) => typeof s === 'string' && s.endsWith('USDT'));
      const payload = { symbols, fetchedAt: Date.now() };
      setCached(cacheKey, payload, 5 * 60 * 1000);
      res.json({ ...payload, cached: false });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Symbols upstream error',
      });
    }
  });

  app.get('/api/news', async (_req: Request, res: Response) => {
    const cacheKey = 'news:ff';
    const cached = getCached<{ events: unknown[]; fetchedAt: number }>(cacheKey);
    if (cached) {
      res.json({ ...cached, cached: true });
      return;
    }

    try {
      const events = await fetchJsonWithTimeout<unknown[]>(FOREX_FACTORY_URL, 5000);
      const payload = { events, fetchedAt: Date.now() };
      setCached(cacheKey, payload, 5 * 60 * 1000);
      res.json({ ...payload, cached: false });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'News upstream error',
      });
    }
  });

  app.post('/api/alerts/webhook', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      url?: unknown;
      symbol?: unknown;
      alertName?: unknown;
      condition?: unknown;
      value?: unknown;
      triggeredAt?: unknown;
      payload?: {
        symbolId?: unknown;
        symbol?: unknown;
        name?: unknown;
        alertName?: unknown;
        conditionType?: unknown;
        condition?: unknown;
        triggerValue?: unknown;
        value?: unknown;
        triggeredAt?: unknown;
      };
    };

    if (typeof body.url !== 'string' || !body.url.trim()) {
      res.status(400).json({ error: 'Missing webhook URL' });
      return;
    }

    let target: URL;
    try {
      target = await validateWebhookTarget(body.url.trim());
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Blocked webhook URL',
      });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const nested = body.payload ?? {};
      const rawVal = body.value ?? nested.triggerValue ?? nested.value ?? 0;
      const rawAt = body.triggeredAt ?? nested.triggeredAt ?? Date.now();
      const outboundPayload = {
        source: 'GebeyaView',
        symbol: String(body.symbol ?? nested.symbol ?? nested.symbolId ?? '').slice(0, 24),
        alertName: String(body.alertName ?? nested.alertName ?? nested.name ?? '').slice(0, 120),
        condition: String(body.condition ?? nested.condition ?? nested.conditionType ?? '').slice(0, 80),
        value: Number.isFinite(Number(rawVal)) ? Number(rawVal) : 0,
        triggeredAt: Number.isFinite(Number(rawAt)) ? Number(rawAt) : Date.now(),
      };
      const hookRes = await fetch(target.toString(), {
        method: 'POST',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'GebeyaView-AlertRelay/1.0',
        },
        body: JSON.stringify(outboundPayload),
      });
      res.json({ ok: hookRes.ok, status: hookRes.status });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Webhook delivery failed',
      });
    } finally {
      clearTimeout(timer);
    }
  });

  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve('dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GebeyaView server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
