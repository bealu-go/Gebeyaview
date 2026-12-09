import { Instrument, Timeframe } from '../types/market';

export const TIMEFRAMES: { id: Timeframe; label: string; seconds: number }[] = [
  { id: '1m', label: '1m', seconds: 60 },
  { id: '5m', label: '5m', seconds: 300 },
  { id: '15m', label: '15m', seconds: 900 },
  { id: '1h', label: '1H', seconds: 3600 },
  { id: '4h', label: '4H', seconds: 14400 },
  { id: '1d', label: 'D', seconds: 86400 },
  { id: '1w', label: 'W', seconds: 604800 },
];

export const CORE_INSTRUMENTS: Instrument[] = [
  {
    id: 'PAXGUSDT',
    symbol: 'XAUUSD',
    displayName: 'Gold Spot (PAXG/USD)',
    shortCode: 'XAU',
    baseAsset: 'XAU',
    quoteAsset: 'USD',
    exchange: 'Global Spot',
    provider: 'binance',
    assetClass: 'Commodities',
    sector: 'Precious Metals',
    badgeColor: '#c9971c',
    referencePrice: 2665.4,
  },
  {
    id: 'BTCUSDT',
    symbol: 'BTCUSD',
    displayName: 'Bitcoin / US Dollar',
    shortCode: 'BTC',
    baseAsset: 'BTC',
    quoteAsset: 'USD',
    exchange: 'Global Spot',
    provider: 'binance',
    assetClass: 'Crypto',
    sector: 'Major Pairs',
    badgeColor: '#d97706',
    referencePrice: 97420,
  },
  {
    id: 'ETHUSDT',
    symbol: 'ETHUSD',
    displayName: 'Ethereum / US Dollar',
    shortCode: 'ETH',
    baseAsset: 'ETH',
    quoteAsset: 'USD',
    exchange: 'Global Spot',
    provider: 'binance',
    assetClass: 'Crypto',
    sector: 'Major Pairs',
    badgeColor: '#4f6ef7',
    referencePrice: 3640,
  },
  {
    id: 'SOLUSDT',
    symbol: 'SOLUSD',
    displayName: 'Solana / US Dollar',
    shortCode: 'SOL',
    baseAsset: 'SOL',
    quoteAsset: 'USD',
    exchange: 'Global Spot',
    provider: 'binance',
    assetClass: 'Crypto',
    sector: 'Major Pairs',
    badgeColor: '#0e9f6e',
    referencePrice: 224.8,
  },
  {
    id: 'BNBUSDT',
    symbol: 'BNBUSD',
    displayName: 'BNB / US Dollar',
    shortCode: 'BNB',
    baseAsset: 'BNB',
    quoteAsset: 'USD',
    exchange: 'Global Spot',
    provider: 'binance',
    assetClass: 'Crypto',
    sector: 'Major Pairs',
    badgeColor: '#ca8a04',
    referencePrice: 712.5,
  },
  {
    id: 'XRPUSDT',
    symbol: 'XRPUSD',
    displayName: 'XRP / US Dollar',
    shortCode: 'XRP',
    baseAsset: 'XRP',
    quoteAsset: 'USD',
    exchange: 'Global Spot',
    provider: 'binance',
    assetClass: 'Crypto',
    sector: 'Major Pairs',
    badgeColor: '#3b82f6',
    referencePrice: 2.38,
  },
];

export function buildDynamicBinanceInstrument(binanceSymbol: string): Instrument {
  const base = binanceSymbol.endsWith('USDT') ? binanceSymbol.slice(0, -4) : binanceSymbol;
  let hash = 0;
  for (let i = 0; i < binanceSymbol.length; i++) {
    hash = (hash * 31 + binanceSymbol.charCodeAt(i)) % 360;
  }
  return {
    id: binanceSymbol,
    symbol: `${base}/USDT`,
    displayName: `${base} / Tether USD`,
    shortCode: base.slice(0, 4),
    baseAsset: base,
    quoteAsset: 'USDT',
    exchange: 'Global Spot',
    provider: 'binance',
    assetClass: 'Crypto',
    sector: 'Layer 1',
    badgeColor: `hsl(${hash}, 52%, 42%)`,
  };
}
