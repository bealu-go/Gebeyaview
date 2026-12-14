import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Edit3,
  GripVertical,
  Lock,
  MoreHorizontal,
  Plus,
  PlusCircle,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  IChartApi,
  ISeriesApi,
  ISeriesPrimitive,
  ISeriesPrimitivePaneRenderer,
  ISeriesPrimitivePaneView,
  Logical,
  Time,
} from 'lightweight-charts';
import { useTerminalStore } from '../../store/useTerminalStore';
import {
  AsianSessionSettings,
  Candle,
  ChartDrawing,
  ChartPoint,
  ChartSettings,
  CustomChartEvent,
  DrawingToolMode,
  ForexFactoryEvent,
  LineStyleMode,
  MarkerEndStyle,
  PriceAlert,
  SimulatedPosition,
  Timeframe,
} from '../../types/market';
import { computeAsianSessions, hexToRgba } from '../../utils/asianSession';
import { computeATR, computeVolumeProfile, computeVWAP, precisionFor } from '../../utils/indicators';
import {
  computeKeyLevelsAndKillzones,
  computeMarketStructure,
} from '../../utils/marketStructure';
import { ColorPickerPopover } from '../ui/ColorPickerPopover';
import { StrokeStylePicker, StrokeWidthPicker } from '../ui/StrokeControls';
import { DrawingContextMenu } from './DrawingContextMenu';
import { DrawingObjectModal } from './DrawingObjectModal';

interface DrawingOverlayCanvasProps {
  symbolId: string;
  timeframe: Timeframe;
  chart: IChartApi | null;
  series: ISeriesApi<'Candlestick' | 'Bar' | 'Line' | 'Area' | 'Baseline'> | null;
  candles: Candle[];
  timeframeSeconds: number;
  chartSettings: ChartSettings;
  drawingTool: DrawingToolMode;
  stayInDrawingMode: boolean;
  drawings: ChartDrawing[];
  drawingsLocked: boolean;
  drawingsHidden: boolean;
  alerts: PriceAlert[];
  positions: SimulatedPosition[];
  customEvents: CustomChartEvent[];
  economicEvents?: ForexFactoryEvent[];
  asianSessionEnabled: boolean;
  asianSessionSettings: AsianSessionSettings;
  volumeProfileEnabled?: boolean;
  sessionVolumeProfileEnabled?: boolean;
  keyLevelsEnabled?: boolean;
  marketStructureEnabled?: boolean;
  utcOffsetHours?: number;
  onQuickAlertAtPrice?: (price: number) => void;
  onOpenOrderTicketAtPrice?: (price: number) => void;
  onOpenSymbolSettings?: () => void;
  onAddDrawing: (d: ChartDrawing) => void;
  onUpdateDrawing: (d: ChartDrawing) => void;
  onRemoveDrawing: (id: string) => void;
  onReorderDrawing: (id: string, action: 'front' | 'back' | 'up' | 'down') => void;
  onUndoDrawing: () => void;
  onRedoDrawing?: () => void;
  onSetDrawingTool: (tool: DrawingToolMode) => void;
  onReversePosition?: (id: string) => void;
}

const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIB_EXT_LEVELS = [0, 0.382, 0.618, 1, 1.618, 2.618];
const EMOJI_PRESETS = ['🚀', '🎯', '🔥', '⚠️', '💎', '✅', '❌', '👀', '📈', '📉'];
const TV_CANVAS_FONT =
  "-apple-system, BlinkMacSystemFont, 'DM Sans', 'Plus Jakarta Sans', sans-serif";

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function getDashArray(style?: LineStyleMode, fallback: LineStyleMode = 'solid'): number[] {
  const effective = style ?? fallback;
  if (effective === 'dashed') return [6, 4];
  if (effective === 'dotted') return [2, 3];
  if (effective === 'dashdot') return [8, 3, 2, 3];
  return [];
}

interface LabelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

function overlapsAny(box: LabelBox, placed: LabelBox[]): boolean {
  for (const p of placed) {
    if (
      box.x < p.x + p.w + 4 &&
      box.x + box.w + 4 > p.x &&
      box.y < p.y + p.h + 3 &&
      box.y + box.h + 3 > p.y
    ) {
      return true;
    }
  }
  return false;
}

function resolveLabelPos(
  prefX: number,
  prefY: number,
  boxW: number,
  boxH: number,
  minX: number,
  maxX: number,
  canvasH: number,
  placed: LabelBox[]
): { x: number; y: number } {
  const clampX = (v: number) =>
    Math.max(minX + 6, Math.min(Math.max(minX + 6, maxX - boxW - 8), v));
  const clampY = (v: number) => Math.max(6, Math.min(canvasH - boxH - 6, v));

  const offsets: [number, number][] = [
    [0, 0],
    [0, -18],
    [0, 18],
    [-boxW - 10, 0],
    [-boxW - 10, -18],
    [0, -36],
    [0, 36],
    [-boxW * 1.6, 0],
  ];

  for (const [dx, dy] of offsets) {
    const candidate: LabelBox = {
      x: clampX(prefX + dx),
      y: clampY(prefY + dy),
      w: boxW,
      h: boxH,
    };
    if (!overlapsAny(candidate, placed)) {
      placed.push(candidate);
      return { x: candidate.x, y: candidate.y };
    }
  }

  const fallback: LabelBox = {
    x: clampX(prefX),
    y: clampY(prefY),
    w: boxW,
    h: boxH,
  };
  placed.push(fallback);
  return { x: fallback.x, y: fallback.y };
}

interface HandlePoint {
  key: string;
  x: number;
  y: number;
}

interface DragState {
  mode: 'handle' | 'move';
  drawingId: string;
  handleKey?: string;
  startPoint: ChartPoint;
  startLogical: number;
  startX: number;
  startY: number;
  orig: ChartDrawing;
}

function isSelectionTool(tool: DrawingToolMode): boolean {
  return tool === 'crosshair' || tool === 'dot' || tool === 'arrow_cursor';
}

function isSquareConstraintType(type: ChartDrawing['type'] | DrawingToolMode): boolean {
  return (
    type === 'rect' ||
    type === 'rect90' ||
    type === 'ellipse' ||
    type === 'gannbox' ||
    type === 'gannsquare'
  );
}

function rect90Corners(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number
): [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }] {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const hOff = (x3 - x1) * nx + (y3 - y1) * ny;
  return [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
    { x: x2 + nx * hOff, y: y2 + ny * hOff },
    { x: x1 + nx * hOff, y: y1 + ny * hOff },
  ];
}

function getAnchorPointForHandle(orig: ChartDrawing, handleKey: string): ChartPoint | null {
  if ('points' in orig) {
    if (handleKey.startsWith('pt_')) {
      const idx = Number(handleKey.slice(3));
      if (idx > 0 && idx < orig.points.length) return orig.points[idx - 1];
      if (idx === 0 && orig.points.length > 1) return orig.points[1];
    }
    return null;
  }
  if (orig.type === 'long' || orig.type === 'short') {
    if (handleKey === 'end' || handleKey === 'tp_r' || handleKey === 'sl_r') return orig.entry;
    return null;
  }
  if (
    orig.type === 'rect' ||
    orig.type === 'range' ||
    orig.type === 'pricerange' ||
    orig.type === 'daterange' ||
    orig.type === 'ellipse' ||
    orig.type === 'gannbox' ||
    orig.type === 'gannsquare'
  ) {
    if (handleKey === 'p1') return orig.p2;
    if (handleKey === 'p2') return orig.p1;
    if (handleKey === 'c12') return { time: orig.p2.time, price: orig.p1.price };
    if (handleKey === 'c21') return { time: orig.p1.time, price: orig.p2.price };
    return null;
  }
  if ('p3' in orig && orig.p3) {
    if (handleKey === 'p1') return orig.p2;
    if (handleKey === 'p2') return orig.p1;
    return orig.p2;
  }
  if ('p2' in orig && orig.p2) {
    return handleKey === 'p1' ? orig.p2 : orig.p1;
  }
  return null;
}

function isTwoPointTool(tool: DrawingToolMode): boolean {
  return (
    tool === 'trendline' ||
    tool === 'ray' ||
    tool === 'extended' ||
    tool === 'infoline' ||
    tool === 'trendangle' ||
    tool === 'fib' ||
    tool === 'fibtime' ||
    tool === 'fibspeed' ||
    tool === 'fibfan' ||
    tool === 'fibarc' ||
    tool === 'fibspiral' ||
    tool === 'gannbox' ||
    tool === 'gannfan' ||
    tool === 'gannsquare' ||
    tool === 'gannswing' ||
    tool === 'regression' ||
    tool === 'rect' ||
    tool === 'ellipse' ||
    tool === 'arrow' ||
    tool === 'pricerange' ||
    tool === 'daterange' ||
    tool === 'range' ||
    tool === 'cycleline' ||
    tool === 'cycleband' ||
    tool === 'anchored_vp'
  );
}

function isThreePointTool(tool: DrawingToolMode): boolean {
  return (
    tool === 'rect90' ||
    tool === 'channel' ||
    tool === 'flatchannel' ||
    tool === 'disjoint' ||
    tool === 'fibext' ||
    tool === 'fibchannel' ||
    tool === 'triangle' ||
    tool === 'pitchfork' ||
    tool === 'andrews' ||
    tool === 'cdpitchfork'
  );
}

function isPolyTool(tool: DrawingToolMode): boolean {
  return (
    tool === 'path' ||
    tool === 'headshoulders' ||
    tool === 'headshoulders_inv' ||
    tool === 'headshoulders_sloped' ||
    tool === 'headshoulders_complex' ||
    tool === 'elliott_impulse' ||
    tool === 'elliott_corr' ||
    tool === 'elliott_zigzag' ||
    tool === 'elliott_flat' ||
    tool === 'elliott_triangle' ||
    tool === 'elliott_wedge' ||
    tool === 'elliott_combo'
  );
}

function pointInTriangle(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number
): boolean {
  const area = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
  if (Math.abs(area) < 1e-6) return false;
  const s = ((x1 - x3) * (py - y3) - (y1 - y3) * (px - x3)) / area;
  const t = ((x2 - x1) * (py - y1) - (y2 - y1) * (px - x1)) / area;
  const u = 1 - s - t;
  return s >= -0.05 && t >= -0.05 && u >= -0.05;
}

function shiftDrawingWithMapper(
  d: ChartDrawing,
  movePt: (pt: ChartPoint) => ChartPoint,
  movePriceOnly: (price: number) => number,
  moveTimeOnly: (time: number) => number
): ChartDrawing {
  if (d.type === 'hline') {
    return { ...d, p1: { ...d.p1, price: movePriceOnly(d.p1.price) } };
  }
  if (d.type === 'vline') {
    return { ...d, p1: { ...d.p1, time: moveTimeOnly(d.p1.time) } };
  }
  if ('points' in d) {
    return { ...d, points: d.points.map(movePt) };
  }
  if (d.type === 'long' || d.type === 'short') {
    return {
      ...d,
      entry: movePt(d.entry),
      endTime: moveTimeOnly(d.endTime),
      tpPrice: movePriceOnly(d.tpPrice),
      slPrice: movePriceOnly(d.slPrice),
    };
  }
  if ('p3' in d && d.p3) {
    return { ...d, p1: movePt(d.p1), p2: movePt(d.p2), p3: movePt(d.p3) };
  }
  if ('p2' in d && d.p2) {
    return { ...d, p1: movePt(d.p1), p2: movePt(d.p2) };
  }
  if ('p1' in d) {
    return { ...d, p1: movePt(d.p1) } as ChartDrawing;
  }
  return d;
}

function shiftDrawing(d: ChartDrawing, dt: number, dp: number): ChartDrawing {
  return shiftDrawingWithMapper(
    d,
    (pt) => ({ time: pt.time + dt, price: pt.price + dp }),
    (price) => price + dp,
    (time) => time + dt
  );
}

function updateDrawingHandle(
  orig: ChartDrawing,
  handleKey: string,
  pt: ChartPoint,
  minStepSec = 60
): ChartDrawing {
  if ('points' in orig) {
    if (handleKey.startsWith('pt_')) {
      const idx = Number(handleKey.slice(3));
      const next = [...orig.points];
      if (idx >= 0 && idx < next.length) {
        next[idx] = pt;
        return { ...orig, points: next };
      }
    }
    return orig;
  }
  if (orig.type === 'long' || orig.type === 'short') {
    const isLong = orig.type === 'long';
    const minWidth = Math.max(60, minStepSec);
    if (handleKey === 'entry') {
      const clampedTime = Math.min(orig.endTime - minWidth, pt.time);
      const minP = isLong ? orig.slPrice : orig.tpPrice;
      const maxP = isLong ? orig.tpPrice : orig.slPrice;
      const clampedPrice = Math.min(maxP, Math.max(minP, pt.price));
      return { ...orig, entry: { time: clampedTime, price: clampedPrice } };
    }
    if (handleKey === 'tp') {
      const clampedTp = isLong
        ? Math.max(orig.entry.price, pt.price)
        : Math.min(orig.entry.price, pt.price);
      return { ...orig, tpPrice: clampedTp };
    }
    if (handleKey === 'tp_r') {
      const clampedTp = isLong
        ? Math.max(orig.entry.price, pt.price)
        : Math.min(orig.entry.price, pt.price);
      const clampedEnd = Math.max(orig.entry.time + minWidth, pt.time);
      return { ...orig, tpPrice: clampedTp, endTime: clampedEnd };
    }
    if (handleKey === 'sl') {
      const clampedSl = isLong
        ? Math.min(orig.entry.price, pt.price)
        : Math.max(orig.entry.price, pt.price);
      return { ...orig, slPrice: clampedSl };
    }
    if (handleKey === 'sl_r') {
      const clampedSl = isLong
        ? Math.min(orig.entry.price, pt.price)
        : Math.max(orig.entry.price, pt.price);
      const clampedEnd = Math.max(orig.entry.time + minWidth, pt.time);
      return { ...orig, slPrice: clampedSl, endTime: clampedEnd };
    }
    if (handleKey === 'end') {
      return { ...orig, endTime: Math.max(orig.entry.time + minWidth, pt.time) };
    }
    return orig;
  }
  if (
    orig.type === 'rect' ||
    orig.type === 'range' ||
    orig.type === 'pricerange' ||
    orig.type === 'daterange' ||
    orig.type === 'ellipse' ||
    orig.type === 'gannbox' ||
    orig.type === 'gannsquare'
  ) {
    if (handleKey === 'p1') return { ...orig, p1: pt };
    if (handleKey === 'p2') return { ...orig, p2: pt };
    if (handleKey === 'c12') {
      return {
        ...orig,
        p1: { time: pt.time, price: orig.p1.price },
        p2: { time: orig.p2.time, price: pt.price },
      };
    }
    if (handleKey === 'c21') {
      return {
        ...orig,
        p1: { time: orig.p1.time, price: pt.price },
        p2: { time: pt.time, price: orig.p2.price },
      };
    }
    if (handleKey === 'tm') {
      return { ...orig, p1: { ...orig.p1, price: pt.price } };
    }
    if (handleKey === 'bm') {
      return { ...orig, p2: { ...orig.p2, price: pt.price } };
    }
    if (handleKey === 'lm') {
      return { ...orig, p1: { ...orig.p1, time: pt.time } };
    }
    if (handleKey === 'rm') {
      return { ...orig, p2: { ...orig.p2, time: pt.time } };
    }
    return orig;
  }
  if ('p3' in orig && orig.p3) {
    if (handleKey === 'p1') return { ...orig, p1: pt };
    if (handleKey === 'p2') return { ...orig, p2: pt };
    return { ...orig, p3: pt };
  }
  if ('p2' in orig && orig.p2) {
    return handleKey === 'p1' ? { ...orig, p1: pt } : { ...orig, p2: pt };
  }
  return { ...orig, p1: pt } as ChartDrawing;
}

function drawEndMarker(
  ctx: CanvasRenderingContext2D,
  style: MarkerEndStyle | undefined,
  x: number,
  y: number,
  angle: number,
  color: string
) {
  if (!style || style === 'none') return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (style === 'arrow') {
    const headLen = 11;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(
      x - headLen * Math.cos(angle - Math.PI / 6),
      y - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      x - headLen * Math.cos(angle + Math.PI / 6),
      y - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
  } else if (style === 'circle') {
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'square') {
    ctx.fillRect(x - 4, y - 4, 8, 8);
  } else if (style === 'cross') {
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 4);
    ctx.lineTo(x + 4, y + 4);
    ctx.moveTo(x + 4, y - 4);
    ctx.lineTo(x - 4, y + 4);
    ctx.stroke();
  }
  ctx.restore();
}

export const DrawingOverlayCanvas: React.FC<DrawingOverlayCanvasProps> = ({
  symbolId,
  timeframe,
  chart,
  series,
  candles,
  timeframeSeconds,
  chartSettings,
  drawingTool,
  stayInDrawingMode,
  drawings,
  drawingsLocked,
  drawingsHidden,
  alerts,
  positions,
  customEvents,
  economicEvents = [],
  asianSessionEnabled,
  asianSessionSettings,
  volumeProfileEnabled = false,
  sessionVolumeProfileEnabled = false,
  keyLevelsEnabled = false,
  marketStructureEnabled = false,
  utcOffsetHours = -5,
  onQuickAlertAtPrice,
  onOpenOrderTicketAtPrice,
  onOpenSymbolSettings,
  onAddDrawing,
  onUpdateDrawing,
  onRemoveDrawing,
  onReorderDrawing,
  onUndoDrawing,
  onRedoDrawing,
  onSetDrawingTool,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const floatBarRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const tplMenuRef = useRef<HTMLDivElement>(null);
  const axisMenuRef = useRef<HTMLDivElement>(null);

  const {
    drawingTemplates,
    drawingFoldersBySymbol,
    pendingOrders,
    positionsHidden,
    paperBalance,
    updatePosition,
    updatePendingOrder,
    placePendingOrder,
  } = useTerminalStore();

  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [objectModalId, setObjectModalId] = useState<string | null>(null);
  const [floatBarPos, setFloatBarPos] = useState<{ x: number; y: number } | null>(null);
  const [draggingBar, setDraggingBar] = useState(false);
  const barDragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [barMoreOpen, setBarMoreOpen] = useState(false);
  const [barTplOpen, setBarTplOpen] = useState(false);
  const [axisHover, setAxisHover] = useState<{ y: number; x: number; price: number } | null>(null);
  const [axisMenu, setAxisMenu] = useState<{ x: number; y: number; price: number } | null>(null);
  const [hudInfo, setHudInfo] = useState<{ x: number; y: number; text: string } | null>(null);
  const [dotCursorPos, setDotCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    drawing: ChartDrawing;
  } | null>(null);
  const [emojiMenu, setEmojiMenu] = useState<{ x: number; y: number; p1: ChartPoint } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [draftPoints, setDraftPoints] = useState<ChartPoint[]>([]);
  const [cursorPoint, setCursorPoint] = useState<ChartPoint | null>(null);
  const [brushPoints, setBrushPoints] = useState<ChartPoint[]>([]);
  const [isBrushing, setIsBrushing] = useState(false);
  const [measureBox, setMeasureBox] = useState<{ p1: ChartPoint; p2: ChartPoint } | null>(null);
  const [modifierBadge, setModifierBadge] = useState<string | null>(null);
  const [textModal, setTextModal] = useState<{
    x: number;
    y: number;
    p1: ChartPoint;
    p2?: ChartPoint;
    mode: 'text' | 'callout' | 'emoji';
    editId?: string;
  } | null>(null);
  const [textValue, setTextValue] = useState('');
  const dragRef = useRef<DragState | null>(null);
  const posPlaceRef = useRef<{
    drawing: Extract<ChartDrawing, { type: 'long' | 'short' }>;
    startX: number;
    startY: number;
    dragged: boolean;
  } | null>(null);
  const tradeDragRef = useRef<{
    kind: 'pos_tp' | 'pos_sl' | 'order_entry' | 'order_tp' | 'order_sl';
    id: string;
  } | null>(null);
  const lastDraftPointerRef = useRef<{ x: number; y: number; shiftKey: boolean; ctrlKey: boolean } | null>(null);
  const lastDragPointerRef = useRef<{ x: number; y: number } | null>(null);
  const quickMeasureRef = useRef<{
    p1: ChartPoint;
    startX: number;
    startY: number;
    isDragging: boolean;
  } | null>(null);

  const createOrderFromPosition = useCallback(
    (posDrawing: Extract<ChartDrawing, { type: 'long' | 'short' }>) => {
      const riskUnit = Math.abs(posDrawing.entry.price - posDrawing.slPrice);
      const acct =
        posDrawing.accountSize ?? paperBalance ?? chartSettings.paperStartingBalance ?? 10000;
      const riskPct = posDrawing.riskPct ?? chartSettings.defaultRiskPct ?? 1;
      const riskDollar = acct * (riskPct / 100);
      const rawQty =
        posDrawing.qty && posDrawing.qty > 0
          ? posDrawing.qty
          : riskUnit > 0
          ? riskDollar / riskUnit
          : 1;
      const cleanQty = Number(rawQty.toFixed(rawQty < 1 ? 4 : 2)) || 1;
      placePendingOrder({
        id: `ord-${Date.now()}`,
        symbolId,
        side: posDrawing.type,
        orderType: 'limit',
        size: cleanQty,
        limitPrice: posDrawing.entry.price,
        tpPrice: posDrawing.tpPrice,
        slPrice: posDrawing.slPrice,
        createdAt: Date.now(),
        status: 'working',
      });
    },
    [
      paperBalance,
      chartSettings.paperStartingBalance,
      chartSettings.defaultRiskPct,
      placePendingOrder,
      symbolId,
    ]
  );

  useEffect(() => {
    setBarMoreOpen(false);
    setBarTplOpen(false);
  }, [selectedDrawingId]);

  useEffect(() => {
    if (!barMoreOpen && !barTplOpen && !axisMenu) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (barMoreOpen && moreMenuRef.current && !moreMenuRef.current.contains(t)) {
        setBarMoreOpen(false);
      }
      if (barTplOpen && tplMenuRef.current && !tplMenuRef.current.contains(t)) {
        setBarTplOpen(false);
      }
      if (axisMenu && axisMenuRef.current && !axisMenuRef.current.contains(t)) {
        setAxisMenu(null);
      }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [barMoreOpen, barTplOpen, axisMenu]);

  useEffect(() => {
    if (!draggingBar) return;
    const onMove = (e: PointerEvent) => {
      const host = containerRef.current;
      const bar = floatBarRef.current;
      if (!host || !bar) return;
      const rect = host.getBoundingClientRect();
      const maxX = Math.max(8, rect.width - bar.offsetWidth - 8);
      const maxY = Math.max(8, rect.height - bar.offsetHeight - 8);
      setFloatBarPos({
        x: Math.max(8, Math.min(maxX, e.clientX - rect.left - barDragOffset.current.dx)),
        y: Math.max(8, Math.min(maxY, e.clientY - rect.top - barDragOffset.current.dy)),
      });
    };
    const onUp = () => setDraggingBar(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [draggingBar]);

  const symbolFolders = useMemo(
    () => drawingFoldersBySymbol[symbolId] ?? [],
    [drawingFoldersBySymbol, symbolId]
  );

  const isFolderHidden = useCallback(
    (d: ChartDrawing) =>
      Boolean(d.folderId && symbolFolders.some((f) => f.id === d.folderId && f.hidden)),
    [symbolFolders]
  );

  const isDrawingLocked = useCallback(
    (d: ChartDrawing) =>
      Boolean(
        drawingsLocked ||
          d.locked ||
          (d.folderId && symbolFolders.some((f) => f.id === d.folderId && f.locked))
      ),
    [drawingsLocked, symbolFolders]
  );

  const symbolWorkingOrders = useMemo(
    () => pendingOrders.filter((o) => o.symbolId === symbolId && o.status === 'working'),
    [pendingOrders, symbolId]
  );

  const keyLevelsData = useMemo(() => {
    if (!keyLevelsEnabled) return { levels: [], killzones: [] };
    return computeKeyLevelsAndKillzones(candles, utcOffsetHours);
  }, [keyLevelsEnabled, candles, utcOffsetHours]);

  const marketStructureData = useMemo(() => {
    if (!marketStructureEnabled) return { swings: [], breaks: [], fvgs: [] };
    return computeMarketStructure(candles, 4);
  }, [marketStructureEnabled, candles]);

  const visibleDrawings = useMemo(() => {
    return drawings.filter((d) => {
      if (isFolderHidden(d)) return false;
      if (!d.visibleIntervals || d.visibleIntervals === 'all') return true;
      if (d.visibleIntervals === 'current') {
        return !d.createdInterval || d.createdInterval === timeframe;
      }
      if (Array.isArray(d.visibleIntervals)) {
        return d.visibleIntervals.includes(timeframe);
      }
      return true;
    });
  }, [drawings, timeframe, isFolderHidden]);

  const selectedDrawing = useMemo(
    () => drawings.find((d) => d.id === selectedDrawingId) ?? null,
    [drawings, selectedDrawingId]
  );

  const objectModalDrawing = useMemo(
    () => drawings.find((d) => d.id === objectModalId) ?? null,
    [drawings, objectModalId]
  );

  const isModalOpenRef = useRef(false);
  isModalOpenRef.current = Boolean(objectModalDrawing);

  useEffect(() => {
    if (objectModalId) {
      dragRef.current = null;
      tradeDragRef.current = null;
      quickMeasureRef.current = null;
      lastDragPointerRef.current = null;
      setHudInfo(null);
      setModifierBadge(null);
    }
  }, [objectModalId]);

  useEffect(() => {
    if (selectedDrawingId && (!selectedDrawing || drawingsHidden)) {
      setSelectedDrawingId(null);
    }
  }, [selectedDrawingId, selectedDrawing, drawingsHidden]);

  const finishPlacement = useCallback(() => {
    if (!stayInDrawingMode) {
      onSetDrawingTool('crosshair');
    }
  }, [stayInDrawingMode, onSetDrawingTool]);

  const asianSessions = useMemo(() => {
    if (!asianSessionEnabled) return [];
    return computeAsianSessions(candles, asianSessionSettings, timeframeSeconds);
  }, [asianSessionEnabled, candles, asianSessionSettings, timeframeSeconds]);

  useEffect(() => {
    setDraftPoints([]);
    setBrushPoints([]);
    setIsBrushing(false);
    setCursorPoint(null);
    setEmojiMenu(null);
    setModifierBadge(null);
    lastDraftPointerRef.current = null;
    quickMeasureRef.current = null;
    posPlaceRef.current = null;
    if (drawingTool !== 'measure') setMeasureBox(null);
    if (!isSelectionTool(drawingTool)) {
      setSelectedDrawingId(null);
    }
  }, [drawingTool]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if (e.key === 'Escape') {
        setDraftPoints([]);
        setBrushPoints([]);
        setIsBrushing(false);
        setMeasureBox(null);
        setModifierBadge(null);
        quickMeasureRef.current = null;
        lastDraftPointerRef.current = null;
        setTextModal(null);
        setEmojiMenu(null);
        setEditingTextId(null);
        setContextMenu(null);
        setSelectedDrawingId(null);
        onSetDrawingTool('crosshair');
        return;
      }

      if (inInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          onRedoDrawing?.();
        } else {
          onUndoDrawing();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        onRedoDrawing?.();
        return;
      }

      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        selectedDrawing &&
        !drawingsLocked &&
        !selectedDrawing.locked
      ) {
        e.preventDefault();
        onRemoveDrawing(selectedDrawing.id);
        setSelectedDrawingId(null);
        return;
      }

      if (e.key === 'Enter' && isPolyTool(drawingTool) && draftPoints.length >= 2) {
        const createdId = `${drawingTool}-${Date.now()}`;
        onAddDrawing({
          id: createdId,
          type: drawingTool as any,
          points: draftPoints,
          color: drawingTool === 'path' ? '#3b82f6' : '#f59e0b',
          lineWidth: 1.5,
          lineStyle: 'solid',
          createdInterval: timeframe,
        });
        setDraftPoints([]);
        setSelectedDrawingId(createdId);
        finishPlacement();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    drawingTool,
    draftPoints,
    selectedDrawing,
    drawingsLocked,
    timeframe,
    onAddDrawing,
    onRemoveDrawing,
    onUndoDrawing,
    onRedoDrawing,
    onSetDrawingTool,
    finishPlacement,
  ]);

  const timeToLogical = useCallback(
    (timeSec: number): number | null => {
      if (candles.length === 0) return null;
      const first = candles[0];
      const last = candles[candles.length - 1];

      if (timeSec <= first.time) {
        return (timeSec - first.time) / timeframeSeconds;
      }
      if (timeSec >= last.time) {
        return candles.length - 1 + (timeSec - last.time) / timeframeSeconds;
      }
      let lo = 0;
      let hi = candles.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (candles[mid].time === timeSec) return mid;
        if (candles[mid].time < timeSec) lo = mid + 1;
        else hi = mid - 1;
      }
      const i0 = Math.max(0, lo - 1);
      const i1 = Math.min(candles.length - 1, lo);
      const dt = candles[i1].time - candles[i0].time || timeframeSeconds;
      return i0 + (timeSec - candles[i0].time) / dt;
    },
    [candles, timeframeSeconds]
  );

  const logicalToTime = useCallback(
    (logical: number): number | null => {
      if (candles.length === 0) return null;
      if (logical <= 0) {
        return candles[0].time + logical * timeframeSeconds;
      }
      if (logical >= candles.length - 1) {
        return candles[candles.length - 1].time + (logical - (candles.length - 1)) * timeframeSeconds;
      }
      const i0 = Math.floor(logical);
      const i1 = Math.min(candles.length - 1, i0 + 1);
      const frac = logical - i0;
      return candles[i0].time + frac * (candles[i1].time - candles[i0].time);
    },
    [candles, timeframeSeconds]
  );

  const timeToX = useCallback(
    (timeSec: number): number | null => {
      if (!chart) return null;
      const logical = timeToLogical(timeSec);
      if (logical === null) return null;
      const coord = chart.timeScale().logicalToCoordinate(logical as Logical);
      return coord === null ? null : Number(coord);
    },
    [chart, timeToLogical]
  );

  const priceToY = useCallback(
    (price: number): number | null => {
      if (!series) return null;
      const coord = series.priceToCoordinate(price);
      return coord === null ? null : Number(coord);
    },
    [series]
  );

  const xyToPoint = useCallback(
    (
      x: number,
      y: number,
      allowMagnet = true,
      ctrlKey = false
    ): ChartPoint | null => {
      if (!chart || !series || candles.length === 0) return null;
      const logicalRaw = chart.timeScale().coordinateToLogical(x);
      const rawPrice = series.coordinateToPrice(y);
      if (logicalRaw === null || rawPrice === null || !Number.isFinite(rawPrice)) return null;
      let priceNum = Number(rawPrice);
      const logNum = Number(logicalRaw);

      // TradingView parity: Ctrl/Cmd temporarily inverts magnet mode while held
      const effectiveMagnet = ctrlKey
        ? chartSettings.magnetMode === 'off'
          ? 'strong'
          : 'off'
        : chartSettings.magnetMode;

      if (allowMagnet && effectiveMagnet !== 'off') {
        const idx = Math.round(logNum);
        let time: number;
        if (idx >= 0 && idx < candles.length) {
          const bar = candles[idx];
          time = bar.time;
          const candidates = [bar.open, bar.high, bar.low, bar.close];
          let best = candidates[0];
          let bestDist = Infinity;
          for (const cp of candidates) {
            const cy = series.priceToCoordinate(cp);
            if (cy !== null) {
              const d = Math.abs(Number(cy) - y);
              if (d < bestDist) {
                bestDist = d;
                best = cp;
              }
            }
          }
          if (effectiveMagnet === 'strong' || bestDist <= 22) {
            priceNum = best;
          }
        } else {
          time = logicalToTime(idx) ?? candles[0].time;
        }
        return { time, price: priceNum };
      }

      const continuousTime = logicalToTime(logNum);
      if (continuousTime === null) return null;
      return { time: continuousTime, price: priceNum };
    },
    [chart, series, candles, chartSettings.magnetMode, logicalToTime]
  );

  const constrainWithShift = useCallback(
    (
      x: number,
      y: number,
      anchorPt: ChartPoint,
      mode: 'line' | 'square',
      ctrlKey: boolean
    ): { pt: ChartPoint; label: string } | null => {
      const rawPt = xyToPoint(x, y, mode === 'square', ctrlKey);
      if (!rawPt) return null;
      const ax = timeToX(anchorPt.time);
      const ay = priceToY(anchorPt.price);
      if (ax === null || ay === null) return { pt: rawPt, label: 'Shift Lock' };

      const dx = x - ax;
      const dy = y - ay;

      if (mode === 'square') {
        const side = Math.max(Math.abs(dx), Math.abs(dy));
        const sx = ax + (dx >= 0 ? side : -side);
        const sy = ay + (dy >= 0 ? side : -side);
        const sqPt = xyToPoint(sx, sy, false, false);
        return { pt: sqPt ?? rawPt, label: '1:1 Aspect' };
      }

      const angle = Math.atan2(dy, dx);
      const octant = Math.round(angle / (Math.PI / 4));
      const normOct = ((octant % 8) + 8) % 8;

      if (normOct === 0 || normOct === 4) {
        return {
          pt: { time: rawPt.time, price: anchorPt.price },
          label: '0° Horizontal',
        };
      }
      if (normOct === 2 || normOct === 6) {
        return {
          pt: { time: anchorPt.time, price: rawPt.price },
          label: '90° Vertical',
        };
      }

      const snappedAngle = octant * (Math.PI / 4);
      const dist = Math.hypot(dx, dy);
      const sx = ax + dist * Math.cos(snappedAngle);
      const sy = ay + dist * Math.sin(snappedAngle);
      const diagPt = xyToPoint(sx, sy, false, false);
      return {
        pt: diagPt ?? rawPt,
        label: '45° Diagonal',
      };
    },
    [xyToPoint, timeToX, priceToY]
  );

  const countBarsBetween = useCallback(
    (t1: number, t2: number): number => {
      return Math.round(Math.abs(t2 - t1) / timeframeSeconds);
    },
    [timeframeSeconds]
  );

  const getDrawingHandles = useCallback(
    (d: ChartDrawing, plotLeft: number, plotRight: number, canvasH: number): HandlePoint[] => {
      const handles: HandlePoint[] = [];
      if (d.type === 'hline') {
        const y = priceToY(d.p1.price);
        if (y !== null) {
          handles.push({ key: 'p1', x: plotLeft + (plotRight - plotLeft) * 0.5, y });
        }
      } else if (d.type === 'vline') {
        const x = timeToX(d.p1.time);
        if (x !== null) handles.push({ key: 'p1', x, y: canvasH * 0.5 });
      } else if (
        d.type === 'hray' ||
        d.type === 'crossline' ||
        d.type === 'pricelabel' ||
        d.type === 'pricenote' ||
        d.type === 'anchored_vwap'
      ) {
        const x = timeToX(d.p1.time);
        const y = priceToY(d.p1.price);
        if (x !== null && y !== null) handles.push({ key: 'p1', x, y });
      } else if ('points' in d) {
        d.points.forEach((pt, idx) => {
          const x = timeToX(pt.time);
          const y = priceToY(pt.price);
          if (x !== null && y !== null) handles.push({ key: `pt_${idx}`, x, y });
        });
      } else if (
        d.type === 'rect' ||
        d.type === 'range' ||
        d.type === 'pricerange' ||
        d.type === 'daterange' ||
        d.type === 'ellipse' ||
        d.type === 'gannbox' ||
        d.type === 'gannsquare'
      ) {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          handles.push(
            { key: 'p1', x: x1, y: y1 },
            { key: 'p2', x: x2, y: y2 },
            { key: 'c12', x: x1, y: y2 },
            { key: 'c21', x: x2, y: y1 },
            { key: 'tm', x: mx, y: y1 },
            { key: 'bm', x: mx, y: y2 },
            { key: 'lm', x: x1, y: my },
            { key: 'rm', x: x2, y: my }
          );
        }
      } else if (d.type === 'anchored_vp') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
          handles.push(
            { key: 'p1', x: x1, y: y1 },
            { key: 'p2', x: x2, y: y2 },
            { key: 'c12', x: x1, y: y2 },
            { key: 'c21', x: x2, y: y1 }
          );
        }
      } else if (d.type === 'long' || d.type === 'short') {
        const x1 = timeToX(d.entry.time);
        const x2 = timeToX(d.endTime);
        const yE = priceToY(d.entry.price);
        const yTp = priceToY(d.tpPrice);
        const ySl = priceToY(d.slPrice);
        const rightX =
          x1 !== null && x2 !== null ? Math.max(x1 + 4, x2) : x2;
        if (x1 !== null && yE !== null) handles.push({ key: 'entry', x: x1, y: yE });
        if (x1 !== null && yTp !== null) handles.push({ key: 'tp', x: x1, y: yTp });
        if (rightX !== null && yTp !== null) handles.push({ key: 'tp_r', x: rightX, y: yTp });
        if (x1 !== null && ySl !== null) handles.push({ key: 'sl', x: x1, y: ySl });
        if (rightX !== null && ySl !== null) handles.push({ key: 'sl_r', x: rightX, y: ySl });
        if (rightX !== null && yE !== null) handles.push({ key: 'end', x: rightX, y: yE });
      } else if ('p3' in d) {
        const p3pt = d.p3 ?? d.p2;
        for (const [key, pt] of [
          ['p1', d.p1],
          ['p2', d.p2],
          ['p3', p3pt],
        ] as const) {
          const x = timeToX(pt.time);
          const y = priceToY(pt.price);
          if (x !== null && y !== null) handles.push({ key, x, y });
        }
      } else if ('p2' in d && d.p2) {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 !== null && y1 !== null) handles.push({ key: 'p1', x: x1, y: y1 });
        if (x2 !== null && y2 !== null) handles.push({ key: 'p2', x: x2, y: y2 });
      } else if ('p1' in d) {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        if (x1 !== null && y1 !== null) handles.push({ key: 'p1', x: x1, y: y1 });
      }
      return handles;
    },
    [priceToY, timeToX]
  );

  const hitTestDrawing = useCallback(
    (x: number, y: number): string | null => {
      for (let i = visibleDrawings.length - 1; i >= 0; i--) {
        const d = visibleDrawings[i];
        if (d.type === 'hline') {
          const py = priceToY(d.p1.price);
          if (py !== null && Math.abs(y - py) < 10) return d.id;
        } else if (d.type === 'hray' || d.type === 'anchored_vwap') {
          const px = timeToX(d.p1.time);
          const py = priceToY(d.p1.price);
          if (
            px !== null &&
            py !== null &&
            (d.extendLeft || x >= px - 8) &&
            Math.abs(y - py) < 10
          ) {
            return d.id;
          }
        } else if (d.type === 'vline') {
          const px = timeToX(d.p1.time);
          if (px !== null && Math.abs(x - px) < 10) return d.id;
        } else if (d.type === 'crossline') {
          const px = timeToX(d.p1.time);
          const py = priceToY(d.p1.price);
          if ((px !== null && Math.abs(x - px) < 10) || (py !== null && Math.abs(y - py) < 10)) {
            return d.id;
          }
        } else if (d.type === 'pricelabel' || d.type === 'pricenote') {
          const px = timeToX(d.p1.time);
          const py = priceToY(d.p1.price);
          if (
            px !== null &&
            py !== null &&
            (Math.hypot(x - px, y - py) < 42 ||
              (x >= px - 8 && x <= px + 140 && Math.abs(y - py) < 24))
          ) {
            return d.id;
          }
        } else if (d.type === 'text' || d.type === 'callout' || d.type === 'emoji') {
          const p1x = timeToX(d.p1.time);
          const p1y = priceToY(d.p1.price);
          const pt = d.p2 ?? d.p1;
          const px = timeToX(pt.time);
          const py = priceToY(pt.price);
          if (
            px !== null &&
            py !== null &&
            (Math.hypot(x - px, y - py) < 42 ||
              (x >= px - 12 && x <= px + 150 && Math.abs(y - py) < 24))
          ) {
            return d.id;
          }
          if (
            d.type === 'callout' &&
            p1x !== null &&
            p1y !== null &&
            px !== null &&
            py !== null &&
            distToSegment(x, y, p1x, p1y, px, py) < 11
          ) {
            return d.id;
          }
        } else if ('points' in d) {
          for (let j = 0; j < d.points.length - 1; j++) {
            const x1 = timeToX(d.points[j].time);
            const y1 = priceToY(d.points[j].price);
            const x2 = timeToX(d.points[j + 1].time);
            const y2 = priceToY(d.points[j + 1].price);
            if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
              if (distToSegment(x, y, x1, y1, x2, y2) < 12) return d.id;
            }
          }
        } else if (d.type === 'long' || d.type === 'short') {
          const x1 = timeToX(d.entry.time);
          const x2 = timeToX(d.endTime);
          const yE = priceToY(d.entry.price);
          const yTp = priceToY(d.tpPrice);
          const ySl = priceToY(d.slPrice);
          if (x1 !== null && x2 !== null && yE !== null && yTp !== null && ySl !== null) {
            const rx = Math.min(x1, x2);
            const rxMax = Math.max(rx + 4, Math.max(x1, x2));
            const ryMin = Math.min(yE, yTp, ySl);
            const ryMax = Math.max(yE, yTp, ySl);
            if (x >= rx - 8 && x <= rxMax + 8 && y >= ryMin - 8 && y <= ryMax + 8) {
              return d.id;
            }
          }
        } else if ('p3' in d) {
          const p3pt = d.p3 ?? d.p2;
          const x1 = timeToX(d.p1.time);
          const y1 = priceToY(d.p1.price);
          const x2 = timeToX(d.p2.time);
          const y2 = priceToY(d.p2.price);
          const x3 = timeToX(p3pt.time);
          const y3 = priceToY(p3pt.price);
          if (x1 !== null && y1 !== null && x2 !== null && y2 !== null && x3 !== null && y3 !== null) {
            if (distToSegment(x, y, x1, y1, x2, y2) < 14) return d.id;
            if (distToSegment(x, y, x2, y2, x3, y3) < 14) return d.id;
            if (d.type === 'rect90') {
              const [c1, c2, c3, c4] = rect90Corners(x1, y1, x2, y2, x3, y3);
              if (
                distToSegment(x, y, c1.x, c1.y, c2.x, c2.y) < 12 ||
                distToSegment(x, y, c2.x, c2.y, c3.x, c3.y) < 12 ||
                distToSegment(x, y, c3.x, c3.y, c4.x, c4.y) < 12 ||
                distToSegment(x, y, c4.x, c4.y, c1.x, c1.y) < 12 ||
                pointInTriangle(x, y, c1.x, c1.y, c2.x, c2.y, c3.x, c3.y) ||
                pointInTriangle(x, y, c1.x, c1.y, c3.x, c3.y, c4.x, c4.y)
              ) {
                return d.id;
              }
            } else if (d.type === 'triangle') {
              if (
                distToSegment(x, y, x3, y3, x1, y1) < 14 ||
                pointInTriangle(x, y, x1, y1, x2, y2, x3, y3)
              ) {
                return d.id;
              }
            } else if (
              d.type === 'channel' ||
              d.type === 'flatchannel' ||
              d.type === 'disjoint' ||
              d.type === 'fibchannel'
            ) {
              const dx = x2 - x1;
              const dy = d.type === 'flatchannel' ? 0 : y2 - y1;
              const effY2 = d.type === 'flatchannel' ? y1 : y2;
              const py1 =
                d.type === 'disjoint'
                  ? y3
                  : y1 + (y3 - (y1 + ((x3 - x1) / (dx || 1)) * dy));
              const py2 = d.type === 'disjoint' ? y3 - (y2 - y1) : effY2 + (py1 - y1);
              if (
                distToSegment(x, y, x1, py1, x2, py2) < 14 ||
                pointInTriangle(x, y, x1, y1, x2, effY2, x2, py2) ||
                pointInTriangle(x, y, x1, y1, x2, py2, x1, py1)
              ) {
                return d.id;
              }
            }
          }
        } else if ('p2' in d && d.p2) {
          const x1 = timeToX(d.p1.time);
          const y1 = priceToY(d.p1.price);
          const x2 = timeToX(d.p2.time);
          const y2 = priceToY(d.p2.price);
          if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
            if (
              d.type === 'rect' ||
              d.type === 'range' ||
              d.type === 'pricerange' ||
              d.type === 'daterange' ||
              d.type === 'fib' ||
              d.type === 'ellipse' ||
              d.type === 'gannbox' ||
              d.type === 'gannsquare' ||
              d.type === 'cycleband' ||
              d.type === 'anchored_vp'
            ) {
              if (
                x >= Math.min(x1, x2) - 8 &&
                x <= Math.max(x1, x2) + 8 &&
                y >= Math.min(y1, y2) - 8 &&
                y <= Math.max(y1, y2) + 8
              ) {
                return d.id;
              }
            } else {
              const dx = x2 - x1;
              const dy = y2 - y1;
              const extL = d.type === 'extended' || d.extendLeft;
              const extR = d.type === 'ray' || d.type === 'extended' || d.extendRight;
              const scale = 5000 / (Math.hypot(dx, dy) || 1);
              const sx = extL ? x1 - dx * scale : x1;
              const sy = extL ? y1 - dy * scale : y1;
              const ex = extR ? x1 + dx * scale : x2;
              const ey = extR ? y1 + dy * scale : y2;
              if (distToSegment(x, y, sx, sy, ex, ey) < 11) {
                return d.id;
              }
            }
          }
        }
      }
      return null;
    },
    [visibleDrawings, priceToY, timeToX]
  );

  const drawSessionBreaks = useCallback(
    (ctx: CanvasRenderingContext2D, plotLeft: number, plotRight: number, h: number) => {
      if (candles.length < 2) return;
      ctx.save();
      if (chartSettings.showExtendedHours) {
        const tzShift = (utcOffsetHours ?? -5) * 3600;
        ctx.fillStyle = 'rgba(41, 98, 255, 0.045)';
        for (let i = 0; i < candles.length; i++) {
          const secOfDay = ((candles[i].time + tzShift) % 86400 + 86400) % 86400;
          const isExt = secOfDay < 9.5 * 3600 || secOfDay >= 16 * 3600;
          if (!isExt) continue;
          const x = timeToX(candles[i].time);
          const xNext = i + 1 < candles.length ? timeToX(candles[i + 1].time) : null;
          if (x !== null && x >= plotLeft && x <= plotRight) {
            const bw = xNext !== null ? Math.max(2, Math.abs(xNext - x)) : 6;
            ctx.fillRect(x - bw / 2, 0, bw, h);
          }
        }
      }
      if (!chartSettings.showSessionBreaks) {
        ctx.restore();
        return;
      }
      ctx.strokeStyle = hexToRgba(
        chartSettings.sessionBreakColor || '#828ea6',
        (chartSettings.sessionBreakOpacity ?? 25) / 100
      );
      ctx.lineWidth = chartSettings.sessionBreakWidth ?? 1;
      ctx.setLineDash(getDashArray(chartSettings.sessionBreakStyle, 'dashed'));
      let prevDay = Math.floor(candles[0].time / 86400);
      for (let i = 1; i < candles.length; i++) {
        const day = Math.floor(candles[i].time / 86400);
        if (day !== prevDay) {
          prevDay = day;
          const x = timeToX(candles[i].time);
          if (x !== null && x >= plotLeft && x <= plotRight) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    },
    [
      chartSettings.showExtendedHours,
      chartSettings.showSessionBreaks,
      chartSettings.sessionBreakColor,
      chartSettings.sessionBreakOpacity,
      chartSettings.sessionBreakWidth,
      chartSettings.sessionBreakStyle,
      utcOffsetHours,
      candles,
      timeToX,
    ]
  );

  const drawAlertsPositionsEvents = useCallback(
    (ctx: CanvasRenderingContext2D, plotLeft: number, plotRight: number, h: number) => {
      ctx.save();
      ctx.font = `600 10px ${TV_CANVAS_FONT}`;

      // 1. Alert Lines
      if (chartSettings.showAlertLines) {
        for (const al of alerts) {
          if (!al.active || al.symbolId !== symbolId) continue;
          const y = priceToY(al.value);
          if (y === null || y < 0 || y > h) continue;
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(plotLeft, y);
          ctx.lineTo(plotRight, y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(plotRight - 88, y - 14, 82, 14);
          ctx.fillStyle = '#0a0a0a';
          ctx.fillText(`🔔 ${al.value.toFixed(2)}`, plotRight - 84, y - 4);
        }
      }

      // 2. Paper Positions & Draggable Brackets
      if (chartSettings.showPositionsOnChart && !positionsHidden) {
        const lastPrice = candles[candles.length - 1]?.close ?? 0;
        const prec = candles.length > 0 ? precisionFor(lastPrice) : 2;
        for (const pos of positions) {
          if (pos.symbolId !== symbolId) continue;
          const y = priceToY(pos.entryPrice);
          if (y === null) continue;
          const col = pos.side === 'long' ? chartSettings.upColor : chartSettings.downColor;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(plotLeft, y);
          ctx.lineTo(plotRight, y);
          ctx.stroke();

          const diff =
            pos.side === 'long'
              ? lastPrice - pos.entryPrice
              : pos.entryPrice - lastPrice;
          const pnlTxt =
            chartSettings.pnlDisplayMode === 'percent'
              ? `${pos.entryPrice ? ((diff / pos.entryPrice) * 100).toFixed(2) : '0.00'}%`
              : chartSettings.pnlDisplayMode === 'ticks'
              ? `${Math.round(diff * 100)}t`
              : `${diff >= 0 ? '+' : ''}$${(diff * pos.size).toFixed(2)}`;
          const lbl = `${pos.side.toUpperCase()} ${pos.size} · ${pnlTxt}`;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(plotLeft + 10, y - 18, ctx.measureText(lbl).width + 12, 16, 3);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillText(lbl, plotLeft + 16, y - 6);

          if (chartSettings.showBrackets) {
            const riskDist =
              pos.slPrice !== undefined ? Math.abs(pos.entryPrice - pos.slPrice) : 0;

            if (pos.tpPrice !== undefined) {
              const yTp = priceToY(pos.tpPrice);
              if (yTp !== null) {
                ctx.strokeStyle = chartSettings.upColor;
                ctx.lineWidth = 1.2;
                ctx.setLineDash([4, 3]);
                ctx.beginPath();
                ctx.moveTo(plotLeft, yTp);
                ctx.lineTo(plotRight, yTp);
                ctx.stroke();
                ctx.setLineDash([]);
                const tpDiff =
                  pos.side === 'long'
                    ? pos.tpPrice - pos.entryPrice
                    : pos.entryPrice - pos.tpPrice;
                const tpR = riskDist > 0 ? ` · ${(tpDiff / riskDist).toFixed(1)}R` : '';
                const tpLbl = `TP ${pos.tpPrice.toFixed(prec)} (${tpDiff >= 0 ? '+' : ''}$${(
                  tpDiff * pos.size
                ).toFixed(2)}${tpR})`;
                const tw = ctx.measureText(tpLbl).width + 14;
                const bx = Math.max(plotLeft + 10, plotRight - tw - 14);
                ctx.fillStyle = chartSettings.upColor;
                ctx.beginPath();
                ctx.roundRect(bx, yTp - 17, tw, 15, 3);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.fillText(tpLbl, bx + 7, yTp - 6);
              }
            }
            if (pos.slPrice !== undefined) {
              const ySl = priceToY(pos.slPrice);
              if (ySl !== null) {
                ctx.strokeStyle = chartSettings.downColor;
                ctx.lineWidth = 1.2;
                ctx.setLineDash([4, 3]);
                ctx.beginPath();
                ctx.moveTo(plotLeft, ySl);
                ctx.lineTo(plotRight, ySl);
                ctx.stroke();
                ctx.setLineDash([]);
                const slDiff =
                  pos.side === 'long'
                    ? pos.slPrice - pos.entryPrice
                    : pos.entryPrice - pos.slPrice;
                const slLbl = `SL ${pos.slPrice.toFixed(prec)} (${slDiff >= 0 ? '+' : ''}$${(
                  slDiff * pos.size
                ).toFixed(2)})`;
                const tw = ctx.measureText(slLbl).width + 14;
                const bx = Math.max(plotLeft + 10, plotRight - tw - 14);
                ctx.fillStyle = chartSettings.downColor;
                ctx.beginPath();
                ctx.roundRect(bx, ySl + 2, tw, 15, 3);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.fillText(slLbl, bx + 7, ySl + 13);
              }
            }
            ctx.setLineDash([]);
          }
        }
      }

      // 2b. Working Pending Orders (Limit / Stop / Stop-Limit)
      if (chartSettings.showOrdersOnChart) {
        const prec = candles.length > 0 ? precisionFor(candles[candles.length - 1].close) : 2;
        for (const ord of symbolWorkingOrders) {
          const triggerPrice = ord.limitPrice ?? ord.stopPrice ?? 0;
          const y = priceToY(triggerPrice);
          if (y === null || y < 0 || y > h) continue;
          const col = ord.side === 'long' ? '#3b82f6' : '#f97316';
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(plotLeft, y);
          ctx.lineTo(plotRight, y);
          ctx.stroke();
          ctx.setLineDash([]);

          const lbl = `${ord.side === 'long' ? 'BUY' : 'SELL'} ${ord.orderType.toUpperCase()} ${ord.size} @ ${triggerPrice.toFixed(prec)}`;
          const tw = ctx.measureText(lbl).width + 14;
          const bx = plotLeft + 12;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(bx, y - 17, tw, 15, 3);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillText(lbl, bx + 7, y - 6);
        }
      }

      // 3. Bottom Event Markers (User events + Economic Calendar markers filtered by Alerts & Events settings)
      const visibleCustom = customEvents.filter((e) => {
        if (e.symbolId !== symbolId) return false;
        if (e.kind === 'earnings') return chartSettings.showEarningsMarkers;
        if (e.kind === 'split') return chartSettings.showSplitsMarkers;
        if (e.kind === 'dividend') return chartSettings.showDividendMarkers;
        if (e.kind === 'economic') return chartSettings.showEconomicMarkers;
        return true;
      });

      for (const ev of visibleCustom) {
        const x = timeToX(ev.time);
        if (x === null || x < plotLeft || x > plotRight) continue;
        const kindColor =
          ev.kind === 'earnings'
            ? chartSettings.earningsColor
            : ev.kind === 'split'
            ? chartSettings.splitsColor
            : ev.kind === 'dividend'
            ? chartSettings.dividendColor
            : chartSettings.economicColor;
        const badgeCol = ev.color ?? kindColor ?? '#3b82f6';
        ctx.fillStyle = badgeCol;
        ctx.beginPath();
        ctx.arc(x, h - 18, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(ev.title.slice(0, 1).toUpperCase(), x, h - 14.5);
        ctx.textAlign = 'left';
      }

      if (chartSettings.showEconomicMarkers && economicEvents.length > 0 && candles.length >= 2) {
        const firstT = candles[0].time;
        const lastT = candles[candles.length - 1].time;
        const ecoCol = chartSettings.economicColor || '#f59e0b';
        for (const ev of economicEvents) {
          if (ev.impact !== 'High' && ev.impact !== 'Medium') continue;
          const tSec = ev.dateUtcSeconds;
          if (tSec < firstT || tSec > lastT) continue;
          const x = timeToX(tSec);
          if (x === null || x < plotLeft || x > plotRight) continue;
          ctx.fillStyle = hexToRgba(ecoCol, ev.impact === 'High' ? 0.92 : 0.65);
          ctx.beginPath();
          ctx.arc(x, h - 18, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0a0a0a';
          ctx.font = `700 9.5px ${TV_CANVAS_FONT}`;
          ctx.textAlign = 'center';
          ctx.fillText(ev.country.slice(0, 1).toUpperCase(), x, h - 14.5);
          ctx.textAlign = 'left';
        }
      }

      ctx.restore();
    },
    [
      alerts,
      positions,
      positionsHidden,
      symbolWorkingOrders,
      customEvents,
      economicEvents,
      symbolId,
      candles,
      chartSettings,
      priceToY,
      timeToX,
    ]
  );

  const drawKeyLevelsAndStructure = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      plotLeft: number,
      plotRight: number,
      h: number,
      placed: LabelBox[]
    ) => {
      if (!keyLevelsEnabled && !marketStructureEnabled) return;
      ctx.save();
      const prec = candles.length > 0 ? precisionFor(candles[candles.length - 1].close) : 2;
      ctx.font = `600 10px ${TV_CANVAS_FONT}`;

      if (keyLevelsEnabled) {
        // Killzone shaded bands
        for (const kz of keyLevelsData.killzones) {
          const x1 = timeToX(kz.startTime);
          const x2 = timeToX(kz.endTime);
          if (x1 === null || x2 === null) continue;
          const left = Math.max(plotLeft, Math.min(x1, x2));
          const right = Math.min(plotRight, Math.max(x1, x2));
          if (right <= left) continue;
          ctx.fillStyle = hexToRgba(kz.color, 0.06);
          ctx.fillRect(left, 0, right - left, h);
          ctx.fillStyle = hexToRgba(kz.color, 0.78);
          ctx.fillText(kz.label, left + 4, h - 10);
        }

        // Key Levels (PDH/PDL/DO/PWH/PWL/WO/MO)
        for (const lvl of keyLevelsData.levels) {
          const y = priceToY(lvl.price);
          if (y === null || y < 6 || y > h - 6) continue;
          const sx = timeToX(lvl.startTime);
          const xStart = sx !== null ? Math.max(plotLeft, sx) : plotLeft;
          if (xStart >= plotRight) continue;
          ctx.strokeStyle = hexToRgba(lvl.color, 0.72);
          ctx.lineWidth = 1.1;
          ctx.setLineDash(lvl.dashed ? [5, 4] : []);
          ctx.beginPath();
          ctx.moveTo(xStart, y);
          ctx.lineTo(plotRight, y);
          ctx.stroke();
          ctx.setLineDash([]);

          const text = `${lvl.label} ${lvl.price.toFixed(prec)}`;
          const tw = ctx.measureText(text).width + 6;
          const pos = resolveLabelPos(
            plotRight - tw - 8,
            y - 14,
            tw,
            13,
            plotLeft,
            plotRight,
            h,
            placed
          );
          ctx.fillStyle = lvl.color;
          ctx.fillText(text, pos.x + 3, pos.y + 10);
        }
      }

      if (marketStructureEnabled) {
        // Fair Value Gaps (unmitigated imbalance boxes)
        for (const fvg of marketStructureData.fvgs) {
          const x1 = timeToX(fvg.startTime);
          const yTop = priceToY(fvg.top);
          const yBot = priceToY(fvg.bottom);
          if (x1 === null || yTop === null || yBot === null) continue;
          const left = Math.max(plotLeft, x1);
          const width = Math.max(12, plotRight - left);
          const top = Math.min(yTop, yBot);
          const boxH = Math.max(2, Math.abs(yBot - yTop));
          const col = fvg.direction === 'bull' ? chartSettings.upColor : chartSettings.downColor;
          ctx.fillStyle = hexToRgba(col, 0.12);
          ctx.fillRect(left, top, width, boxH);
          ctx.strokeStyle = hexToRgba(col, 0.35);
          ctx.lineWidth = 0.8;
          ctx.setLineDash([]);
          ctx.strokeRect(left, top, width, boxH);
          ctx.fillStyle = hexToRgba(col, 0.85);
          ctx.fillText('FVG', left + 4, top + Math.min(11, boxH - 2));
        }

        // BOS / CHoCH horizontal break lines
        for (const br of marketStructureData.breaks) {
          const x1 = timeToX(br.startTime);
          const x2 = timeToX(br.endTime);
          const y = priceToY(br.price);
          if (x1 === null || x2 === null || y === null) continue;
          const col = br.direction === 'bull' ? chartSettings.upColor : chartSettings.downColor;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.1;
          ctx.setLineDash(br.kind === 'CHoCH' ? [3, 3] : [6, 3]);
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();
          ctx.setLineDash([]);
          const mx = (x1 + x2) * 0.5;
          ctx.fillStyle = col;
          ctx.textAlign = 'center';
          ctx.fillText(br.kind, mx, br.direction === 'bull' ? y - 4 : y + 11);
          ctx.textAlign = 'left';
        }

        // Swing labels (HH/HL/LH/LL)
        for (const sw of marketStructureData.swings) {
          const x = timeToX(sw.time);
          const y = priceToY(sw.price);
          if (x === null || y === null || x < plotLeft || x > plotRight) continue;
          const isHigh = sw.kind === 'HH' || sw.kind === 'LH' || sw.kind === 'SH';
          ctx.fillStyle = isHigh ? chartSettings.downColor : chartSettings.upColor;
          ctx.textAlign = 'center';
          ctx.fillText(sw.kind, x, isHigh ? y - 6 : y + 12);
          ctx.textAlign = 'left';
        }
      }

      ctx.restore();
    },
    [
      keyLevelsEnabled,
      marketStructureEnabled,
      keyLevelsData,
      marketStructureData,
      candles,
      chartSettings.upColor,
      chartSettings.downColor,
      timeToX,
      priceToY,
    ]
  );

  const drawAsianSessions = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      plotLeft: number,
      plotRight: number,
      h: number,
      placed: LabelBox[]
    ) => {
      if (!asianSessionEnabled || asianSessions.length === 0) return;
      ctx.save();

      const drawSessionText = (
        text: string,
        prefX: number,
        prefY: number,
        color: string
      ) => {
        ctx.font = `600 10px ${TV_CANVAS_FONT}`;
        const boxW = ctx.measureText(text).width + 4;
        const boxH = 13;
        const pos = resolveLabelPos(
          prefX,
          prefY,
          boxW,
          boxH,
          plotLeft,
          plotRight,
          h,
          placed
        );
        ctx.fillStyle = color;
        ctx.fillText(text, pos.x, pos.y + 10);
      };

      for (let sIdx = 0; sIdx < asianSessions.length; sIdx++) {
        const session = asianSessions[sIdx];
        const isLastSession = sIdx === asianSessions.length - 1;
        const x1 = timeToX(session.boxStartTime);
        const x2 = timeToX(session.boxEndTime);
        const yHigh = priceToY(session.high);
        const yLow = priceToY(session.low);
        const xRayEnd = timeToX(session.rayEndTime);

        if (x1 === null || x2 === null || yHigh === null || yLow === null) continue;

        const left = Math.min(x1, x2);
        const boxW = Math.max(4, Math.abs(x2 - x1));
        const top = Math.min(yHigh, yLow);
        const boxH = Math.max(2, Math.abs(yLow - yHigh));

        if (
          !isLastSession &&
          left + boxW < plotLeft - 200 &&
          (xRayEnd === null || xRayEnd < plotLeft)
        ) {
          continue;
        }
        if (left > plotRight + 200) continue;

        ctx.fillStyle = hexToRgba(
          asianSessionSettings.fillColor,
          asianSessionSettings.fillOpacity
        );
        ctx.fillRect(left, top, boxW, boxH);

        const rayEnd = isLastSession
          ? plotRight
          : Math.min(
              plotRight,
              xRayEnd !== null ? Math.max(left + boxW, xRayEnd) : plotRight
            );

        if (asianSessionSettings.showArhArl) {
          ctx.lineWidth = 1.25;
          ctx.setLineDash([]);

          ctx.strokeStyle = asianSessionSettings.arhColor;
          ctx.beginPath();
          ctx.moveTo(Math.max(plotLeft, left), yHigh);
          ctx.lineTo(rayEnd, yHigh);
          ctx.stroke();

          drawSessionText(
            'ARH',
            Math.min(plotRight - 36, Math.max(plotLeft + 4, rayEnd - 30)),
            yHigh - 14,
            asianSessionSettings.arhColor
          );

          ctx.strokeStyle = asianSessionSettings.arlColor;
          ctx.beginPath();
          ctx.moveTo(Math.max(plotLeft, left), yLow);
          ctx.lineTo(rayEnd, yLow);
          ctx.stroke();

          drawSessionText(
            'ARL',
            Math.min(plotRight - 36, Math.max(plotLeft + 4, rayEnd - 30)),
            yLow + 2,
            asianSessionSettings.arlColor
          );
        }

        if (
          asianSessionSettings.showMidnightOpen &&
          session.midnightTime !== null &&
          session.midnightOpen !== null
        ) {
          const mx = timeToX(session.midnightTime);
          const my = priceToY(session.midnightOpen);
          if (mx !== null && my !== null) {
            const mStart = Math.max(plotLeft, mx);
            const mEnd = isLastSession
              ? plotRight
              : Math.min(plotRight, Math.max(mStart + 24, rayEnd));
            if (mEnd > mStart) {
              ctx.strokeStyle = asianSessionSettings.midnightOpenColor;
              ctx.lineWidth = 1;
              ctx.setLineDash([2, 3]);
              ctx.beginPath();
              ctx.moveTo(mStart, my);
              ctx.lineTo(mEnd, my);
              ctx.stroke();
              ctx.setLineDash([]);

              drawSessionText(
                '00:00',
                Math.min(plotRight - 40, Math.max(mStart + 4, mEnd - 36)),
                my - 14,
                asianSessionSettings.midnightOpenColor
              );
            }
          }
        }
      }

      ctx.restore();
    },
    [asianSessionEnabled, asianSessions, asianSessionSettings, timeToX, priceToY]
  );

  const drawVolumeProfiles = useCallback(
    (ctx: CanvasRenderingContext2D, plotLeft: number, plotRight: number, h: number) => {
      if ((!volumeProfileEnabled && !sessionVolumeProfileEnabled) || candles.length < 4) return;
      const plotW = Math.max(40, plotRight - plotLeft);
      const maxBarW = Math.min(115, plotW * 0.16);
      const prec = precisionFor(candles[candles.length - 1].close);

      const renderProfile = (
        slice: Candle[],
        modeLabel: string,
        side: 'right' | 'left',
        accentHex: string
      ) => {
        const vp = computeVolumeProfile(slice, 26, 0.7);
        if (!vp || vp.maxVolume <= 0) return;

        ctx.save();
        const yVah = priceToY(vp.vahPrice);
        const yVal = priceToY(vp.valPrice);
        const yPoc = priceToY(vp.pocPrice);

        // Shaded 70% Value Area band
        if (yVah !== null && yVal !== null) {
          const bandTop = Math.min(yVah, yVal);
          const bandH = Math.max(2, Math.abs(yVal - yVah));
          ctx.fillStyle = hexToRgba(accentHex, 0.05);
          ctx.fillRect(plotLeft, bandTop, plotW, bandH);
        }

        // Volume Histogram Bins (Bull/Bear candle-volume approximation)
        for (const bin of vp.bins) {
          const yHi = priceToY(bin.priceHigh);
          const yLo = priceToY(bin.priceLow);
          if (yHi === null || yLo === null) continue;
          const top = Math.min(yHi, yLo);
          const bh = Math.max(1.5, Math.abs(yLo - yHi) - 1);
          const totalRatio = bin.totalVolume / vp.maxVolume;
          const barW = Math.max(2, totalRatio * maxBarW);
          const bullFrac = bin.totalVolume > 0 ? bin.upVolume / bin.totalVolume : 0.5;
          const bullW = barW * bullFrac;
          const bearW = barW - bullW;
          const alpha = bin.isPoc ? 0.58 : bin.inValueArea ? 0.36 : 0.16;

          if (side === 'right') {
            ctx.fillStyle = hexToRgba(chartSettings.upColor, alpha);
            ctx.fillRect(plotRight - barW, top, bullW, bh);
            ctx.fillStyle = hexToRgba(chartSettings.downColor, alpha);
            ctx.fillRect(plotRight - bearW, top, bearW, bh);
          } else {
            ctx.fillStyle = hexToRgba(chartSettings.upColor, alpha);
            ctx.fillRect(plotLeft, top, bullW, bh);
            ctx.fillStyle = hexToRgba(chartSettings.downColor, alpha);
            ctx.fillRect(plotLeft + bullW, top, bearW, bh);
          }
        }

        // POC, VAH, VAL horizontal reference lines
        ctx.font = `600 10px ${TV_CANVAS_FONT}`;
        if (yPoc !== null && yPoc >= 4 && yPoc <= h - 4) {
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(plotLeft, yPoc);
          ctx.lineTo(plotRight, yPoc);
          ctx.stroke();

          const lbl = `POC ${vp.pocPrice.toFixed(prec)}`;
          const tw = ctx.measureText(lbl).width + 10;
          const lx = side === 'right' ? plotRight - maxBarW - tw - 6 : plotLeft + maxBarW + 6;
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.roundRect(Math.max(plotLeft + 4, lx), yPoc - 15, tw, 14, 3);
          ctx.fill();
          ctx.fillStyle = '#0a0a0a';
          ctx.fillText(lbl, Math.max(plotLeft + 4, lx) + 5, yPoc - 4.5);
        }

        ctx.strokeStyle = hexToRgba(accentHex, 0.7);
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        if (yVah !== null && yVah >= 4 && yVah <= h - 4) {
          ctx.beginPath();
          ctx.moveTo(plotLeft, yVah);
          ctx.lineTo(plotRight, yVah);
          ctx.stroke();
          ctx.fillStyle = hexToRgba(accentHex, 0.9);
          ctx.fillText(`VAH ${vp.vahPrice.toFixed(prec)}`, side === 'right' ? plotRight - 96 : plotLeft + 8, yVah - 4);
        }
        if (yVal !== null && yVal >= 4 && yVal <= h - 4) {
          ctx.beginPath();
          ctx.moveTo(plotLeft, yVal);
          ctx.lineTo(plotRight, yVal);
          ctx.stroke();
          ctx.fillStyle = hexToRgba(accentHex, 0.9);
          ctx.fillText(`VAL ${vp.valPrice.toFixed(prec)}`, side === 'right' ? plotRight - 96 : plotLeft + 8, yVal + 11);
        }

        ctx.setLineDash([]);
        ctx.fillStyle = hexToRgba('#9aa3b5', 0.85);
        ctx.fillText(
          modeLabel,
          side === 'right' ? plotRight - maxBarW : plotLeft + 4,
          h - 8
        );
        ctx.restore();
      };

      if (volumeProfileEnabled) {
        let visSlice = candles;
        const range = chart?.timeScale().getVisibleLogicalRange();
        if (range) {
          const fromIdx = Math.max(0, Math.floor(range.from));
          const toIdx = Math.min(candles.length - 1, Math.ceil(range.to));
          if (toIdx > fromIdx + 2) {
            visSlice = candles.slice(fromIdx, toIdx + 1);
          }
        }
        renderProfile(visSlice, 'VRVP (Candle Est.)', 'right', '#3b82f6');
      }

      if (sessionVolumeProfileEnabled) {
        const lastDay = Math.floor(candles[candles.length - 1].time / 86400);
        const daySlice = candles.filter((c) => Math.floor(c.time / 86400) === lastDay);
        const effectiveSlice = daySlice.length >= 6 ? daySlice : candles.slice(-Math.min(48, candles.length));
        renderProfile(effectiveSlice, 'Session VP (Candle)', 'left', '#a855f7');
      }
    },
    [
      volumeProfileEnabled,
      sessionVolumeProfileEnabled,
      candles,
      chart,
      chartSettings.upColor,
      chartSettings.downColor,
      priceToY,
    ]
  );

  const drawSingle = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      d: ChartDrawing,
      plotLeft: number,
      plotRight: number,
      h: number,
      placed: LabelBox[],
      isSelected: boolean
    ) => {
      const w = plotRight;
      const prec = candles.length > 0 ? precisionFor(candles[candles.length - 1].close) : 2;
      ctx.save();
      ctx.globalAlpha = (d.opacity ?? 100) / 100;
      ctx.lineWidth = (d.lineWidth ?? 1.5) + (isSelected ? 0.5 : 0);
      const fontWeight = d.bold ? '700' : '500';
      const fontStyle = d.italic ? 'italic' : 'normal';
      const fSize = d.fontSize ?? 11;
      ctx.font = `${fontStyle} ${fontWeight} ${fSize}px ${TV_CANVAS_FONT}`;

      const fillAlpha = ((d.fillVisible === false ? 0 : d.fillOpacity ?? 15) / 100);

      const drawBadge = (x: number, y: number, text: string, bg: string, fg = '#fff') => {
        const padX = 6;
        const tw = ctx.measureText(text).width;
        const boxW = tw + padX * 2;
        const boxH = fSize + 7;
        const pos =
          chartSettings.noOverlappingLabels === false
            ? {
                x: Math.max(plotLeft + 6, Math.min(Math.max(plotLeft + 6, plotRight - boxW - 8), x)),
                y: Math.max(6, Math.min(h - boxH - 6, y - 14)),
              }
            : resolveLabelPos(
                x,
                y - 14,
                boxW,
                boxH,
                plotLeft,
                plotRight,
                h,
                placed
              );
        if (d.labelBgVisible !== false) {
          const bgAlpha = Math.max(0.05, Math.min(1, (d.labelBgOpacity ?? 85) / 100));
          ctx.fillStyle = hexToRgba(d.labelBgColor ?? bg, bgAlpha);
          ctx.beginPath();
          ctx.roundRect(pos.x, pos.y, boxW, boxH, 3);
          ctx.fill();
        }
        ctx.fillStyle = d.textColor ?? fg;
        ctx.fillText(text, pos.x + padX, pos.y + fSize + 2);
      };

      const drawBoxText = (
        text: string | undefined,
        bx: number,
        by: number,
        bw: number,
        bh: number
      ) => {
        if (!text) return;
        const alignH = d.alignH ?? 'center';
        const alignV = d.alignV ?? 'middle';
        const tx =
          alignH === 'left'
            ? bx + 8
            : alignH === 'right'
            ? bx + bw - 8
            : bx + bw / 2;
        const ty =
          alignV === 'top'
            ? by + fSize + 6
            : alignV === 'bottom'
            ? by + bh - 6
            : by + bh / 2 + fSize * 0.35;
        ctx.save();
        ctx.textAlign = alignH;
        ctx.fillStyle = d.textColor ?? '#ffffff';
        ctx.fillText(text, tx, ty);
        ctx.restore();
      };

      if (d.type === 'hline') {
        const y = priceToY(d.p1.price);
        if (y === null) {
          ctx.restore();
          return;
        }
        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'dashed'));
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        ctx.setLineDash([]);
        if (d.showPriceLabels !== false) {
          drawBadge(w - 92, y + 6, d.label ? `${d.label} ${d.p1.price.toFixed(prec)}` : d.p1.price.toFixed(prec), d.color);
        } else if (d.label) {
          drawBadge(plotLeft + 16, y - 4, d.label, d.color);
        }
      } else if (d.type === 'hray') {
        const x = timeToX(d.p1.time);
        const y = priceToY(d.p1.price);
        if (x === null || y === null) {
          ctx.restore();
          return;
        }
        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
        ctx.beginPath();
        ctx.moveTo(d.extendLeft ? 0 : x, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        if (d.label) drawBadge(x + 8, y - 4, d.label, d.color);
      } else if (d.type === 'vline') {
        const x = timeToX(d.p1.time);
        if (x === null) {
          ctx.restore();
          return;
        }
        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'dashed'));
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
        if (d.label) drawBadge(x + 6, 28, d.label, d.color);
      } else if (d.type === 'crossline') {
        const x = timeToX(d.p1.time);
        const y = priceToY(d.p1.price);
        if (x === null || y === null) {
          ctx.restore();
          return;
        }
        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'dashed'));
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
        ctx.setLineDash([]);
        if (d.showPriceLabels !== false) {
          drawBadge(w - 92, y + 6, d.p1.price.toFixed(prec), d.color);
        }
      } else if (d.type === 'pricelabel') {
        const x = timeToX(d.p1.time);
        const y = priceToY(d.p1.price);
        if (x === null || y === null) {
          ctx.restore();
          return;
        }
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        const txt = d.label ? `${d.label} ${d.p1.price.toFixed(prec)}` : d.p1.price.toFixed(prec);
        drawBadge(x + 10, y - 4, txt, d.color);
      } else if (d.type === 'pricenote') {
        const x = timeToX(d.p1.time);
        const y = priceToY(d.p1.price);
        if (x === null || y === null) {
          ctx.restore();
          return;
        }
        const nx = x + 22;
        const ny = y - 22;
        ctx.strokeStyle = d.color;
        ctx.lineWidth = Math.max(1.2, d.lineWidth ?? 1.5);
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
        const txt = d.label ? `${d.label} (${d.p1.price.toFixed(prec)})` : d.p1.price.toFixed(prec);
        drawBadge(nx, ny + 4, txt, d.color);
      } else if (d.type === 'anchored_vwap') {
        const startIdx = candles.findIndex((c) => c.time >= d.p1.time);
        if (startIdx >= 0) {
          const pts = computeVWAP(candles, startIdx);
          ctx.strokeStyle = d.color;
          ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
          ctx.beginPath();
          let started = false;
          for (const p of pts) {
            const px = timeToX(p.time);
            const py = priceToY(p.value);
            if (px === null || py === null) continue;
            if (!started) {
              ctx.moveTo(px, py);
              started = true;
            } else {
              ctx.lineTo(px, py);
            }
          }
          ctx.stroke();
        }
        const ax = timeToX(d.p1.time);
        const ay = priceToY(d.p1.price);
        if (ax !== null && ay !== null) {
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(ax, ay, 4, 0, Math.PI * 2);
          ctx.fill();
          drawBadge(ax + 6, ay - 6, d.label || 'AVWAP', d.color);
        }
      } else if (
        d.type === 'trendline' ||
        d.type === 'ray' ||
        d.type === 'extended' ||
        d.type === 'infoline' ||
        d.type === 'trendangle' ||
        d.type === 'arrow'
      ) {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 === null || y1 === null || x2 === null || y2 === null) {
          ctx.restore();
          return;
        }

        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
        ctx.beginPath();

        const dx = x2 - x1;
        const dy = y2 - y1;
        const scale = (Math.max(w, h) * 3) / (Math.hypot(dx, dy) || 1);
        const extL = d.type === 'extended' || d.extendLeft;
        const extR = d.type === 'ray' || d.type === 'extended' || d.extendRight;
        const sx = extL ? x1 - dx * scale : x1;
        const sy = extL ? y1 - dy * scale : y1;
        const ex = extR ? x1 + dx * scale : x2;
        const ey = extR ? y1 + dy * scale : y2;
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);

        const ang = Math.atan2(y2 - y1, x2 - x1);
        drawEndMarker(ctx, d.startMarker, x1, y1, ang + Math.PI, d.color);
        drawEndMarker(
          ctx,
          d.type === 'arrow' ? d.endMarker ?? 'arrow' : d.endMarker,
          x2,
          y2,
          ang,
          d.color
        );

        if (d.label) {
          const lx = d.alignH === 'left' ? Math.min(x1, x2) + 8 : d.alignH === 'right' ? Math.max(x1, x2) - 48 : (x1 + x2) / 2 - 20;
          drawBadge(lx, (y1 + y2) / 2 - 4, d.label, d.color);
        }

        if (d.type === 'trendangle') {
          const deg = Math.round((-ang * 180) / Math.PI);
          ctx.strokeStyle = hexToRgba(d.color, 0.45);
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x1 + 48, y1);
          ctx.stroke();
          ctx.setLineDash([]);
          drawBadge(x1 + 36, y1 - 8, `${deg}°`, d.color);
        }

        if (d.type === 'infoline' && d.showStats !== false) {
          const diff = d.p2.price - d.p1.price;
          const pct = d.p1.price ? (diff / d.p1.price) * 100 : 0;
          const bars = countBarsBetween(d.p1.time, d.p2.time);
          const deg = Math.round((-ang * 180) / Math.PI);
          const txt = `${diff >= 0 ? '+' : ''}${diff.toFixed(prec)} (${
            pct >= 0 ? '+' : ''
          }${pct.toFixed(2)}%) · ${bars} bars · ${deg}°`;
          drawBadge((x1 + x2) / 2 - 40, (y1 + y2) / 2 - 6, txt, '#181818');
        }
      } else if (d.type === 'regression') {
        const tMin = Math.min(d.p1.time, d.p2.time);
        const tMax = Math.max(d.p1.time, d.p2.time);
        const sub = candles.filter((c) => c.time >= tMin && c.time <= tMax);
        const x1 = timeToX(tMin);
        const x2 = timeToX(tMax);
        if (sub.length >= 2 && x1 !== null && x2 !== null) {
          const n = sub.length;
          let sx = 0, sy = 0, sxx = 0, sxy = 0;
          sub.forEach((c, i) => {
            sx += i;
            sy += c.close;
            sxx += i * i;
            sxy += i * c.close;
          });
          const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1);
          const intercept = (sy - slope * sx) / n;
          let err = 0;
          sub.forEach((c, i) => {
            const pred = slope * i + intercept;
            err += (c.close - pred) ** 2;
          });
          const std = Math.sqrt(err / n) * 2;
          const pStart = intercept;
          const pEnd = slope * (n - 1) + intercept;
          const ym1 = priceToY(pStart);
          const ym2 = priceToY(pEnd);
          const yu1 = priceToY(pStart + std);
          const yu2 = priceToY(pEnd + std);
          const yl1 = priceToY(pStart - std);
          const yl2 = priceToY(pEnd - std);
          if (ym1 !== null && ym2 !== null && yu1 !== null && yu2 !== null && yl1 !== null && yl2 !== null) {
            if (d.fillVisible !== false) {
              ctx.fillStyle = hexToRgba(d.fillColor ?? d.color, fillAlpha);
              ctx.beginPath();
              ctx.moveTo(x1, yu1);
              ctx.lineTo(x2, yu2);
              ctx.lineTo(x2, yl2);
              ctx.lineTo(x1, yl1);
              ctx.closePath();
              ctx.fill();
            }

            ctx.strokeStyle = d.color;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(x1, ym1);
            ctx.lineTo(x2, ym2);
            ctx.stroke();

            ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
            ctx.beginPath();
            ctx.moveTo(x1, yu1);
            ctx.lineTo(x2, yu2);
            ctx.moveTo(x1, yl1);
            ctx.lineTo(x2, yl2);
            ctx.stroke();
          }
        }
      } else if (
        d.type === 'channel' ||
        d.type === 'flatchannel' ||
        d.type === 'disjoint' ||
        d.type === 'fibchannel'
      ) {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        const x3 = timeToX(d.p3.time);
        const y3 = priceToY(d.p3.price);
        if (
          x1 === null || y1 === null ||
          x2 === null || y2 === null ||
          x3 === null || y3 === null
        ) {
          ctx.restore();
          return;
        }
        const dx = x2 - x1;
        const dy = d.type === 'flatchannel' ? 0 : y2 - y1;
        const effY2 = d.type === 'flatchannel' ? y1 : y2;
        const py1 =
          d.type === 'disjoint'
            ? y3
            : y1 + (y3 - (y1 + ((x3 - x1) / (dx || 1)) * dy));
        const py2 = d.type === 'disjoint' ? y3 - (y2 - y1) : effY2 + (py1 - y1);

        const extScale = (Math.max(w, h) * 2.5) / (Math.hypot(dx, dy) || 1);
        const sx1 = d.extendLeft ? x1 - dx * extScale : x1;
        const sy1 = d.extendLeft ? y1 - dy * extScale : y1;
        const ex2 = d.extendRight ? x2 + dx * extScale : x2;
        const ey2 = d.extendRight ? effY2 + dy * extScale : effY2;
        const sp1 = d.extendLeft ? py1 - dy * extScale : py1;
        const ep2 = d.extendRight ? py2 + dy * extScale : py2;

        if (d.type === 'fibchannel') {
          const ratios = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618];
          const off1 = py1 - y1;
          const off2 = py2 - effY2;
          ratios.forEach((r, idx) => {
            const ry1 = sy1 + off1 * r;
            const ry2 = ey2 + off2 * r;
            if (idx > 0 && d.fillVisible !== false) {
              const prevR = ratios[idx - 1];
              ctx.fillStyle = hexToRgba(d.fillColor ?? d.color, Math.max(0.04, fillAlpha * 0.6));
              ctx.beginPath();
              ctx.moveTo(sx1, sy1 + off1 * prevR);
              ctx.lineTo(ex2, ey2 + off2 * prevR);
              ctx.lineTo(ex2, ry2);
              ctx.lineTo(sx1, ry1);
              ctx.closePath();
              ctx.fill();
            }
            ctx.strokeStyle = d.color;
            ctx.setLineDash(r === 0 || r === 1 ? getDashArray(d.lineStyle, 'solid') : [4, 3]);
            ctx.beginPath();
            ctx.moveTo(sx1, ry1);
            ctx.lineTo(ex2, ry2);
            ctx.stroke();
            if (d.showPriceLabels !== false) {
              ctx.fillStyle = d.textColor ?? d.color;
              ctx.fillText(String(r), ex2 + 4, ry2 + 3);
            }
          });
        } else {
          if (d.fillVisible !== false) {
            ctx.fillStyle = hexToRgba(d.fillColor ?? d.color, fillAlpha);
            ctx.beginPath();
            ctx.moveTo(sx1, sy1);
            ctx.lineTo(ex2, ey2);
            ctx.lineTo(ex2, ep2);
            ctx.lineTo(sx1, sp1);
            ctx.closePath();
            ctx.fill();
          }

          ctx.strokeStyle = d.color;
          ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
          ctx.beginPath();
          ctx.moveTo(sx1, sy1);
          ctx.lineTo(ex2, ey2);
          ctx.moveTo(sx1, sp1);
          ctx.lineTo(ex2, ep2);
          ctx.stroke();

          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(sx1, (sy1 + sp1) / 2);
          ctx.lineTo(ex2, (ey2 + ep2) / 2);
          ctx.stroke();
        }
      } else if (d.type === 'rect90') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        const p3 = 'p3' in d && d.p3 ? d.p3 : d.p2;
        const x3 = timeToX(p3.time);
        const y3 = priceToY(p3.price);
        if (x1 === null || y1 === null || x2 === null || y2 === null || x3 === null || y3 === null) {
          ctx.restore();
          return;
        }
        const [c1, c2, c3, c4] = rect90Corners(x1, y1, x2, y2, x3, y3);
        ctx.fillStyle = hexToRgba(d.fillColor ?? d.color, fillAlpha);
        ctx.strokeStyle = d.borderColor ?? d.color;
        ctx.lineWidth = d.borderWidth ?? d.lineWidth ?? 1.5;
        ctx.setLineDash(getDashArray(d.borderStyle ?? d.lineStyle, 'solid'));
        ctx.beginPath();
        ctx.moveTo(c1.x, c1.y);
        ctx.lineTo(c2.x, c2.y);
        ctx.lineTo(c3.x, c3.y);
        ctx.lineTo(c4.x, c4.y);
        ctx.closePath();
        if (d.fillVisible !== false) ctx.fill();
        if (d.borderVisible !== false) ctx.stroke();
        if (d.label) {
          const cx = (c1.x + c2.x + c3.x + c4.x) / 4;
          const cy = (c1.y + c2.y + c3.y + c4.y) / 4;
          drawBoxText(d.label, cx - 60, cy - 20, 120, 40);
        }
      } else if (d.type === 'triangle') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        const x3 = timeToX(d.p3.time);
        const y3 = priceToY(d.p3.price);
        if (
          x1 === null || y1 === null ||
          x2 === null || y2 === null ||
          x3 === null || y3 === null
        ) {
          ctx.restore();
          return;
        }
        ctx.fillStyle = hexToRgba(d.fillColor ?? d.color, fillAlpha);
        ctx.strokeStyle = d.borderColor ?? d.color;
        ctx.lineWidth = d.borderWidth ?? d.lineWidth ?? 1.5;
        ctx.setLineDash(getDashArray(d.borderStyle ?? d.lineStyle, 'solid'));
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.closePath();
        if (d.fillVisible !== false) ctx.fill();
        if (d.borderVisible !== false) ctx.stroke();
        if (d.label) {
          const cx = (x1 + x2 + x3) / 3;
          const cy = (y1 + y2 + y3) / 3;
          drawBoxText(d.label, cx - 60, cy - 20, 120, 40);
        }
      } else if (
        d.type === 'pitchfork' ||
        d.type === 'andrews' ||
        d.type === 'cdpitchfork'
      ) {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        const x3 = timeToX(d.p3.time);
        const y3 = priceToY(d.p3.price);
        if (
          x1 === null || y1 === null ||
          x2 === null || y2 === null ||
          x3 === null || y3 === null
        ) {
          ctx.restore();
          return;
        }
        const ax = d.type === 'cdpitchfork' ? (x1 + x2) / 2 : x1;
        const ay = d.type === 'cdpitchfork' ? (y1 + y2) / 2 : y1;
        const mx = (x2 + x3) / 2;
        const my = (y2 + y3) / 2;
        const dx = mx - ax;
        const dy = my - ay;
        const scale = (Math.max(w, h) * 2.5) / (Math.hypot(dx, dy) || 1);

        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + dx * scale, ay + dy * scale);
        ctx.moveTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 + dx * scale, y2 + dy * scale);
        ctx.moveTo(x3, y3);
        ctx.lineTo(x3 + dx * scale, y3 + dy * scale);
        ctx.stroke();
      } else if (d.type === 'fib') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 === null || y1 === null || x2 === null || y2 === null) {
          ctx.restore();
          return;
        }
        const leftX = d.extendLeft ? plotLeft : Math.min(x1, x2);
        const rightX = d.extendRight ? plotRight : Math.max(x1, x2);
        const diff = d.p2.price - d.p1.price;
        const bandAlpha = Math.max(0.03, Math.min(0.65, (d.fillOpacity ?? 14) / 100));

        const fibColors = [
          '#787b86',
          '#f23645',
          '#f59e0b',
          '#22c55e',
          '#06b6d4',
          d.color,
          '#787b86',
        ];

        ctx.strokeStyle = hexToRgba(d.color, 0.55);
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));

        FIB_LEVELS.forEach((lvl, idx) => {
          const price = d.p2.price - diff * lvl;
          const ly = priceToY(price);
          if (ly === null) return;
          const col = d.color !== '#787b86' && d.color !== '#2962ff' ? d.color : fibColors[idx % fibColors.length];
          if (idx > 0 && d.fillVisible !== false) {
            const prevPrice = d.p2.price - diff * FIB_LEVELS[idx - 1];
            const prevY = priceToY(prevPrice);
            if (prevY !== null) {
              ctx.fillStyle = hexToRgba(d.fillColor ?? col, bandAlpha);
              ctx.fillRect(leftX, Math.min(ly, prevY), rightX - leftX, Math.abs(ly - prevY));
            }
          }
          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.moveTo(leftX, ly);
          ctx.lineTo(rightX, ly);
          ctx.stroke();
          if (d.showPriceLabels !== false) {
            const labelTxt = `${lvl.toFixed(3)} (${price.toFixed(prec)})`;
            ctx.fillStyle = d.textColor ?? col;
            const tw = ctx.measureText(labelTxt).width;
            const lx =
              d.alignH === 'right'
                ? Math.max(leftX + 4, rightX - tw - 4)
                : d.alignH === 'center'
                ? (leftX + rightX) / 2 - tw / 2
                : leftX + 4;
            ctx.fillText(labelTxt, lx, ly - 3);
          }
        });
      } else if (d.type === 'fibext') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        const x3 = timeToX(d.p3.time);
        const y3 = priceToY(d.p3.price);
        if (
          x1 === null || y1 === null ||
          x2 === null || y2 === null ||
          x3 === null || y3 === null
        ) {
          ctx.restore();
          return;
        }
        ctx.strokeStyle = hexToRgba(d.color, 0.55);
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.stroke();
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));

        const impulse = d.p2.price - d.p1.price;
        const leftX = d.extendLeft ? plotLeft : x3;
        const rightX = d.extendRight ? plotRight : Math.max(x3 + 120, Math.max(x1, x2, x3) + 40);
        const bandAlpha = Math.max(0.03, Math.min(0.65, (d.fillOpacity ?? 12) / 100));
        FIB_EXT_LEVELS.forEach((lvl, idx) => {
          const price = d.p3.price + impulse * lvl;
          const ly = priceToY(price);
          if (ly === null) return;
          if (idx > 0 && d.fillVisible !== false) {
            const prevY = priceToY(d.p3.price + impulse * FIB_EXT_LEVELS[idx - 1]);
            if (prevY !== null) {
              ctx.fillStyle = hexToRgba(d.fillColor ?? d.color, bandAlpha);
              ctx.fillRect(leftX, Math.min(ly, prevY), rightX - leftX, Math.abs(ly - prevY));
            }
          }
          ctx.strokeStyle = d.color;
          ctx.beginPath();
          ctx.moveTo(leftX, ly);
          ctx.lineTo(rightX, ly);
          ctx.stroke();
          if (d.showPriceLabels !== false) {
            ctx.fillStyle = d.textColor ?? d.color;
            ctx.fillText(`${lvl.toFixed(3)} (${price.toFixed(prec)})`, leftX + 4, ly - 3);
          }
        });
      } else if (
        d.type === 'fibtime' ||
        d.type === 'cycleline' ||
        d.type === 'cycleband'
      ) {
        const x1 = timeToX(d.p1.time);
        const x2 = timeToX(d.p2.time);
        if (x1 === null || x2 === null) {
          ctx.restore();
          return;
        }
        const unit = Math.max(8, Math.abs(x2 - x1));
        const mults =
          d.type === 'fibtime'
            ? [0, 1, 2, 3, 5, 8, 13, 21]
            : [0, 1, 2, 3, 4, 5, 6, 7, 8];
        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'dashed'));
        mults.forEach((m, i) => {
          const lx = x1 + unit * m;
          if (lx > plotRight) return;
          if (d.type === 'cycleband' && i % 2 === 0 && i + 1 < mults.length) {
            ctx.fillStyle = hexToRgba(d.fillColor ?? d.color, fillAlpha);
            ctx.fillRect(lx, 0, unit, h);
          }
          ctx.beginPath();
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, h);
          ctx.stroke();
          ctx.fillStyle = d.textColor ?? d.color;
          ctx.fillText(String(m), lx + 3, 24);
        });
      } else if (d.type === 'fibspeed') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 === null || y1 === null || x2 === null || y2 === null) {
          ctx.restore();
          return;
        }
        ctx.strokeStyle = hexToRgba(d.color, 0.38);
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
        ctx.strokeStyle = d.color;
        const speedRatios = [0.25, 0.382, 0.5, 0.618, 0.75, 1];
        const dx = x2 - x1;
        const dy = y2 - y1;
        speedRatios.forEach((r) => {
          // Vertical price-speed rays
          const tx1 = x2;
          const ty1 = y1 + dy * r;
          const len1 = Math.hypot(tx1 - x1, ty1 - y1) || 1;
          const s1 = (Math.max(w, h) * 1.5) / len1;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x1 + (tx1 - x1) * s1, y1 + (ty1 - y1) * s1);
          ctx.stroke();
          // Horizontal time-speed rays
          if (r < 1) {
            const tx2 = x1 + dx * r;
            const ty2 = y2;
            const len2 = Math.hypot(tx2 - x1, ty2 - y1) || 1;
            const s2 = (Math.max(w, h) * 1.5) / len2;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x1 + (tx2 - x1) * s2, y1 + (ty2 - y1) * s2);
            ctx.stroke();
          }
        });
      } else if (d.type === 'fibfan' || d.type === 'gannfan') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 === null || y1 === null || x2 === null || y2 === null) {
          ctx.restore();
          return;
        }
        const ratios =
          d.type === 'gannfan'
            ? [0.125, 0.25, 0.333, 0.5, 1, 2, 3, 4, 8]
            : [0.236, 0.382, 0.5, 0.618, 0.786, 1];
        const dx = x2 - x1 || 1;
        const dy = y2 - y1;
        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
        ratios.forEach((r) => {
          const rx = dx;
          const ry = dy * r;
          const sc = (Math.max(w, h) * 1.8) / (Math.hypot(rx, ry) || 1);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x1 + rx * sc, y1 + ry * sc);
          ctx.stroke();
        });
      } else if (d.type === 'fibarc') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 === null || y1 === null || x2 === null || y2 === null) {
          ctx.restore();
          return;
        }
        const radius = Math.max(12, Math.hypot(x2 - x1, y2 - y1));
        const ang = Math.atan2(y2 - y1, x2 - x1);
        ctx.strokeStyle = hexToRgba(d.color, 0.45);
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
        ctx.strokeStyle = d.color;
        [0.382, 0.5, 0.618, 0.786, 1].forEach((r) => {
          ctx.beginPath();
          ctx.arc(x1, y1, radius * r, ang - Math.PI * 0.55, ang + Math.PI * 0.55);
          ctx.stroke();
          if (d.showPriceLabels !== false) {
            ctx.fillStyle = d.textColor ?? d.color;
            ctx.fillText(String(r), x1 + Math.cos(ang) * radius * r + 3, y1 + Math.sin(ang) * radius * r - 3);
          }
        });
      } else if (d.type === 'fibspiral') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 === null || y1 === null || x2 === null || y2 === null) {
          ctx.restore();
          return;
        }
        const dist = Math.max(12, Math.hypot(x2 - x1, y2 - y1));
        const baseAng = Math.atan2(y2 - y1, x2 - x1);
        const maxTheta = Math.PI * 4.5;
        const a = dist / Math.pow(1.6180339887, (2 * maxTheta) / Math.PI);
        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
        ctx.beginPath();
        const steps = 140;
        for (let i = 0; i <= steps; i++) {
          const theta = (i / steps) * maxTheta;
          const r = a * Math.pow(1.6180339887, (2 * theta) / Math.PI);
          const px = x1 + Math.cos(baseAng + theta) * r;
          const py = y1 + Math.sin(baseAng + theta) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      } else if (
        d.type === 'rect' ||
        d.type === 'range' ||
        d.type === 'pricerange' ||
        d.type === 'daterange' ||
        d.type === 'gannbox' ||
        d.type === 'gannsquare'
      ) {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 === null || y1 === null || x2 === null || y2 === null) {
          ctx.restore();
          return;
        }
        const rx = Math.min(x1, x2);
        const ry = Math.min(y1, y2);
        const rw = Math.max(8, Math.abs(x2 - x1));
        const rh = Math.max(8, Math.abs(y2 - y1));

        const isRange =
          d.type === 'range' || d.type === 'pricerange' || d.type === 'daterange';
        if (d.fillVisible !== false) {
          ctx.fillStyle = hexToRgba(d.fillColor ?? d.color, fillAlpha);
          ctx.fillRect(rx, ry, rw, rh);
        }
        if (d.borderVisible !== false) {
          ctx.strokeStyle = d.borderColor ?? d.color;
          ctx.lineWidth = d.borderWidth ?? d.lineWidth ?? 1.5;
          ctx.setLineDash(getDashArray(d.borderStyle ?? d.lineStyle, 'solid'));
          ctx.strokeRect(rx, ry, rw, rh);
        }

        if (d.type === 'gannbox') {
          ctx.strokeStyle = hexToRgba(d.color, 0.65);
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          [0.25, 0.382, 0.5, 0.618, 0.75].forEach((frac) => {
            ctx.moveTo(rx + rw * frac, ry);
            ctx.lineTo(rx + rw * frac, ry + rh);
            ctx.moveTo(rx, ry + rh * frac);
            ctx.lineTo(rx + rw, ry + rh * frac);
          });
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx + rw, ry + rh);
          ctx.moveTo(rx + rw, ry);
          ctx.lineTo(rx, ry + rh);
          ctx.stroke();
        } else if (d.type === 'gannsquare') {
          ctx.strokeStyle = hexToRgba(d.color, 0.68);
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          for (let k = 1; k < 8; k++) {
            const frac = k / 8;
            ctx.moveTo(rx + rw * frac, ry);
            ctx.lineTo(rx + rw * frac, ry + rh);
            ctx.moveTo(rx, ry + rh * frac);
            ctx.lineTo(rx + rw, ry + rh * frac);
          }
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx + rw, ry + rh);
          ctx.moveTo(rx + rw, ry);
          ctx.lineTo(rx, ry + rh);
          ctx.stroke();
          // Inscribed ellipse & concentric inner ring unique to Gann Square
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.ellipse(rx + rw / 2, ry + rh / 2, rw / 2, rh / 2, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(rx + rw / 2, ry + rh / 2, rw * 0.25, rh * 0.25, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (d.label) {
          drawBoxText(d.label, rx, ry, rw, rh);
        }

        if (isRange && d.showStats !== false) {
          const diff = d.p2.price - d.p1.price;
          const pct = d.p1.price ? (diff / d.p1.price) * 100 : 0;
          const bars = countBarsBetween(d.p1.time, d.p2.time);
          const lbl =
            d.type === 'daterange'
              ? `${bars} bars`
              : d.type === 'pricerange'
              ? `${diff >= 0 ? '+' : ''}${diff.toFixed(prec)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)`
              : `${diff >= 0 ? '+' : ''}${diff.toFixed(prec)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) · ${bars} bars`;
          drawBadge(rx + rw / 2 - 50, ry + rh + 20, lbl, d.color);
        }
      } else if (d.type === 'anchored_vp') {
        const x1 = timeToX(d.p1.time);
        const x2 = timeToX(d.p2.time);
        if (x1 !== null && x2 !== null) {
          const left = Math.min(x1, x2);
          const width = Math.max(36, Math.abs(x2 - x1));
          const tMin = Math.min(d.p1.time, d.p2.time);
          const tMax = Math.max(d.p1.time, d.p2.time);
          const slice = candles.filter((c) => c.time >= tMin && c.time <= tMax);
          const vp = slice.length >= 2 ? computeVolumeProfile(slice, 24, 0.7) : null;
          if (vp && vp.maxVolume > 0) {
            const maxBarW = Math.min(width * 0.78, 130);
            const yVah = priceToY(vp.vahPrice);
            const yVal = priceToY(vp.valPrice);
            const yPoc = priceToY(vp.pocPrice);

            if (yVah !== null && yVal !== null && d.fillVisible !== false) {
              ctx.fillStyle = hexToRgba(d.fillColor ?? d.color, Math.max(0.05, fillAlpha * 0.5));
              ctx.fillRect(left, Math.min(yVah, yVal), width, Math.max(2, Math.abs(yVal - yVah)));
            }

            for (const bin of vp.bins) {
              const yHi = priceToY(bin.priceHigh);
              const yLo = priceToY(bin.priceLow);
              if (yHi === null || yLo === null) continue;
              const top = Math.min(yHi, yLo);
              const bh = Math.max(1.5, Math.abs(yLo - yHi) - 1);
              const barW = Math.max(2, (bin.totalVolume / vp.maxVolume) * maxBarW);
              const bullFrac = bin.totalVolume > 0 ? bin.upVolume / bin.totalVolume : 0.5;
              const bullW = barW * bullFrac;
              const alpha = bin.isPoc ? 0.65 : bin.inValueArea ? 0.42 : 0.2;
              ctx.fillStyle = hexToRgba(chartSettings.upColor, alpha);
              ctx.fillRect(left, top, bullW, bh);
              ctx.fillStyle = hexToRgba(chartSettings.downColor, alpha);
              ctx.fillRect(left + bullW, top, barW - bullW, bh);
            }

            if (yPoc !== null) {
              ctx.strokeStyle = '#f59e0b';
              ctx.lineWidth = 1.5;
              ctx.setLineDash([]);
              ctx.beginPath();
              ctx.moveTo(left, yPoc);
              ctx.lineTo(left + width, yPoc);
              ctx.stroke();
              if (d.showPriceLabels !== false) {
                drawBadge(left + width + 4, yPoc - 4, `POC ${vp.pocPrice.toFixed(prec)}`, '#f59e0b', '#0a0a0a');
              }
            }
          }
          ctx.strokeStyle = hexToRgba(d.color, 0.5);
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(x1, 16);
          ctx.lineTo(x1, h - 16);
          ctx.moveTo(x2, 16);
          ctx.lineTo(x2, h - 16);
          ctx.stroke();
        }
      } else if (d.type === 'gannswing') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
          ctx.strokeStyle = d.color;
          ctx.lineWidth = d.lineWidth ?? 2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo((x1 + x2) / 2, y1);
          ctx.lineTo((x1 + x2) / 2, y2);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      } else if (d.type === 'ellipse') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 === null || y1 === null || x2 === null || y2 === null) {
          ctx.restore();
          return;
        }
        const cx = (x1 + x2) / 2;
        const cy = (y1 + y2) / 2;
        const rx = Math.max(4, Math.abs(x2 - x1) / 2);
        const ry = Math.max(4, Math.abs(y2 - y1) / 2);
        ctx.fillStyle = hexToRgba(d.fillColor ?? d.color, fillAlpha);
        ctx.strokeStyle = d.borderColor ?? d.color;
        ctx.lineWidth = d.borderWidth ?? d.lineWidth ?? 1.5;
        ctx.setLineDash(getDashArray(d.borderStyle ?? d.lineStyle, 'solid'));
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        if (d.fillVisible !== false) ctx.fill();
        if (d.borderVisible !== false) ctx.stroke();
        if (d.label) {
          drawBoxText(d.label, cx - rx, cy - ry, rx * 2, ry * 2);
        }
      } else if ('points' in d) {
        if (d.points.length < 2) {
          ctx.restore();
          return;
        }
        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
        if (d.type === 'highlighter') {
          ctx.globalAlpha = 0.3 * ((d.opacity ?? 100) / 100);
          ctx.lineWidth = (d.lineWidth ?? 2) * 5;
        } else {
          ctx.lineWidth = d.lineWidth ?? (d.type === 'brush' ? 2 : 1.5);
        }
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        let started = false;
        const coords: { x: number; y: number }[] = [];
        for (const pt of d.points) {
          const px = timeToX(pt.time);
          const py = priceToY(pt.price);
          if (px === null || py === null) continue;
          coords.push({ x: px, y: py });
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.stroke();

        // Pattern wave vertex labels across all 4 H&S and 7 Elliott variants
        const patternLabelMap: Record<string, string[]> = {
          elliott_impulse: ['0', '1', '2', '3', '4', '5'],
          elliott_corr: ['0', 'A', 'B', 'C'],
          elliott_zigzag: ['0', 'A', 'B', 'C'],
          elliott_flat: ['0', 'A', 'B', 'C'],
          elliott_triangle: ['0', 'A', 'B', 'C', 'D', 'E'],
          elliott_wedge: ['0', '1', '2', '3', '4', '5'],
          elliott_combo: ['0', 'W', 'X', 'Y', 'X2', 'Z'],
          headshoulders: ['LS', 'N1', 'H', 'N2', 'RS'],
          headshoulders_inv: ['iLS', 'N1', 'iH', 'N2', 'iRS'],
          headshoulders_sloped: ['LS', 'N1', 'H', 'N2', 'RS'],
          headshoulders_complex: ['LS1', 'LS2', 'N1', 'H', 'N2', 'RS1', 'RS2'],
        };
        const pLabels = patternLabelMap[d.type];
        if (pLabels) {
          coords.forEach((c, idx) => {
            const lbl = pLabels[idx] ?? String(idx);
            drawBadge(c.x - 8, c.y - 4, lbl, d.color);
          });
        }
      } else if (d.type === 'text' || d.type === 'callout' || d.type === 'emoji') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        if (x1 === null || y1 === null) {
          ctx.restore();
          return;
        }
        if (d.type === 'emoji') {
          ctx.font = `${Math.max(18, d.fontSize ?? 22)}px sans-serif`;
          ctx.fillText(d.text, x1 - 10, y1 + 8);
          ctx.restore();
          return;
        }
        if (d.type === 'callout' && d.p2) {
          const x2 = timeToX(d.p2.time);
          const y2 = priceToY(d.p2.price);
          if (x2 !== null && y2 !== null) {
            const padX = 10;
            const tw = Math.max(44, ctx.measureText(d.text).width);
            const bw = tw + padX * 2;
            const bh = fSize + 14;
            const bx = x2 - bw / 2;
            const by = y2 - bh / 2;
            const bgAlpha = Math.max(0.1, Math.min(1, (d.labelBgOpacity ?? 92) / 100));
            ctx.fillStyle = hexToRgba(d.labelBgColor ?? '#181818', bgAlpha);
            ctx.strokeStyle = d.color;
            ctx.lineWidth = d.lineWidth ?? 1.5;
            ctx.setLineDash([]);
            // Speech bubble with pointer triangle toward (x1, y1)
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, bh, 6);
            ctx.fill();
            ctx.stroke();

            const anchorX = Math.max(bx + 10, Math.min(bx + bw - 10, x2));
            const anchorY = y1 >= y2 ? by + bh : by;
            ctx.beginPath();
            ctx.moveTo(anchorX - 6, anchorY);
            ctx.lineTo(x1, y1);
            ctx.lineTo(anchorX + 6, anchorY);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = d.textColor ?? '#ffffff';
            ctx.fillText(d.text, bx + padX, by + bh / 2 + fSize * 0.35);
            ctx.restore();
            return;
          }
        }
        drawBadge(x1, y1, d.text, '#181818');
      } else if (d.type === 'long' || d.type === 'short') {
        const isLong = d.type === 'long';
        const x1 = timeToX(d.entry.time);
        const x2 = timeToX(d.endTime);
        const yEntry = priceToY(d.entry.price);
        const yTp = priceToY(d.tpPrice);
        const ySl = priceToY(d.slPrice);
        if (x1 === null || x2 === null || yEntry === null || yTp === null || ySl === null) {
          ctx.restore();
          return;
        }

        const rx = Math.min(x1, x2);
        const rw = Math.max(4, Math.abs(x2 - x1));
        const posAlpha = Math.max(0.08, Math.min(0.65, (d.fillOpacity ?? 20) / 100));
        const bullClr = chartSettings.upColor || '#089981';
        const bearClr = chartSettings.downColor || '#f23645';

        // Profit zone
        const tpTop = Math.min(yEntry, yTp);
        const tpH = Math.abs(yTp - yEntry);
        ctx.fillStyle = hexToRgba(bullClr, posAlpha);
        ctx.fillRect(rx, tpTop, rw, tpH);

        // Stop zone
        const slTop = Math.min(yEntry, ySl);
        const slH = Math.abs(ySl - yEntry);
        ctx.fillStyle = hexToRgba(bearClr, posAlpha);
        ctx.fillRect(rx, slTop, rw, slH);

        // Subtle TP / SL horizontal boundary lines (solid TradingView style)
        if (d.borderVisible !== false) {
          ctx.lineWidth = Math.max(1, (d.borderWidth ?? 1));
          ctx.setLineDash([]);
          ctx.strokeStyle = hexToRgba(bullClr, isSelected ? 0.92 : 0.65);
          ctx.beginPath();
          ctx.moveTo(rx, yTp);
          ctx.lineTo(rx + rw, yTp);
          ctx.stroke();

          ctx.strokeStyle = hexToRgba(bearClr, isSelected ? 0.92 : 0.65);
          ctx.beginPath();
          ctx.moveTo(rx, ySl);
          ctx.lineTo(rx + rw, ySl);
          ctx.stroke();

          if (isSelected) {
            ctx.strokeStyle = hexToRgba(bullClr, 0.35);
            ctx.strokeRect(rx, tpTop, rw, tpH);
            ctx.strokeStyle = hexToRgba(bearClr, 0.35);
            ctx.strokeRect(rx, slTop, rw, slH);
          }
        }

        // Entry level line
        ctx.strokeStyle = '#787b86';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(rx, yEntry);
        ctx.lineTo(rx + rw, yEntry);
        ctx.stroke();

        // Simulate bar-by-bar trade outcome from entry.time to endTime
        let outcome: 'open' | 'target' | 'stopped' = 'open';
        let hitTime = d.endTime;
        let hitPrice = d.entry.price;
        let hasActiveBars = false;

        if (candles.length > 0) {
          const lastCandleTime = candles[candles.length - 1].time;
          for (const c of candles) {
            if (c.time < d.entry.time || c.time > d.endTime) continue;
            hasActiveBars = true;
            if (c.time > d.entry.time) {
              if (isLong) {
                if (c.low <= d.slPrice) {
                  outcome = 'stopped';
                  hitTime = c.time;
                  hitPrice = d.slPrice;
                  break;
                }
                if (c.high >= d.tpPrice) {
                  outcome = 'target';
                  hitTime = c.time;
                  hitPrice = d.tpPrice;
                  break;
                }
              } else {
                if (c.high >= d.slPrice) {
                  outcome = 'stopped';
                  hitTime = c.time;
                  hitPrice = d.slPrice;
                  break;
                }
                if (c.low <= d.tpPrice) {
                  outcome = 'target';
                  hitTime = c.time;
                  hitPrice = d.tpPrice;
                  break;
                }
              }
            }
            hitTime = c.time;
            hitPrice = c.close;
          }
          if (hasActiveBars) {
            const xHitRaw = timeToX(Math.min(hitTime, lastCandleTime));
            const yHit = priceToY(hitPrice);
            if (xHitRaw !== null && yHit !== null && xHitRaw > rx + 2) {
              const xHit = Math.min(rx + rw, xHitRaw);
              ctx.save();
              ctx.strokeStyle =
                outcome === 'stopped'
                  ? bearClr
                  : outcome === 'target'
                  ? bullClr
                  : (isLong ? hitPrice >= d.entry.price : hitPrice <= d.entry.price)
                  ? bullClr
                  : bearClr;
              ctx.lineWidth = 1.3;
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.moveTo(rx, yEntry);
              ctx.lineTo(xHit, yHit);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = ctx.strokeStyle;
              ctx.beginPath();
              ctx.arc(xHit, yHit, 3, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
        }

        if (d.showStats !== false) {
          const reward = Math.abs(d.tpPrice - d.entry.price);
          const risk = Math.abs(d.entry.price - d.slPrice) || 0.0001;
          const rr = reward / risk;
          const tpPct = d.entry.price ? (reward / d.entry.price) * 100 : 0;
          const slPct = d.entry.price ? (risk / d.entry.price) * 100 : 0;
          const acct = d.accountSize ?? paperBalance ?? chartSettings.paperStartingBalance ?? 10000;
          const rPct = d.riskPct ?? chartSettings.defaultRiskPct ?? 1;
          const riskUsd = acct * (rPct / 100);
          const qty = d.qty && d.qty > 0 ? d.qty : risk > 0 ? riskUsd / risk : 1;
          const targetUsd = reward * qty;
          const stopUsd = risk * qty;
          const openDiff = hasActiveBars
            ? isLong
              ? hitPrice - d.entry.price
              : d.entry.price - hitPrice
            : 0;
          const openUsd = openDiff * qty;
          const qtyText = qty >= 100 ? qty.toFixed(0) : qty >= 1 ? qty.toFixed(2) : qty.toFixed(4);
          const amtEnd = acct + (outcome === 'target' ? targetUsd : outcome === 'stopped' ? -stopUsd : openUsd);

          // Center Entry / R:R Banner
          const centerText = d.compactMode
            ? `R:R ${rr.toFixed(2)} · Qty ${qtyText}`
            : outcome === 'target'
            ? `Target Hit: +$${targetUsd.toFixed(2)} · Qty: ${qtyText} · Risk/Reward Ratio: ${rr.toFixed(2)}`
            : outcome === 'stopped'
            ? `Stopped: -$${stopUsd.toFixed(2)} · Qty: ${qtyText} · Risk/Reward Ratio: ${rr.toFixed(2)}`
            : `Open P&L: ${openUsd >= 0 ? '' : '-'}$${Math.abs(openUsd).toFixed(2)}, Qty: ${qtyText}, Risk/Reward Ratio: ${rr.toFixed(2)}`;

          ctx.font = `600 10.5px ${TV_CANVAS_FONT}`;
          const cTw = ctx.measureText(centerText).width;
          const cPw = cTw + 14;
          const cPh = 20;
          const cPx = rx + rw / 2 - cPw / 2;
          const cPy = yEntry - cPh / 2;
          const centerBg =
            outcome === 'target'
              ? bullClr
              : outcome === 'stopped'
              ? bearClr
              : '#2962ff';

          ctx.fillStyle = centerBg;
          ctx.beginPath();
          ctx.roundRect(cPx, cPy, cPw, cPh, 3);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillText(centerText, cPx + 7, cPy + 13.5);

          // TradingView Target & Stop aligned edge banners (when selected or alwaysShowStats)
          if ((isSelected || d.alwaysShowStats) && d.showPriceLabels !== false) {
            const tpBanner = d.compactMode
              ? `TP +${tpPct.toFixed(2)}% (+$${targetUsd.toFixed(2)})`
              : `Target: ${reward.toFixed(prec)} (${tpPct.toFixed(2)}%), Amount: $${(acct + targetUsd).toFixed(2)}`;
            const slBanner = d.compactMode
              ? `SL -${slPct.toFixed(2)}% (-$${stopUsd.toFixed(2)})`
              : `Stop: ${risk.toFixed(prec)} (-${slPct.toFixed(2)}%), Amount: $${Math.max(0, acct - stopUsd).toFixed(2)}`;

            const drawBannerPill = (text: string, bg: string, yTop: number) => {
              const bw = ctx.measureText(text).width + 14;
              const bh = 19;
              const bx = rx + rw / 2 - bw / 2;
              const by = yTop;
              ctx.fillStyle = bg;
              ctx.beginPath();
              ctx.roundRect(bx, by, bw, bh, 3);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.fillText(text, bx + 7, by + 13);
            };

            const tpY = isLong ? yTp - 22 : yTp + 3;
            const slY = isLong ? ySl + 3 : ySl - 22;
            drawBannerPill(tpBanner, bullClr, tpY);
            drawBannerPill(slBanner, bearClr, slY);
          } else if (d.alwaysShowStats === false && !isSelected) {
            void amtEnd;
          }
        }
      }

      if (isSelected) {
        const handles = getDrawingHandles(d, plotLeft, plotRight, h);
        ctx.setLineDash([]);
        for (const hd of handles) {
          ctx.fillStyle = d.locked ? '#f59e0b' : '#ffffff';
          ctx.strokeStyle = '#2962ff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(hd.x, hd.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.restore();
    },
    [
      candles,
      timeToX,
      priceToY,
      countBarsBetween,
      chartSettings.upColor,
      chartSettings.downColor,
      chartSettings.noOverlappingLabels,
      chartSettings.paperStartingBalance,
      chartSettings.defaultRiskPct,
      paperBalance,
      getDrawingHandles,
    ]
  );

  // Redraw canvas loop
  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const scaleWidth = chart ? chart.priceScale(chartSettings.scalePosition).width() : 64;
    const plotLeft = chartSettings.scalePosition === 'left' ? Math.max(0, scaleWidth) : 0;
    const plotRight =
      chartSettings.scalePosition === 'right'
        ? Math.max(plotLeft + 40, w - Math.max(0, scaleWidth))
        : w;

    ctx.save();
    ctx.beginPath();
    ctx.rect(plotLeft, 0, Math.max(1, plotRight - plotLeft), h);
    ctx.clip();

    const placedLabels: LabelBox[] = [
      { x: plotLeft, y: 0, w: Math.min(290, (plotRight - plotLeft) * 0.65), h: 62 },
    ];

    drawSessionBreaks(ctx, plotLeft, plotRight, h);
    drawKeyLevelsAndStructure(ctx, plotLeft, plotRight, h, placedLabels);
    drawVolumeProfiles(ctx, plotLeft, plotRight, h);
    drawAsianSessions(ctx, plotLeft, plotRight, h, placedLabels);
    drawAlertsPositionsEvents(ctx, plotLeft, plotRight, h);

    if (!drawingsHidden) {
      for (const d of visibleDrawings) {
        drawSingle(
          ctx,
          d,
          plotLeft,
          plotRight,
          h,
          placedLabels,
          d.id === selectedDrawingId
        );
      }
    }

    // Live preview draft
    if (draftPoints.length > 0 && cursorPoint) {
      const p1 = draftPoints[0];
      const p2 = draftPoints[1] ?? cursorPoint;
      if (isTwoPointTool(drawingTool)) {
        drawSingle(
          ctx,
          { id: 'draft', type: drawingTool as any, p1, p2: cursorPoint, color: '#2962ff' },
          plotLeft,
          plotRight,
          h,
          placedLabels,
          false
        );
      } else if (isThreePointTool(drawingTool)) {
        if (draftPoints.length === 1) {
          drawSingle(
            ctx,
            { id: 'draft', type: 'trendline', p1, p2: cursorPoint, color: '#2962ff' },
            plotLeft,
            plotRight,
            h,
            placedLabels,
            false
          );
        } else {
          drawSingle(
            ctx,
            {
              id: 'draft',
              type: drawingTool as any,
              p1,
              p2,
              p3: cursorPoint,
              color: '#2962ff',
            },
            plotLeft,
            plotRight,
            h,
            placedLabels,
            false
          );
        }
      } else if (drawingTool === 'long' || drawingTool === 'short') {
        const isLong = drawingTool === 'long';
        const diff = Math.abs(cursorPoint.price - p1.price) || p1.price * 0.005;
        const tpPrice = isLong ? p1.price + diff : p1.price - diff;
        const slPrice = isLong ? p1.price - diff * 0.5 : p1.price + diff * 0.5;
        drawSingle(
          ctx,
          {
            id: 'draft',
            type: drawingTool,
            entry: p1,
            endTime:
              cursorPoint.time === p1.time
                ? p1.time + timeframeSeconds * 12
                : cursorPoint.time,
            tpPrice,
            slPrice,
            color: '#2962ff',
          },
          plotLeft,
          plotRight,
          h,
          placedLabels,
          false
        );
      } else if (isPolyTool(drawingTool)) {
        drawSingle(
          ctx,
          {
            id: 'draft',
            type: drawingTool as any,
            points: [...draftPoints, cursorPoint],
            color: drawingTool === 'path' ? '#3b82f6' : '#f59e0b',
          },
          plotLeft,
          plotRight,
          h,
          placedLabels,
          false
        );
      } else if (drawingTool === 'callout') {
        drawSingle(
          ctx,
          { id: 'draft', type: 'trendline', p1, p2: cursorPoint, color: '#eab308' },
          plotLeft,
          plotRight,
          h,
          placedLabels,
          false
        );
      }
    }

    if (brushPoints.length > 1) {
      drawSingle(
        ctx,
        {
          id: 'draft-brush',
          type: drawingTool === 'highlighter' ? 'highlighter' : 'brush',
          points: brushPoints,
          color: drawingTool === 'highlighter' ? '#eab308' : '#f59e0b',
        },
        plotLeft,
        plotRight,
        h,
        placedLabels,
        false
      );
    }

    if (measureBox) {
      drawSingle(
        ctx,
        {
          id: 'measure-box',
          type: 'range',
          p1: measureBox.p1,
          p2: measureBox.p2,
          color: '#2962ff',
        },
        plotLeft,
        plotRight,
        h,
        placedLabels,
        false
      );
    }

    ctx.restore();

    // TradingView-exact Blue Axis Selection Highlight Ranges & Dot Cursor
    if (selectedDrawing && !drawingsHidden) {
      const selPts: ChartPoint[] = [];
      if ('points' in selectedDrawing) selPts.push(...selectedDrawing.points);
      else if (selectedDrawing.type === 'long' || selectedDrawing.type === 'short') {
        selPts.push(
          selectedDrawing.entry,
          { time: selectedDrawing.endTime, price: selectedDrawing.tpPrice },
          { time: selectedDrawing.endTime, price: selectedDrawing.slPrice }
        );
      } else {
        if ('p1' in selectedDrawing) selPts.push(selectedDrawing.p1);
        if ('p2' in selectedDrawing && selectedDrawing.p2) selPts.push(selectedDrawing.p2);
        if ('p3' in selectedDrawing && selectedDrawing.p3) selPts.push(selectedDrawing.p3);
      }
      const xs: number[] = [];
      const ys: number[] = [];
      const ts: number[] = [];
      const ps: number[] = [];
      for (const pt of selPts) {
        const px = timeToX(pt.time);
        const py = priceToY(pt.price);
        if (px !== null) xs.push(px);
        if (py !== null) ys.push(py);
        ts.push(pt.time);
        ps.push(pt.price);
      }
      if (xs.length > 0 && ys.length > 0) {
        const rawMinX = Math.min(...xs);
        const rawMaxX = Math.max(...xs);
        const rawMinY = Math.min(...ys);
        const rawMaxY = Math.max(...ys);
        const minX = Math.max(plotLeft, rawMinX);
        const maxX = Math.min(plotRight, rawMaxX);
        const minY = Math.max(0, rawMinY);
        const maxY = Math.min(h - 26, rawMaxY);
        const minT = Math.min(...ts);
        const maxT = Math.max(...ts);
        const minP = Math.min(...ps);
        const maxP = Math.max(...ps);
        const prec = candles.length > 0 ? precisionFor(candles[candles.length - 1].close) : 2;
        const axisW = chartSettings.scalePosition === 'right' ? Math.max(52, w - plotRight) : Math.max(52, plotLeft);
        const axisX = chartSettings.scalePosition === 'right' ? plotRight : 0;

        ctx.font = `600 10px ${TV_CANVAS_FONT}`;

        // Blue translucent range bar & pills on Price Scale (only when vertically in view)
        if (rawMaxY >= 0 && rawMinY <= h - 26) {
          if (maxY - minY >= 2) {
            ctx.fillStyle = 'rgba(41, 98, 255, 0.22)';
            ctx.fillRect(axisX, minY, axisW, maxY - minY);
          }
          for (const [pyVal, priceVal] of [
            [rawMinY, maxP],
            [rawMaxY, minP],
          ] as const) {
            if (rawMaxY - rawMinY < 14 && pyVal === rawMaxY) continue;
            if (pyVal < -4 || pyVal > h - 22) continue;
            const clampedPy = Math.max(8, Math.min(h - 34, pyVal));
            const pTxt = priceVal.toFixed(prec);
            ctx.fillStyle = '#2962ff';
            ctx.beginPath();
            ctx.roundRect(axisX + 2, clampedPy - 8, axisW - 4, 16, 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.fillText(pTxt, axisX + 6, clampedPy + 3.5);
          }
        }

        // Blue translucent range bar & pills on Bottom Time Scale (only when horizontally in view)
        const timeY = h - 24;
        if (rawMaxX >= plotLeft && rawMinX <= plotRight) {
          if (maxX - minX >= 2) {
            ctx.fillStyle = 'rgba(41, 98, 255, 0.22)';
            ctx.fillRect(minX, timeY, maxX - minX, 24);
          }
          const fmtDt = (sec: number) => {
            const dt = new Date(sec * 1000);
            return dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: '2-digit' });
          };
          for (const [txVal, tSec] of [
            [rawMinX, minT],
            [rawMaxX, maxT],
          ] as const) {
            if (rawMaxX - rawMinX < 68 && txVal === rawMaxX) continue;
            if (txVal < plotLeft - 4 || txVal > plotRight + 4) continue;
            const lbl = fmtDt(tSec);
            const tw = ctx.measureText(lbl).width + 10;
            const bx = Math.max(plotLeft + 2, Math.min(plotRight - tw - 2, txVal - tw / 2));
            ctx.fillStyle = '#2962ff';
            ctx.beginPath();
            ctx.roundRect(bx, timeY + 3, tw, 18, 3);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.fillText(lbl, bx + 5, timeY + 15);
          }
        }
      }
    }

    if (drawingTool === 'dot' && dotCursorPos) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#2962ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dotCursorPos.x, dotCursorPos.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }, [
    chart,
    chartSettings.scalePosition,
    drawSessionBreaks,
    drawKeyLevelsAndStructure,
    drawVolumeProfiles,
    drawAsianSessions,
    drawAlertsPositionsEvents,
    visibleDrawings,
    selectedDrawing,
    drawingsHidden,
    selectedDrawingId,
    draftPoints,
    cursorPoint,
    drawingTool,
    dotCursorPos,
    brushPoints,
    measureBox,
    timeframeSeconds,
    candles,
    timeToX,
    priceToY,
    drawSingle,
  ]);

  const redrawRef = useRef<() => void>(() => {});
  redrawRef.current = redraw;

  useEffect(() => {
    redraw();
  }, [redraw, candles]);

  // Attach a lightweight primitive to the main series so our overlay redraws
  // synchronously inside lightweight-charts' paint pass AFTER both timeScale
  // and priceScale (horizontal + vertical pan/zoom/autoScale) are finalized.
  useEffect(() => {
    if (!series) return;
    const renderer: ISeriesPrimitivePaneRenderer = {
      draw: () => {
        redrawRef.current();
      },
    };
    const paneView: ISeriesPrimitivePaneView = {
      zOrder: () => 'top',
      renderer: () => renderer,
    };
    const primitive: ISeriesPrimitive<Time> = {
      paneViews: () => [paneView],
    };
    series.attachPrimitive(primitive);
    return () => {
      try {
        series.detachPrimitive(primitive);
      } catch {
        // ignore if chart already disposed
      }
    };
  }, [series]);

  useEffect(() => {
    if (!chart) return;
    const onRange = () => redraw();
    chart.timeScale().subscribeVisibleLogicalRangeChange(onRange);
    const el = canvasRef.current;
    const ro = el ? new ResizeObserver(() => redraw()) : null;
    if (el && ro) ro.observe(el);
    return () => {
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      ro?.disconnect();
    };
  }, [chart, redraw]);

  // Keep latest state & callbacks in a ref so active drag listeners never tear down mid-drag
  const latestDragCtxRef = useRef({
    selectedDrawing,
    visibleDrawings,
    drawingsLocked,
    isDrawingLocked,
    scalePosition: chartSettings.scalePosition,
    magnetMode: chartSettings.magnetMode,
    showPlusButton: chartSettings.showPlusButton,
    positions,
    positionsHidden,
    symbolWorkingOrders,
    showBrackets: chartSettings.showBrackets && chartSettings.showPositionsOnChart,
    showOrdersOnChart: chartSettings.showOrdersOnChart,
    getDrawingHandles,
    hitTestDrawing,
    xyToPoint,
    constrainWithShift,
    onAddDrawing,
    onUpdateDrawing,
    updatePosition,
    updatePendingOrder,
    timeToLogical,
    logicalToTime,
    priceToY,
    timeToX,
    countBarsBetween,
    measureBox,
    candles,
    onOpenSymbolSettings,
  });
  latestDragCtxRef.current = {
    selectedDrawing,
    visibleDrawings,
    drawingsLocked,
    isDrawingLocked,
    scalePosition: chartSettings.scalePosition,
    magnetMode: chartSettings.magnetMode,
    showPlusButton: chartSettings.showPlusButton,
    positions,
    positionsHidden,
    symbolWorkingOrders,
    showBrackets: chartSettings.showBrackets && chartSettings.showPositionsOnChart,
    showOrdersOnChart: chartSettings.showOrdersOnChart,
    getDrawingHandles,
    hitTestDrawing,
    xyToPoint,
    constrainWithShift,
    onAddDrawing,
    onUpdateDrawing,
    updatePosition,
    updatePendingOrder,
    timeToLogical,
    logicalToTime,
    priceToY,
    timeToX,
    countBarsBetween,
    measureBox,
    candles,
    onOpenSymbolSettings,
  };

  // Capture-phase selection, flexible drag-move/resize (unless locked), Ctrl+Drag clone, Shift straight/axis lock, draggable TP/SL/Orders, and Price Scale Hover +
  useEffect(() => {
    const selectMode = isSelectionTool(drawingTool);
    const hostEl = canvasRef.current?.parentElement?.parentElement as HTMLElement | null;
    if (!selectMode || !hostEl || drawingsHidden) {
      dragRef.current = null;
      tradeDragRef.current = null;
      quickMeasureRef.current = null;
      lastDragPointerRef.current = null;
      setHudInfo(null);
      if (hostEl) hostEl.style.cursor = '';
      return;
    }

    const getPlotBounds = () => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const { scalePosition } = latestDragCtxRef.current;
      const scaleWidth = chart ? chart.priceScale(scalePosition).width() : 64;
      const plotLeft = scalePosition === 'left' ? Math.max(0, scaleWidth) : 0;
      const plotRight =
        scalePosition === 'right'
          ? Math.max(plotLeft + 40, rect.width - Math.max(0, scaleWidth))
          : rect.width;
      return { rect, plotLeft, plotRight, h: rect.height, scaleWidth };
    };

    const resolveTradeHandleAt = (y: number, x: number, bounds: { plotLeft: number; plotRight: number }) => {
      const {
        positions: posList,
        positionsHidden: posHidden,
        symbolWorkingOrders: ordList,
        showBrackets,
        showOrdersOnChart,
        priceToY: toY,
      } = latestDragCtxRef.current;
      if (x < bounds.plotLeft || x > bounds.plotRight) return null;

      if (showBrackets && !posHidden) {
        for (const p of posList) {
          if (p.symbolId !== symbolId) continue;
          if (p.tpPrice !== undefined) {
            const yTp = toY(p.tpPrice);
            if (yTp !== null && Math.abs(y - yTp) <= 8) {
              return { kind: 'pos_tp' as const, id: p.id };
            }
          }
          if (p.slPrice !== undefined) {
            const ySl = toY(p.slPrice);
            if (ySl !== null && Math.abs(y - ySl) <= 8) {
              return { kind: 'pos_sl' as const, id: p.id };
            }
          }
        }
      }
      if (showOrdersOnChart) {
        for (const ord of ordList) {
          const px = ord.limitPrice ?? ord.stopPrice;
          if (px === undefined) continue;
          const yo = toY(px);
          if (yo !== null && Math.abs(y - yo) <= 8) {
            return { kind: 'order_entry' as const, id: ord.id };
          }
        }
      }
      return null;
    };

    const resolveTargetAt = (x: number, y: number, bounds: { plotLeft: number; plotRight: number; h: number }) => {
      const {
        selectedDrawing: sel,
        visibleDrawings: vis,
        isDrawingLocked: lockedFn,
        getDrawingHandles: getHandles,
        hitTestDrawing: hitTest,
      } = latestDragCtxRef.current;
      if (sel && !lockedFn(sel)) {
        const handles = getHandles(sel, bounds.plotLeft, bounds.plotRight, bounds.h);
        for (const hd of handles) {
          if (Math.hypot(x - hd.x, y - hd.y) <= 13) {
            return { kind: 'handle' as const, drawing: sel, handleKey: hd.key };
          }
        }
      }
      const hitId = hitTest(x, y);
      if (!hitId) return null;
      const hitObj = vis.find((d) => d.id === hitId);
      if (!hitObj) return null;
      return { kind: 'body' as const, drawing: hitObj };
    };

    const computeAngleHud = (x: number, y: number, d: ChartDrawing) => {
      if (d.type === 'long' || d.type === 'short') {
        const { candles: curCandles } = latestDragCtxRef.current;
        const prec = curCandles.length > 0 ? precisionFor(curCandles[curCandles.length - 1].close) : 2;
        const reward = Math.abs(d.tpPrice - d.entry.price);
        const risk = Math.abs(d.entry.price - d.slPrice) || 0.0001;
        const rr = reward / risk;
        const tpPct = d.entry.price ? (reward / d.entry.price) * 100 : 0;
        const slPct = d.entry.price ? (risk / d.entry.price) * 100 : 0;
        setHudInfo({
          x: x + 14,
          y: Math.max(12, y - 28),
          text: `${d.type === 'long' ? 'Long' : 'Short'} · Target: +${reward.toFixed(prec)} (+${tpPct.toFixed(2)}%) · Stop: -${risk.toFixed(prec)} (-${slPct.toFixed(2)}%) · R:R ${rr.toFixed(2)}`,
        });
        return;
      }
      if (
        d.type === 'trendline' ||
        d.type === 'ray' ||
        d.type === 'extended' ||
        d.type === 'infoline' ||
        d.type === 'trendangle' ||
        d.type === 'fib'
      ) {
        const { timeToX: toX, priceToY: toY, countBarsBetween: countBars, candles: curCandles } = latestDragCtxRef.current;
        const x1 = toX(d.p1.time);
        const y1 = toY(d.p1.price);
        const x2 = toX(d.p2.time);
        const y2 = toY(d.p2.price);
        if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
          const ang = Math.round((-Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI);
          const diff = d.p2.price - d.p1.price;
          const pct = d.p1.price ? (diff / d.p1.price) * 100 : 0;
          const bars = countBars(d.p1.time, d.p2.time);
          const prec = curCandles.length > 0 ? precisionFor(curCandles[curCandles.length - 1].close) : 2;
          setHudInfo({
            x: x + 14,
            y: Math.max(12, y - 28),
            text: `${ang}° · ${diff >= 0 ? '+' : ''}${diff.toFixed(prec)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) · ${bars} bars`,
          });
          return;
        }
      }
      setHudInfo(null);
    };

    const applyDragUpdate = (x: number, y: number, shiftKey: boolean, ctrlKey: boolean) => {
      const drag = dragRef.current;
      if (!drag) return;
      const {
        xyToPoint: toPoint,
        constrainWithShift: constrainShift,
        onUpdateDrawing: updateFn,
        timeToLogical: toLogical,
        logicalToTime: toTime,
        priceToY: toY,
        isDrawingLocked: lockedFn,
        magnetMode,
      } = latestDragCtxRef.current;

      if (lockedFn(drag.orig)) {
        dragRef.current = null;
        lastDragPointerRef.current = null;
        setModifierBadge(null);
        setHudInfo(null);
        hostEl.style.cursor = '';
        return;
      }

      if (drag.mode === 'handle' && drag.handleKey) {
        const anchorPt = shiftKey ? getAnchorPointForHandle(drag.orig, drag.handleKey) : null;
        if (shiftKey && anchorPt) {
          const mode: 'line' | 'square' = isSquareConstraintType(drag.orig.type) ? 'square' : 'line';
          const constrained = constrainShift(x, y, anchorPt, mode, ctrlKey);
          if (constrained) {
            setModifierBadge(constrained.label);
            const updated = updateDrawingHandle(drag.orig, drag.handleKey, constrained.pt, timeframeSeconds);
            updateFn(updated);
            computeAngleHud(x, y, updated);
            return;
          }
        }
        const pt = toPoint(x, y, true, ctrlKey);
        if (!pt) return;
        if (ctrlKey) {
          setModifierBadge(magnetMode === 'off' ? 'Magnet Snap' : 'Freehand');
        } else {
          setModifierBadge(null);
        }
        const updated = updateDrawingHandle(drag.orig, drag.handleKey, pt, timeframeSeconds);
        updateFn(updated);
        computeAngleHud(x, y, updated);
      } else {
        const pt = toPoint(x, y, false, false);
        const curLogical = chart ? chart.timeScale().coordinateToLogical(x) : null;
        if (!pt || curLogical === null) return;

        let dLogical = Number(curLogical) - drag.startLogical;
        let dy = y - drag.startY;
        const dpFallback = pt.price - drag.startPoint.price;

        if (shiftKey) {
          if (Math.abs(x - drag.startX) >= Math.abs(dy)) {
            dy = 0;
            setModifierBadge('Horizontal Lock');
          } else {
            dLogical = 0;
            setModifierBadge('Vertical Lock');
          }
        } else {
          setModifierBadge(null);
        }

        const moveTimeOnly = (time: number): number => {
          if (dLogical === 0) return time;
          const origLog = toLogical(time);
          if (origLog === null) return time + (pt.time - drag.startPoint.time);
          return toTime(origLog + dLogical) ?? time;
        };

        const movePriceOnly = (price: number): number => {
          if (dy === 0) return price;
          if (!series) return price + dpFallback;
          const origY = toY(price);
          if (origY === null) return price + dpFallback;
          const moved = series.coordinateToPrice(origY + dy);
          if (moved === null || !Number.isFinite(Number(moved))) {
            return price + dpFallback;
          }
          return Number(moved);
        };

        const movePt = (p: ChartPoint): ChartPoint => ({
          time: moveTimeOnly(p.time),
          price: movePriceOnly(p.price),
        });

        updateFn(shiftDrawingWithMapper(drag.orig, movePt, movePriceOnly, moveTimeOnly));
      }
    };

    const onCapturePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || isModalOpenRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('.gebeya-drawing-ui, [role="dialog"], [role="listbox"]')) return;
      setContextMenu(null);

      const bounds = getPlotBounds();
      if (!bounds) return;
      const x = e.clientX - bounds.rect.left;
      const y = e.clientY - bounds.rect.top;
      if (x < bounds.plotLeft || x > bounds.plotRight || y < 0 || y > bounds.h) return;

      const { isDrawingLocked: lockedFn, xyToPoint: toPoint, onAddDrawing: addFn, measureBox: curMeasure } =
        latestDragCtxRef.current;

      // Second click when quick-measuring via Shift+Click completes the ruler box
      if (quickMeasureRef.current) {
        const pt = toPoint(x, y, true, e.ctrlKey || e.metaKey);
        if (pt) {
          setMeasureBox({ p1: quickMeasureRef.current.p1, p2: pt });
        }
        quickMeasureRef.current = null;
        setModifierBadge(null);
        e.stopPropagation();
        e.preventDefault();
        return;
      }

      // 1. Check draggable TP / SL / Working Order lines first
      const tradeHit = resolveTradeHandleAt(y, x, bounds);
      if (tradeHit) {
        e.stopPropagation();
        e.preventDefault();
        tradeDragRef.current = tradeHit;
        hostEl.style.cursor = 'ns-resize';
        return;
      }

      const hit = resolveTargetAt(x, y, bounds);
      if (!hit) {
        // TradingView-style Quick Measure: Shift + Click / Shift + Drag in crosshair mode
        if (e.shiftKey) {
          const pt = toPoint(x, y, true, e.ctrlKey || e.metaKey);
          if (pt) {
            e.stopPropagation();
            e.preventDefault();
            setSelectedDrawingId(null);
            quickMeasureRef.current = { p1: pt, startX: x, startY: y, isDragging: false };
            setMeasureBox({ p1: pt, p2: pt });
            setModifierBadge('Quick Measure');
          }
          return;
        }
        if (curMeasure) setMeasureBox(null);
        setSelectedDrawingId(null);
        return;
      }

      setSelectedDrawingId(hit.drawing.id);
      if (lockedFn(hit.drawing)) return;

      const logicalRaw = chart ? chart.timeScale().coordinateToLogical(x) : null;
      const ctrlHeld = e.ctrlKey || e.metaKey;

      if (hit.kind === 'handle') {
        const pt = toPoint(x, y, true, ctrlHeld);
        if (!pt) return;
        e.stopPropagation();
        e.preventDefault();
        dragRef.current = {
          mode: 'handle',
          drawingId: hit.drawing.id,
          handleKey: hit.handleKey,
          startPoint: pt,
          startLogical: logicalRaw !== null ? Number(logicalRaw) : 0,
          startX: x,
          startY: y,
          orig: hit.drawing,
        };
        lastDragPointerRef.current = { x, y };
        hostEl.style.cursor = 'grabbing';
      } else {
        const pt = toPoint(x, y, false, false);
        if (!pt || logicalRaw === null) return;
        e.stopPropagation();
        e.preventDefault();

        // TradingView Ctrl/Cmd + Drag: instant clone & drag copy
        let targetDrawing = hit.drawing;
        if (ctrlHeld) {
          const cloned: ChartDrawing = {
            ...hit.drawing,
            id: `${hit.drawing.type}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          };
          addFn(cloned);
          setSelectedDrawingId(cloned.id);
          setModifierBadge('Cloned');
          targetDrawing = cloned;
        }

        dragRef.current = {
          mode: 'move',
          drawingId: targetDrawing.id,
          startPoint: pt,
          startLogical: Number(logicalRaw),
          startX: x,
          startY: y,
          orig: targetDrawing,
        };
        lastDragPointerRef.current = { x, y };
        hostEl.style.cursor = 'grabbing';
      }
    };

    const onCaptureMouseOrTouchDown = (e: MouseEvent | TouchEvent) => {
      if (isModalOpenRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('.gebeya-drawing-ui, [role="dialog"], [role="listbox"]')) return;
      if (dragRef.current || tradeDragRef.current || quickMeasureRef.current) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      if ('button' in e && e.button !== 0) return;
      if ('shiftKey' in e && e.shiftKey) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      const bounds = getPlotBounds();
      if (!bounds) return;
      const clientX = 'touches' in e ? e.touches[0]?.clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0]?.clientY : e.clientY;
      if (clientX === undefined || clientY === undefined) return;
      const x = clientX - bounds.rect.left;
      const y = clientY - bounds.rect.top;
      if (x < bounds.plotLeft || x > bounds.plotRight || y < 0 || y > bounds.h) return;

      if (resolveTradeHandleAt(y, x, bounds)) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }

      const hit = resolveTargetAt(x, y, bounds);
      const { isDrawingLocked: lockedFn } = latestDragCtxRef.current;
      if (hit && !lockedFn(hit.drawing)) {
        e.stopPropagation();
        e.preventDefault();
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (isModalOpenRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('.gebeya-drawing-ui, [role="dialog"], [role="listbox"]')) return;
      const bounds = getPlotBounds();
      if (!bounds) return;
      const x = e.clientX - bounds.rect.left;
      const y = e.clientY - bounds.rect.top;
      const { hitTestDrawing: hitTest, visibleDrawings: vis } = latestDragCtxRef.current;
      const hitId = hitTest(x, y);
      if (hitId) {
        const hitObj = vis.find((d) => d.id === hitId);
        if (hitObj) {
          e.preventDefault();
          e.stopPropagation();
          setSelectedDrawingId(hitId);
          setContextMenu({ x: e.clientX, y: e.clientY, drawing: hitObj });
        }
      }
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      const bounds = getPlotBounds();
      if (!bounds) return;
      const x = e.clientX - bounds.rect.left;
      const y = e.clientY - bounds.rect.top;

      // Update Price Scale Hover "+" indicator when cursor is near plot/axis
      const { showPlusButton, scalePosition } = latestDragCtxRef.current;
      if (
        showPlusButton &&
        series &&
        !dragRef.current &&
        !tradeDragRef.current &&
        y >= 16 &&
        y <= bounds.h - 24 &&
        x >= 0 &&
        x <= bounds.rect.width &&
        (scalePosition === 'right'
          ? x >= bounds.plotRight - 48
          : x <= bounds.plotLeft + 48)
      ) {
        const hp = series.coordinateToPrice(y);
        if (hp !== null && Number.isFinite(Number(hp))) {
          setAxisHover({
            x: scalePosition === 'right' ? bounds.plotRight - 22 : bounds.plotLeft + 4,
            y: Math.max(14, Math.min(bounds.h - 26, y - 10)),
            price: Number(hp),
          });
        }
      } else if (!axisMenu) {
        setAxisHover(null);
      }

      if (tradeDragRef.current && series) {
        e.stopPropagation();
        const rawP = series.coordinateToPrice(y);
        if (rawP !== null && Number.isFinite(Number(rawP)) && Number(rawP) > 0) {
          const nextPrice = Number(rawP);
          const {
            positions: posList,
            symbolWorkingOrders: ordList,
            updatePosition: updPos,
            updatePendingOrder: updOrd,
            candles: curCandles,
          } = latestDragCtxRef.current;
          const prec = curCandles.length > 0 ? precisionFor(curCandles[curCandles.length - 1].close) : 2;
          const td = tradeDragRef.current;
          if (td.kind === 'pos_tp' || td.kind === 'pos_sl') {
            const p = posList.find((item) => item.id === td.id);
            if (p) {
              if (td.kind === 'pos_tp') updPos(p.id, { tpPrice: nextPrice });
              else updPos(p.id, { slPrice: nextPrice });
              const diff = p.side === 'long' ? nextPrice - p.entryPrice : p.entryPrice - nextPrice;
              const pct = p.entryPrice ? (diff / p.entryPrice) * 100 : 0;
              const riskUnit = p.slPrice !== undefined ? Math.abs(p.entryPrice - p.slPrice) : 0;
              const rMult = riskUnit > 0 ? ` · ${(diff / riskUnit).toFixed(1)}R` : '';
              setHudInfo({
                x: Math.min(bounds.plotRight - 180, Math.max(bounds.plotLeft + 10, x + 12)),
                y: Math.max(12, y - 28),
                text: `${td.kind === 'pos_tp' ? 'TP' : 'SL'} ${nextPrice.toFixed(prec)} · ${
                  diff >= 0 ? '+' : ''
                }$${(diff * p.size).toFixed(2)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%${rMult})`,
              });
            }
          } else if (td.kind === 'order_entry') {
            const ord = ordList.find((o) => o.id === td.id);
            if (ord) {
              updOrd(ord.id, ord.orderType === 'stop' ? { stopPrice: nextPrice } : { limitPrice: nextPrice });
              setHudInfo({
                x: Math.min(bounds.plotRight - 160, Math.max(bounds.plotLeft + 10, x + 12)),
                y: Math.max(12, y - 28),
                text: `${ord.side.toUpperCase()} ${ord.orderType.toUpperCase()} @ ${nextPrice.toFixed(prec)}`,
              });
            }
          }
        }
        return;
      }

      if (quickMeasureRef.current) {
        if (Math.hypot(x - quickMeasureRef.current.startX, y - quickMeasureRef.current.startY) > 8) {
          quickMeasureRef.current.isDragging = true;
        }
        const pt = latestDragCtxRef.current.xyToPoint(x, y, true, e.ctrlKey || e.metaKey);
        if (pt) {
          setMeasureBox({ p1: quickMeasureRef.current.p1, p2: pt });
        }
        return;
      }

      const drag = dragRef.current;
      if (!drag) {
        const target = e.target as HTMLElement | null;
        if (
          target?.closest('.gebeya-drawing-ui') ||
          x < bounds.plotLeft ||
          x > bounds.plotRight ||
          y < 0 ||
          y > bounds.h
        ) {
          if (drawingTool === 'dot') setDotCursorPos(null);
          if (hostEl.style.cursor) hostEl.style.cursor = '';
          return;
        }
        if (drawingTool === 'dot') {
          setDotCursorPos({ x, y });
          hostEl.style.cursor = 'none';
          return;
        }
        const tradeHit = resolveTradeHandleAt(y, x, bounds);
        if (tradeHit) {
          hostEl.style.cursor = 'ns-resize';
          return;
        }
        const hit = resolveTargetAt(x, y, bounds);
        if (!hit) {
          hostEl.style.cursor = drawingTool === 'arrow_cursor' ? 'default' : '';
        } else if (latestDragCtxRef.current.isDrawingLocked(hit.drawing)) {
          hostEl.style.cursor = 'not-allowed';
        } else if (hit.kind === 'handle') {
          hostEl.style.cursor = 'pointer';
        } else {
          hostEl.style.cursor = 'grab';
        }
        return;
      }

      e.stopPropagation();
      lastDragPointerRef.current = { x, y };
      applyDragUpdate(x, y, e.shiftKey, e.ctrlKey || e.metaKey);
    };

    const onHostDoubleClick = (e: MouseEvent) => {
      if (isModalOpenRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('.gebeya-drawing-ui, [role="dialog"], [role="listbox"]')) return;
      const bounds = getPlotBounds();
      if (!bounds) return;
      const x = e.clientX - bounds.rect.left;
      const y = e.clientY - bounds.rect.top;
      if (x < bounds.plotLeft || x > bounds.plotRight || y < 0 || y > bounds.h - 26) return;
      const hit = resolveTargetAt(x, y, bounds);
      if (hit) {
        e.preventDefault();
        e.stopPropagation();
        setObjectModalId(hit.drawing.id);
        return;
      }
      e.preventDefault();
      latestDragCtxRef.current.onOpenSymbolSettings?.();
    };

    const onModifierKeyChange = (e: KeyboardEvent) => {
      if (e.key !== 'Shift' && e.key !== 'Control' && e.key !== 'Meta') return;
      if (dragRef.current && lastDragPointerRef.current) {
        applyDragUpdate(
          lastDragPointerRef.current.x,
          lastDragPointerRef.current.y,
          e.shiftKey,
          e.ctrlKey || e.metaKey
        );
      }
    };

    const onCaptureBlockWhileDragging = (e: Event) => {
      if (isModalOpenRef.current) return;
      if (dragRef.current || tradeDragRef.current || quickMeasureRef.current) {
        e.stopPropagation();
        if (e.cancelable) e.preventDefault();
      }
    };

    const onWindowPointerUp = () => {
      if (quickMeasureRef.current?.isDragging) {
        quickMeasureRef.current = null;
        setModifierBadge(null);
      }
      if (tradeDragRef.current) {
        tradeDragRef.current = null;
        setHudInfo(null);
        hostEl.style.cursor = '';
      }
      if (dragRef.current) {
        dragRef.current = null;
        lastDragPointerRef.current = null;
        setModifierBadge(null);
        setHudInfo(null);
        hostEl.style.cursor = '';
      }
    };

    hostEl.addEventListener('pointerdown', onCapturePointerDown, true);
    hostEl.addEventListener('mousedown', onCaptureMouseOrTouchDown, true);
    hostEl.addEventListener('touchstart', onCaptureMouseOrTouchDown, { capture: true, passive: false });
    hostEl.addEventListener('contextmenu', onContextMenu, true);
    hostEl.addEventListener('dblclick', onHostDoubleClick, true);
    window.addEventListener('pointermove', onWindowPointerMove, true);
    window.addEventListener('keydown', onModifierKeyChange);
    window.addEventListener('keyup', onModifierKeyChange);
    window.addEventListener('mousemove', onCaptureBlockWhileDragging, true);
    window.addEventListener('touchmove', onCaptureBlockWhileDragging, { capture: true, passive: false });
    window.addEventListener('pointerup', onWindowPointerUp, true);
    window.addEventListener('pointercancel', onWindowPointerUp, true);
    window.addEventListener('mouseup', onWindowPointerUp, true);
    window.addEventListener('blur', onWindowPointerUp);
    return () => {
      hostEl.removeEventListener('pointerdown', onCapturePointerDown, true);
      hostEl.removeEventListener('mousedown', onCaptureMouseOrTouchDown, true);
      hostEl.removeEventListener('touchstart', onCaptureMouseOrTouchDown, true);
      hostEl.removeEventListener('contextmenu', onContextMenu, true);
      hostEl.removeEventListener('dblclick', onHostDoubleClick, true);
      window.removeEventListener('pointermove', onWindowPointerMove, true);
      window.removeEventListener('keydown', onModifierKeyChange);
      window.removeEventListener('keyup', onModifierKeyChange);
      window.removeEventListener('mousemove', onCaptureBlockWhileDragging, true);
      window.removeEventListener('touchmove', onCaptureBlockWhileDragging, true);
      window.removeEventListener('pointerup', onWindowPointerUp, true);
      window.removeEventListener('pointercancel', onWindowPointerUp, true);
      window.removeEventListener('mouseup', onWindowPointerUp, true);
      window.removeEventListener('blur', onWindowPointerUp);
      setDotCursorPos(null);
      hostEl.style.cursor = '';
      dragRef.current = null;
      tradeDragRef.current = null;
      quickMeasureRef.current = null;
      lastDragPointerRef.current = null;
    };
  }, [drawingTool, drawingsHidden, chart, series, symbolId, axisMenu]);

  const isInteractive = !isSelectionTool(drawingTool);

  const resolveDraftPoint = useCallback(
    (x: number, y: number, shiftKey: boolean, ctrlKey: boolean): ChartPoint | null => {
      if (shiftKey && draftPoints.length > 0 && drawingTool !== 'brush' && drawingTool !== 'highlighter') {
        const anchorPt = draftPoints[draftPoints.length - 1];
        const mode: 'line' | 'square' = isSquareConstraintType(drawingTool) ? 'square' : 'line';
        const constrained = constrainWithShift(x, y, anchorPt, mode, ctrlKey);
        if (constrained) {
          setModifierBadge(constrained.label);
          return constrained.pt;
        }
      }
      if (ctrlKey) {
        setModifierBadge(chartSettings.magnetMode === 'off' ? 'Magnet Snap' : 'Freehand');
      } else {
        setModifierBadge(null);
      }
      return xyToPoint(x, y, true, ctrlKey);
    },
    [draftPoints, drawingTool, constrainWithShift, xyToPoint, chartSettings.magnetMode]
  );

  // Immediately re-evaluate Shift / Ctrl constraints mid-placement even before mouse moves
  useEffect(() => {
    if (!isInteractive || draftPoints.length === 0) return;
    const onModKey = (e: KeyboardEvent) => {
      if (e.key !== 'Shift' && e.key !== 'Control' && e.key !== 'Meta') return;
      const last = lastDraftPointerRef.current;
      if (!last) return;
      const nextPt = resolveDraftPoint(last.x, last.y, e.shiftKey, e.ctrlKey || e.metaKey);
      if (nextPt) setCursorPoint(nextPt);
    };
    window.addEventListener('keydown', onModKey);
    window.addEventListener('keyup', onModKey);
    return () => {
      window.removeEventListener('keydown', onModKey);
      window.removeEventListener('keyup', onModKey);
    };
  }, [isInteractive, draftPoints.length, resolveDraftPoint]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isInteractive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ctrlHeld = e.ctrlKey || e.metaKey;

    if (drawingTool === 'eraser') {
      if (drawingsLocked) return;
      const hitId = hitTestDrawing(x, y);
      if (hitId) onRemoveDrawing(hitId);
      return;
    }

    if (drawingsLocked && drawingTool !== 'measure') return;

    const pt = resolveDraftPoint(x, y, e.shiftKey, ctrlHeld);
    if (!pt) return;

    if (
      drawingTool === 'hline' ||
      drawingTool === 'hray' ||
      drawingTool === 'vline' ||
      drawingTool === 'crossline' ||
      drawingTool === 'pricelabel' ||
      drawingTool === 'pricenote' ||
      drawingTool === 'anchored_vwap'
    ) {
      const createdId = `${drawingTool}-${Date.now()}`;
      onAddDrawing({
        id: createdId,
        type: drawingTool,
        p1: pt,
        color: drawingTool === 'anchored_vwap' ? '#a855f7' : '#2962ff',
        lineWidth: 1.5,
        lineStyle:
          drawingTool === 'hray' ||
          drawingTool === 'pricelabel' ||
          drawingTool === 'anchored_vwap'
            ? 'solid'
            : 'dashed',
        createdInterval: timeframe,
      });
      setSelectedDrawingId(createdId);
      setModifierBadge(null);
      finishPlacement();
      return;
    }

    if (drawingTool === 'emoji') {
      setEmojiMenu({ x, y, p1: pt });
      return;
    }

    if (drawingTool === 'text') {
      setTextModal({ x, y, p1: pt, mode: 'text' });
      setTextValue('');
      return;
    }

    if (drawingTool === 'brush' || drawingTool === 'highlighter') {
      setIsBrushing(true);
      setBrushPoints([pt]);
      return;
    }

    if (drawingTool === 'measure') {
      if (draftPoints.length === 0) {
        setMeasureBox(null);
        setDraftPoints([pt]);
        setCursorPoint(pt);
        lastDraftPointerRef.current = { x, y, shiftKey: e.shiftKey, ctrlKey: ctrlHeld };
      } else {
        setMeasureBox({ p1: draftPoints[0], p2: pt });
        setDraftPoints([]);
        setModifierBadge(null);
      }
      return;
    }

    if (isPolyTool(drawingTool)) {
      const maxPts =
        drawingTool === 'headshoulders_complex'
          ? 7
          : drawingTool === 'elliott_impulse' ||
            drawingTool === 'elliott_wedge' ||
            drawingTool === 'elliott_combo'
          ? 6
          : drawingTool === 'headshoulders' ||
            drawingTool === 'headshoulders_inv' ||
            drawingTool === 'headshoulders_sloped' ||
            drawingTool === 'elliott_triangle'
          ? 5
          : drawingTool === 'elliott_corr' ||
            drawingTool === 'elliott_zigzag' ||
            drawingTool === 'elliott_flat'
          ? 4
          : 999;
      const next = [...draftPoints, pt];
      if (next.length >= maxPts) {
        const createdId = `${drawingTool}-${Date.now()}`;
        onAddDrawing({
          id: createdId,
          type: drawingTool as 'path' | 'headshoulders' | 'elliott_impulse' | 'elliott_corr',
          points: next,
          color: '#f59e0b',
          lineWidth: 1.5,
          lineStyle: 'solid',
          createdInterval: timeframe,
        });
        setDraftPoints([]);
        setModifierBadge(null);
        setSelectedDrawingId(createdId);
        finishPlacement();
      } else {
        setDraftPoints(next);
        setCursorPoint(pt);
        lastDraftPointerRef.current = { x, y, shiftKey: e.shiftKey, ctrlKey: ctrlHeld };
      }
      return;
    }

    if (isTwoPointTool(drawingTool)) {
      if (draftPoints.length === 0) {
        setDraftPoints([pt]);
        setCursorPoint(pt);
        lastDraftPointerRef.current = { x, y, shiftKey: e.shiftKey, ctrlKey: ctrlHeld };
      } else {
        const createdId = `${drawingTool}-${Date.now()}`;
        onAddDrawing({
          id: createdId,
          type: drawingTool as any,
          p1: draftPoints[0],
          p2: pt,
          color:
            drawingTool === 'fib' || drawingTool === 'range'
              ? '#2962ff'
              : drawingTool === 'ellipse'
              ? '#06b6d4'
              : '#f59e0b',
          lineWidth: 1.5,
          lineStyle: 'solid',
          createdInterval: timeframe,
        });
        setDraftPoints([]);
        setModifierBadge(null);
        setSelectedDrawingId(createdId);
        finishPlacement();
      }
      return;
    }

    if (drawingTool === 'callout') {
      if (draftPoints.length === 0) {
        setDraftPoints([pt]);
        setCursorPoint(pt);
        lastDraftPointerRef.current = { x, y, shiftKey: e.shiftKey, ctrlKey: ctrlHeld };
      } else {
        setTextModal({ x, y, p1: draftPoints[0], p2: pt, mode: 'callout' });
        setTextValue('');
        setDraftPoints([]);
        setModifierBadge(null);
      }
      return;
    }

    if (drawingTool === 'long' || drawingTool === 'short') {
      const isLong = drawingTool === 'long';
      const atrList = candles.length >= 15 ? computeATR(candles, 14) : [];
      const latestAtr = atrList.length > 0 ? atrList[atrList.length - 1].value : 0;
      const riskStep = Math.max(latestAtr * 1.4, pt.price * 0.0045);
      const tpPrice = isLong ? pt.price + riskStep * 2 : pt.price - riskStep * 2;
      const slPrice = isLong ? pt.price - riskStep : pt.price + riskStep;
      const createdId = `${drawingTool}-${Date.now()}`;
      const createdDrawing: Extract<ChartDrawing, { type: 'long' | 'short' }> = {
        id: createdId,
        type: drawingTool,
        entry: pt,
        endTime: pt.time + timeframeSeconds * 16,
        tpPrice,
        slPrice,
        color: isLong ? chartSettings.upColor : chartSettings.downColor,
        accountSize: paperBalance ?? chartSettings.paperStartingBalance,
        riskPct: chartSettings.defaultRiskPct,
        createdInterval: timeframe,
      };
      onAddDrawing(createdDrawing);
      setDraftPoints([]);
      setModifierBadge(null);
      setSelectedDrawingId(createdId);
      posPlaceRef.current = {
        drawing: createdDrawing,
        startX: x,
        startY: y,
        dragged: false,
      };
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      return;
    }

    if (isThreePointTool(drawingTool)) {
      if (draftPoints.length < 2) {
        setDraftPoints((prev) => [...prev, pt]);
        setCursorPoint(pt);
        lastDraftPointerRef.current = { x, y, shiftKey: e.shiftKey, ctrlKey: ctrlHeld };
      } else {
        const createdId = `${drawingTool}-${Date.now()}`;
        onAddDrawing({
          id: createdId,
          type: drawingTool as any,
          p1: draftPoints[0],
          p2: draftPoints[1],
          p3: pt,
          color:
            drawingTool === 'fibext' || drawingTool === 'triangle'
              ? '#a855f7'
              : '#2962ff',
          lineWidth: 1.5,
          lineStyle: 'solid',
          createdInterval: timeframe,
        });
        setDraftPoints([]);
        setModifierBadge(null);
        setSelectedDrawingId(createdId);
        finishPlacement();
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isInteractive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ctrlHeld = e.ctrlKey || e.metaKey;
    lastDraftPointerRef.current = { x, y, shiftKey: e.shiftKey, ctrlKey: ctrlHeld };

    const pt = resolveDraftPoint(x, y, e.shiftKey, ctrlHeld);
    if (!pt) return;

    if (posPlaceRef.current) {
      const pp = posPlaceRef.current;
      if (!pp.dragged && Math.hypot(x - pp.startX, y - pp.startY) > 8) {
        pp.dragged = true;
      }
      if (pp.dragged) {
        const isLong = pp.drawing.type === 'long';
        const nextEnd = Math.max(pp.drawing.entry.time + timeframeSeconds * 2, pt.time);
        const deltaP = Math.abs(pt.price - pp.drawing.entry.price);
        const nextTp =
          deltaP > pp.drawing.entry.price * 0.0005
            ? isLong
              ? Math.max(pp.drawing.entry.price + deltaP, pt.price)
              : Math.min(pp.drawing.entry.price - deltaP, pt.price)
            : pp.drawing.tpPrice;
        const nextRisk = Math.abs(nextTp - pp.drawing.entry.price) * 0.5;
        const nextSl =
          nextRisk > 0
            ? isLong
              ? pp.drawing.entry.price - nextRisk
              : pp.drawing.entry.price + nextRisk
            : pp.drawing.slPrice;
        const updated = {
          ...pp.drawing,
          endTime: nextEnd,
          tpPrice: nextTp,
          slPrice: nextSl,
        };
        pp.drawing = updated;
        onUpdateDrawing(updated);
        const prec = candles.length > 0 ? precisionFor(candles[candles.length - 1].close) : 2;
        const reward = Math.abs(nextTp - updated.entry.price);
        const risk = Math.abs(updated.entry.price - nextSl) || 0.0001;
        setHudInfo({
          x: x + 14,
          y: Math.max(12, y - 28),
          text: `${isLong ? 'Long' : 'Short'} · TP +${reward.toFixed(prec)} · SL -${risk.toFixed(prec)} · R:R ${(reward / risk).toFixed(2)}`,
        });
      }
      return;
    }

    if (isBrushing && (drawingTool === 'brush' || drawingTool === 'highlighter')) {
      setBrushPoints((prev) => [...prev, pt]);
      return;
    }

    if (draftPoints.length > 0) {
      setCursorPoint(pt);
      const p1 = draftPoints[0];
      const x1 = timeToX(p1.time);
      const y1 = priceToY(p1.price);
      if (x1 !== null && y1 !== null) {
        const ang = Math.round((-Math.atan2(y - y1, x - x1) * 180) / Math.PI);
        const diff = pt.price - p1.price;
        const pct = p1.price ? (diff / p1.price) * 100 : 0;
        const bars = countBarsBetween(p1.time, pt.time);
        const prec = candles.length > 0 ? precisionFor(candles[candles.length - 1].close) : 2;
        setHudInfo({
          x: x + 14,
          y: Math.max(12, y - 28),
          text: `${ang}° · ${diff >= 0 ? '+' : ''}${diff.toFixed(prec)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) · ${bars} bars`,
        });
      }
    }
  };

  const handlePointerUp = () => {
    setHudInfo(null);
    if (posPlaceRef.current) {
      posPlaceRef.current = null;
      finishPlacement();
      return;
    }
    if (isBrushing && (drawingTool === 'brush' || drawingTool === 'highlighter')) {
      setIsBrushing(false);
      if (brushPoints.length > 1) {
        const createdId = `${drawingTool}-${Date.now()}`;
        onAddDrawing({
          id: createdId,
          type: drawingTool,
          points: brushPoints,
          color: drawingTool === 'highlighter' ? '#eab308' : '#f59e0b',
          lineWidth: 2,
          lineStyle: 'solid',
          createdInterval: timeframe,
        });
        setSelectedDrawingId(createdId);
      }
      setBrushPoints([]);
      finishPlacement();
    }
  };

  const submitTextAnnotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (textModal && textValue.trim()) {
      if (textModal.editId) {
        const existing = drawings.find((d) => d.id === textModal.editId);
        if (existing && (existing.type === 'text' || existing.type === 'callout')) {
          onUpdateDrawing({ ...existing, text: textValue.trim() });
        }
      } else {
        const createdId = `${textModal.mode}-${Date.now()}`;
        onAddDrawing({
          id: createdId,
          type: textModal.mode,
          p1: textModal.p1,
          p2: textModal.p2,
          text: textValue.trim(),
          color: '#eab308',
          createdInterval: timeframe,
        });
        setSelectedDrawingId(createdId);
      }
    }
    setTextModal(null);
    setEditingTextId(null);
    setTextValue('');
    finishPlacement();
  };

  const hintMessage =
    drawingTool === 'eraser'
      ? 'Click any drawing to erase'
      : drawingTool === 'long' || drawingTool === 'short'
      ? `Click chart to place ${drawingTool === 'long' ? 'Long' : 'Short'} Position (or drag to size TP/SL)`
      : isPolyTool(drawingTool)
      ? `Click points (${draftPoints.length}) · Hold Shift: 0°/45°/90° · Press Enter or Finish`
      : isThreePointTool(drawingTool)
      ? `Point ${draftPoints.length + 1} of 3 · Hold Shift to snap angle`
      : isInteractive && draftPoints.length === 1
      ? isSquareConstraintType(drawingTool)
        ? 'Click second corner · Hold Shift for 1:1 square/circle · Ctrl: Magnet'
        : 'Click second point · Hold Shift for straight 0°/45°/90° · Ctrl: Magnet'
      : null;

  const hasShapeFill =
    selectedDrawing &&
    (selectedDrawing.type === 'rect' ||
      selectedDrawing.type === 'rect90' ||
      selectedDrawing.type === 'ellipse' ||
      selectedDrawing.type === 'triangle' ||
      selectedDrawing.type === 'channel' ||
      selectedDrawing.type === 'flatchannel' ||
      selectedDrawing.type === 'disjoint' ||
      selectedDrawing.type === 'fib' ||
      selectedDrawing.type === 'range' ||
      selectedDrawing.type === 'pricerange' ||
      selectedDrawing.type === 'daterange' ||
      selectedDrawing.type === 'gannbox' ||
      selectedDrawing.type === 'gannsquare' ||
      selectedDrawing.type === 'anchored_vp');

  const matchingTemplates = selectedDrawing
    ? drawingTemplates.filter((t) => t.drawingType === selectedDrawing.type)
    : [];

  const hostW = containerRef.current?.clientWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 900);
  const hostH = containerRef.current?.clientHeight ?? (typeof window !== 'undefined' ? window.innerHeight : 600);

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none z-10">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => {
          if (isPolyTool(drawingTool) && draftPoints.length >= 2) {
            onAddDrawing({
              id: `${drawingTool}-${Date.now()}`,
              type: drawingTool as any,
              points: draftPoints,
              color: '#3b82f6',
              lineWidth: 1.5,
              lineStyle: 'solid',
              createdInterval: timeframe,
            });
            setDraftPoints([]);
            finishPlacement();
          }
        }}
        className={`w-full h-full block ${
          isInteractive
            ? 'pointer-events-auto cursor-crosshair touch-none'
            : 'pointer-events-none'
        }`}
      />

      {/* Selected Drawing Glassy Floating Properties Toolbar (matching screenshot) */}
      {selectedDrawing && !drawingsHidden && (
        <div
          ref={floatBarRef}
          onPointerDown={(e) => e.stopPropagation()}
          style={
            floatBarPos
              ? { left: floatBarPos.x, top: floatBarPos.y }
              : { top: 10, left: '50%', transform: 'translateX(-50%)' }
          }
          className="gebeya-drawing-ui glass-bar pointer-events-auto absolute z-30 flex items-center gap-0.5 px-2 py-1 rounded-[10px] max-w-[95%] select-none shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
        >
          {/* Left drag grip */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Drag drawing toolbar"
            title="Drag to reposition"
            onPointerDown={(e) => {
              e.preventDefault();
              const host = containerRef.current;
              const bar = floatBarRef.current;
              if (!host || !bar) return;
              const hRect = host.getBoundingClientRect();
              const bRect = bar.getBoundingClientRect();
              const curX = bRect.left - hRect.left;
              const curY = bRect.top - hRect.top;
              barDragOffset.current = {
                dx: e.clientX - bRect.left,
                dy: e.clientY - bRect.top,
              };
              setFloatBarPos({ x: curX, y: curY });
              setDraggingBar(true);
            }}
            className="w-4 h-7 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-grab active:cursor-grabbing touch-none shrink-0"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </div>

          {/* Quick Template Switcher (4-box + plus icon matching TradingView) */}
          <div className="relative" ref={tplMenuRef}>
            <button
              type="button"
              title="Drawing templates"
              aria-label="Drawing templates"
              onClick={() => setBarTplOpen((v) => !v)}
              className={`w-7 h-7 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors ${
                barTplOpen
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4">
                <rect x="2.5" y="2.5" width="5" height="5" rx="1" />
                <rect x="10.5" y="2.5" width="5" height="5" rx="1" />
                <rect x="2.5" y="10.5" width="5" height="5" rx="1" />
                <path d="M13 10.5v5M10.5 13h5" strokeLinecap="round" />
              </svg>
            </button>
            {barTplOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-48 rounded-[var(--radius-md)] glass-menu py-1 z-50">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateDrawing({
                      ...selectedDrawing,
                      color: selectedDrawing.type === 'fib' ? '#787b86' : '#2962ff',
                      opacity: 100,
                      lineWidth: 1.5,
                      lineStyle: 'solid',
                      fillOpacity: 15,
                    });
                    setBarTplOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Apply default style
                </button>
                {matchingTemplates.length > 0 && (
                  <div className="my-1 border-t border-[var(--border-subtle)]" />
                )}
                {matchingTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      onUpdateDrawing({ ...selectedDrawing, ...tpl.style });
                      setBarTplOpen(false);
                    }}
                    className="w-full px-3 py-1.5 text-left text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] truncate cursor-pointer"
                  >
                    {tpl.name}
                  </button>
                ))}
                <div className="my-1 border-t border-[var(--border-subtle)]" />
                <button
                  type="button"
                  onClick={() => {
                    setBarTplOpen(false);
                    setObjectModalId(selectedDrawing.id);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[12.5px] text-[var(--color-accent)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Manage templates...
                </button>
              </div>
            )}
          </div>

          {/* Stroke / Border Color (Pencil + color bar underline) */}
          <ColorPickerPopover
            compact
            iconVariant="stroke"
            ariaLabel="Border or stroke color"
            value={selectedDrawing.borderColor ?? selectedDrawing.color}
            opacity={selectedDrawing.opacity ?? 100}
            onOpacityChange={(opacity) => onUpdateDrawing({ ...selectedDrawing, opacity })}
            onChange={(color) => {
              const isBordered =
                selectedDrawing.type === 'rect' ||
                selectedDrawing.type === 'rect90' ||
                selectedDrawing.type === 'ellipse' ||
                selectedDrawing.type === 'triangle' ||
                selectedDrawing.type === 'range' ||
                selectedDrawing.type === 'pricerange' ||
                selectedDrawing.type === 'daterange' ||
                selectedDrawing.type === 'gannbox' ||
                selectedDrawing.type === 'gannsquare';
              onUpdateDrawing({
                ...selectedDrawing,
                color: isBordered ? selectedDrawing.color : color,
                borderColor: isBordered ? color : selectedDrawing.borderColor,
                borderVisible: isBordered ? true : selectedDrawing.borderVisible,
              });
            }}
          />

          {/* Fill Color (Paint bucket + color bar underline) */}
          {hasShapeFill && (
            <ColorPickerPopover
              compact
              iconVariant="fill"
              ariaLabel="Fill color"
              value={selectedDrawing.fillColor ?? selectedDrawing.color}
              opacity={selectedDrawing.fillOpacity ?? 15}
              onOpacityChange={(fillOpacity) =>
                onUpdateDrawing({ ...selectedDrawing, fillOpacity, fillVisible: true })
              }
              onChange={(fillColor) =>
                onUpdateDrawing({ ...selectedDrawing, fillColor, fillVisible: true })
              }
            />
          )}

          {/* Text Color ('T' + color bar underline) */}
          <ColorPickerPopover
            compact
            iconVariant="text"
            ariaLabel="Text color"
            value={selectedDrawing.textColor ?? '#ffffff'}
            onChange={(textColor) => onUpdateDrawing({ ...selectedDrawing, textColor })}
          />

          {/* Visual Line Thickness ("— 1px") & Style Pickers */}
          {selectedDrawing.type !== 'text' &&
            selectedDrawing.type !== 'callout' &&
            selectedDrawing.type !== 'emoji' && (
              <>
                <StrokeWidthPicker
                  compact
                  showCompactLabel
                  allowWide
                  value={selectedDrawing.borderWidth ?? selectedDrawing.lineWidth ?? 1.5}
                  onChange={(lineWidth) =>
                    onUpdateDrawing({
                      ...selectedDrawing,
                      lineWidth,
                      borderWidth: lineWidth,
                    })
                  }
                />
                <StrokeStylePicker
                  compact
                  value={selectedDrawing.borderStyle ?? selectedDrawing.lineStyle ?? 'solid'}
                  onChange={(lineStyle) =>
                    onUpdateDrawing({
                      ...selectedDrawing,
                      lineStyle,
                      borderStyle: lineStyle,
                    })
                  }
                />
              </>
            )}

          {(selectedDrawing.type === 'text' || selectedDrawing.type === 'callout') && (
            <button
              type="button"
              title="Edit text"
              aria-label="Edit text"
              onClick={() => {
                const x = timeToX(selectedDrawing.p1.time) ?? 80;
                const y = priceToY(selectedDrawing.p1.price) ?? 80;
                setEditingTextId(selectedDrawing.id);
                setTextValue(selectedDrawing.text);
                setTextModal({
                  x,
                  y,
                  p1: selectedDrawing.p1,
                  p2: selectedDrawing.p2,
                  mode: selectedDrawing.type,
                  editId: selectedDrawing.id,
                });
              }}
              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="h-4 w-px bg-[var(--border-subtle)] mx-0.5 shrink-0" />

          {/* Hexagonal Settings Gear */}
          <button
            type="button"
            title="Settings..."
            aria-label="Drawing properties"
            onClick={() => setObjectModalId(selectedDrawing.id)}
            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
              <path d="M9 2.2l5.8 3.4v6.8L9 15.8l-5.8-3.4V5.6L9 2.2z" />
              <circle cx="9" cy="9" r="2.2" />
            </svg>
          </button>

          {/* Create Limit Order directly from Long/Short Position tool */}
          {(selectedDrawing.type === 'long' || selectedDrawing.type === 'short') && (
            <button
              type="button"
              title="Create Limit Order from position"
              aria-label="Create Limit Order"
              onClick={() => createOrderFromPosition(selectedDrawing)}
              className="h-7 px-2 rounded-[6px] flex items-center gap-1 text-[11.5px] font-medium text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)] cursor-pointer transition-colors whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Create Order</span>
            </button>
          )}

          {/* Add Alert at Drawing Price (Clock + Plus icon) */}
          {onQuickAlertAtPrice && (
            <button
              type="button"
              title="Add alert on drawing"
              aria-label="Add alert on drawing"
              onClick={() => {
                const anchorPrice =
                  'entry' in selectedDrawing
                    ? selectedDrawing.entry.price
                    : 'p1' in selectedDrawing
                    ? selectedDrawing.p1.price
                    : candles[candles.length - 1]?.close ?? 0;
                onQuickAlertAtPrice(anchorPrice);
              }}
              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                <circle cx="8.5" cy="9.5" r="5.5" />
                <path d="M8.5 6.8v2.9l1.8 1.2M4 3.5L2.5 5M13 3.5L14.5 5M14.5 11.5v4M12.5 13.5h4" />
              </svg>
            </button>
          )}

          {/* Lock Toggle */}
          <button
            type="button"
            title={selectedDrawing.locked ? 'Unlock' : 'Lock'}
            aria-label="Toggle lock this drawing"
            onClick={() =>
              onUpdateDrawing({ ...selectedDrawing, locked: !selectedDrawing.locked })
            }
            className={`w-7 h-7 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors ${
              selectedDrawing.locked
                ? 'bg-[#f59e0b]/18 text-[#f59e0b]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            {selectedDrawing.locked ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Unlock className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Delete */}
          {!drawingsLocked && !selectedDrawing.locked && (
            <button
              type="button"
              title="Remove"
              aria-label="Delete selected drawing"
              onClick={() => {
                onRemoveDrawing(selectedDrawing.id);
                setSelectedDrawingId(null);
              }}
              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--color-bear)] hover:bg-[var(--color-bear)]/15 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* More Actions (...) */}
          <div className="relative" ref={moreMenuRef}>
            <button
              type="button"
              title="More options"
              aria-label="More drawing actions"
              onClick={() => setBarMoreOpen((v) => !v)}
              className={`w-7 h-7 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors ${
                barMoreOpen
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>
            {barMoreOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-44 rounded-[var(--radius-md)] glass-menu py-1 z-50">
                <button
                  type="button"
                  onClick={() => {
                    const cloned = shiftDrawing(
                      { ...selectedDrawing, id: `${selectedDrawing.type}-${Date.now()}` },
                      timeframeSeconds * 2,
                      0
                    );
                    onAddDrawing(cloned);
                    setSelectedDrawingId(cloned.id);
                    setBarMoreOpen(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 text-[12.5px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>Clone</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onReorderDrawing(selectedDrawing.id, 'front');
                    setBarMoreOpen(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 text-[12.5px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>Bring to front</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onReorderDrawing(selectedDrawing.id, 'back');
                    setBarMoreOpen(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 text-[12.5px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>Send to back</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            title="Deselect"
            aria-label="Deselect drawing"
            onClick={() => setSelectedDrawingId(null)}
            className="w-5 h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {modifierBadge && (
        <div className="gebeya-drawing-ui glass-menu pointer-events-none absolute top-11 left-1/2 -translate-x-1/2 z-30 px-2.5 py-1 rounded-[var(--radius-sm)] text-[11px] font-mono-num font-semibold text-[var(--color-accent)] border border-[var(--color-accent)]/40 whitespace-nowrap">
          {modifierBadge}
        </div>
      )}

      {hintMessage && (
        <div className="gebeya-drawing-ui glass-menu pointer-events-auto absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1 rounded-[var(--radius-sm)] text-[11.5px] text-[var(--text-primary)] whitespace-nowrap">
          <span>{hintMessage}</span>
          {isPolyTool(drawingTool) && draftPoints.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                onAddDrawing({
                  id: `${drawingTool}-${Date.now()}`,
                  type: drawingTool as any,
                  points: draftPoints,
                  color: '#3b82f6',
                  lineWidth: 1.5,
                  lineStyle: 'solid',
                  createdInterval: timeframe,
                });
                setDraftPoints([]);
                setModifierBadge(null);
                finishPlacement();
              }}
              className="px-2 py-0.5 rounded bg-[var(--color-accent)] text-white text-[11px] font-medium cursor-pointer"
            >
              Finish
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setDraftPoints([]);
              setMeasureBox(null);
              setModifierBadge(null);
              onSetDrawingTool('crosshair');
            }}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {emojiMenu && (
        <div
          style={{
            left: Math.max(8, Math.min(hostW - 310, emojiMenu.x)),
            top: Math.max(12, Math.min(hostH - 52, emojiMenu.y - 24)),
          }}
          className="gebeya-drawing-ui glass-menu pointer-events-auto absolute z-30 flex items-center gap-1 p-1.5 rounded-[var(--radius-md)]"
        >
          {EMOJI_PRESETS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => {
                const createdId = `emoji-${Date.now()}`;
                onAddDrawing({
                  id: createdId,
                  type: 'emoji',
                  p1: emojiMenu.p1,
                  text: em,
                  color: '#eab308',
                  fontSize: 22,
                  createdInterval: timeframe,
                });
                setEmojiMenu(null);
                setSelectedDrawingId(createdId);
                finishPlacement();
              }}
              className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] text-[16px] flex items-center justify-center cursor-pointer"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {textModal && (
        <form
          onSubmit={submitTextAnnotation}
          style={{
            left: Math.max(8, Math.min(hostW - 245, textModal.x)),
            top: Math.max(12, Math.min(hostH - 52, textModal.y - 18)),
          }}
          className="gebeya-drawing-ui glass-menu pointer-events-auto absolute z-30 flex items-center gap-1.5 p-1.5 rounded-[var(--radius-md)]"
        >
          <input
            autoFocus
            value={textValue}
            onChange={(e) => setTextValue(e.target.value)}
            placeholder="Label text..."
            className="h-7 w-40 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[12.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
          />
          <button
            type="submit"
            className="h-7 px-2.5 rounded-[var(--radius-sm)] bg-[var(--color-accent)] text-white text-[11.5px] font-medium cursor-pointer"
          >
            {editingTextId ? 'Save' : 'Add'}
          </button>
        </form>
      )}

      {contextMenu &&
        typeof document !== 'undefined' &&
        createPortal(
          <DrawingContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            drawing={contextMenu.drawing}
            onClose={() => setContextMenu(null)}
            onOpenSettings={() => setObjectModalId(contextMenu.drawing.id)}
            onCreateOrder={
              contextMenu.drawing.type === 'long' || contextMenu.drawing.type === 'short'
                ? () => {
                    const d = contextMenu.drawing;
                    if (d.type === 'long' || d.type === 'short') {
                      createOrderFromPosition(d);
                    }
                  }
                : undefined
            }
            onToggleLock={() =>
              onUpdateDrawing({
                ...contextMenu.drawing,
                locked: !contextMenu.drawing.locked,
              })
            }
            onBringFront={() => onReorderDrawing(contextMenu.drawing.id, 'front')}
            onSendBack={() => onReorderDrawing(contextMenu.drawing.id, 'back')}
            onDuplicate={() => {
              const cloned = shiftDrawing(
                { ...contextMenu.drawing, id: `${contextMenu.drawing.type}-${Date.now()}` },
                timeframeSeconds * 2,
                0
              );
              onAddDrawing(cloned);
              setSelectedDrawingId(cloned.id);
            }}
            onDelete={() => {
              if (!drawingsLocked && !contextMenu.drawing.locked) {
                onRemoveDrawing(contextMenu.drawing.id);
                setSelectedDrawingId(null);
              }
            }}
          />,
          document.body
        )}

      {/* Live Trendline Angle / Bar Count / Bracket Drag HUD */}
      {hudInfo && (
        <div
          style={{
            left: Math.max(8, Math.min(hostW - 220, hudInfo.x)),
            top: Math.max(8, Math.min(hostH - 36, hudInfo.y)),
          }}
          className="gebeya-drawing-ui pointer-events-none absolute z-30 px-2 py-1 rounded-[var(--radius-sm)] bg-[#121212]/95 border border-[var(--border-default)] text-[11px] font-mono-num text-white whitespace-nowrap shadow-sm"
        >
          {hudInfo.text}
        </div>
      )}

      {/* Price Scale Hover "+" Quick-Add Button */}
      {chartSettings.showPlusButton && isSelectionTool(drawingTool) && axisHover && !axisMenu && (
        <button
          type="button"
          title={`Quick action @ ${axisHover.price.toFixed(candles.length > 0 ? precisionFor(candles[candles.length - 1].close) : 2)}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            setAxisMenu({ x: axisHover.x, y: axisHover.y, price: axisHover.price });
          }}
          style={{ left: axisHover.x, top: axisHover.y }}
          className="gebeya-drawing-ui pointer-events-auto absolute z-30 w-5 h-5 rounded-[4px] bg-[var(--color-accent)] text-white flex items-center justify-center shadow-sm hover:brightness-110 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      )}

      {axisMenu && (
        <div
          ref={axisMenuRef}
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            left: Math.max(10, Math.min(hostW - 225, axisMenu.x - 190)),
            top: Math.max(10, Math.min(hostH - 190, axisMenu.y)),
          }}
          className="gebeya-drawing-ui glass-menu pointer-events-auto absolute z-40 w-52 rounded-[var(--radius-md)] py-1.5 text-[12px]"
        >
          {(() => {
            const prec = candles.length > 0 ? precisionFor(candles[candles.length - 1].close) : 2;
            const lastClose = candles[candles.length - 1]?.close ?? axisMenu.price;
            const pStr = axisMenu.price.toFixed(prec);
            const isBuyLimit = axisMenu.price <= lastClose;
            const isSellLimit = axisMenu.price >= lastClose;
            return (
              <>
                <div className="px-3 py-1 text-[10.5px] font-mono-num text-[var(--text-muted)] border-b border-[var(--border-subtle)] mb-1">
                  Action @ {pStr}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onQuickAlertAtPrice?.(axisMenu.price);
                    setAxisMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer flex items-center justify-between"
                >
                  <span>Add Alert</span>
                  <span className="font-mono-num text-[11px] text-[#f59e0b]">{pStr}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    placePendingOrder({
                      id: `ord-${Date.now()}`,
                      symbolId,
                      side: 'long',
                      orderType: isBuyLimit ? 'limit' : 'stop',
                      size: 1,
                      limitPrice: axisMenu.price,
                      stopPrice: !isBuyLimit ? axisMenu.price : undefined,
                      createdAt: Date.now(),
                      status: 'working',
                    });
                    setAxisMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] text-[var(--color-bull)] cursor-pointer flex items-center justify-between"
                >
                  <span>{isBuyLimit ? 'Buy Limit' : 'Buy Stop'}</span>
                  <span className="font-mono-num text-[11px]">{pStr}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    placePendingOrder({
                      id: `ord-${Date.now()}`,
                      symbolId,
                      side: 'short',
                      orderType: isSellLimit ? 'limit' : 'stop',
                      size: 1,
                      limitPrice: axisMenu.price,
                      stopPrice: !isSellLimit ? axisMenu.price : undefined,
                      createdAt: Date.now(),
                      status: 'working',
                    });
                    setAxisMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] text-[var(--color-bear)] cursor-pointer flex items-center justify-between"
                >
                  <span>{isSellLimit ? 'Sell Limit' : 'Sell Stop'}</span>
                  <span className="font-mono-num text-[11px]">{pStr}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const t = candles[candles.length - 1]?.time ?? Math.floor(Date.now() / 1000);
                    onAddDrawing({
                      id: `hline-${Date.now()}`,
                      type: 'hline',
                      p1: { time: t, price: axisMenu.price },
                      color: '#2962ff',
                      lineWidth: 1.5,
                      lineStyle: 'dashed',
                      createdInterval: timeframe,
                    });
                    setAxisMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
                >
                  Draw Horizontal Line
                </button>
                {onOpenOrderTicketAtPrice && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenOrderTicketAtPrice(axisMenu.price);
                      setAxisMenu(null);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] text-[var(--color-accent)] border-t border-[var(--border-subtle)] mt-1 pt-1.5 cursor-pointer font-medium"
                  >
                    Order Ticket @ {pStr}...
                  </button>
                )}
              </>
            );
          })()}
        </div>
      )}

      {objectModalDrawing &&
        typeof document !== 'undefined' &&
        createPortal(
          <DrawingObjectModal
            drawing={objectModalDrawing}
            symbolId={symbolId}
            currentTimeframe={timeframe}
            candles={candles}
            onClose={() => setObjectModalId(null)}
          />,
          document.body
        )}
    </div>
  );
};
