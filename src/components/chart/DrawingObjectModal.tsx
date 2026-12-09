import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Lock,
  Save,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { TIMEFRAMES } from '../../data/catalog';
import { useTerminalStore } from '../../store/useTerminalStore';
import {
  ChartDrawing,
  DrawingStyleProps,
  LineStyleMode,
  MarkerEndStyle,
  Timeframe,
} from '../../types/market';
import { Button } from '../ui/Button';
import { ColorPickerPopover } from '../ui/ColorPickerPopover';
import { Select } from '../ui/Select';

interface DrawingObjectModalProps {
  drawing: ChartDrawing;
  symbolId: string;
  currentTimeframe: Timeframe;
  onClose: () => void;
}

type ObjTab = 'style' | 'text' | 'coords' | 'visibility';

export const DrawingObjectModal: React.FC<DrawingObjectModalProps> = ({
  drawing,
  symbolId,
  currentTimeframe,
  onClose,
}) => {
  const {
    updateDrawing,
    reorderDrawing,
    drawingTemplates,
    saveDrawingTemplate,
    deleteDrawingTemplate,
  } = useTerminalStore();

  const [tab, setTab] = useState<ObjTab>('style');
  const [tplName, setTplName] = useState('');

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
    showStats: d.showStats,
  });

  const handleSaveTemplate = () => {
    const clean = tplName.trim();
    if (!clean) return;
    saveDrawingTemplate({
      id: `dtpl-${Date.now()}`,
      name: clean,
      drawingType: drawing.type,
      style: extractStyle(drawing),
    });
    setTplName('');
  };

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
      className="gebeya-drawing-ui fixed inset-0 z-[70] bg-black/55 flex items-center justify-center p-3 touch-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[460px] max-h-[84vh] rounded-[var(--radius-lg)] bg-[var(--bg-popover)] border border-[var(--border-subtle)] shadow-[var(--shadow-modal)] flex flex-col overflow-hidden touch-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-[var(--text-primary)] capitalize">
              {drawing.type.replace(/_/g, ' ')} Settings
            </span>
            <button
              type="button"
              onClick={() => patch({ locked: !drawing.locked })}
              title={drawing.locked ? 'Unlock drawing' : 'Lock drawing position'}
              className={`px-1.5 py-0.5 rounded text-[10px] flex items-center gap-1 cursor-pointer ${
                drawing.locked
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              {drawing.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              <span>{drawing.locked ? 'Locked' : 'Unlocked'}</span>
            </button>
          </div>
          <Button size="xs" onClick={onClose} aria-label="Close properties">
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex border-b border-[var(--border-subtle)] px-3 pt-1.5 gap-1 bg-[var(--bg-elevated)]">
          {(
            [
              { id: 'style', label: 'Style' },
              { id: 'text', label: 'Text' },
              { id: 'coords', label: 'Coordinates' },
              { id: 'visibility', label: 'Visibility & Order' },
            ] as const
          ).map((tItem) => (
            <button
              key={tItem.id}
              type="button"
              onClick={() => setTab(tItem.id)}
              className={`px-2.5 py-1.5 text-[11px] font-medium rounded-t-[var(--radius-sm)] cursor-pointer transition-colors ${
                tab === tItem.id
                  ? 'bg-[var(--bg-popover)] text-[var(--color-accent)] border-b-2 border-[var(--color-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tItem.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-[12px]">
          {tab === 'style' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-primary)]">Line color & opacity</span>
                <div className="flex items-center gap-2">
                  <ColorPickerPopover
                    ariaLabel="Line color"
                    value={drawing.color}
                    presetCategory="drawing"
                    onChange={(color) => patch({ color })}
                  />
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={drawing.opacity ?? 100}
                    onChange={(e) => patch({ opacity: Number(e.target.value) })}
                    className="w-20 accent-[var(--color-accent)]"
                  />
                  <span className="font-mono-num text-[11px] w-8 text-right">
                    {drawing.opacity ?? 100}%
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-primary)]">Thickness & style</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={drawing.lineWidth ?? 1.5}
                    onChange={(e) =>
                      patch({ lineWidth: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })
                    }
                    className="w-14 h-7 px-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px]"
                  />
                  <Select
                    aria-label="Line style"
                    value={drawing.lineStyle ?? 'solid'}
                    onChange={(e) => patch({ lineStyle: e.target.value as LineStyleMode })}
                    options={[
                      { value: 'solid', label: 'Solid' },
                      { value: 'dashed', label: 'Dashed' },
                      { value: 'dotted', label: 'Dotted' },
                      { value: 'dashdot', label: 'Dash-dot' },
                    ]}
                    className="w-28"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-primary)]">Start / End markers</span>
                <div className="flex items-center gap-1.5">
                  <Select
                    aria-label="Start marker"
                    value={drawing.startMarker ?? 'none'}
                    onChange={(e) => patch({ startMarker: e.target.value as MarkerEndStyle })}
                    options={[
                      { value: 'none', label: 'None' },
                      { value: 'arrow', label: 'Arrow' },
                      { value: 'circle', label: 'Circle' },
                      { value: 'square', label: 'Square' },
                      { value: 'cross', label: 'Cross' },
                    ]}
                    className="w-24"
                  />
                  <Select
                    aria-label="End marker"
                    value={drawing.endMarker ?? 'none'}
                    onChange={(e) => patch({ endMarker: e.target.value as MarkerEndStyle })}
                    options={[
                      { value: 'none', label: 'None' },
                      { value: 'arrow', label: 'Arrow' },
                      { value: 'circle', label: 'Circle' },
                      { value: 'square', label: 'Square' },
                      { value: 'cross', label: 'Cross' },
                    ]}
                    className="w-24"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-primary)]">Extend lines (Rays)</span>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(drawing.extendLeft)}
                      onChange={(e) => patch({ extendLeft: e.target.checked })}
                      className="accent-[var(--color-accent)]"
                    />
                    <span className="text-[11px]">Left</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(drawing.extendRight)}
                      onChange={(e) => patch({ extendRight: e.target.checked })}
                      className="accent-[var(--color-accent)]"
                    />
                    <span className="text-[11px]">Right</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-primary)]">Fill / Background</span>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={drawing.fillVisible !== false}
                    onChange={(e) => patch({ fillVisible: e.target.checked })}
                    className="accent-[var(--color-accent)]"
                  />
                  <ColorPickerPopover
                    ariaLabel="Fill color"
                    value={drawing.fillColor ?? drawing.color}
                    presetCategory="drawing"
                    onChange={(fillColor) => patch({ fillColor })}
                  />
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={drawing.fillOpacity ?? 15}
                    onChange={(e) => patch({ fillOpacity: Number(e.target.value) })}
                    className="w-16 accent-[var(--color-accent)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-primary)]">Border (Shapes)</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={drawing.borderVisible !== false}
                    onChange={(e) => patch({ borderVisible: e.target.checked })}
                    className="accent-[var(--color-accent)]"
                  />
                  <ColorPickerPopover
                    ariaLabel="Border color"
                    value={drawing.borderColor ?? drawing.color}
                    presetCategory="drawing"
                    onChange={(borderColor) => patch({ borderColor })}
                  />
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={drawing.borderWidth ?? drawing.lineWidth ?? 1.5}
                    onChange={(e) => patch({ borderWidth: Number(e.target.value) || 1 })}
                    className="w-12 h-6 px-1 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[11px]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-primary)]">Show price labels & stats</span>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={drawing.showPriceLabels !== false}
                      onChange={(e) => patch({ showPriceLabels: e.target.checked })}
                      className="accent-[var(--color-accent)]"
                    />
                    <span className="text-[11px]">Prices</span>
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={drawing.showStats !== false}
                      onChange={(e) => patch({ showStats: e.target.checked })}
                      className="accent-[var(--color-accent)]"
                    />
                    <span className="text-[11px]">Stats</span>
                  </label>
                </div>
              </div>
            </>
          )}

          {tab === 'text' && (
            <>
              {(drawing.type === 'text' ||
                drawing.type === 'callout' ||
                drawing.type === 'emoji') && (
                <div>
                  <div className="text-[11px] text-[var(--text-muted)] mb-1">Text content</div>
                  <textarea
                    rows={3}
                    value={drawing.text}
                    onChange={(e) => patch({ text: e.target.value })}
                    className="w-full p-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[12px]"
                  />
                </div>
              )}

              {(drawing.type === 'hline' ||
                drawing.type === 'hray' ||
                drawing.type === 'vline' ||
                drawing.type === 'crossline' ||
                drawing.type === 'pricelabel' ||
                drawing.type === 'pricenote' ||
                drawing.type === 'anchored_vwap') && (
                <div>
                  <div className="text-[11px] text-[var(--text-muted)] mb-1">Optional label</div>
                  <input
                    value={drawing.label ?? ''}
                    onChange={(e) => patch({ label: e.target.value })}
                    placeholder="Label text..."
                    className="w-full h-8 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[12px]"
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span>Text color & font size</span>
                <div className="flex items-center gap-2">
                  <ColorPickerPopover
                    ariaLabel="Text color"
                    value={drawing.textColor ?? '#ffffff'}
                    presetCategory="drawing"
                    onChange={(textColor) => patch({ textColor })}
                  />
                  <input
                    type="number"
                    min={9}
                    max={36}
                    value={drawing.fontSize ?? 11}
                    onChange={(e) =>
                      patch({ fontSize: Math.max(9, Math.min(36, Number(e.target.value) || 11)) })
                    }
                    className="w-14 h-7 px-1.5 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num"
                  />
                  <button
                    type="button"
                    onClick={() => patch({ bold: !drawing.bold })}
                    className={`w-7 h-7 rounded font-bold cursor-pointer ${
                      drawing.bold
                        ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                        : 'bg-[var(--bg-elevated)]'
                    }`}
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() => patch({ italic: !drawing.italic })}
                    className={`w-7 h-7 rounded italic cursor-pointer ${
                      drawing.italic
                        ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                        : 'bg-[var(--bg-elevated)]'
                    }`}
                  >
                    I
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span>Label background</span>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={drawing.labelBgVisible !== false}
                    onChange={(e) => patch({ labelBgVisible: e.target.checked })}
                    className="accent-[var(--color-accent)]"
                  />
                  <ColorPickerPopover
                    ariaLabel="Label background color"
                    value={drawing.labelBgColor ?? '#1e2534'}
                    presetCategory="canvas"
                    onChange={(labelBgColor) => patch({ labelBgColor })}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span>Alignment (V / H)</span>
                <div className="flex items-center gap-1.5">
                  <Select
                    aria-label="Vertical align"
                    value={drawing.alignV ?? 'middle'}
                    onChange={(e) =>
                      patch({ alignV: e.target.value as 'top' | 'middle' | 'bottom' })
                    }
                    options={[
                      { value: 'top', label: 'Top' },
                      { value: 'middle', label: 'Middle' },
                      { value: 'bottom', label: 'Bottom' },
                    ]}
                    className="w-24"
                  />
                  <Select
                    aria-label="Horizontal align"
                    value={drawing.alignH ?? 'center'}
                    onChange={(e) =>
                      patch({ alignH: e.target.value as 'left' | 'center' | 'right' })
                    }
                    options={[
                      { value: 'left', label: 'Left' },
                      { value: 'center', label: 'Center' },
                      { value: 'right', label: 'Right' },
                    ]}
                    className="w-24"
                  />
                </div>
              </div>
            </>
          )}

          {tab === 'coords' && (
            <div className="space-y-2.5">
              {'p1' in drawing && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-muted)]">Price #1</span>
                    <input
                      type="number"
                      step="any"
                      value={drawing.p1.price}
                      onChange={(e) =>
                        patch({
                          p1: { ...drawing.p1, price: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-full h-7 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-muted)]">Timestamp #1 (UTC)</span>
                    <input
                      type="number"
                      value={drawing.p1.time}
                      onChange={(e) =>
                        patch({
                          p1: { ...drawing.p1, time: Number(e.target.value) || drawing.p1.time },
                        })
                      }
                      className="w-full h-7 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num"
                    />
                  </label>
                </div>
              )}
              {'p2' in drawing && drawing.p2 && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-muted)]">Price #2</span>
                    <input
                      type="number"
                      step="any"
                      value={drawing.p2.price}
                      onChange={(e) =>
                        patch({
                          p2: { ...drawing.p2!, price: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-full h-7 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-muted)]">Timestamp #2 (UTC)</span>
                    <input
                      type="number"
                      value={drawing.p2.time}
                      onChange={(e) =>
                        patch({
                          p2: { ...drawing.p2!, time: Number(e.target.value) || drawing.p2!.time },
                        })
                      }
                      className="w-full h-7 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num"
                    />
                  </label>
                </div>
              )}
              {'entry' in drawing && (
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-muted)]">Entry</span>
                    <input
                      type="number"
                      step="any"
                      value={drawing.entry.price}
                      onChange={(e) =>
                        patch({
                          entry: { ...drawing.entry, price: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-full h-7 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-muted)]">Take Profit</span>
                    <input
                      type="number"
                      step="any"
                      value={drawing.tpPrice}
                      onChange={(e) =>
                        patch({ tpPrice: Number(e.target.value) || 0 })
                      }
                      className="w-full h-7 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-muted)]">Stop Loss</span>
                    <input
                      type="number"
                      step="any"
                      value={drawing.slPrice}
                      onChange={(e) =>
                        patch({ slPrice: Number(e.target.value) || 0 })
                      }
                      className="w-full h-7 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {tab === 'visibility' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span>Visible on timeframes</span>
                <Select
                  aria-label="Visible on timeframes"
                  value={visMode}
                  onChange={(e) => {
                    const v = e.target.value;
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
                  className="w-40"
                />
              </div>

              {visMode === 'custom' && (
                <div className="flex flex-wrap gap-1.5 pt-1">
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
                        className={`px-2 py-1 rounded text-[11px] font-mono-num cursor-pointer ${
                          on
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {tf.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                <div className="text-[11px] text-[var(--text-muted)]">Visual stacking order</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Button size="xs" onClick={() => reorderDrawing(symbolId, drawing.id, 'front')}>
                    <ArrowUp className="w-3.5 h-3.5" />
                    <span>Bring to Front</span>
                  </Button>
                  <Button size="xs" onClick={() => reorderDrawing(symbolId, drawing.id, 'back')}>
                    <ArrowDown className="w-3.5 h-3.5" />
                    <span>Send to Back</span>
                  </Button>
                  <Button size="xs" onClick={() => reorderDrawing(symbolId, drawing.id, 'up')}>
                    Nudge Up
                  </Button>
                  <Button size="xs" onClick={() => reorderDrawing(symbolId, drawing.id, 'down')}>
                    Nudge Down
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* Templates Section */}
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Style Templates
            </div>
            <div className="flex items-center gap-1.5">
              <input
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="Template name..."
                className="flex-1 h-7 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
              />
              <Button size="xs" variant="primary" onClick={handleSaveTemplate}>
                <Save className="w-3 h-3" />
                <span>Save</span>
              </Button>
            </div>
            {matchingTemplates.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {matchingTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => patch(tpl.style)}
                      className="hover:text-[var(--color-accent)] cursor-pointer"
                    >
                      {tpl.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDrawingTemplate(tpl.id)}
                      className="text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex justify-end">
          <Button size="sm" variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
};
