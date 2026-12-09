import React, { useState } from 'react';
import { Bell, CalendarPlus, Trash2, X } from 'lucide-react';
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
import { Select } from '../ui/Select';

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
    alerts,
    addAlert,
    updateAlert,
    removeAlert,
    customEvents,
    addCustomEvent,
    removeCustomEvent,
  } = useTerminalStore();

  const [tab, setTab] = useState<'alerts' | 'events'>('alerts');
  const [name, setName] = useState('');
  const [conditionType, setConditionType] = useState<AlertConditionType>('price');
  const [operator, setOperator] = useState<AlertOperator>('cross_above');
  const [value, setValue] = useState(
    String(Number((initialPrice ?? currentPrice ?? 100).toFixed(4)))
  );
  const [value2, setValue2] = useState('');
  const [indicatorKey, setIndicatorKey] = useState<keyof IndicatorSettings>('rsi14');
  const [frequency, setFrequency] = useState<AlertFrequency>('once');
  const [durationMonths, setDurationMonths] = useState<1 | 2 | 0>(1);
  const [notifyPopup, setNotifyPopup] = useState(true);
  const [notifyEmail, setNotifyEmail] = useState(false);
  const [notifySms, setNotifySms] = useState(false);
  const [notifyPush, setNotifyPush] = useState(true);
  const [webhookUrl, setWebhookUrl] = useState('');

  // Custom event state
  const [evTitle, setEvTitle] = useState('Earnings Release');
  const [evKind, setEvKind] = useState<CustomChartEvent['kind']>('earnings');

  if (!open) return null;

  const handleCreateAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const numVal = Number(value);
    if (!Number.isFinite(numVal)) return;
    const alert: PriceAlert = {
      id: `alert-${Date.now()}`,
      symbolId,
      name: name.trim() || `${symbolLabel} ${operator.replace('_', ' ')} ${numVal}`,
      conditionType,
      operator,
      value: numVal,
      value2: value2 ? Number(value2) : undefined,
      indicatorKey: conditionType === 'indicator' ? indicatorKey : undefined,
      frequency,
      durationMonths,
      notifyPopup,
      notifyEmail,
      notifySms,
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
      aria-label="Alerts & Events"
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[600px] max-h-[86vh] rounded-[var(--radius-lg)] bg-[var(--bg-popover)] border border-[var(--border-subtle)] shadow-[var(--shadow-modal)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[var(--color-accent)]" />
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)] m-0">
              Alerts & Chart Events ({symbolLabel})
            </h2>
          </div>
          <Button size="xs" onClick={onClose} aria-label="Close">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="px-4 pt-2 border-b border-[var(--border-subtle)] flex gap-2 bg-[var(--bg-elevated)]">
          <button
            type="button"
            onClick={() => setTab('alerts')}
            className={`px-3 py-1.5 text-[12px] font-medium border-b-2 cursor-pointer ${
              tab === 'alerts'
                ? 'border-[var(--color-accent)] text-[var(--color-accent)]'
                : 'border-transparent text-[var(--text-muted)]'
            }`}
          >
            Price & Indicator Alerts ({alerts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('events')}
            className={`px-3 py-1.5 text-[12px] font-medium border-b-2 cursor-pointer ${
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
              <form onSubmit={handleCreateAlert} className="space-y-3 bg-[var(--bg-elevated)] p-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] uppercase text-[var(--text-muted)]">Condition</label>
                    <Select
                      aria-label="Condition type"
                      value={conditionType}
                      onChange={(e) => setConditionType(e.target.value as AlertConditionType)}
                      options={[
                        { value: 'price', label: 'Price' },
                        { value: 'indicator', label: 'Indicator' },
                        { value: 'drawing', label: 'Drawing Object' },
                        { value: 'strategy', label: 'Strategy Signal' },
                      ]}
                      className="w-full mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase text-[var(--text-muted)]">Operator</label>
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
                      className="w-full mt-0.5"
                    />
                  </div>
                </div>

                {conditionType === 'indicator' && (
                  <div>
                    <label className="text-[10px] uppercase text-[var(--text-muted)]">Indicator Source</label>
                    <Select
                      aria-label="Indicator source"
                      value={indicatorKey}
                      onChange={(e) => setIndicatorKey(e.target.value as keyof IndicatorSettings)}
                      options={[
                        { value: 'rsi14', label: 'RSI (14)' },
                        { value: 'sma20', label: 'SMA (20)' },
                        { value: 'ema20', label: 'EMA (20)' },
                        { value: 'cci20', label: 'CCI (20)' },
                        { value: 'atr14', label: 'ATR (14)' },
                      ]}
                      className="w-full mt-0.5"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] uppercase text-[var(--text-muted)]">Value / Level</label>
                    <input
                      type="number"
                      step="any"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      className="w-full h-8 px-2 mt-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px]"
                    />
                  </div>
                  {(operator === 'entering' ||
                    operator === 'exiting' ||
                    operator === 'inside' ||
                    operator === 'outside') && (
                    <div>
                      <label className="text-[10px] uppercase text-[var(--text-muted)]">Upper Bound</label>
                      <input
                        type="number"
                        step="any"
                        value={value2}
                        onChange={(e) => setValue2(e.target.value)}
                        className="w-full h-8 px-2 mt-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px]"
                      />
                    </div>
                  )}
                  <div>
                    <label className="text-[10px] uppercase text-[var(--text-muted)]">Trigger Frequency</label>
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
                      className="w-full mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase text-[var(--text-muted)]">Expiration</label>
                    <Select
                      aria-label="Duration"
                      value={String(durationMonths)}
                      onChange={(e) => setDurationMonths(Number(e.target.value) as 1 | 2 | 0)}
                      options={[
                        { value: '1', label: '1 Month' },
                        { value: '2', label: '2 Months' },
                        { value: '0', label: 'Unlimited' },
                      ]}
                      className="w-full mt-0.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Alert name (optional)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[12px]"
                  />
                  <input
                    type="url"
                    placeholder="Webhook URL (optional)"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    className="h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[12px]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-secondary)]">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={notifyPopup} onChange={(e) => setNotifyPopup(e.target.checked)} className="accent-[var(--color-accent)]" />
                      <span>Popup</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={notifyPush} onChange={(e) => setNotifyPush(e.target.checked)} className="accent-[var(--color-accent)]" />
                      <span>Push</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={notifyEmail} onChange={(e) => setNotifyEmail(e.target.checked)} className="accent-[var(--color-accent)]" />
                      <span>Email</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={notifySms} onChange={(e) => setNotifySms(e.target.checked)} className="accent-[var(--color-accent)]" />
                      <span>SMS</span>
                    </label>
                  </div>
                  <Button type="submit" size="sm" variant="primary">
                    Create Alert
                  </Button>
                </div>
              </form>

              <div className="space-y-1.5">
                {alerts.length === 0 ? (
                  <div className="text-[12px] text-[var(--text-muted)] text-center py-4">
                    No alerts configured yet.
                  </div>
                ) : (
                  alerts.map((al) => (
                    <div
                      key={al.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[12px]"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-primary)] truncate">
                          {al.name}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] font-mono-num">
                          {al.symbolId} · {al.conditionType} · {al.frequency.replace(/_/g, ' ')} · Triggered {al.triggeredCount}×
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="checkbox"
                          checked={al.active}
                          onChange={(e) => updateAlert({ ...al, active: e.target.checked })}
                          className="accent-[var(--color-accent)] cursor-pointer"
                          title="Enable/Pause alert"
                        />
                        <button
                          type="button"
                          onClick={() => removeAlert(al.id)}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {tab === 'events' && (
            <>
              <form onSubmit={handleCreateEvent} className="flex flex-wrap items-center gap-2 bg-[var(--bg-elevated)] p-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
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
                  className="flex-1 min-w-[140px] h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[12px]"
                />
                <Button type="submit" size="sm" variant="primary">
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Add Marker</span>
                </Button>
              </form>

              <div className="space-y-1.5">
                {customEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[12px]"
                  >
                    <div>
                      <span className="font-semibold uppercase text-[10px] text-[var(--color-accent)] mr-2">
                        {ev.kind}
                      </span>
                      <span>{ev.title}</span>
                      <span className="text-[10px] text-[var(--text-muted)] ml-2">({ev.symbolId})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCustomEvent(ev.id)}
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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
