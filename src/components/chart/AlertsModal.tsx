import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CalendarPlus, History, Trash2, X } from 'lucide-react';
import { CORE_INSTRUMENTS } from '../../data/catalog';
import { getInstrumentById } from '../../data/providers/ProviderRegistry';
import { useTerminalStore } from '../../store/useTerminalStore';
import {
  AlertConditionType,
  AlertFrequency,
  AlertOperator,
  CustomChartEvent,
  IndicatorSettings,
  PriceAlert,
} from '../../types/market';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { Select } from '../ui/Select';
import { ToggleSwitch } from '../ui/ToggleSwitch';

interface AlertsModalProps {
  open: boolean;
  symbolId: string;
  symbolLabel: string;
  currentPrice: number;
  initialPrice?: number;
  onClose: () => void;
}

export const AlertsModal: React.FC<AlertsModalProps> = ({
  open,
  symbolId,
  symbolLabel,
  currentPrice,
  initialPrice,
  onClose,
}) => {
  const {
    watchlist,
    drawingsBySymbol,
    alerts,
    alertHistory,
    addAlert,
    updateAlert,
    removeAlert,
    clearAlertHistory,
    customEvents,
    addCustomEvent,
    removeCustomEvent,
  } = useTerminalStore();

  const [tab, setTab] = useState<'alerts' | 'history' | 'events'>('alerts');
  const [targetSymbolId, setTargetSymbolId] = useState(symbolId);
  const [name, setName] = useState('');
  const [conditionType, setConditionType] = useState<AlertConditionType>('price');
  const [operator, setOperator] = useState<AlertOperator>('cross_above');
  const [value, setValue] = useState(
    String(Number((initialPrice ?? currentPrice ?? 100).toFixed(4)))
  );
  const [value2, setValue2] = useState('');
  const [indicatorKey, setIndicatorKey] = useState<keyof IndicatorSettings>('rsi14');
  const [drawingId, setDrawingId] = useState('');
  const [frequency, setFrequency] = useState<AlertFrequency>('once');
  const [durationMonths, setDurationMonths] = useState<1 | 2 | 0>(1);
  const [notifyPopup, setNotifyPopup] = useState(true);
  const [notifyPush, setNotifyPush] = useState(true);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  // Custom event state
  const [evTitle, setEvTitle] = useState('Earnings Release');
  const [evKind, setEvKind] = useState<CustomChartEvent['kind']>('earnings');

  useEffect(() => {
    if (!open) return;
    setTargetSymbolId(symbolId);
    const refPx = initialPrice ?? currentPrice ?? 100;
    if (conditionType === 'price' && Number.isFinite(refPx)) {
      setValue(String(Number(refPx.toFixed(4))));
    }
  }, [open, symbolId, initialPrice, currentPrice, conditionType]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  const symbolChoices = useMemo(() => {
    const ids = Array.from(
      new Set<string>([symbolId, ...watchlist, ...CORE_INSTRUMENTS.map((i) => i.id)])
    );
    return ids.map((id) => {
      const inst = getInstrumentById(id);
      return { value: id, label: `${inst.symbol} (${inst.exchange})` };
    });
  }, [symbolId, watchlist]);

  const drawingChoices = useMemo(() => {
    const list = drawingsBySymbol[targetSymbolId] ?? [];
    return list.filter(
      (d) =>
        d.type === 'hline' ||
        d.type === 'hray' ||
        d.type === 'trendline' ||
        d.type === 'ray' ||
        d.type === 'extended'
    );
  }, [drawingsBySymbol, targetSymbolId]);

  if (!open) return null;

  const targetInst = getInstrumentById(targetSymbolId);

  const requestPushPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const res = await Notification.requestPermission();
      setNotifPerm(res);
    } catch {
      // ignore
    }
  };

  const handleCreateAlert = (e: React.FormEvent) => {
    e.preventDefault();
    let numVal = Number(value);
    if (conditionType === 'drawing') {
      const selectedDrawing = drawingChoices.find((d) => d.id === drawingId) ?? drawingChoices[0];
      if (!selectedDrawing || !('p1' in selectedDrawing)) return;
      numVal = selectedDrawing.p1.price;
    }
    if (!Number.isFinite(numVal)) return;

    if (notifyPush && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      requestPushPermission();
    }

    const activeDrawing =
      conditionType === 'drawing'
        ? drawingChoices.find((d) => d.id === drawingId) ?? drawingChoices[0]
        : undefined;

    const alert: PriceAlert = {
      id: `alert-${Date.now()}`,
      symbolId: targetSymbolId,
      name:
        name.trim() ||
        (conditionType === 'pct_change'
          ? `${targetInst.symbol} 24h % ${operator.replace('_', ' ')} ${numVal}%`
          : conditionType === 'volume'
          ? `${targetInst.symbol} RVOL ${operator.replace('_', ' ')} ${numVal}x`
          : conditionType === 'drawing' && activeDrawing
          ? `${targetInst.symbol} Drawing (${activeDrawing.type}) ${operator.replace('_', ' ')}`
          : `${targetInst.symbol} ${operator.replace('_', ' ')} ${numVal}`),
      conditionType,
      operator,
      value: numVal,
      value2: value2 ? Number(value2) : undefined,
      indicatorKey: conditionType === 'indicator' ? indicatorKey : undefined,
      drawingId: conditionType === 'drawing' ? activeDrawing?.id : undefined,
      frequency,
      durationMonths,
      notifyPopup,
      notifyEmail: false,
      notifySms: false,
      notifyPush,
      webhookUrl: webhookUrl.trim(),
      active: true,
      triggeredCount: 0,
      createdAt: Date.now(),
    };
    addAlert(alert);
    setName('');
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    addCustomEvent({
      id: `ev-${Date.now()}`,
      symbolId,
      time: Math.floor(Date.now() / 1000),
      kind: evKind,
      title: evTitle.trim(),
    });
    setEvTitle('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Intelligent Alert Engine"
      className="fixed inset-0 z-50 glass-backdrop flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[660px] max-h-[88vh] rounded-[var(--radius-lg)] glass-modal flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[var(--color-accent)]" />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)] m-0">
              Alerts & Chart Events ({symbolLabel})
            </h2>
          </div>
          <Button size="xs" onClick={onClose} aria-label="Close">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="px-4 pt-2 border-b border-[var(--border-subtle)] flex gap-2 bg-[var(--bg-elevated)]/60 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setTab('alerts')}
            className={`px-3 py-2 text-[13px] font-medium border-b-2 whitespace-nowrap cursor-pointer ${
              tab === 'alerts'
                ? 'border-[var(--color-accent)] text-[var(--color-accent)]'
                : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            Alerts ({alerts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3 py-2 text-[13px] font-medium border-b-2 whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
              tab === 'history'
                ? 'border-[var(--color-accent)] text-[var(--color-accent)]'
                : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>History ({alertHistory.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('events')}
            className={`px-3 py-2 text-[13px] font-medium border-b-2 whitespace-nowrap cursor-pointer ${
              tab === 'events'
                ? 'border-[var(--color-accent)] text-[var(--color-accent)]'
                : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            Event Markers ({customEvents.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {tab === 'alerts' && (
            <>
              <form
                onSubmit={handleCreateAlert}
                className="space-y-3 bg-[var(--bg-elevated)]/65 p-3.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)]"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[11.5px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                      Symbol
                    </label>
                    <Select
                      aria-label="Target symbol"
                      value={targetSymbolId}
                      onChange={(e) => setTargetSymbolId(e.target.value)}
                      options={symbolChoices}
                      className="w-full mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11.5px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                      Condition
                    </label>
                    <Select
                      aria-label="Condition type"
                      value={conditionType}
                      onChange={(e) => {
                        const next = e.target.value as AlertConditionType;
                        setConditionType(next);
                        if (next === 'pct_change') setValue('3');
                        else if (next === 'volume') {
                          setOperator('greater_than');
                          setValue('2');
                        } else if (next === 'indicator') {
                          setValue('70');
                        } else if (next === 'price') {
                          setValue(
                            String(Number((initialPrice ?? currentPrice ?? 100).toFixed(4)))
                          );
                        }
                      }}
                      options={[
                        { value: 'price', label: 'Price Level' },
                        { value: 'pct_change', label: '24h % Change' },
                        { value: 'volume', label: 'Volume Spike (RVOL)' },
                        { value: 'indicator', label: 'Technical Indicator' },
                        { value: 'drawing', label: 'Drawing Level / Line' },
                      ]}
                      className="w-full mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11.5px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                      Operator
                    </label>
                    <Select
                      aria-label="Alert operator"
                      value={operator}
                      onChange={(e) => setOperator(e.target.value as AlertOperator)}
                      options={[
                        { value: 'cross_above', label: 'Crossing Above' },
                        { value: 'cross_below', label: 'Crossing Below' },
                        { value: 'greater_than', label: 'Greater Than' },
                        { value: 'less_than', label: 'Less Than' },
                        { value: 'entering', label: 'Entering Channel' },
                        { value: 'exiting', label: 'Exiting Channel' },
                        { value: 'inside', label: 'Inside Range' },
                        { value: 'outside', label: 'Outside Range' },
                      ]}
                      className="w-full mt-1"
                    />
                  </div>
                </div>

                {conditionType === 'indicator' && (
                  <div>
                    <label className="text-[11.5px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                      Indicator Source
                    </label>
                    <Select
                      aria-label="Indicator source"
                      value={indicatorKey}
                      onChange={(e) => setIndicatorKey(e.target.value as keyof IndicatorSettings)}
                      options={[
                        { value: 'rsi14', label: 'RSI (14)' },
                        { value: 'sma20', label: 'SMA (20)' },
                        { value: 'ema20', label: 'EMA (20)' },
                        { value: 'macd', label: 'MACD Histogram' },
                        { value: 'cci20', label: 'CCI (20)' },
                        { value: 'atr14', label: 'ATR (14)' },
                      ]}
                      className="w-full mt-1"
                    />
                  </div>
                )}

                {conditionType === 'drawing' && (
                  <div>
                    <label className="text-[11.5px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                      Chart Drawing Object
                    </label>
                    {drawingChoices.length === 0 ? (
                      <div className="mt-1 px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-muted)]">
                        No horizontal lines, rays, or trendlines drawn on {targetInst.symbol} yet.
                      </div>
                    ) : (
                      <Select
                        aria-label="Drawing object"
                        value={drawingId || drawingChoices[0]?.id || ''}
                        onChange={(e) => setDrawingId(e.target.value)}
                        options={drawingChoices.map((d, idx) => {
                          const priceHint =
                            'p1' in d ? d.p1.price.toFixed(2) : '';
                          return {
                            value: d.id,
                            label: `${d.type.toUpperCase()} #${idx + 1} (${
                              'label' in d && d.label ? d.label : priceHint
                            })`,
                          };
                        })}
                        className="w-full mt-1"
                      />
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {conditionType !== 'drawing' && (
                    <div>
                      <label className="text-[11.5px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                        {conditionType === 'pct_change'
                          ? '24h Change (%)'
                          : conditionType === 'volume'
                          ? 'RVOL Multiple (x)'
                          : 'Value / Level'}
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        className="w-full h-9 sm:h-8 px-2.5 mt-1 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[13px]"
                      />
                    </div>
                  )}
                  {(operator === 'entering' ||
                    operator === 'exiting' ||
                    operator === 'inside' ||
                    operator === 'outside') &&
                    conditionType !== 'drawing' && (
                      <div>
                        <label className="text-[11.5px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                          Upper Bound
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={value2}
                          onChange={(e) => setValue2(e.target.value)}
                          className="w-full h-9 sm:h-8 px-2.5 mt-1 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[13px]"
                        />
                      </div>
                    )}
                  <div>
                    <label className="text-[11.5px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                      Trigger Frequency
                    </label>
                    <Select
                      aria-label="Trigger frequency"
                      value={frequency}
                      onChange={(e) => setFrequency(e.target.value as AlertFrequency)}
                      options={[
                        { value: 'once', label: 'Only Once' },
                        { value: 'every_time', label: 'Every Time' },
                        { value: 'once_per_bar_close', label: 'Once Per Bar Close' },
                        { value: 'once_per_minute', label: 'Once Per Minute' },
                      ]}
                      className="w-full mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11.5px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                      Expiration
                    </label>
                    <Select
                      aria-label="Duration"
                      value={String(durationMonths)}
                      onChange={(e) => setDurationMonths(Number(e.target.value) as 1 | 2 | 0)}
                      options={[
                        { value: '1', label: '1 Month' },
                        { value: '2', label: '2 Months' },
                        { value: '0', label: 'Unlimited' },
                      ]}
                      className="w-full mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Alert name (optional)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-9 sm:h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px]"
                  />
                  <input
                    type="url"
                    placeholder="HTTPS Webhook URL (relayed via server)"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    className="h-9 sm:h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                  <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-[var(--text-secondary)]">
                    <Checkbox label="In-App Popup" checked={notifyPopup} onChange={setNotifyPopup} />
                    <Checkbox
                      label="Browser Notification"
                      checked={notifyPush}
                      onChange={(next) => {
                        setNotifyPush(next);
                        if (next && notifPerm === 'default') requestPushPermission();
                      }}
                    />
                    {notifPerm === 'default' && (
                      <button
                        type="button"
                        onClick={requestPushPermission}
                        className="text-[11.5px] text-[var(--color-accent)] hover:underline cursor-pointer"
                      >
                        Allow browser alerts
                      </button>
                    )}
                    {notifPerm === 'denied' && (
                      <span className="text-[11px] text-amber-400">
                        Browser notifications blocked
                      </span>
                    )}
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    variant="primary"
                    disabled={conditionType === 'drawing' && drawingChoices.length === 0}
                  >
                    Create Alert
                  </Button>
                </div>
              </form>

              <div className="space-y-2">
                {alerts.length === 0 ? (
                  <div className="text-[13px] text-[var(--text-muted)] text-center py-4">
                    No alerts configured yet.
                  </div>
                ) : (
                  alerts.map((al) => (
                    <div
                      key={al.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)] text-[13px]"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-primary)] truncate">
                          {al.name}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-muted)] font-mono-num">
                          {al.symbolId} · {al.conditionType} · {al.frequency.replace(/_/g, ' ')} ·
                          Triggered {al.triggeredCount}×
                          {al.webhookUrl ? ' · Webhook' : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <ToggleSwitch
                          size="sm"
                          ariaLabel={`Toggle alert ${al.name}`}
                          checked={al.active}
                          onChange={(active) => updateAlert({ ...al, active })}
                        />
                        <button
                          type="button"
                          onClick={() => removeAlert(al.id)}
                          className="p-1.5 text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {tab === 'history' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] text-[var(--text-muted)]">
                  Recent alert triggers (up to 100 entries)
                </span>
                {alertHistory.length > 0 && (
                  <Button size="xs" onClick={clearAlertHistory}>
                    Clear History
                  </Button>
                )}
              </div>
              {alertHistory.length === 0 ? (
                <div className="text-[13px] text-[var(--text-muted)] text-center py-6">
                  No alerts have triggered yet.
                </div>
              ) : (
                alertHistory.map((item) => (
                  <div
                    key={item.id}
                    className="px-3 py-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[12.5px]"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--text-primary)] truncate">
                        {item.alertName}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                        {item.message}
                        {item.webhookStatus ? ` · Webhook: ${item.webhookStatus}` : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono-num text-[11px] text-[var(--text-muted)]">
                      <div>{item.symbolId}</div>
                      <div>{new Date(item.triggeredAt).toLocaleTimeString()}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'events' && (
            <>
              <form
                onSubmit={handleCreateEvent}
                className="flex flex-wrap items-center gap-2 bg-[var(--bg-elevated)]/65 p-3.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)]"
              >
                <Select
                  aria-label="Event kind"
                  value={evKind}
                  onChange={(e) => setEvKind(e.target.value as CustomChartEvent['kind'])}
                  options={[
                    { value: 'earnings', label: 'Earnings' },
                    { value: 'split', label: 'Stock Split' },
                    { value: 'dividend', label: 'Dividend' },
                    { value: 'economic', label: 'Economic' },
                  ]}
                  className="w-32"
                />
                <input
                  type="text"
                  placeholder="Event title..."
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  className="flex-1 min-w-[140px] h-9 sm:h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px]"
                />
                <Button type="submit" size="sm" variant="primary">
                  <CalendarPlus className="w-4 h-4" />
                  <span>Add Marker</span>
                </Button>
              </form>

              <div className="space-y-2">
                {customEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between px-3 py-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)] text-[13px]"
                  >
                    <div>
                      <span className="font-semibold uppercase text-[11.5px] text-[var(--color-accent)] mr-2">
                        {ev.kind}
                      </span>
                      <span>{ev.title}</span>
                      <span className="text-[11.5px] text-[var(--text-muted)] ml-2">
                        ({ev.symbolId})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCustomEvent(ev.id)}
                      className="p-1.5 text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
