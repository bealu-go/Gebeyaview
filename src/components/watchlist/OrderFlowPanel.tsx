import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, AlertCircle } from 'lucide-react';
import { getInstrumentById, subscribeOrderFlow } from '../../data/providers/ProviderRegistry';
import { useTerminalStore } from '../../store/useTerminalStore';
import { AggTradeItem, OrderBookSnapshot } from '../../types/market';
import { formatCompactVolume, formatPrice } from '../../utils/indicators';

export const OrderFlowPanel: React.FC = () => {
  const { activeSymbol, dataSource } = useTerminalStore();
  const instrument = useMemo(() => getInstrumentById(activeSymbol), [activeSymbol]);

  const [status, setStatus] = useState<'connecting' | 'live' | 'unavailable'>('connecting');
  const [depth, setDepth] = useState<OrderBookSnapshot | null>(null);
  const [trades, setTrades] = useState<AggTradeItem[]>([]);
  const [sessionStats, setSessionStats] = useState({
    buyVol: 0,
    sellVol: 0,
    cvd: 0,
    tradeCount: 0,
  });

  const tradesBufferRef = useRef<AggTradeItem[]>([]);

  useEffect(() => {
    setDepth(null);
    setTrades([]);
    tradesBufferRef.current = [];
    setSessionStats({ buyVol: 0, sellVol: 0, cvd: 0, tradeCount: 0 });
    setStatus('connecting');

    const unsub = subscribeOrderFlow(
      instrument,
      dataSource,
      (snap) => setDepth(snap),
      (tr) => {
        const nextList = [tr, ...tradesBufferRef.current].slice(0, 36);
        tradesBufferRef.current = nextList;
        setTrades(nextList);
        setSessionStats((prev) => {
          const buyAdd = tr.isBuyerMaker ? 0 : tr.qty;
          const sellAdd = tr.isBuyerMaker ? tr.qty : 0;
          return {
            buyVol: prev.buyVol + buyAdd,
            sellVol: prev.sellVol + sellAdd,
            cvd: prev.cvd + buyAdd - sellAdd,
            tradeCount: prev.tradeCount + 1,
          };
        });
      },
      (st) => setStatus(st)
    );

    return () => unsub();
  }, [instrument, dataSource]);

  if (status === 'unavailable') {
    return (
      <div className="flex-1 p-4 flex flex-col items-center justify-center text-center gap-2.5 text-[12.5px] text-[var(--text-muted)]">
        <AlertCircle className="w-6 h-6 text-amber-400" />
        <div className="font-semibold text-[var(--text-primary)]">
          Live Order Flow Unavailable
        </div>
        <p className="m-0 leading-relaxed max-w-[240px]">
          Level-2 Depth of Market and real-time trade tape require an exchange WebSocket stream.
          Simulated reference symbols do not generate fabricated order-book activity.
        </p>
      </div>
    );
  }

  const asks = depth ? [...depth.asks].slice(0, 10).reverse() : [];
  const bids = depth ? depth.bids.slice(0, 10) : [];

  const maxAskTotal = asks.length ? Math.max(...asks.map((a) => a.total)) : 1;
  const maxBidTotal = bids.length ? Math.max(...bids.map((b) => b.total)) : 1;
  const maxDepthScale = Math.max(maxAskTotal, maxBidTotal, 1e-9);

  const totalBidQty = bids.reduce((s, b) => s + b.size, 0);
  const totalAskQty = asks.reduce((s, a) => s + a.size, 0);
  const bookTotal = totalBidQty + totalAskQty;
  const bidImbalancePct = bookTotal > 0 ? (totalBidQty / bookTotal) * 100 : 50;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden text-[12px]">
      {/* Header status & Session CVD */}
      <div className="px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <Activity className="w-3.5 h-3.5 text-[var(--color-accent)]" />
            <span>{instrument.symbol}</span>
          </div>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num font-semibold uppercase ${
              status === 'live'
                ? 'bg-[var(--color-bull-soft)] text-[var(--color-bull)]'
                : 'bg-[var(--bg-hover)] text-[var(--text-muted)]'
            }`}
          >
            {status === 'live' ? 'L2 LIVE' : 'CONNECTING'}
          </span>
        </div>

        {/* Depth Imbalance Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono-num">
            <span className="text-[var(--color-bull)]">
              Bid {bidImbalancePct.toFixed(0)}%
            </span>
            <span className="text-[var(--text-muted)]">
              Spread {depth ? formatPrice(depth.spread) : '--'}
            </span>
            <span className="text-[var(--color-bear)]">
              Ask {(100 - bidImbalancePct).toFixed(0)}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full overflow-hidden bg-[var(--color-bear)]/40 flex">
            <div
              className="h-full bg-[var(--color-bull)] transition-all duration-150"
              style={{ width: `${bidImbalancePct}%` }}
            />
          </div>
        </div>

        {/* Live Session Trade Delta & CVD */}
        <div className="grid grid-cols-3 gap-1 pt-1 text-[10.5px] font-mono-num">
          <div className="px-1.5 py-1 rounded bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)]">
            <div className="text-[var(--text-muted)]">Buy Vol</div>
            <div className="text-[var(--color-bull)] font-semibold">
              {formatCompactVolume(sessionStats.buyVol)}
            </div>
          </div>
          <div className="px-1.5 py-1 rounded bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)]">
            <div className="text-[var(--text-muted)]">Sell Vol</div>
            <div className="text-[var(--color-bear)] font-semibold">
              {formatCompactVolume(sessionStats.sellVol)}
            </div>
          </div>
          <div className="px-1.5 py-1 rounded bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)]">
            <div className="text-[var(--text-muted)]">Session CVD</div>
            <div
              className={`font-semibold ${
                sessionStats.cvd >= 0 ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
              }`}
            >
              {sessionStats.cvd >= 0 ? '+' : ''}
              {formatCompactVolume(Math.abs(sessionStats.cvd))}
            </div>
          </div>
        </div>
      </div>

      {/* DOM Ladder (Top half) */}
      <div className="border-b border-[var(--border-subtle)] shrink-0">
        <div className="px-2.5 py-1 flex items-center justify-between text-[10.5px] uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-subtle)]/50">
          <span>Price</span>
          <span>Size</span>
          <span>Cum.</span>
        </div>

        <div className="max-h-[215px] overflow-y-auto font-mono-num text-[11.5px]">
          {asks.map((lv, idx) => {
            const pct = Math.min(100, (lv.total / maxDepthScale) * 100);
            return (
              <div
                key={`ask-${idx}`}
                className="relative px-2.5 py-0.5 flex items-center justify-between"
              >
                <div
                  className="absolute inset-y-0 right-0 bg-[var(--color-bear)]/15 pointer-events-none"
                  style={{ width: `${pct}%` }}
                />
                <span className="relative text-[var(--color-bear)]">{formatPrice(lv.price)}</span>
                <span className="relative text-[var(--text-primary)]">{lv.size.toFixed(3)}</span>
                <span className="relative text-[var(--text-muted)]">{lv.total.toFixed(2)}</span>
              </div>
            );
          })}

          {depth && (
            <div className="px-2.5 py-1 bg-[var(--bg-elevated)]/75 border-y border-[var(--border-subtle)]/60 flex items-center justify-between text-[11px] font-semibold">
              <span className="text-[var(--text-muted)]">Spread</span>
              <span className="text-[var(--text-primary)]">
                {formatPrice(depth.spread)} ({depth.spreadPct.toFixed(3)}%)
              </span>
            </div>
          )}

          {bids.map((lv, idx) => {
            const pct = Math.min(100, (lv.total / maxDepthScale) * 100);
            return (
              <div
                key={`bid-${idx}`}
                className="relative px-2.5 py-0.5 flex items-center justify-between"
              >
                <div
                  className="absolute inset-y-0 right-0 bg-[var(--color-bull)]/15 pointer-events-none"
                  style={{ width: `${pct}%` }}
                />
                <span className="relative text-[var(--color-bull)]">{formatPrice(lv.price)}</span>
                <span className="relative text-[var(--text-primary)]">{lv.size.toFixed(3)}</span>
                <span className="relative text-[var(--text-muted)]">{lv.total.toFixed(2)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Trade Tape (Bottom half) */}
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="px-2.5 py-1 flex items-center justify-between text-[10.5px] uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-subtle)]/50 shrink-0">
          <span>Trade Tape ({sessionStats.tradeCount})</span>
          <span>Qty · Time</span>
        </div>
        <div className="flex-1 overflow-y-auto font-mono-num text-[11.5px] divide-y divide-[var(--border-subtle)]/25">
          {trades.length === 0 ? (
            <div className="py-6 text-center text-[var(--text-muted)]">
              Waiting for live @aggTrade prints...
            </div>
          ) : (
            trades.map((tr) => {
              const isBuyAgg = !tr.isBuyerMaker;
              const isLarge = tr.quoteQty >= 10000;
              return (
                <div
                  key={`${tr.id}-${tr.time}`}
                  className={`px-2.5 py-1 flex items-center justify-between gap-2 ${
                    isLarge ? 'bg-amber-500/10' : ''
                  }`}
                >
                  <span
                    className={`font-medium ${
                      isBuyAgg ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                    }`}
                  >
                    {formatPrice(tr.price)}
                  </span>
                  <div className="flex items-center gap-2">
                    {isLarge && (
                      <span className="px-1 py-0.2 rounded bg-amber-500/20 text-amber-400 text-[9px] font-semibold">
                        LARGE
                      </span>
                    )}
                    <span className="text-[var(--text-primary)]">{tr.qty.toFixed(4)}</span>
                    <span className="text-[var(--text-muted)] text-[10.5px]">
                      {new Date(tr.time).toLocaleTimeString([], {
                        hour12: false,
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
