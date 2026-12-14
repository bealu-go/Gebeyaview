import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Edit3,
  Eye,
  EyeOff,
  Folder,
  FolderPlus,
  Layers,
  Lock,
  Settings,
  Trash2,
  TrendingUp,
  Unlock,
  X,
} from 'lucide-react';
import { useTerminalStore } from '../../store/useTerminalStore';
import { IndicatorSettings, TickerQuote } from '../../types/market';
import { Button } from '../ui/Button';
import { ToggleSwitch } from '../ui/ToggleSwitch';

interface ObjectTreeModalProps {
  open: boolean;
  symbolId: string;
  symbolLabel: string;
  quotes?: Record<string, TickerQuote>;
  currentPrice?: number;
  onClose: () => void;
  onOpenSettingsTab: (tab: 'indicators' | 'asian' | 'trading') => void;
}

const INDICATOR_LABELS: Record<keyof IndicatorSettings, string> = {
  sma20: 'SMA (20)',
  sma50: 'SMA (50)',
  sma200: 'SMA (200)',
  ema9: 'EMA (9)',
  ema20: 'EMA (20)',
  ema50: 'EMA (50)',
  wma20: 'WMA (20)',
  hma20: 'HMA (20)',
  bollinger: 'Bollinger Bands (20, 2)',
  keltner: 'Keltner Channel (20)',
  donchian: 'Donchian Channel (20)',
  vwap: 'VWAP',
  psar: 'Parabolic SAR',
  supertrend: 'Supertrend (10, 3)',
  pivots: 'Pivot Points',
  rsi14: 'RSI (14)',
  macd: 'MACD (12, 26, 9)',
  stochastic: 'Stochastic (14, 3)',
  cci20: 'CCI (20)',
  williamsR: 'Williams %R (14)',
  atr14: 'ATR (14)',
  obv: 'OBV',
  ao: 'Awesome Oscillator',
  asianSession: 'Asian Session Settings by - Gebeyaview',
  volumeProfile: 'Visible Range Volume Profile',
  sessionVolumeProfile: 'Session Volume Profile',
  keyLevels: 'Key Levels (PDH/PDL/Killzones)',
  marketStructure: 'Market Structure (BOS/CHoCH/FVG)',
};

export const ObjectTreeModal: React.FC<ObjectTreeModalProps> = ({
  open,
  symbolId,
  symbolLabel,
  quotes,
  currentPrice,
  onClose,
  onOpenSettingsTab,
}) => {
  const {
    drawingsBySymbol,
    drawingsHidden,
    toggleDrawingsHidden,
    updateDrawing,
    removeDrawing,
    clearDrawings,
    indicators,
    indicatorsHidden,
    toggleIndicatorsHidden,
    toggleIndicator,
    resetAllIndicators,
    alerts,
    updateAlert,
    removeAlert,
    positions,
    positionsHidden,
    togglePositionsHidden,
    closePosition,
    drawingFoldersBySymbol,
    createDrawingFolder,
    renameDrawingFolder,
    toggleDrawingFolderHidden,
    toggleDrawingFolderLocked,
    deleteDrawingFolder,
    assignDrawingFolder,
  } = useTerminalStore();

  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const folders = drawingFoldersBySymbol[symbolId] ?? [];

  const drawings = drawingsBySymbol[symbolId] ?? [];
  const activeIndicators = (Object.keys(indicators) as (keyof IndicatorSettings)[]).filter(
    (k) => indicators[k]
  );
  const symbolAlerts = alerts.filter((a) => a.symbolId === symbolId);
  const symbolPositions = positions.filter((p) => p.symbolId === symbolId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Object tree"
      className="fixed inset-0 z-[90] glass-backdrop flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[540px] max-h-[84vh] rounded-[var(--radius-lg)] glass-modal flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--color-accent)]" />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)] m-0">
              Object tree · {symbolLabel}
            </h2>
          </div>
          <Button size="xs" onClick={onClose} aria-label="Close object tree">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[13px]">
          {/* Active Indicators */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" />
                <span>Indicators ({activeIndicators.length})</span>
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={toggleIndicatorsHidden}
                  className="hover:text-[var(--text-primary)] cursor-pointer flex items-center gap-1"
                >
                  {indicatorsHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{indicatorsHidden ? 'Hidden' : 'Visible'}</span>
                </button>
                {activeIndicators.length > 0 && (
                  <button
                    type="button"
                    onClick={resetAllIndicators}
                    className="hover:text-[var(--color-bear)] cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>
            </div>

            {activeIndicators.length === 0 ? (
              <div className="px-3 py-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/40 text-[var(--text-muted)] text-[12.5px]">
                No indicators active on this chart.
              </div>
            ) : (
              <div className="space-y-1.5">
                {activeIndicators.map((key) => (
                  <div
                    key={key}
                    className="px-3 py-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/65 border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                  >
                    <span className={indicatorsHidden ? 'opacity-50 line-through' : ''}>
                      {INDICATOR_LABELS[key]}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        title="Settings"
                        onClick={() => {
                          onOpenSettingsTab(key === 'asianSession' ? 'asian' : 'indicators');
                          onClose();
                        }}
                        className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        title="Remove indicator"
                        onClick={() => toggleIndicator(key)}
                        className="p-1.5 rounded hover:bg-[var(--color-bear-soft)] text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Drawings */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px] font-semibold text-[var(--text-muted)]">
              <span>Drawings ({drawings.length})</span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={toggleDrawingsHidden}
                  className="hover:text-[var(--text-primary)] cursor-pointer flex items-center gap-1"
                >
                  {drawingsHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{drawingsHidden ? 'Hidden' : 'Visible'}</span>
                </button>
                {drawings.length > 0 && (
                  <button
                    type="button"
                    onClick={() => clearDrawings(symbolId)}
                    className="hover:text-[var(--color-bear)] cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>
            </div>

            {/* Drawing Folders */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const name = newFolderName.trim();
                if (!name) return;
                createDrawingFolder(symbolId, name);
                setNewFolderName('');
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="New drawing folder..."
                className="flex-1 h-7 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[12px]"
              />
              <Button type="submit" size="xs" variant="secondary" className="h-7 gap-1">
                <FolderPlus className="w-3.5 h-3.5" />
                <span>Folder</span>
              </Button>
            </form>

            {folders.length > 0 && (
              <div className="space-y-1">
                {folders.map((f) => {
                  const countInFolder = drawings.filter((d) => d.folderId === f.id).length;
                  return (
                    <div
                      key={f.id}
                      className="px-2.5 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <Folder className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
                        {editingFolderId === f.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (editingFolderName.trim()) {
                                renameDrawingFolder(symbolId, f.id, editingFolderName.trim());
                              }
                              setEditingFolderId(null);
                            }}
                            className="flex-1 flex items-center gap-1"
                          >
                            <input
                              type="text"
                              autoFocus
                              value={editingFolderName}
                              onChange={(e) => setEditingFolderName(e.target.value)}
                              onBlur={() => {
                                if (editingFolderName.trim()) {
                                  renameDrawingFolder(symbolId, f.id, editingFolderName.trim());
                                }
                                setEditingFolderId(null);
                              }}
                              className="flex-1 h-6 px-1.5 rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[12px]"
                            />
                          </form>
                        ) : (
                          <span
                            className={`truncate text-[12.5px] font-medium ${
                              f.hidden ? 'opacity-50 line-through' : ''
                            }`}
                          >
                            {f.name}{' '}
                            <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                              ({countInFolder})
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          title="Rename folder"
                          onClick={() => {
                            setEditingFolderId(f.id);
                            setEditingFolderName(f.name);
                          }}
                          className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title={f.hidden ? 'Show folder drawings' : 'Hide folder drawings'}
                          onClick={() => toggleDrawingFolderHidden(symbolId, f.id)}
                          className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                        >
                          {f.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          title={f.locked ? 'Unlock folder drawings' : 'Lock folder drawings'}
                          onClick={() => toggleDrawingFolderLocked(symbolId, f.id)}
                          className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                        >
                          {f.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          title="Delete folder"
                          onClick={() => deleteDrawingFolder(symbolId, f.id)}
                          className="p-1 rounded hover:bg-[var(--color-bear-soft)] text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {drawings.length === 0 ? (
              <div className="px-3 py-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/40 text-[var(--text-muted)] text-[12.5px]">
                No drawings on {symbolLabel}.
              </div>
            ) : (
              <div className="space-y-1.5">
                {drawings.map((d, idx) => (
                  <div
                    key={d.id}
                    className="px-3 py-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/65 border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: d.color }}
                      />
                      <span className="truncate capitalize">
                        {d.type.replace(/_/g, ' ')} #{idx + 1}
                        {'label' in d && d.label ? ` · ${d.label}` : ''}
                        {'text' in d && d.text ? ` · "${d.text.slice(0, 20)}"` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {folders.length > 0 && (
                        <select
                          aria-label="Assign drawing folder"
                          value={d.folderId ?? ''}
                          onChange={(e) =>
                            assignDrawingFolder(symbolId, d.id, e.target.value || undefined)
                          }
                          className="h-6 max-w-[100px] px-1 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] cursor-pointer"
                        >
                          <option value="">No folder</option>
                          {folders.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        title={d.locked ? 'Unlock' : 'Lock'}
                        onClick={() =>
                          updateDrawing(symbolId, { ...d, locked: !d.locked })
                        }
                        className="p-1.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                      >
                        {d.locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        title="Remove drawing"
                        onClick={() => removeDrawing(symbolId, d.id)}
                        className="p-1.5 rounded hover:bg-[var(--color-bear-soft)] text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Alerts */}
          {symbolAlerts.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-muted)]">
                <Bell className="w-3.5 h-3.5" />
                <span>Alerts ({symbolAlerts.length})</span>
              </div>
              <div className="space-y-1.5">
                {symbolAlerts.map((al) => (
                  <div
                    key={al.id}
                    className="px-3 py-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/65 border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                  >
                    <span className="truncate">{al.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <ToggleSwitch
                        size="sm"
                        ariaLabel={`Toggle alert ${al.name}`}
                        checked={al.active}
                        onChange={(active) => updateAlert({ ...al, active })}
                      />
                      <button
                        type="button"
                        onClick={() => removeAlert(al.id)}
                        className="p-1.5 rounded hover:bg-[var(--color-bear-soft)] text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Paper Positions */}
          {symbolPositions.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[12px] font-semibold text-[var(--text-muted)]">
                <span className="flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Positions ({symbolPositions.length})</span>
                </span>
                <button
                  type="button"
                  onClick={togglePositionsHidden}
                  className="hover:text-[var(--text-primary)] cursor-pointer flex items-center gap-1"
                >
                  {positionsHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{positionsHidden ? 'Hidden' : 'Visible'}</span>
                </button>
              </div>
              <div className="space-y-1.5">
                {symbolPositions.map((p) => {
                  const mark =
                    quotes?.[p.symbolId]?.price ??
                    (p.symbolId === symbolId && currentPrice && currentPrice > 0
                      ? currentPrice
                      : p.entryPrice);
                  return (
                    <div
                      key={p.id}
                      className="px-3 py-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/65 border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                    >
                      <span className="font-mono-num">
                        <span
                          className={`font-semibold mr-1.5 ${
                            p.side === 'long' ? 'text-[var(--color-bull)]' : 'text-[var(--color-bear)]'
                          }`}
                        >
                          {p.side.toUpperCase()} {p.size}
                        </span>
                        @ {p.entryPrice.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => closePosition(p.id, mark)}
                        className="text-[12.5px] font-medium text-[var(--color-bear)] hover:underline cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
