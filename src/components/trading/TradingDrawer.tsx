import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { getInstrumentById } from '../../data/providers/ProviderRegistry';
import { useTerminalStore } from '../../store/useTerminalStore';
import { TickerQuote } from '../../types/market';
import { playTerminalBeep } from '../../utils/chartTransforms';
import { formatPrice } from '../../utils/indicators';
import { Button } from '../ui/Button';

interface TradingDrawerProps {
  quotes: Record<string, TickerQuote>;
  onOpenOrderTicket: () => void;
  onSelectSymbol: (symbolId: string) => void;
  onNotify?: (msg: string) => void;
}

type DrawerTab = 'positions' | 'orders' | 'journal' | 'analytics';

const SETUP_TAGS = ['Breakout', 'Pullback', 'Reversal', 'Liquidity Sweep', 'Range', 'News'];

export const TradingDrawer: React.FC<TradingDrawerProps> = ({
  quotes,
  onOpenOrderTicket,
  onSelectSymbol,
  onNotify,
}) => {
  const {
    paperBalance,
    chartSettings,
    positions,
    pendingOrders,
    closedTrades,
    closePosition,
    reversePosition,
    cancelPendingOrder,
    updatePendingOrder,
    fillPendingOrder,
    updateTradeJournal,
    resetPaperAccount,
    setTradingDrawerOpen,
  } = useTerminalStore();

  const [tab, setTab] = useState<DrawerTab>('positions');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [tagDraft, setTagDraft] = useState('');
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [orderDraft, setOrderDraft] = useState<{
    limitPrice: string;
    stopPrice: string;
    size: string;
    slPrice: string;
    tpPrice: string;
  }>({ limitPrice: '', stopPrice: '', size: '', slPrice: '', tpPrice: '' });

  const unrealizedTotal = useMemo(() => {
    let sum = 0;
    for (const p of positions) {
      const mark = quotes[p.symbolId]?.price ?? p.entryPrice;
      const diff = p.side === 'long' ? mark - p.entryPrice : p.entryPrice - mark;
      sum += diff * p.size;
    }
    return sum;
  }, [positions, quotes]);

  const equity = paperBalance + unrealizedTotal;

  const analytics = useMemo(() => {
    const startBal = chartSettings.paperStartingBalance || 10000;
    const total = closedTrades.length;
    if (total === 0) {
      return {
        winRate: 0,
        profitFactor: 0,
        expectancy: 0,
        maxDrawdown: 0,
        avgWin: 0,
        avgLoss: 0,
        bestTrade: 0,
        worstTrade: 0,
        netPnl: paperBalance - startBal,
        startBal,
        curve: [startBal],
      };
    }
    let wins = 0;
    let losses = 0;
    let grossProfit = 0;
    let grossLoss = 0;
    let bestTrade = -Infinity;
    let worstTrade = Infinity;
    const chronological = [...closedTrades].reverse();
    let running = startBal;
    let peak = startBal;
    let maxDd = 0;
    const curve = [startBal];

    for (const t of chronological) {
      if (t.realizedPnl > bestTrade) bestTrade = t.realizedPnl;
      if (t.realizedPnl < worstTrade) worstTrade = t.realizedPnl;
      if (t.realizedPnl > 0) {
        wins++;
        grossProfit += t.realizedPnl;
      } else if (t.realizedPnl < 0) {
        losses++;
        grossLoss += Math.abs(t.realizedPnl);
      }
      running += t.realizedPnl;
      curve.push(running);
      if (running > peak) peak = running;
      const dd = peak > 0 ? ((peak - running) / peak) * 100 : 0;
      if (dd > maxDd) maxDd = dd;
    }

    const netPnl = running - startBal;
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99 : 0;
    const expectancy = netPnl / total;

    return {
      winRate: (wins / total) * 100,
      profitFactor,
      expectancy,
      maxDrawdown: maxDd,
      avgWin: wins > 0 ? grossProfit / wins : 0,
      avgLoss: losses > 0 ? grossLoss / losses : 0,
      bestTrade: Number.isFinite(bestTrade) ? bestTrade : 0,
      worstTrade: Number.isFinite(worstTrade) ? worstTrade : 0,
      netPnl,
      startBal,
      curve,
    };
  }, [closedTrades, paperBalance, chartSettings.paperStartingBalance]);

  const handleExportCsv = () => {
    const header = ['Symbol', 'Side', 'Size', 'Entry', 'Exit', 'Realized PnL', 'R', 'Setup', 'Notes', 'Closed At'];
    const rows = closedTrades.map((t) => [
      getInstrumentById(t.symbolId).symbol,
      t.side,
      t.size,
      t.entryPrice,
      t.exitPrice,
      t.realizedPnl.toFixed(2),
      t.rMultiple !== undefined ? t.rMultiple.toFixed(2) : '',
      `"${(t.setupTag ?? '').replace(/"/g, '""')}"`,
      `"${(t.notes ?? '').replace(/"/g, '""')}"`,
      new Date(t.closedAt).toISOString(),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gebeya-journal-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Exported trading journal CSV');
  };

  return (
    <div className="h-[230px] sm:h-[250px] border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col shrink-0 select-none tv-animate-drawer-bottom">
      {/* Header Tabs & Account Summary */}
      <div className="h-9 px-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 overflow-x-auto no-scrollbar shrink-0">
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'positions', label: `Positions (${positions.length})` },
              { id: 'orders', label: `Orders (${pendingOrders.length})` },
              { id: 'journal', label: `History & Journal (${closedTrades.length})` },
              { id: 'analytics', label: 'Analytics' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-2.5 py-1 rounded-[var(--radius-sm)] text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                tab === item.id
                  ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 shrink-0 text-[11.5px] font-mono-num">
          <div className="hidden md:flex items-center gap-3">
            <span className="text-[var(--text-muted)]">
              Balance{' '}
              <span className="text-[var(--text-primary)] font-semibold">
                ${paperBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </span>
            <span className="text-[var(--text-muted)]">
              Equity{' '}
              <span className="text-[var(--text-primary)] font-semibold">
                ${equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </span>
            <span className="text-[var(--text-muted)]">
              Open P&amp;L{' '}
              <span
                className={`font-semibold ${
                  unrealizedTotal >= 0 ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                }`}
              >
                {unrealizedTotal >= 0 ? '+' : ''}${unrealizedTotal.toFixed(2)}
              </span>
            </span>
          </div>

          <Button size="xs" variant="primary" onClick={onOpenOrderTicket}>
            <Plus className="w-3.5 h-3.5" />
            <span>New Order</span>
          </Button>
          <button
            type="button"
            title="Reset paper account"
            onClick={() => {
              resetPaperAccount();
              onNotify?.('Paper account reset');
            }}
            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Collapse trading panel"
            onClick={() => setTradingDrawerOpen(false)}
            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-auto">
        {tab === 'positions' && (
          positions.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-[12px] text-[var(--text-muted)]">
              <span>No open paper positions. Click New Order or use the price axis + button.</span>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-[12px]">
              <thead className="sticky top-0 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                <tr>
                  <th className="py-1.5 px-3 font-medium">Symbol</th>
                  <th className="py-1.5 px-2 font-medium">Side</th>
                  <th className="py-1.5 px-2 font-medium text-right">Size</th>
                  <th className="py-1.5 px-2 font-medium text-right">Entry</th>
                  <th className="py-1.5 px-2 font-medium text-right">Mark</th>
                  <th className="py-1.5 px-2 font-medium text-right">SL / TP</th>
                  <th className="py-1.5 px-2 font-medium text-right">Unrealized P&amp;L</th>
                  <th className="py-1.5 px-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]/40 font-mono-num">
                {positions.map((pos) => {
                  const inst = getInstrumentById(pos.symbolId);
                  const mark = quotes[pos.symbolId]?.price ?? pos.entryPrice;
                  const diff = pos.side === 'long' ? mark - pos.entryPrice : pos.entryPrice - mark;
                  const pnl = diff * pos.size;
                  const pct = pos.entryPrice ? (diff / pos.entryPrice) * 100 : 0;
                  return (
                    <tr key={pos.id} className="hover:bg-[var(--bg-hover)]/55">
                      <td className="py-1.5 px-3 font-sans font-semibold text-[var(--text-primary)]">
                        <button
                          type="button"
                          onClick={() => onSelectSymbol(pos.symbolId)}
                          className="hover:text-[var(--color-accent)] cursor-pointer"
                        >
                          {inst.symbol}
                        </button>
                      </td>
                      <td
                        className={`py-1.5 px-2 font-semibold uppercase ${
                          pos.side === 'long' ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                        }`}
                      >
                        {pos.side}
                      </td>
                      <td className="py-1.5 px-2 text-right">{pos.size}</td>
                      <td className="py-1.5 px-2 text-right">{formatPrice(pos.entryPrice)}</td>
                      <td className="py-1.5 px-2 text-right">{formatPrice(mark)}</td>
                      <td className="py-1.5 px-2 text-right text-[11px] text-[var(--text-secondary)]">
                        {pos.slPrice ? formatPrice(pos.slPrice) : '—'} / {pos.tpPrice ? formatPrice(pos.tpPrice) : '—'}
                      </td>
                      <td
                        className={`py-1.5 px-2 text-right font-semibold ${
                          pnl >= 0 ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                        }`}
                      >
                        {pnl >= 0 ? '+' : ''}${pnl.toFixed(2)} ({pct >= 0 ? '+' : ''}{pct.toFixed(2)}%)
                      </td>
                      <td className="py-1.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Reverse"
                            onClick={() => {
                              reversePosition(pos.id, mark);
                              if (chartSettings.executionSounds) playTerminalBeep('trade');
                            }}
                            className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Close at market"
                            onClick={() => {
                              closePosition(pos.id, mark);
                              if (chartSettings.executionSounds) playTerminalBeep('trade');
                              onNotify?.(`Closed ${inst?.symbol ?? pos.symbolId} (${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)})`);
                            }}
                            className="px-2 py-0.5 rounded bg-[var(--color-bear-soft)] text-[var(--color-bear)] text-[11px] font-sans font-medium hover:brightness-110 cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        )}

        {tab === 'orders' && (
          pendingOrders.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[12px] text-[var(--text-muted)]">
              No working Limit, Stop, or Stop-Limit orders.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-[12px]">
              <thead className="sticky top-0 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                <tr>
                  <th className="py-1.5 px-3 font-medium">Symbol</th>
                  <th className="py-1.5 px-2 font-medium">Side / Type</th>
                  <th className="py-1.5 px-2 font-medium text-right">Size</th>
                  <th className="py-1.5 px-2 font-medium text-right">Trigger / Limit</th>
                  <th className="py-1.5 px-2 font-medium text-right">SL / TP</th>
                  <th className="py-1.5 px-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]/40 font-mono-num">
                {pendingOrders.map((ord) => {
                  const inst = getInstrumentById(ord.symbolId);
                  const px = ord.limitPrice ?? ord.stopPrice ?? 0;
                  const isEditing = editingOrderId === ord.id;
                  return (
                    <tr key={ord.id} className="hover:bg-[var(--bg-hover)]/55">
                      <td className="py-1.5 px-3 font-sans font-semibold">
                        <button
                          type="button"
                          onClick={() => onSelectSymbol(ord.symbolId)}
                          className="hover:text-[var(--color-accent)] cursor-pointer"
                        >
                          {inst.symbol}
                        </button>
                      </td>
                      <td
                        className={`py-1.5 px-2 font-semibold uppercase ${
                          ord.side === 'long' ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                        }`}
                      >
                        <span>
                          {ord.side} {ord.orderType.replace('_', ' ')}
                        </span>
                        {ord.stopTriggered && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 text-[10px]">
                            TRIGGERED
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 px-2 text-right">
                        {isEditing ? (
                          <input
                            type="number"
                            step="any"
                            min="0.0001"
                            value={orderDraft.size}
                            onChange={(e) => setOrderDraft((d) => ({ ...d, size: e.target.value }))}
                            className="w-16 h-6 px-1.5 text-right rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
                          />
                        ) : (
                          ord.size
                        )}
                      </td>
                      <td className="py-1.5 px-2 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1 justify-end">
                            {(ord.orderType === 'stop' || ord.orderType === 'stop_limit') && (
                              <input
                                type="number"
                                step="any"
                                title="Stop Price"
                                placeholder="Stop"
                                value={orderDraft.stopPrice}
                                onChange={(e) => setOrderDraft((d) => ({ ...d, stopPrice: e.target.value }))}
                                className="w-20 h-6 px-1.5 text-right rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
                              />
                            )}
                            {(ord.orderType === 'limit' || ord.orderType === 'stop_limit') && (
                              <input
                                type="number"
                                step="any"
                                title="Limit Price"
                                placeholder="Limit"
                                value={orderDraft.limitPrice}
                                onChange={(e) => setOrderDraft((d) => ({ ...d, limitPrice: e.target.value }))}
                                className="w-20 h-6 px-1.5 text-right rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
                              />
                            )}
                          </div>
                        ) : ord.orderType === 'stop_limit' && ord.stopPrice !== undefined && ord.limitPrice !== undefined ? (
                          <span>
                            {formatPrice(ord.stopPrice)} → {formatPrice(ord.limitPrice)}
                          </span>
                        ) : (
                          formatPrice(px)
                        )}
                      </td>
                      <td className="py-1.5 px-2 text-right text-[11px] text-[var(--text-secondary)]">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1 justify-end">
                            <input
                              type="number"
                              step="any"
                              placeholder="SL"
                              value={orderDraft.slPrice}
                              onChange={(e) => setOrderDraft((d) => ({ ...d, slPrice: e.target.value }))}
                              className="w-16 h-6 px-1 text-right rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
                            />
                            <input
                              type="number"
                              step="any"
                              placeholder="TP"
                              value={orderDraft.tpPrice}
                              onChange={(e) => setOrderDraft((d) => ({ ...d, tpPrice: e.target.value }))}
                              className="w-16 h-6 px-1 text-right rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
                            />
                          </div>
                        ) : (
                          <>
                            {ord.slPrice ? formatPrice(ord.slPrice) : '—'} /{' '}
                            {ord.tpPrice ? formatPrice(ord.tpPrice) : '—'}
                          </>
                        )}
                      </td>
                      <td className="py-1.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1 font-sans">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextSize = Number(orderDraft.size);
                                  const nextLimit = orderDraft.limitPrice.trim()
                                    ? Number(orderDraft.limitPrice)
                                    : undefined;
                                  const nextStop = orderDraft.stopPrice.trim()
                                    ? Number(orderDraft.stopPrice)
                                    : undefined;
                                  const nextSl = orderDraft.slPrice.trim()
                                    ? Number(orderDraft.slPrice)
                                    : undefined;
                                  const nextTp = orderDraft.tpPrice.trim()
                                    ? Number(orderDraft.tpPrice)
                                    : undefined;
                                  updatePendingOrder(ord.id, {
                                    ...(Number.isFinite(nextSize) && nextSize > 0
                                      ? { size: nextSize }
                                      : {}),
                                    ...(nextLimit !== undefined && Number.isFinite(nextLimit)
                                      ? { limitPrice: nextLimit }
                                      : {}),
                                    ...(nextStop !== undefined && Number.isFinite(nextStop)
                                      ? { stopPrice: nextStop, stopTriggered: false }
                                      : {}),
                                    slPrice: nextSl && Number.isFinite(nextSl) ? nextSl : undefined,
                                    tpPrice: nextTp && Number.isFinite(nextTp) ? nextTp : undefined,
                                  });
                                  setEditingOrderId(null);
                                  onNotify?.(`Updated working order for ${inst.symbol}`);
                                }}
                                className="px-2 py-0.5 rounded bg-[var(--color-accent)] text-white text-[11px] font-medium cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingOrderId(null)}
                                className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)] text-[11px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                title="Edit order"
                                onClick={() => {
                                  setEditingOrderId(ord.id);
                                  setOrderDraft({
                                    limitPrice: ord.limitPrice !== undefined ? String(ord.limitPrice) : '',
                                    stopPrice: ord.stopPrice !== undefined ? String(ord.stopPrice) : '',
                                    size: String(ord.size),
                                    slPrice: ord.slPrice !== undefined ? String(ord.slPrice) : '',
                                    tpPrice: ord.tpPrice !== undefined ? String(ord.tpPrice) : '',
                                  });
                                }}
                                className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  fillPendingOrder(ord.id, px);
                                  if (chartSettings.executionSounds) playTerminalBeep('trade');
                                }}
                                className="px-2 py-0.5 rounded bg-[var(--color-accent-soft)] text-[var(--color-accent)] text-[11px] font-medium cursor-pointer"
                              >
                                Fill Now
                              </button>
                              <button
                                type="button"
                                title="Cancel order"
                                onClick={() => cancelPendingOrder(ord.id)}
                                className="p-1 rounded hover:bg-[var(--color-bear-soft)] text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        )}

        {tab === 'journal' && (
          <div className="p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] text-[var(--text-secondary)]">
                Tag setups &amp; record post-trade execution notes
              </span>
              {closedTrades.length > 0 && (
                <Button size="xs" variant="secondary" onClick={handleExportCsv}>
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </Button>
              )}
            </div>
            {closedTrades.length === 0 ? (
              <div className="py-8 text-center text-[12px] text-[var(--text-muted)]">
                Closed paper trades will automatically log here for journaling.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-[12px]">
                <thead className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-1 px-2 font-medium">Symbol</th>
                    <th className="py-1 px-2 font-medium">Side</th>
                    <th className="py-1 px-2 font-medium text-right">Entry → Exit</th>
                    <th className="py-1 px-2 font-medium text-right">P&amp;L (R)</th>
                    <th className="py-1 px-2 font-medium">Setup &amp; Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]/40 font-mono-num">
                  {closedTrades.map((t) => {
                    const inst = getInstrumentById(t.symbolId);
                    const isEditing = editingNoteId === t.id;
                    return (
                      <tr key={t.id} className="hover:bg-[var(--bg-hover)]/45">
                        <td className="py-1.5 px-2 font-sans font-semibold">
                          {inst.symbol}
                        </td>
                        <td
                          className={`py-1.5 px-2 uppercase font-semibold ${
                            t.side === 'long' ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                          }`}
                        >
                          {t.side}
                        </td>
                        <td className="py-1.5 px-2 text-right text-[11px]">
                          {formatPrice(t.entryPrice)} → {formatPrice(t.exitPrice)}
                        </td>
                        <td
                          className={`py-1.5 px-2 text-right font-semibold ${
                            t.realizedPnl >= 0 ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                          }`}
                        >
                          {t.realizedPnl >= 0 ? '+' : ''}${t.realizedPnl.toFixed(2)}
                          {t.rMultiple !== undefined ? ` (${t.rMultiple.toFixed(1)}R)` : ''}
                        </td>
                        <td className="py-1.5 px-2 font-sans">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <select
                                value={tagDraft}
                                onChange={(e) => setTagDraft(e.target.value)}
                                className="h-6 px-1.5 rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
                              >
                                <option value="">No tag</option>
                                {SETUP_TAGS.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                              <input
                                value={noteDraft}
                                onChange={(e) => setNoteDraft(e.target.value)}
                                placeholder="Trade note..."
                                className="h-6 flex-1 min-w-[120px] px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  updateTradeJournal(t.id, tagDraft, noteDraft.trim());
                                  setEditingNoteId(null);
                                }}
                                className="h-6 px-2 rounded bg-[var(--color-accent)] text-white text-[11px] cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingNoteId(null)}
                                className="p-0.5 text-[var(--text-muted)] cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(t.id);
                                setTagDraft(t.setupTag ?? '');
                                setNoteDraft(t.notes ?? '');
                              }}
                              className="text-left text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                              {t.setupTag ? (
                                <span className="font-semibold text-[var(--color-accent)] mr-1.5">
                                  [{t.setupTag}]
                                </span>
                              ) : null}
                              <span>{t.notes || 'Add setup tag / notes...'}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === 'analytics' && (
          <div className="p-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch h-full">
            <div className="md:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)]">
                <div className="text-[10.5px] text-[var(--text-muted)]">Win Rate</div>
                <div className="text-[14px] font-mono-num font-semibold text-[var(--text-primary)]">
                  {analytics.winRate.toFixed(1)}%
                </div>
              </div>
              <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)]">
                <div className="text-[10.5px] text-[var(--text-muted)]">Profit Factor</div>
                <div className="text-[14px] font-mono-num font-semibold text-[var(--text-primary)]">
                  {analytics.profitFactor >= 99 ? '∞' : analytics.profitFactor.toFixed(2)}
                </div>
              </div>
              <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)]">
                <div className="text-[10.5px] text-[var(--text-muted)]">Expectancy / Trade</div>
                <div
                  className={`text-[14px] font-mono-num font-semibold ${
                    analytics.expectancy >= 0 ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                  }`}
                >
                  {analytics.expectancy >= 0 ? '+' : ''}${analytics.expectancy.toFixed(2)}
                </div>
              </div>
              <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)]">
                <div className="text-[10.5px] text-[var(--text-muted)]">Max Drawdown</div>
                <div className="text-[14px] font-mono-num font-semibold text-[var(--color-bear)]">
                  {analytics.maxDrawdown.toFixed(2)}%
                </div>
              </div>
              <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)]">
                <div className="text-[10.5px] text-[var(--text-muted)]">Avg Win / Loss</div>
                <div className="text-[12.5px] font-mono-num font-semibold">
                  <span className="text-[var(--color-bull)]">+${analytics.avgWin.toFixed(2)}</span>
                  <span className="text-[var(--text-muted)]"> / </span>
                  <span className="text-[var(--color-bear)]">-${analytics.avgLoss.toFixed(2)}</span>
                </div>
              </div>
              <div className="p-2 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)]">
                <div className="text-[10.5px] text-[var(--text-muted)]">Best / Worst Trade</div>
                <div className="text-[12.5px] font-mono-num font-semibold">
                  <span className="text-[var(--color-bull)]">
                    {analytics.bestTrade >= 0 ? '+' : ''}${analytics.bestTrade.toFixed(2)}
                  </span>
                  <span className="text-[var(--text-muted)]"> / </span>
                  <span className="text-[var(--color-bear)]">
                    ${analytics.worstTrade.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="md:col-span-6 p-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/40 border border-[var(--border-subtle)] flex flex-col">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-[var(--text-muted)]">Account Equity Curve ({closedTrades.length} trades)</span>
                <span
                  className={`font-mono-num font-semibold ${
                    analytics.netPnl >= 0 ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                  }`}
                >
                  Net {analytics.netPnl >= 0 ? '+' : ''}${analytics.netPnl.toFixed(2)}
                </span>
              </div>
              <div className="flex-1 min-h-[90px] flex items-center">
                {(() => {
                  const pts = analytics.curve;
                  const minV = Math.min(...pts, analytics.startBal);
                  const maxV = Math.max(...pts, analytics.startBal);
                  const span = maxV - minV || 1;
                  const W = 400;
                  const H = 96;
                  const baseY = H - 8 - ((analytics.startBal - minV) / span) * (H - 16);
                  const coords = pts.map((v, idx) => {
                    const x = pts.length <= 1 ? W : (idx / (pts.length - 1)) * (W - 12) + 6;
                    const y = H - 8 - ((v - minV) / span) * (H - 16);
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  });
                  const lineColor =
                    analytics.netPnl >= 0 ? 'var(--color-bull)' : 'var(--color-bear)';
                  return (
                    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full overflow-visible">
                      <line
                        x1="6"
                        y1={baseY.toFixed(1)}
                        x2={W - 6}
                        y2={baseY.toFixed(1)}
                        stroke="var(--border-strong)"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      <polyline
                        fill="none"
                        stroke={lineColor}
                        strokeWidth="2"
                        strokeLinejoin="round"
                        points={coords.join(' ')}
                      />
                    </svg>
                  );
                })()}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
