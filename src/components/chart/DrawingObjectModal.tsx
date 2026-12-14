import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Lock,
  PlusCircle,
  RotateCcw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { TIMEFRAMES } from '../../data/catalog';
import { useTerminalStore } from '../../store/useTerminalStore';
import {
  Candle,
  ChartDrawing,
  DrawingStyleProps,
  MarkerEndStyle,
  Timeframe,
} from '../../types/market';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { ColorPickerPopover } from '../ui/ColorPickerPopover';
import { Select } from '../ui/Select';
import { StrokeStylePicker, StrokeWidthPicker } from '../ui/StrokeControls';

interface DrawingObjectModalProps {
  drawing: ChartDrawing;
  symbolId: string;
  currentTimeframe: Timeframe;
  candles?: Candle[];
  onClose: () => void;
}

type ObjTab = 'style' | 'text' | 'coords' | 'visibility';

function epochToLocalInput(epochSec: number): string {
  if (!Number.isFinite(epochSec)) return '';
  const d = new Date(epochSec * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function localInputToEpoch(val: string, fallback: number): number {
  if (!val) return fallback;
  const ms = new Date(val).getTime();
  if (!Number.isFinite(ms)) return fallback;
  return Math.floor(ms / 1000);
}

const SectionHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
    {children}
  </div>
);

const PropRow: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2">
    <span className="text-[13px] font-medium text-[var(--text-primary)]">{label}</span>
    <div className="flex items-center gap-2 flex-wrap sm:justify-end">{children}</div>
  </div>
);

interface NumericFieldProps {
  value: number;
  onCommit: (val: number) => void;
  min?: number;
  max?: number;
  step?: number | string;
  placeholder?: string;
  className?: string;
}

const NumericField: React.FC<NumericFieldProps> = ({
  value,
  onCommit,
  min,
  max,
  step = 'any',
  placeholder,
  className,
}) => {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(() => (Number.isFinite(value) ? String(value) : ''));

  useEffect(() => {
    if (!focused) {
      setDraft(Number.isFinite(value) ? String(value) : '');
    }
  }, [value, focused]);

  return (
    <input
      type="number"
      min={min}
      max={max}
      step={step}
      placeholder={placeholder}
      value={focused ? draft : Number.isFinite(value) ? String(value) : ''}
      onFocus={() => {
        setFocused(true);
        setDraft(Number.isFinite(value) ? String(value) : '');
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === '' || raw.endsWith('.') || raw === '-') return;
        const parsed = Number(raw);
        if (!Number.isFinite(parsed)) return;
        let next = parsed;
        if (min !== undefined) next = Math.max(min, next);
        if (max !== undefined) next = Math.min(max, next);
        onCommit(next);
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = Number(draft);
        if (draft.trim() === '' || !Number.isFinite(parsed)) {
          setDraft(Number.isFinite(value) ? String(value) : '');
          return;
        }
        let next = parsed;
        if (min !== undefined) next = Math.max(min, next);
        if (max !== undefined) next = Math.min(max, next);
        onCommit(next);
        setDraft(String(next));
      }}
      className={className}
    />
  );
};

export const DrawingObjectModal: React.FC<DrawingObjectModalProps> = ({
  drawing,
  symbolId,
  currentTimeframe,
  candles = [],
  onClose,
}) => {
  const {
    updateDrawing,
    reorderDrawing,
    drawingTemplates,
    saveDrawingTemplate,
    deleteDrawingTemplate,
    drawingFoldersBySymbol,
    assignDrawingFolder,
    placePendingOrder,
    chartSettings,
    paperBalance,
  } = useTerminalStore();

  const folders = drawingFoldersBySymbol[symbolId] ?? [];

  const findNearestBarIndex = (epochSec: number): number => {
    if (candles.length === 0) return 0;
    let bestIdx = 0;
    let minD = Math.abs(candles[0].time - epochSec);
    for (let i = 1; i < candles.length; i++) {
      const d = Math.abs(candles[i].time - epochSec);
      if (d < minD) {
        minD = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const findNearestCandle = (epochSec: number): Candle | null => {
    if (candles.length === 0) return null;
    return candles[findNearestBarIndex(epochSec)] ?? null;
  };

  const [tab, setTab] = useState<ObjTab>('style');
  const [tplOpen, setTplOpen] = useState(false);
  const [tplName, setTplName] = useState('');
  const snapshotRef = useRef<ChartDrawing | null>(null);
  const tplMenuRef = useRef<HTMLDivElement>(null);
  const backdropDownRef = useRef(false);

  useEffect(() => {
    snapshotRef.current = JSON.parse(JSON.stringify(drawing)) as ChartDrawing;
    // Capture initial snapshot only when modal opens for this drawing id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawing.id]);

  const handleCancel = useCallback(() => {
    if (snapshotRef.current) {
      updateDrawing(symbolId, snapshotRef.current);
      snapshotRef.current = null;
    }
    onClose();
  }, [symbolId, updateDrawing, onClose]);

  const handleOk = useCallback(() => {
    snapshotRef.current = null;
    onClose();
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (tplOpen) {
          setTplOpen(false);
          return;
        }
        handleCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleCancel, tplOpen]);

  useEffect(() => {
    if (!tplOpen) return;
    const onDown = (e: PointerEvent) => {
      if (tplMenuRef.current && !tplMenuRef.current.contains(e.target as Node)) {
        setTplOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [tplOpen]);

  const patch = (next: Partial<ChartDrawing>) => {
    updateDrawing(symbolId, { ...drawing, ...next } as ChartDrawing);
  };

  const matchingTemplates = drawingTemplates.filter(
    (t) => t.drawingType === drawing.type
  );

  const extractStyle = (d: ChartDrawing): DrawingStyleProps => ({
    color: d.color,
    opacity: d.opacity,
    lineWidth: d.lineWidth,
    lineStyle: d.lineStyle,
    startMarker: d.startMarker,
    endMarker: d.endMarker,
    extendLeft: d.extendLeft,
    extendRight: d.extendRight,
    showPriceLabels: d.showPriceLabels,
    priceLabelColor: d.priceLabelColor,
    fontSize: d.fontSize,
    bold: d.bold,
    italic: d.italic,
    fillVisible: d.fillVisible,
    fillColor: d.fillColor,
    fillOpacity: d.fillOpacity,
    borderVisible: d.borderVisible,
    borderColor: d.borderColor,
    borderWidth: d.borderWidth,
    borderStyle: d.borderStyle,
    textColor: d.textColor,
    alignV: d.alignV,
    alignH: d.alignH,
    labelBgVisible: d.labelBgVisible,
    labelBgColor: d.labelBgColor,
    labelBgOpacity: d.labelBgOpacity,
    label: d.label,
    showStats: d.showStats,
  });

  const handleResetDefaults = () => {
    patch({
      color: drawing.type === 'fib' ? '#787b86' : '#2962ff',
      opacity: 100,
      lineWidth: 1.5,
      lineStyle: 'solid',
      startMarker: 'none',
      endMarker: 'none',
      extendLeft: false,
      extendRight: false,
      fillVisible: true,
      fillColor: undefined,
      fillOpacity: 15,
      borderVisible: true,
      borderColor: undefined,
      borderWidth: undefined,
      borderStyle: undefined,
      showPriceLabels: true,
      showStats: true,
      fontSize: 12,
      bold: false,
      italic: false,
    });
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = tplName.trim() || `${drawing.type} preset`;
    saveDrawingTemplate({
      id: `dtpl-${Date.now()}`,
      name: clean,
      drawingType: drawing.type,
      style: extractStyle(drawing),
    });
    setTplName('');
  };

  const isPosition = drawing.type === 'long' || drawing.type === 'short';
  const isTextOnly =
    drawing.type === 'text' || drawing.type === 'callout' || drawing.type === 'emoji';
  const isLineLike =
    drawing.type === 'trendline' ||
    drawing.type === 'ray' ||
    drawing.type === 'extended' ||
    drawing.type === 'infoline' ||
    drawing.type === 'trendangle' ||
    drawing.type === 'hline' ||
    drawing.type === 'hray' ||
    drawing.type === 'vline' ||
    drawing.type === 'crossline' ||
    drawing.type === 'arrow' ||
    drawing.type === 'path' ||
    drawing.type === 'anchored_vwap';
  const isFibLike =
    drawing.type === 'fib' ||
    drawing.type === 'fibext' ||
    drawing.type === 'fibtime' ||
    drawing.type === 'fibspeed' ||
    drawing.type === 'fibfan' ||
    drawing.type === 'fibchannel' ||
    drawing.type === 'fibarc' ||
    drawing.type === 'fibspiral';
  const hasFillArea =
    !isLineLike &&
    !isTextOnly &&
    !isPosition;
  const hasBorderShape =
    drawing.type === 'rect' ||
    drawing.type === 'rect90' ||
    drawing.type === 'ellipse' ||
    drawing.type === 'triangle' ||
    drawing.type === 'range' ||
    drawing.type === 'pricerange' ||
    drawing.type === 'daterange' ||
    drawing.type === 'gannbox' ||
    drawing.type === 'gannsquare';

  const visMode: 'all' | 'current' | 'custom' =
    drawing.visibleIntervals === 'current'
      ? 'current'
      : Array.isArray(drawing.visibleIntervals)
      ? 'custom'
      : 'all';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Drawing object properties"
      className="gebeya-drawing-ui pointer-events-auto fixed inset-0 z-[120] glass-backdrop flex items-center justify-center p-2 sm:p-4"
      onPointerDown={(e) => {
        backdropDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && backdropDownRef.current) {
          handleCancel();
        }
        backdropDownRef.current = false;
      }}
    >
      <div
        className="pointer-events-auto w-full max-w-[490px] max-h-[86vh] rounded-[var(--radius-lg)] glass-modal flex flex-col overflow-hidden touch-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)] capitalize m-0 truncate">
              {drawing.type.replace(/_/g, ' ')}
            </h2>
            <button
              type="button"
              onClick={() => patch({ locked: !drawing.locked })}
              title={drawing.locked ? 'Unlock drawing' : 'Lock drawing position'}
              className={`px-2 py-0.5 rounded-[5px] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                drawing.locked
                  ? 'bg-[#f59e0b]/15 text-[#f59e0b]'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {drawing.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              <span>{drawing.locked ? 'Locked' : 'Unlocked'}</span>
            </button>
          </div>
          <Button size="xs" onClick={handleCancel} aria-label="Close properties">
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Pill Tabs matching TradingView */}
        <div className="px-3 py-2 border-b border-[var(--border-subtle)] flex items-center gap-1 bg-[var(--bg-elevated)]/45 overflow-x-auto no-scrollbar shrink-0">
          {(
            [
              { id: 'style', label: 'Style' },
              { id: 'text', label: 'Text' },
              { id: 'coords', label: 'Coordinates' },
              { id: 'visibility', label: 'Visibility' },
            ] as const
          ).map((tItem) => (
            <button
              key={tItem.id}
              type="button"
              onClick={() => setTab(tItem.id)}
              className={`px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap rounded-[6px] cursor-pointer transition-colors ${
                tab === tItem.id
                  ? 'bg-[var(--bg-active)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {tItem.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-4 py-3 divide-y divide-[var(--border-subtle)]/45">
          {tab === 'style' && (
            <>
              <div className="pb-2">
                <SectionHeading>{isPosition ? 'Position & Risk' : 'Stroke & Color'}</SectionHeading>
                <PropRow label={isPosition ? 'Accent / Target color' : 'Color & Opacity'}>
                  <ColorPickerPopover
                    ariaLabel="Drawing line color"
                    value={drawing.color}
                    opacity={drawing.opacity ?? 100}
                    onOpacityChange={(opacity) => patch({ opacity })}
                    onChange={(color) => patch({ color })}
                  />
                  <span className="font-mono-num text-[12px] text-[var(--text-secondary)] w-10 text-right">
                    {drawing.opacity ?? 100}%
                  </span>
                </PropRow>

                {!isTextOnly && (
                  <PropRow label="Thickness & Line style">
                    <StrokeWidthPicker
                      allowWide
                      value={drawing.lineWidth ?? 1.5}
                      onChange={(lineWidth) => patch({ lineWidth })}
                    />
                    <StrokeStylePicker
                      value={drawing.lineStyle ?? 'solid'}
                      onChange={(lineStyle) => patch({ lineStyle })}
                    />
                  </PropRow>
                )}
              </div>

              {(isLineLike || isFibLike) && (
                <div className="py-2">
                  <SectionHeading>Markers & Extensions</SectionHeading>
                  {isLineLike && (
                    <PropRow label="Start / End markers">
                      <Select
                        aria-label="Start marker"
                        value={drawing.startMarker ?? 'none'}
                        onValueChange={(v) => patch({ startMarker: v as MarkerEndStyle })}
                        options={[
                          { value: 'none', label: 'Normal' },
                          { value: 'arrow', label: 'Arrow' },
                          { value: 'circle', label: 'Circle' },
                          { value: 'square', label: 'Square' },
                          { value: 'cross', label: 'Cross' },
                        ]}
                        className="w-28"
                      />
                      <Select
                        aria-label="End marker"
                        value={drawing.endMarker ?? 'none'}
                        onValueChange={(v) => patch({ endMarker: v as MarkerEndStyle })}
                        options={[
                          { value: 'none', label: 'Normal' },
                          { value: 'arrow', label: 'Arrow' },
                          { value: 'circle', label: 'Circle' },
                          { value: 'square', label: 'Square' },
                          { value: 'cross', label: 'Cross' },
                        ]}
                        className="w-28"
                      />
                    </PropRow>
                  )}

                  <PropRow label="Extend lines">
                    <div className="flex items-center gap-4">
                      <Checkbox
                        label="Extend left"
                        checked={Boolean(drawing.extendLeft)}
                        onChange={(extendLeft) => patch({ extendLeft })}
                      />
                      <Checkbox
                        label="Extend right"
                        checked={Boolean(drawing.extendRight)}
                        onChange={(extendRight) => patch({ extendRight })}
                      />
                    </div>
                  </PropRow>
                </div>
              )}

              {hasFillArea && (
                <div className="py-2">
                  <SectionHeading>Fill & Background</SectionHeading>
                  <PropRow label="Background fill">
                    <Checkbox
                      ariaLabel="Show background fill"
                      checked={drawing.fillVisible !== false}
                      onChange={(fillVisible) => patch({ fillVisible })}
                    />
                    <ColorPickerPopover
                      ariaLabel="Fill color"
                      value={drawing.fillColor ?? drawing.color}
                      opacity={drawing.fillOpacity ?? 15}
                      onOpacityChange={(fillOpacity) => patch({ fillOpacity })}
                      onChange={(fillColor) => patch({ fillColor })}
                    />
                    <span className="font-mono-num text-[12px] text-[var(--text-secondary)] w-10 text-right">
                      {drawing.fillOpacity ?? 15}%
                    </span>
                  </PropRow>
                </div>
              )}

              {hasBorderShape && (
                <div className="py-2">
                  <SectionHeading>Border</SectionHeading>
                  <PropRow label="Shape border">
                    <Checkbox
                      ariaLabel="Show shape border"
                      checked={drawing.borderVisible !== false}
                      onChange={(borderVisible) => patch({ borderVisible })}
                    />
                    <ColorPickerPopover
                      ariaLabel="Border color"
                      value={drawing.borderColor ?? drawing.color}
                      onChange={(borderColor) => patch({ borderColor })}
                    />
                    <StrokeWidthPicker
                      allowWide
                      ariaLabel="Border thickness"
                      value={drawing.borderWidth ?? drawing.lineWidth ?? 1.5}
                      onChange={(borderWidth) => patch({ borderWidth })}
                    />
                    <StrokeStylePicker
                      ariaLabel="Border line style"
                      value={drawing.borderStyle ?? drawing.lineStyle ?? 'solid'}
                      onChange={(borderStyle) => patch({ borderStyle })}
                    />
                  </PropRow>
                </div>
              )}

              <div className="pt-2">
                <SectionHeading>Labels &amp; Readouts</SectionHeading>
                <PropRow label="Display on chart">
                  <div className="flex items-center gap-4 flex-wrap">
                    <Checkbox
                      label="Prices / Levels"
                      checked={drawing.showPriceLabels !== false}
                      onChange={(showPriceLabels) => patch({ showPriceLabels })}
                    />
                    <Checkbox
                      label={isPosition ? 'Risk/Reward stats' : 'Middle / Stats'}
                      checked={drawing.showStats !== false}
                      onChange={(showStats) => patch({ showStats })}
                    />
                  </div>
                </PropRow>

                {isPosition && (
                  <>
                    <PropRow label="Stats display">
                      <div className="flex items-center gap-4 flex-wrap">
                        <Checkbox
                          label="Compact stats"
                          checked={Boolean(drawing.compactMode)}
                          onChange={(compactMode) => patch({ compactMode })}
                        />
                        <Checkbox
                          label="Always show TP/SL labels"
                          checked={Boolean(drawing.alwaysShowStats)}
                          onChange={(alwaysShowStats) => patch({ alwaysShowStats })}
                        />
                      </div>
                    </PropRow>
                    <SectionHeading>Account &amp; Position Sizing</SectionHeading>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 pb-2">
                      <label className="space-y-1">
                        <span className="text-[11.5px] text-[var(--text-secondary)]">Account size ($)</span>
                        <NumericField
                          min={1}
                          step="any"
                          value={drawing.accountSize ?? paperBalance ?? chartSettings.paperStartingBalance}
                          onCommit={(v) => patch({ accountSize: Math.max(1, v) })}
                          className="w-full h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12.5px] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11.5px] text-[var(--text-secondary)]">Risk (%)</span>
                        <NumericField
                          min={0.05}
                          max={100}
                          step="0.25"
                          value={drawing.riskPct ?? chartSettings.defaultRiskPct ?? 1}
                          onCommit={(v) => patch({ riskPct: Math.max(0.05, Math.min(100, v)) })}
                          className="w-full h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12.5px] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11.5px] text-[var(--text-secondary)]">Fixed Qty (optional)</span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          placeholder="Auto"
                          value={drawing.qty ?? ''}
                          onChange={(e) => {
                            const val = e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0);
                            patch({ qty: val });
                          }}
                          className="w-full h-8 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12.5px] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                      </label>
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {tab === 'text' && (
            <>
              <div className="pb-2 space-y-2">
                <SectionHeading>Content</SectionHeading>
                {(drawing.type === 'text' ||
                  drawing.type === 'callout' ||
                  drawing.type === 'emoji') ? (
                  <textarea
                    rows={3}
                    value={drawing.text}
                    onChange={(e) => patch({ text: e.target.value })}
                    placeholder="Enter chart note..."
                    className="w-full p-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                  />
                ) : (
                  <input
                    value={drawing.label ?? ''}
                    onChange={(e) => patch({ label: e.target.value })}
                    placeholder="Optional drawing / shape label..."
                    className="w-full h-9 px-3 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                  />
                )}
              </div>

              <div className="py-2">
                <SectionHeading>Typography</SectionHeading>
                <PropRow label="Font color & size">
                  <ColorPickerPopover
                    ariaLabel="Text color"
                    value={drawing.textColor ?? '#ffffff'}
                    onChange={(textColor) => patch({ textColor })}
                  />
                  <Select
                    aria-label="Font size"
                    value={String(drawing.fontSize ?? 12)}
                    onValueChange={(v) => patch({ fontSize: Number(v) })}
                    options={[10, 11, 12, 14, 16, 18, 20, 24, 28].map((sz) => ({
                      value: String(sz),
                      label: `${sz} px`,
                    }))}
                    className="w-24"
                  />
                  <button
                    type="button"
                    aria-label="Bold"
                    onClick={() => patch({ bold: !drawing.bold })}
                    className={`w-8 h-8 rounded-[var(--radius-sm)] font-bold text-[13px] cursor-pointer transition-colors ${
                      drawing.bold
                        ? 'bg-[var(--color-accent)] text-white'
                        : 'bg-[var(--bg-input)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    B
                  </button>
                  <button
                    type="button"
                    aria-label="Italic"
                    onClick={() => patch({ italic: !drawing.italic })}
                    className={`w-8 h-8 rounded-[var(--radius-sm)] italic text-[13px] cursor-pointer transition-colors ${
                      drawing.italic
                        ? 'bg-[var(--color-accent)] text-white'
                        : 'bg-[var(--bg-input)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    I
                  </button>
                </PropRow>

                <PropRow label="Background">
                  <Checkbox
                    ariaLabel="Show label background"
                    checked={drawing.labelBgVisible !== false}
                    onChange={(labelBgVisible) => patch({ labelBgVisible })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Label background color"
                    value={drawing.labelBgColor ?? '#181818'}
                    opacity={drawing.labelBgOpacity ?? 85}
                    onOpacityChange={(labelBgOpacity) => patch({ labelBgOpacity })}
                    onChange={(labelBgColor) => patch({ labelBgColor })}
                  />
                </PropRow>
              </div>

              <div className="pt-2">
                <SectionHeading>Alignment</SectionHeading>
                <PropRow label="Text alignment">
                  <Select
                    aria-label="Vertical alignment"
                    value={drawing.alignV ?? 'middle'}
                    onValueChange={(v) =>
                      patch({ alignV: v as 'top' | 'middle' | 'bottom' })
                    }
                    options={[
                      { value: 'top', label: 'Top' },
                      { value: 'middle', label: 'Middle' },
                      { value: 'bottom', label: 'Bottom' },
                    ]}
                    className="w-24"
                  />
                  <Select
                    aria-label="Horizontal alignment"
                    value={drawing.alignH ?? 'center'}
                    onValueChange={(v) =>
                      patch({ alignH: v as 'left' | 'center' | 'right' })
                    }
                    options={[
                      { value: 'left', label: 'Left' },
                      { value: 'center', label: 'Center' },
                      { value: 'right', label: 'Right' },
                    ]}
                    className="w-24"
                  />
                </PropRow>
              </div>
            </>
          )}

          {tab === 'coords' && (
            <div className="space-y-3 pb-2">
              <SectionHeading>Anchor Coordinates</SectionHeading>
              {'p1' in drawing && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-[12px] text-[var(--text-secondary)]">Price #1</span>
                      <NumericField
                        step="any"
                        value={drawing.p1.price}
                        onCommit={(v) =>
                          patch({
                            p1: { ...drawing.p1, price: v },
                          })
                        }
                        className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[13px] focus:outline-none focus:border-[var(--color-accent)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] text-[var(--text-secondary)]">Date / Time #1</span>
                      <input
                        type="datetime-local"
                        value={epochToLocalInput(drawing.p1.time)}
                        onChange={(e) =>
                          patch({
                            p1: {
                              ...drawing.p1,
                              time: localInputToEpoch(e.target.value, drawing.p1.time),
                            },
                          })
                        }
                        className="w-full h-9 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] focus:outline-none focus:border-[var(--color-accent)]"
                      />
                    </label>
                    {candles.length > 0 && (
                      <label className="space-y-1">
                        <span className="text-[12px] text-[var(--text-secondary)]">Bar Index #1</span>
                        <input
                          type="number"
                          min={0}
                          max={candles.length - 1}
                          value={findNearestBarIndex(drawing.p1.time)}
                          onChange={(e) => {
                            const idx = Math.max(0, Math.min(candles.length - 1, Math.round(Number(e.target.value) || 0)));
                            patch({ p1: { ...drawing.p1, time: candles[idx].time } });
                          }}
                          className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[13px] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                      </label>
                    )}
                  </div>
                  {candles.length > 0 && (
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="text-[var(--text-muted)]">Snap #1:</span>
                      <button
                        type="button"
                        onClick={() => {
                          const c = findNearestCandle(drawing.p1.time);
                          if (c) patch({ p1: { time: c.time, price: c.high } });
                        }}
                        className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--color-bull)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        Bar High
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const c = findNearestCandle(drawing.p1.time);
                          if (c) patch({ p1: { time: c.time, price: c.low } });
                        }}
                        className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--color-bear)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        Bar Low
                      </button>
                    </div>
                  )}
                </div>
              )}

              {'p2' in drawing && drawing.p2 && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-[12px] text-[var(--text-secondary)]">Price #2</span>
                      <NumericField
                        step="any"
                        value={drawing.p2.price}
                        onCommit={(v) =>
                          patch({
                            p2: { ...drawing.p2!, price: v },
                          })
                        }
                        className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[13px] focus:outline-none focus:border-[var(--color-accent)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] text-[var(--text-secondary)]">Date / Time #2</span>
                      <input
                        type="datetime-local"
                        value={epochToLocalInput(drawing.p2.time)}
                        onChange={(e) =>
                          patch({
                            p2: {
                              ...drawing.p2!,
                              time: localInputToEpoch(e.target.value, drawing.p2!.time),
                            },
                          })
                        }
                        className="w-full h-9 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] focus:outline-none focus:border-[var(--color-accent)]"
                      />
                    </label>
                    {candles.length > 0 && (
                      <label className="space-y-1">
                        <span className="text-[12px] text-[var(--text-secondary)]">Bar Index #2</span>
                        <input
                          type="number"
                          min={0}
                          max={candles.length - 1}
                          value={findNearestBarIndex(drawing.p2.time)}
                          onChange={(e) => {
                            const idx = Math.max(0, Math.min(candles.length - 1, Math.round(Number(e.target.value) || 0)));
                            patch({ p2: { ...drawing.p2!, time: candles[idx].time } });
                          }}
                          className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[13px] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                      </label>
                    )}
                  </div>
                  {candles.length > 0 && (
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="text-[var(--text-muted)]">Snap #2:</span>
                      <button
                        type="button"
                        onClick={() => {
                          const c = findNearestCandle(drawing.p2!.time);
                          if (c) patch({ p2: { time: c.time, price: c.high } });
                        }}
                        className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--color-bull)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        Bar High
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const c = findNearestCandle(drawing.p2!.time);
                          if (c) patch({ p2: { time: c.time, price: c.low } });
                        }}
                        className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--color-bear)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        Bar Low
                      </button>
                    </div>
                  )}
                </div>
              )}

              {'p3' in drawing && drawing.p3 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-[12px] text-[var(--text-secondary)]">Price #3</span>
                    <NumericField
                      step="any"
                      value={drawing.p3.price}
                      onCommit={(v) =>
                        patch({
                          p3: { ...drawing.p3, price: v },
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[13px] focus:outline-none focus:border-[var(--color-accent)]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[12px] text-[var(--text-secondary)]">Date / Time #3</span>
                    <input
                      type="datetime-local"
                      value={epochToLocalInput(drawing.p3.time)}
                      onChange={(e) =>
                        patch({
                          p3: {
                            ...drawing.p3,
                            time: localInputToEpoch(e.target.value, drawing.p3.time),
                          },
                        })
                      }
                      className="w-full h-9 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] focus:outline-none focus:border-[var(--color-accent)]"
                    />
                  </label>
                  {candles.length > 0 && (
                    <label className="space-y-1">
                      <span className="text-[12px] text-[var(--text-secondary)]">Bar Index #3</span>
                      <input
                        type="number"
                        min={0}
                        max={candles.length - 1}
                        value={findNearestBarIndex(drawing.p3.time)}
                        onChange={(e) => {
                          const idx = Math.max(0, Math.min(candles.length - 1, Math.round(Number(e.target.value) || 0)));
                          patch({ p3: { ...drawing.p3, time: candles[idx].time } });
                        }}
                        className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[13px] focus:outline-none focus:border-[var(--color-accent)]"
                      />
                    </label>
                  )}
                </div>
              )}

              {'entry' in drawing && (() => {
                const isLongPos = drawing.type === 'long';
                const riskUnit = Math.abs(drawing.entry.price - drawing.slPrice);
                const rewardUnit = Math.abs(drawing.tpPrice - drawing.entry.price);
                const rrVal = riskUnit > 0 ? rewardUnit / riskUnit : 0;
                const acct = drawing.accountSize ?? paperBalance ?? chartSettings.paperStartingBalance ?? 10000;
                const rPct = drawing.riskPct ?? chartSettings.defaultRiskPct ?? 1;
                const riskUsd = acct * (rPct / 100);
                const autoQty =
                  drawing.qty && drawing.qty > 0
                    ? drawing.qty
                    : riskUnit > 0
                    ? riskUsd / riskUnit
                    : 1;
                const applyRrPreset = (ratio: number) => {
                  const baseRisk = Math.max(riskUnit, drawing.entry.price * 0.0025);
                  patch({
                    tpPrice: isLongPos
                      ? drawing.entry.price + baseRisk * ratio
                      : drawing.entry.price - baseRisk * ratio,
                    slPrice: isLongPos
                      ? drawing.entry.price - baseRisk
                      : drawing.entry.price + baseRisk,
                  });
                };

                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <label className="space-y-1">
                        <span className="text-[12px] text-[var(--text-secondary)]">Entry price</span>
                        <NumericField
                          step="any"
                          value={drawing.entry.price}
                          onCommit={(v) =>
                            patch({
                              entry: { ...drawing.entry, price: v },
                            })
                          }
                          className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[13px] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[12px] text-[var(--color-bull)]">Profit level</span>
                        <NumericField
                          step="any"
                          value={drawing.tpPrice}
                          onCommit={(v) =>
                            patch({
                              tpPrice: isLongPos
                                ? Math.max(drawing.entry.price, v)
                                : Math.min(drawing.entry.price, v),
                            })
                          }
                          className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[13px] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[12px] text-[var(--color-bear)]">Stop level</span>
                        <NumericField
                          step="any"
                          value={drawing.slPrice}
                          onCommit={(v) =>
                            patch({
                              slPrice: isLongPos
                                ? Math.min(drawing.entry.price, v)
                                : Math.max(drawing.entry.price, v),
                            })
                          }
                          className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[13px] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="space-y-1">
                        <span className="text-[12px] text-[var(--text-secondary)]">Entry time</span>
                        <input
                          type="datetime-local"
                          value={epochToLocalInput(drawing.entry.time)}
                          onChange={(e) =>
                            patch({
                              entry: {
                                ...drawing.entry,
                                time: localInputToEpoch(e.target.value, drawing.entry.time),
                              },
                            })
                          }
                          className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12.5px] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[12px] text-[var(--text-secondary)]">End time</span>
                        <input
                          type="datetime-local"
                          value={epochToLocalInput(drawing.endTime)}
                          onChange={(e) =>
                            patch({
                              endTime: localInputToEpoch(e.target.value, drawing.endTime),
                            })
                          }
                          className="w-full h-9 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12.5px] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                      </label>
                    </div>

                    <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <div className="flex items-center gap-3 font-mono-num">
                        <span>
                          R:R <strong className="text-[var(--text-primary)]">{rrVal.toFixed(2)}</strong>
                        </span>
                        <span className="text-[var(--text-muted)]">
                          Qty <strong className="text-[var(--text-primary)]">{autoQty.toFixed(autoQty < 1 ? 4 : 2)}</strong>
                        </span>
                        <span className="text-[var(--color-bull)]">
                          +${(rewardUnit * autoQty).toFixed(2)}
                        </span>
                        <span className="text-[var(--color-bear)]">
                          -${(riskUnit * autoQty).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => applyRrPreset(r)}
                            className="px-2 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px] font-mono-num text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
                          >
                            {r}:1
                          </button>
                        ))}
                        <Button
                          size="xs"
                          variant="primary"
                          className="ml-1"
                          onClick={() => {
                            placePendingOrder({
                              id: `ord-${Date.now()}`,
                              symbolId,
                              side: drawing.type,
                              orderType: 'limit',
                              size: Number(autoQty.toFixed(autoQty < 1 ? 4 : 2)) || 1,
                              limitPrice: drawing.entry.price,
                              tpPrice: drawing.tpPrice,
                              slPrice: drawing.slPrice,
                              createdAt: Date.now(),
                              status: 'working',
                            });
                            onClose();
                          }}
                        >
                          <PlusCircle className="w-3 h-3" />
                          <span>Create Order</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {'points' in drawing && (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  <div className="text-[11.5px] text-[var(--text-muted)]">
                    Vertices ({drawing.points.length})
                  </div>
                  {drawing.points.map((pt, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)]/45 border border-[var(--border-subtle)]"
                    >
                      <label className="space-y-0.5">
                        <span className="text-[11px] text-[var(--text-muted)]">Price #{idx + 1}</span>
                        <input
                          type="number"
                          step="any"
                          value={pt.price}
                          onChange={(e) => {
                            const next = [...drawing.points];
                            next[idx] = { ...pt, price: Number(e.target.value) || 0 };
                            patch({ points: next });
                          }}
                          className="w-full h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[11px] text-[var(--text-muted)]">Time #{idx + 1}</span>
                        <input
                          type="datetime-local"
                          value={epochToLocalInput(pt.time)}
                          onChange={(e) => {
                            const next = [...drawing.points];
                            next[idx] = { ...pt, time: localInputToEpoch(e.target.value, pt.time) };
                            patch({ points: next });
                          }}
                          className="w-full h-8 px-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[11px] focus:outline-none focus:border-[var(--color-accent)]"
                        />
                      </label>
                      {candles.length > 0 && (
                        <label className="space-y-0.5">
                          <span className="text-[11px] text-[var(--text-muted)]">Bar #{idx + 1}</span>
                          <input
                            type="number"
                            min={0}
                            max={candles.length - 1}
                            value={findNearestBarIndex(pt.time)}
                            onChange={(e) => {
                              const barIdx = Math.max(
                                0,
                                Math.min(candles.length - 1, Math.round(Number(e.target.value) || 0))
                              );
                              const next = [...drawing.points];
                              next[idx] = { ...pt, time: candles[barIdx].time };
                              patch({ points: next });
                            }}
                            className="w-full h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] focus:outline-none focus:border-[var(--color-accent)]"
                          />
                        </label>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'visibility' && (
            <>
              <div className="pb-2">
                <SectionHeading>Timeframes Visibility</SectionHeading>
                <PropRow label="Show on intervals">
                  <Select
                    aria-label="Visible on timeframes"
                    value={visMode}
                    onValueChange={(v) => {
                      if (v === 'all') patch({ visibleIntervals: 'all' });
                      else if (v === 'current') {
                        patch({
                          visibleIntervals: 'current',
                          createdInterval: drawing.createdInterval ?? currentTimeframe,
                        });
                      } else {
                        patch({ visibleIntervals: [currentTimeframe] });
                      }
                    }}
                    options={[
                      { value: 'all', label: 'All intervals' },
                      { value: 'current', label: `Current (${currentTimeframe})` },
                      { value: 'custom', label: 'Specific intervals' },
                    ]}
                    className="w-44"
                  />
                </PropRow>

                {visMode === 'custom' && (
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {TIMEFRAMES.map((tf) => {
                      const list = Array.isArray(drawing.visibleIntervals)
                        ? drawing.visibleIntervals
                        : [];
                      const on = list.includes(tf.id);
                      return (
                        <button
                          key={tf.id}
                          type="button"
                          onClick={() => {
                            const next = on
                              ? list.filter((x) => x !== tf.id)
                              : [...list, tf.id];
                            patch({ visibleIntervals: next });
                          }}
                          className={`px-2.5 py-1 rounded-[5px] text-[11.5px] font-mono-num cursor-pointer transition-colors ${
                            on
                              ? 'bg-[var(--color-accent)] text-white font-medium'
                              : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {tf.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {folders.length > 0 && (
                <div className="py-2">
                  <SectionHeading>Folder Group</SectionHeading>
                  <PropRow label="Assign to folder">
                    <Select
                      aria-label="Drawing folder"
                      value={drawing.folderId ?? ''}
                      onValueChange={(v) =>
                        assignDrawingFolder(symbolId, drawing.id, v || undefined)
                      }
                      options={[
                        { value: '', label: 'Ungrouped' },
                        ...folders.map((f) => ({ value: f.id, label: f.name })),
                      ]}
                      className="w-44"
                    />
                  </PropRow>
                </div>
              )}

              <div className="pt-2">
                <SectionHeading>Visual Stacking Order</SectionHeading>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => reorderDrawing(symbolId, drawing.id, 'front')}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                    <span>Bring to Front</span>
                  </Button>
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => reorderDrawing(symbolId, drawing.id, 'back')}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                    <span>Send to Back</span>
                  </Button>
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => reorderDrawing(symbolId, drawing.id, 'up')}
                  >
                    Move Forward
                  </Button>
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => reorderDrawing(symbolId, drawing.id, 'down')}
                  >
                    Move Backward
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* TradingView Footer: Template v on left, Cancel / Ok on right */}
        <div className="px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 flex items-center justify-between gap-2 shrink-0">
          <div className="relative" ref={tplMenuRef}>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setTplOpen((v) => !v)}
            >
              <span>Template</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </Button>

            {tplOpen && (
              <div className="absolute left-0 bottom-full mb-1.5 w-64 max-w-[calc(100vw-32px)] rounded-[var(--radius-md)] glass-menu py-1.5 z-50">
                <button
                  type="button"
                  onClick={() => {
                    handleResetDefaults();
                    setTplOpen(false);
                  }}
                  className="w-full px-3 py-2 flex items-center gap-2 text-[13px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>Apply defaults</span>
                </button>

                <form
                  onSubmit={handleSaveTemplate}
                  className="px-2.5 py-2 flex items-center gap-1.5 border-t border-[var(--border-subtle)] mt-1"
                >
                  <input
                    type="text"
                    placeholder="Save as..."
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    className="flex-1 min-w-0 h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[12.5px] focus:outline-none focus:border-[var(--color-accent)]"
                  />
                  <Button type="submit" size="xs" variant="primary" className="h-8">
                    Save
                  </Button>
                </form>

                {matchingTemplates.length > 0 && (
                  <div className="border-t border-[var(--border-subtle)] mt-1 pt-1 max-h-36 overflow-y-auto">
                    {matchingTemplates.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-[var(--bg-hover)] text-[13px]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            patch(tpl.style);
                            setTplOpen(false);
                          }}
                          className="flex-1 text-left truncate text-[var(--text-primary)] cursor-pointer"
                        >
                          {tpl.name}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${tpl.name}`}
                          onClick={() => deleteDrawingTemplate(tpl.id)}
                          className="text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer p-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={handleCancel}>
              Cancel
            </Button>
            <Button size="sm" variant="primary" onClick={handleOk}>
              Ok
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
