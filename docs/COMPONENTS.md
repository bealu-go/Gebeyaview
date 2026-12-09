# Component Architecture

## Design System Primitives (`src/components/ui/`)

All components consume semantic CSS custom properties from `src/styles/tokens.css` so dark/light theming and future mobile/desktop ports share identical contracts:

- `Button`: Variants (`ghost`, `secondary`, `primary`, `danger`) and sizes (`xs`, `sm`, `md`) with single-line enforcement and active states.
- `Input`: Compact terminal input supporting leading icons and one-click clear.
- `Select`: Native-accessible dropdown styled to terminal surface tokens.
- `Panel`: Flex-safe container with restrained hairline borders.
- `Tooltip`: Non-intrusive hover/focus tooltip.

## Layout Shell (`src/components/layout/` & `src/App.tsx`)

- `TopBar`: Single-row header containing brand wordmark, global symbol search trigger (`⌘K` / `/`), timeframe buttons, real connection status indicator, panel toggles, EN/አማ switcher, theme toggle, and Settings trigger.
- `MobileNavBar`: Compact bottom navigation (`Chart`, `Watchlist`, `Scanner`, `Depth`) for viewports `< 1024px` with `>= 44px` touch targets.

## Feature Modules

- `src/components/watchlist/WatchlistPanel.tsx` & `WatchlistRail.tsx`: Expanded resizable panel with custom groups, pinned symbols, drag-to-reorder, and collapsed narrow ticker rail.
- `src/components/watchlist/SymbolSearchModal.tsx`: Global instrument lookup across local benchmarks and Binance USDT pairs.
- `src/components/chart/ChartWorkspace.tsx` & `LightweightChartCanvas.tsx`: Symbol header, toolbar, OHLCV crosshair readout, multi-pane Lightweight Charts canvas, indicators, and drawings.
- `src/components/rightpanel/RightPanel.tsx`: Tabbed secondary workspace (`OrderBookView`, `MarketNewsView`, `NotesView`, `AlertsView`).
- `src/components/scanner/MarketScanner.tsx`: Resizable, sortable, filterable screener table with quick watchlist toggling.
- `src/components/settings/SettingsModal.tsx`: Theme, language, timezone, data source, low-bandwidth mode, and preference reset.
