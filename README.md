# GEBEYA (ገበያ) — Market Observation Terminal

A multi-file React + TypeScript + Vite market observation platform tailored for Ethiopian traders.

## Features

- **Clean Chart Workspace**: Candlestick, bar, line, and area charts with volume, SMA (20), EMA (50), Bollinger Bands (20, 2), synchronized RSI (14) and MACD (12, 26, 9) sub-panes, crosshair OHLCV readout, and persistent horizontal/trendline drawing tools with no third-party chart watermark/logo.
- **Top-Right Watchlist**: Major pairs (`XAUUSD`, `BTCUSD`, `ETHUSD`, `SOLUSD`, `BNBUSD`, `XRPUSD`) on the right side, toggled from the top-right bar, collapsible to a narrow right ticker rail, horizontally resizable, drag-to-reorder, pinnable, and persisted in `localStorage`.
- **Ethiopian Amharic Clock & Timezones**: Switch between `Ethiopia (ኢትዮጵያ · 12h)`, `New York (UTC-5)`, `London (UTC)`, `UTC+3`, and `Dubai (UTC+4)` right from the top bar. Ethiopian mode formats chart ticks, crosshair times, and news timestamps in traditional Ethiopian time (`ከጠዋት` morning, `ከሰዓት` afternoon, `አመሻሽ` evening/night — e.g. `1:00 AM NY` → `3:00 ከጠዋት`, `9:30 AM NY` → `11:30 ከሰዓት`).
- **Built-in Forex Factory News**: Collapsible, resizable economic calendar panel with High/Medium/Low impact levels, currency filters (`USD`, `EUR`, `GBP`, `JPY`), and timezone-aware event times.

## Setup & Scripts

```bash
npm install
npm run dev      # Starts Vite dev server on http://0.0.0.0:3000
npm run lint     # Runs TypeScript type-checking (tsc --noEmit)
npm run build    # Builds production bundle into dist/
```
