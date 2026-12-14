import React, { useEffect } from 'react';
import { Bell, CheckCheck, ExternalLink, Trash2, X } from 'lucide-react';
import { getInstrumentById } from '../../data/providers/ProviderRegistry';
import { useTerminalStore } from '../../store/useTerminalStore';
import { formatWithPrecision } from '../../utils/chartTransforms';
import { Button } from '../ui/Button';

interface AlertLogModalProps {
  open: boolean;
  onClose: () => void;
  onSelectSymbol: (symbolId: string) => void;
}

export const AlertLogModal: React.FC<AlertLogModalProps> = ({
  open,
  onClose,
  onSelectSymbol,
}) => {
  const {
    alertHistory,
    unreadAlertsCount,
    markAlertsRead,
    clearAlertHistory,
    chartSettings,
  } = useTerminalStore();

  useEffect(() => {
    if (!open) return;
    if (unreadAlertsCount > 0) {
      markAlertsRead();
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, unreadAlertsCount, markAlertsRead, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Triggered alert log"
      className="fixed inset-0 z-[92] glass-backdrop flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[520px] max-h-[82vh] rounded-[var(--radius-lg)] glass-modal flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[var(--color-accent)]" />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)] m-0">
              Triggered Alert Log
            </h2>
            <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
              ({alertHistory.length})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {alertHistory.length > 0 && (
              <Button size="xs" variant="ghost" onClick={clearAlertHistory}>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </Button>
            )}
            <Button size="xs" onClick={onClose} aria-label="Close alert log">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]/60">
          {alertHistory.length === 0 ? (
            <div className="py-12 px-6 text-center text-[13px] text-[var(--text-muted)] space-y-1.5">
              <CheckCheck className="w-7 h-7 mx-auto opacity-45" />
              <div className="font-medium text-[var(--text-secondary)]">No triggered alerts yet</div>
              <div>Active alerts that cross price, indicator, or drawing conditions will appear here.</div>
            </div>
          ) : (
            alertHistory.map((entry) => {
              const inst = getInstrumentById(entry.symbolId);
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    onSelectSymbol(entry.symbolId);
                    onClose();
                  }}
                  className="w-full px-4 py-3 text-left hover:bg-[var(--bg-hover)] transition-colors flex items-start justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                        {inst.symbol}
                      </span>
                      <span className="text-[12px] text-[var(--text-secondary)] truncate">
                        {entry.alertName}
                      </span>
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)] truncate">
                      {entry.message}
                    </div>
                    {entry.webhookStatus && (
                      <div className="text-[10.5px] font-mono-num text-[var(--color-accent)]">
                        Webhook: {entry.webhookStatus}
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 text-right space-y-0.5">
                    <div className="text-[12.5px] font-mono-num font-semibold text-[var(--text-primary)] flex items-center justify-end gap-1">
                      <span>{formatWithPrecision(entry.triggerValue, chartSettings.precisionMode)}</span>
                      <ExternalLink className="w-3 h-3 text-[var(--text-muted)]" />
                    </div>
                    <div className="text-[10.5px] font-mono-num text-[var(--text-muted)]">
                      {new Date(entry.triggeredAt).toLocaleString()}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
