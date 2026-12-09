# Source-Agnostic Market Data Layer

The data layer in `src/data/` and `src/utils/` is decoupled from React components and browser-specific rendering so it can be shared with or ported directly to Android (Kotlin) and Windows desktop wrappers.

## Provider Interface (`src/data/providers/MarketDataProvider.ts`)

Every market feed implements:

- `fetchCandles(opts)` — Historical OHLCV series normalized to UNIX seconds + display timezone offset.
- `subscribeCandles(opts, onCandle, onStatus)` — Streaming live bar updates returning an explicit cleanup function.
- `fetchQuotes(instruments)` & `subscribeQuotes(instruments, onQuote, lowBandwidth)` — 24h ticker snapshots and updates for the watchlist and scanner.
- `fetchOrderBook(instrument)` — Bid/ask levels and spread calculation.

## Active Adapters

1. `BinanceProvider` (`src/data/providers/BinanceProvider.ts`):
   - Connects to Binance REST (`/api/v3/klines`, `/api/v3/ticker/24hr`, `/api/v3/depth`) and WebSocket streams (`@kline_`, `@miniTicker`).
   - Supports **Low-Bandwidth Mode** (fetches 240 candles instead of 600 and polls on 12–15s intervals instead of holding open WebSocket streams).
   - Gracefully degrades if an upstream network call is unreachable.

2. `EthiopianLocalProvider` (`src/data/providers/EthiopianLocalProvider.ts`):
   - Reference adapter for Ethiopian FX (`NBE:USDETB`, `NBE:EURETB`), ECX coffee/sesame benchmarks (`ECX:SIDAMA`, `ECX:HUMERA`), Addis gold (`ET:GOLDETB`), and ESX preview (`ESX:ETHIOTEL`).
   - Ready to be swapped for an official NBE, ECX, or ESX REST/WebSocket endpoint without changing any UI or store logic.

## Adding a New Local Exchange Provider

1. Implement `MarketDataProvider` in `src/data/providers/<Exchange>Provider.ts`.
2. Add the provider ID to `ProviderId` in `src/types/market.ts`.
3. Register its instruments in `src/data/catalog.ts` and route its `provider` key inside `resolveProvider()` in `src/data/providers/ProviderRegistry.ts`.
