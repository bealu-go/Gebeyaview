import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Edit3,
  GripVertical,
  LayoutTemplate,
  Lock,
  MoreHorizontal,
  Settings,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { IChartApi, ISeriesApi, Logical } from 'lightweight-charts';
import { useTerminalStore } from '../../store/useTerminalStore';
import {
  AsianSessionSettings,
  Candle,
  ChartDrawing,
  ChartPoint,
  ChartSettings,
  CustomChartEvent,
  DrawingToolMode,
  LineStyleMode,
  MarkerEndStyle,
  PriceAlert,
  SimulatedPosition,
  Timeframe,
} from '../../types/market';
import { computeAsianSessions, hexToRgba } from '../../utils/asianSession';
import { computeVolumeProfile, computeVWAP, precisionFor } from '../../utils/indicators';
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
  asianSessionEnabled: boolean;
  asianSessionSettings: AsianSessionSettings;
  volumeProfileEnabled?: boolean;
  sessionVolumeProfileEnabled?: boolean;
  onAddDrawing: (d: ChartDrawing) => void;
  onUpdateDrawing: (d: ChartDrawing) => void;
  onRemoveDrawing: (id: string) => void;
  onReorderDrawing: (id: string, action: 'front' | 'back' | 'up' | 'down') => void;
  onUndoDrawing: () => void;
  onSetDrawingTool: (tool: DrawingToolMode) => void;
  onReversePosition?: (id: string) => void;
}

const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIB_EXT_LEVELS = [0, 0.382, 0.618, 1, 1.618, 2.618];
const EMOJI_PRESETS = ['🚀', '🎯', '🔥', '⚠️', '💎', '✅', '❌', '👀', '📈', '📉'];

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
  startY: number;
  orig: ChartDrawing;
}

function isSelectionTool(tool: DrawingToolMode): boolean {
  return tool === 'crosshair' || tool === 'dot' || tool === 'arrow_cursor';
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
    tool === 'rect90' ||
    tool === 'ellipse' ||
    tool === 'arrow' ||
    tool === 'pricerange' ||
    tool === 'daterange' ||
    tool === 'range' ||
    tool === 'cycleline' ||
    tool === 'cycleband'
  );
}

function isThreePointTool(tool: DrawingToolMode): boolean {
  return (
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
    tool === 'elliott_impulse' ||
    tool === 'elliott_corr'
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
  if ('p3' in d) {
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
  pt: ChartPoint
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
    if (handleKey === 'entry') return { ...orig, entry: pt };
    if (handleKey === 'tp') return { ...orig, tpPrice: pt.price };
    if (handleKey === 'sl') return { ...orig, slPrice: pt.price };
    if (handleKey === 'end') return { ...orig, endTime: pt.time };
    return orig;
  }
  if (
    orig.type === 'rect' ||
    orig.type === 'rect90' ||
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
    return orig;
  }
  if ('p3' in orig) {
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
  asianSessionEnabled,
  asianSessionSettings,
  volumeProfileEnabled = false,
  sessionVolumeProfileEnabled = false,
  onAddDrawing,
  onUpdateDrawing,
  onRemoveDrawing,
  onReorderDrawing,
  onUndoDrawing,
  onSetDrawingTool,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const floatBarRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const tplMenuRef = useRef<HTMLDivElement>(null);

  const { drawingTemplates } = useTerminalStore();

  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [objectModalId, setObjectModalId] = useState<string | null>(null);
  const [floatBarPos, setFloatBarPos] = useState<{ x: number; y: number } | null>(null);
  const [draggingBar, setDraggingBar] = useState(false);
  const barDragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [barMoreOpen, setBarMoreOpen] = useState(false);
  const [barTplOpen, setBarTplOpen] = useState(false);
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

  useEffect(() => {
    setBarMoreOpen(false);
    setBarTplOpen(false);
  }, [selectedDrawingId]);

  useEffect(() => {
    if (!barMoreOpen && !barTplOpen) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (barMoreOpen && moreMenuRef.current && !moreMenuRef.current.contains(t)) {
        setBarMoreOpen(false);
      }
      if (barTplOpen && tplMenuRef.current && !tplMenuRef.current.contains(t)) {
        setBarTplOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [barMoreOpen, barTplOpen]);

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

  const visibleDrawings = useMemo(() => {
    return drawings.filter((d) => {
      if (!d.visibleIntervals || d.visibleIntervals === 'all') return true;
      if (d.visibleIntervals === 'current') {
        return !d.createdInterval || d.createdInterval === timeframe;
      }
      if (Array.isArray(d.visibleIntervals)) {
        return d.visibleIntervals.includes(timeframe);
      }
      return true;
    });
  }, [drawings, timeframe]);

  const selectedDrawing = useMemo(
    () => drawings.find((d) => d.id === selectedDrawingId) ?? null,
    [drawings, selectedDrawingId]
  );

  const objectModalDrawing = useMemo(
    () => drawings.find((d) => d.id === objectModalId) ?? null,
    [drawings, objectModalId]
  );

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
        onUndoDrawing();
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
          type: drawingTool as 'path' | 'headshoulders' | 'elliott_impulse' | 'elliott_corr',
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
    (x: number, y: number, allowMagnet = true): ChartPoint | null => {
      if (!chart || !series || candles.length === 0) return null;
      const logicalRaw = chart.timeScale().coordinateToLogical(x);
      const rawPrice = series.coordinateToPrice(y);
      if (logicalRaw === null || rawPrice === null || !Number.isFinite(rawPrice)) return null;
      let priceNum = Number(rawPrice);
      const logNum = Number(logicalRaw);

      if (allowMagnet && chartSettings.magnetMode !== 'off') {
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
          if (chartSettings.magnetMode === 'strong' || bestDist <= 22) {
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
        d.type === 'rect90' ||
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
        if (x1 !== null && yE !== null) handles.push({ key: 'entry', x: x1, y: yE });
        if (x1 !== null && yTp !== null) handles.push({ key: 'tp', x: x1, y: yTp });
        if (x1 !== null && ySl !== null) handles.push({ key: 'sl', x: x1, y: ySl });
        if (x2 !== null && yE !== null) handles.push({ key: 'end', x: x2, y: yE });
      } else if ('p3' in d) {
        for (const [key, pt] of [
          ['p1', d.p1],
          ['p2', d.p2],
          ['p3', d.p3],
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
              (x >= px - 8 && x <= px + 140 && Math.abs(y - py) < 20))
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
            const rxMax = Math.max(rx + 48, Math.max(x1, x2));
            const ryMin = Math.min(yE, yTp, ySl);
            const ryMax = Math.max(yE, yTp, ySl);
            if (x >= rx - 8 && x <= rxMax + 8 && y >= ryMin - 8 && y <= ryMax + 8) {
              return d.id;
            }
          }
        } else if ('p3' in d) {
          const x1 = timeToX(d.p1.time);
          const y1 = priceToY(d.p1.price);
          const x2 = timeToX(d.p2.time);
          const y2 = priceToY(d.p2.price);
          const x3 = timeToX(d.p3.time);
          const y3 = priceToY(d.p3.price);
          if (x1 !== null && y1 !== null && x2 !== null && y2 !== null && x3 !== null && y3 !== null) {
            if (distToSegment(x, y, x1, y1, x2, y2) < 14) return d.id;
            if (distToSegment(x, y, x2, y2, x3, y3) < 14) return d.id;
            if (d.type === 'triangle') {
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
              d.type === 'rect90' ||
              d.type === 'range' ||
              d.type === 'pricerange' ||
              d.type === 'daterange' ||
              d.type === 'fib' ||
              d.type === 'ellipse' ||
              d.type === 'gannbox' ||
              d.type === 'gannsquare' ||
              d.type === 'cycleband'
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
      if (!chartSettings.showSessionBreaks || candles.length < 2) return;
      ctx.save();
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
      chartSettings.showSessionBreaks,
      chartSettings.sessionBreakColor,
      chartSettings.sessionBreakOpacity,
      chartSettings.sessionBreakWidth,
      chartSettings.sessionBreakStyle,
      candles,
      timeToX,
    ]
  );

  const drawAlertsPositionsEvents = useCallback(
    (ctx: CanvasRenderingContext2D, plotLeft: number, plotRight: number, h: number) => {
      ctx.save();
      ctx.font = "600 10px 'JetBrains Mono', monospace";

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
          ctx.fillStyle = '#0b0e14';
          ctx.fillText(`🔔 ${al.value.toFixed(2)}`, plotRight - 84, y - 4);
        }
      }

      // 2. Paper Positions & Brackets
      if (chartSettings.showPositionsOnChart) {
        const lastPrice = candles[candles.length - 1]?.close ?? 0;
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
            if (pos.tpPrice) {
              const yTp = priceToY(pos.tpPrice);
              if (yTp !== null) {
                ctx.strokeStyle = chartSettings.upColor;
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.moveTo(plotLeft, yTp);
                ctx.lineTo(plotRight, yTp);
                ctx.stroke();
              }
            }
            if (pos.slPrice) {
              const ySl = priceToY(pos.slPrice);
              if (ySl !== null) {
                ctx.strokeStyle = chartSettings.downColor;
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.moveTo(plotLeft, ySl);
                ctx.lineTo(plotRight, ySl);
                ctx.stroke();
              }
            }
            ctx.setLineDash([]);
          }
        }
      }

      // 3. Bottom Event Markers (Real user-added events only — no fabricated corporate markers)
      const eventItems: CustomChartEvent[] = customEvents.filter(
        (e) => e.symbolId === symbolId
      );

      for (const ev of eventItems) {
        const x = timeToX(ev.time);
        if (x === null || x < plotLeft || x > plotRight) continue;
        const badgeCol = ev.color ?? '#3b82f6';
        ctx.fillStyle = badgeCol;
        ctx.beginPath();
        ctx.arc(x, h - 18, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(ev.title.slice(0, 1).toUpperCase(), x, h - 14.5);
        ctx.textAlign = 'left';
      }

      ctx.restore();
    },
    [
      alerts,
      positions,
      customEvents,
      symbolId,
      candles,
      chartSettings,
      priceToY,
      timeToX,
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
        ctx.font = "600 10px 'Inter', system-ui, sans-serif";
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
        ctx.font = "600 10px 'JetBrains Mono', monospace";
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
          ctx.fillStyle = '#0b0e14';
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
      ctx.font = `${fontStyle} ${fontWeight} ${fSize}px 'JetBrains Mono', monospace`;

      const fillAlpha = ((d.fillVisible === false ? 0 : d.fillOpacity ?? 15) / 100);

      const drawBadge = (x: number, y: number, text: string, bg: string, fg = '#fff') => {
        if (d.showPriceLabels === false && !text.includes('LONG') && !text.includes('SHORT')) {
          // still show text badges
        }
        const padX = 6;
        const tw = ctx.measureText(text).width;
        const boxW = tw + padX * 2;
        const boxH = fSize + 7;
        const pos = resolveLabelPos(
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
          ctx.fillStyle = d.labelBgColor ?? bg;
          ctx.beginPath();
          ctx.roundRect(pos.x, pos.y, boxW, boxH, 3);
          ctx.fill();
        }
        ctx.fillStyle = d.textColor ?? fg;
        ctx.fillText(text, pos.x + padX, pos.y + fSize + 2);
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
      } else if (d.type === 'pricelabel' || d.type === 'pricenote') {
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
        const txt =
          d.type === 'pricenote' && d.label
            ? `${d.label}: ${d.p1.price.toFixed(prec)}`
            : d.p1.price.toFixed(prec);
        drawBadge(x + 10, y - 4, txt, d.color);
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
          drawBadge((x1 + x2) / 2 - 40, (y1 + y2) / 2 - 6, txt, '#1e2534');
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
            ctx.fillStyle = hexToRgba(d.fillColor ?? d.color, fillAlpha);
            ctx.beginPath();
            ctx.moveTo(x1, yu1);
            ctx.lineTo(x2, yu2);
            ctx.lineTo(x2, yl2);
            ctx.lineTo(x1, yl1);
            ctx.closePath();
            ctx.fill();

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

        ctx.fillStyle = hexToRgba(d.fillColor ?? d.color, fillAlpha);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, effY2);
        ctx.lineTo(x2, py2);
        ctx.lineTo(x1, py1);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, effY2);
        ctx.moveTo(x1, py1);
        ctx.lineTo(x2, py2);
        ctx.stroke();

        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x1, (y1 + py1) / 2);
        ctx.lineTo(x2, (effY2 + py2) / 2);
        ctx.stroke();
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
        ctx.setLineDash(getDashArray(d.borderStyle ?? d.lineStyle, 'solid'));
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.closePath();
        if (d.fillVisible !== false) ctx.fill();
        if (d.borderVisible !== false) ctx.stroke();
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
        const rightX = d.extendRight ? plotRight : Math.max(x1, x2, leftX + 120);
        const diff = d.p2.price - d.p1.price;

        const fibColors = [
          '#787b86',
          '#f23645',
          '#f59e0b',
          '#22c55e',
          '#06b6d4',
          d.color,
          '#787b86',
        ];

        ctx.strokeStyle = 'rgba(120, 123, 134, 0.5)';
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
          const col = fibColors[idx % fibColors.length];
          if (idx > 0 && d.fillVisible !== false) {
            const prevPrice = d.p2.price - diff * FIB_LEVELS[idx - 1];
            const prevY = priceToY(prevPrice);
            if (prevY !== null) {
              ctx.fillStyle = `${col}18`;
              ctx.fillRect(leftX, Math.min(ly, prevY), rightX - leftX, Math.abs(ly - prevY));
            }
          }
          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.moveTo(leftX, ly);
          ctx.lineTo(rightX, ly);
          ctx.stroke();
          if (d.showPriceLabels !== false) {
            ctx.fillStyle = col;
            ctx.fillText(`${lvl.toFixed(3)} (${price.toFixed(prec)})`, leftX + 4, ly - 3);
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
        ctx.strokeStyle = 'rgba(120, 123, 134, 0.6)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.stroke();
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));

        const impulse = d.p2.price - d.p1.price;
        const leftX = x3;
        const rightX = d.extendRight ? plotRight : Math.max(x3 + 160, w * 0.88);
        FIB_EXT_LEVELS.forEach((lvl) => {
          const price = d.p3.price + impulse * lvl;
          const ly = priceToY(price);
          if (ly === null) return;
          ctx.strokeStyle = d.color;
          ctx.beginPath();
          ctx.moveTo(leftX, ly);
          ctx.lineTo(rightX, ly);
          ctx.stroke();
          if (d.showPriceLabels !== false) {
            ctx.fillStyle = d.color;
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
          ctx.fillStyle = d.color;
          ctx.fillText(String(m), lx + 3, 24);
        });
      } else if (
        d.type === 'fibfan' ||
        d.type === 'fibspeed' ||
        d.type === 'gannfan'
      ) {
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
            ? [0.125, 0.25, 0.333, 0.5, 1, 2, 3, 4]
            : [0.236, 0.382, 0.5, 0.618, 0.786, 1];
        const dx = x2 - x1 || 1;
        const dy = y2 - y1;
        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
        ratios.forEach((r) => {
          const tx = x1 + dx * 3;
          const ty = y1 + dy * r * 3;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(tx, ty);
          ctx.stroke();
        });
      } else if (d.type === 'fibarc' || d.type === 'fibspiral') {
        const x1 = timeToX(d.p1.time);
        const y1 = priceToY(d.p1.price);
        const x2 = timeToX(d.p2.time);
        const y2 = priceToY(d.p2.price);
        if (x1 === null || y1 === null || x2 === null || y2 === null) {
          ctx.restore();
          return;
        }
        const radius = Math.max(12, Math.hypot(x2 - x1, y2 - y1));
        ctx.strokeStyle = d.color;
        ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
        [0.382, 0.5, 0.618, 1].forEach((r) => {
          ctx.beginPath();
          ctx.arc(x1, y1, radius * r, 0, d.type === 'fibspiral' ? Math.PI * 1.65 : Math.PI * 2);
          ctx.stroke();
        });
      } else if (
        d.type === 'rect' ||
        d.type === 'rect90' ||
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

        if (d.type === 'gannbox' || d.type === 'gannsquare') {
          ctx.strokeStyle = hexToRgba(d.color, 0.6);
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          [0.25, 0.5, 0.75].forEach((frac) => {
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
        ctx.setLineDash(getDashArray(d.borderStyle ?? d.lineStyle, 'solid'));
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        if (d.fillVisible !== false) ctx.fill();
        if (d.borderVisible !== false) ctx.stroke();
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

        // Pattern wave vertex labels
        if (
          d.type === 'elliott_impulse' ||
          d.type === 'elliott_corr' ||
          d.type === 'headshoulders'
        ) {
          const labels =
            d.type === 'elliott_impulse'
              ? ['0', '1', '2', '3', '4', '5']
              : d.type === 'elliott_corr'
              ? ['0', 'A', 'B', 'C']
              : ['LS', 'N1', 'H', 'N2', 'RS'];
          coords.forEach((c, idx) => {
            const lbl = labels[idx] ?? String(idx);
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
            ctx.strokeStyle = d.color;
            ctx.setLineDash(getDashArray(d.lineStyle, 'solid'));
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            drawBadge(x2, y2, d.text, '#1e2534');
            ctx.restore();
            return;
          }
        }
        drawBadge(x1, y1, d.text, '#1e2534');
      } else if (d.type === 'long' || d.type === 'short') {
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
        const rw = Math.max(48, Math.abs(x2 - x1));
        const posAlpha = Math.max(0.08, Math.min(0.65, (d.fillOpacity ?? 20) / 100));

        const tpTop = Math.min(yEntry, yTp);
        const tpH = Math.abs(yTp - yEntry);
        ctx.fillStyle = hexToRgba(chartSettings.upColor, posAlpha);
        ctx.fillRect(rx, tpTop, rw, tpH);

        const slTop = Math.min(yEntry, ySl);
        const slH = Math.abs(ySl - yEntry);
        ctx.fillStyle = hexToRgba(chartSettings.downColor, posAlpha);
        ctx.fillRect(rx, slTop, rw, slH);

        // Crisp border & entry divider line matching TradingView
        ctx.lineWidth = 1;
        ctx.setLineDash([]);
        ctx.strokeStyle = hexToRgba(chartSettings.upColor, 0.7);
        ctx.strokeRect(rx, tpTop, rw, tpH);
        ctx.strokeStyle = hexToRgba(chartSettings.downColor, 0.7);
        ctx.strokeRect(rx, slTop, rw, slH);

        ctx.strokeStyle = '#9aa3b5';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(rx, yEntry);
        ctx.lineTo(rx + rw, yEntry);
        ctx.stroke();

        if (d.showStats !== false) {
          const reward = Math.abs(d.tpPrice - d.entry.price);
          const risk = Math.abs(d.entry.price - d.slPrice) || 0.0001;
          const rr = reward / risk;
          const tpPct = d.entry.price ? (reward / d.entry.price) * 100 : 0;
          const slPct = d.entry.price ? (risk / d.entry.price) * 100 : 0;

          // Centered Risk/reward ratio pill along entry line (matching screen recording)
          const rrText = `Risk/reward ratio: ${rr.toFixed(2)}`;
          ctx.font = '600 11px "Plus Jakarta Sans", -apple-system, sans-serif';
          const tw = ctx.measureText(rrText).width;
          const pw = tw + 16;
          const ph = 20;
          const px = rx + rw / 2 - pw / 2;
          const py = yEntry - ph / 2;
          ctx.fillStyle = chartSettings.upColor;
          ctx.beginPath();
          ctx.roundRect(px, py, pw, ph, 4);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillText(rrText, px + 8, py + 13.5);

          if (isSelected) {
            drawBadge(rx + 4, yTp + (yTp < yEntry ? 16 : -6), `Target: +${tpPct.toFixed(2)}%`, chartSettings.upColor);
            drawBadge(rx + 4, ySl + (ySl > yEntry ? -6 : 16), `Stop: -${slPct.toFixed(2)}%`, chartSettings.downColor);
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
  }, [
    chart,
    chartSettings.scalePosition,
    drawSessionBreaks,
    drawVolumeProfiles,
    drawAsianSessions,
    drawAlertsPositionsEvents,
    visibleDrawings,
    drawingsHidden,
    selectedDrawingId,
    draftPoints,
    cursorPoint,
    drawingTool,
    brushPoints,
    measureBox,
    timeframeSeconds,
    drawSingle,
  ]);

  useEffect(() => {
    redraw();
  }, [redraw, candles]);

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
    scalePosition: chartSettings.scalePosition,
    getDrawingHandles,
    hitTestDrawing,
    xyToPoint,
    onUpdateDrawing,
    timeToLogical,
    logicalToTime,
    priceToY,
  });
  latestDragCtxRef.current = {
    selectedDrawing,
    visibleDrawings,
    drawingsLocked,
    scalePosition: chartSettings.scalePosition,
    getDrawingHandles,
    hitTestDrawing,
    xyToPoint,
    onUpdateDrawing,
    timeToLogical,
    logicalToTime,
    priceToY,
  };

  // Capture-phase selection, flexible drag-move/resize (unless locked), and right-click context menu
  useEffect(() => {
    const selectMode = isSelectionTool(drawingTool);
    const hostEl = canvasRef.current?.parentElement?.parentElement as HTMLElement | null;
    if (!selectMode || !hostEl || drawingsHidden) {
      dragRef.current = null;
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
      return { rect, plotLeft, plotRight, h: rect.height };
    };

    const resolveTargetAt = (x: number, y: number, bounds: { plotLeft: number; plotRight: number; h: number }) => {
      const { selectedDrawing: sel, visibleDrawings: vis, drawingsLocked: lockedAll, getDrawingHandles: getHandles, hitTestDrawing: hitTest } =
        latestDragCtxRef.current;
      if (sel && !lockedAll && !sel.locked) {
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

    const onCapturePointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('.gebeya-drawing-ui')) return;
      setContextMenu(null);

      const bounds = getPlotBounds();
      if (!bounds) return;
      const x = e.clientX - bounds.rect.left;
      const y = e.clientY - bounds.rect.top;
      if (x < bounds.plotLeft || x > bounds.plotRight || y < 0 || y > bounds.h) return;

      const hit = resolveTargetAt(x, y, bounds);
      if (!hit) {
        setSelectedDrawingId(null);
        return;
      }

      setSelectedDrawingId(hit.drawing.id);

      const { drawingsLocked: lockedAll, xyToPoint: toPoint } = latestDragCtxRef.current;
      if (lockedAll || hit.drawing.locked) return;

      const logicalRaw = chart ? chart.timeScale().coordinateToLogical(x) : null;
      if (hit.kind === 'handle') {
        const pt = toPoint(x, y, true);
        if (!pt) return;
        e.stopPropagation();
        e.preventDefault();
        dragRef.current = {
          mode: 'handle',
          drawingId: hit.drawing.id,
          handleKey: hit.handleKey,
          startPoint: pt,
          startLogical: logicalRaw !== null ? Number(logicalRaw) : 0,
          startY: y,
          orig: hit.drawing,
        };
        hostEl.style.cursor = 'grabbing';
      } else {
        const pt = toPoint(x, y, false);
        if (!pt || logicalRaw === null) return;
        e.stopPropagation();
        e.preventDefault();
        dragRef.current = {
          mode: 'move',
          drawingId: hit.drawing.id,
          startPoint: pt,
          startLogical: Number(logicalRaw),
          startY: y,
          orig: hit.drawing,
        };
        hostEl.style.cursor = 'grabbing';
      }
    };

    // Block lightweight-charts' internal mousedown/touchstart pan handlers when dragging a drawing
    const onCaptureMouseOrTouchDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.gebeya-drawing-ui')) return;
      if (dragRef.current) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      if ('button' in e && e.button !== 0) return;
      const bounds = getPlotBounds();
      if (!bounds) return;
      const clientX = 'touches' in e ? e.touches[0]?.clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0]?.clientY : e.clientY;
      if (clientX === undefined || clientY === undefined) return;
      const x = clientX - bounds.rect.left;
      const y = clientY - bounds.rect.top;
      if (x < bounds.plotLeft || x > bounds.plotRight || y < 0 || y > bounds.h) return;

      const hit = resolveTargetAt(x, y, bounds);
      const { drawingsLocked: lockedAll } = latestDragCtxRef.current;
      if (hit && !lockedAll && !hit.drawing.locked) {
        e.stopPropagation();
        e.preventDefault();
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.gebeya-drawing-ui')) return;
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
      const drag = dragRef.current;
      const bounds = getPlotBounds();
      if (!bounds) return;
      const x = e.clientX - bounds.rect.left;
      const y = e.clientY - bounds.rect.top;

      if (!drag) {
        const target = e.target as HTMLElement | null;
        if (
          target?.closest('.gebeya-drawing-ui') ||
          x < bounds.plotLeft ||
          x > bounds.plotRight ||
          y < 0 ||
          y > bounds.h
        ) {
          if (hostEl.style.cursor) hostEl.style.cursor = '';
          return;
        }
        const hit = resolveTargetAt(x, y, bounds);
        if (!hit) {
          if (hostEl.style.cursor) hostEl.style.cursor = '';
        } else if (latestDragCtxRef.current.drawingsLocked || hit.drawing.locked) {
          hostEl.style.cursor = 'not-allowed';
        } else if (hit.kind === 'handle') {
          hostEl.style.cursor = 'pointer';
        } else {
          hostEl.style.cursor = 'grab';
        }
        return;
      }

      e.stopPropagation();
      const {
        xyToPoint: toPoint,
        onUpdateDrawing: updateFn,
        timeToLogical: toLogical,
        logicalToTime: toTime,
        priceToY: toY,
        drawingsLocked: lockedAll,
      } = latestDragCtxRef.current;

      if (lockedAll || drag.orig.locked) {
        dragRef.current = null;
        hostEl.style.cursor = '';
        return;
      }

      if (drag.mode === 'handle' && drag.handleKey) {
        const pt = toPoint(x, y, true);
        if (!pt) return;
        updateFn(updateDrawingHandle(drag.orig, drag.handleKey, pt));
      } else {
        const pt = toPoint(x, y, false);
        const curLogical = chart ? chart.timeScale().coordinateToLogical(x) : null;
        if (!pt || curLogical === null) return;

        const dLogical = Number(curLogical) - drag.startLogical;
        const dy = y - drag.startY;
        const dpFallback = pt.price - drag.startPoint.price;

        const moveTimeOnly = (time: number): number => {
          const origLog = toLogical(time);
          if (origLog === null) return time + (pt.time - drag.startPoint.time);
          return toTime(origLog + dLogical) ?? time;
        };

        const movePriceOnly = (price: number): number => {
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

    const onCaptureBlockWhileDragging = (e: Event) => {
      if (dragRef.current) {
        e.stopPropagation();
        if (e.cancelable) e.preventDefault();
      }
    };

    const onWindowPointerUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        hostEl.style.cursor = '';
      }
    };

    hostEl.addEventListener('pointerdown', onCapturePointerDown, true);
    hostEl.addEventListener('mousedown', onCaptureMouseOrTouchDown, true);
    hostEl.addEventListener('touchstart', onCaptureMouseOrTouchDown, { capture: true, passive: false });
    hostEl.addEventListener('contextmenu', onContextMenu, true);
    window.addEventListener('pointermove', onWindowPointerMove, true);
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
      window.removeEventListener('pointermove', onWindowPointerMove, true);
      window.removeEventListener('mousemove', onCaptureBlockWhileDragging, true);
      window.removeEventListener('touchmove', onCaptureBlockWhileDragging, true);
      window.removeEventListener('pointerup', onWindowPointerUp, true);
      window.removeEventListener('pointercancel', onWindowPointerUp, true);
      window.removeEventListener('mouseup', onWindowPointerUp, true);
      window.removeEventListener('blur', onWindowPointerUp);
      hostEl.style.cursor = '';
      dragRef.current = null;
    };
  }, [drawingTool, drawingsHidden, chart, series]);

  const isInteractive = !isSelectionTool(drawingTool);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isInteractive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (drawingTool === 'eraser') {
      if (drawingsLocked) return;
      const hitId = hitTestDrawing(x, y);
      if (hitId) onRemoveDrawing(hitId);
      return;
    }

    if (drawingsLocked && drawingTool !== 'measure') return;

    const pt = xyToPoint(x, y, true);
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
      } else {
        setMeasureBox({ p1: draftPoints[0], p2: pt });
        setDraftPoints([]);
      }
      return;
    }

    if (isPolyTool(drawingTool)) {
      const maxPts =
        drawingTool === 'elliott_impulse'
          ? 6
          : drawingTool === 'elliott_corr'
          ? 4
          : drawingTool === 'headshoulders'
          ? 5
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
        setSelectedDrawingId(createdId);
        finishPlacement();
      } else {
        setDraftPoints(next);
        setCursorPoint(pt);
      }
      return;
    }

    if (isTwoPointTool(drawingTool)) {
      if (draftPoints.length === 0) {
        setDraftPoints([pt]);
        setCursorPoint(pt);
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
        setSelectedDrawingId(createdId);
        finishPlacement();
      }
      return;
    }

    if (drawingTool === 'callout') {
      if (draftPoints.length === 0) {
        setDraftPoints([pt]);
        setCursorPoint(pt);
      } else {
        setTextModal({ x, y, p1: draftPoints[0], p2: pt, mode: 'callout' });
        setTextValue('');
        setDraftPoints([]);
      }
      return;
    }

    if (drawingTool === 'long' || drawingTool === 'short') {
      if (draftPoints.length === 0) {
        setDraftPoints([pt]);
        setCursorPoint(pt);
      } else {
        const p1 = draftPoints[0];
        const isLong = drawingTool === 'long';
        const diff = Math.abs(pt.price - p1.price) || p1.price * 0.005;
        const tpPrice = isLong ? p1.price + diff : p1.price - diff;
        const slPrice = isLong ? p1.price - diff * 0.5 : p1.price + diff * 0.5;
        const createdId = `${drawingTool}-${Date.now()}`;
        onAddDrawing({
          id: createdId,
          type: drawingTool,
          entry: p1,
          endTime: pt.time === p1.time ? p1.time + timeframeSeconds * 12 : pt.time,
          tpPrice,
          slPrice,
          color: isLong ? chartSettings.upColor : chartSettings.downColor,
          createdInterval: timeframe,
        });
        setDraftPoints([]);
        setSelectedDrawingId(createdId);
        finishPlacement();
      }
      return;
    }

    if (isThreePointTool(drawingTool)) {
      if (draftPoints.length < 2) {
        setDraftPoints((prev) => [...prev, pt]);
        setCursorPoint(pt);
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
    const pt = xyToPoint(x, y, true);
    if (!pt) return;

    if (isBrushing && (drawingTool === 'brush' || drawingTool === 'highlighter')) {
      setBrushPoints((prev) => [...prev, pt]);
      return;
    }

    if (draftPoints.length > 0) {
      setCursorPoint(pt);
    }
  };

  const handlePointerUp = () => {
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
      : isPolyTool(drawingTool)
      ? `Click points (${draftPoints.length}) · Press Enter or Finish`
      : isThreePointTool(drawingTool)
      ? `Point ${draftPoints.length + 1} of 3`
      : isInteractive && draftPoints.length === 1
      ? 'Click second point to place'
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
      selectedDrawing.type === 'gannsquare');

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

      {/* Selected Drawing Draggable Floating Properties Toolbar (TradingView Precision) */}
      {selectedDrawing && !drawingsHidden && (
        <div
          ref={floatBarRef}
          onPointerDown={(e) => e.stopPropagation()}
          style={
            floatBarPos
              ? { left: floatBarPos.x, top: floatBarPos.y }
              : { top: 10, left: '50%', transform: 'translateX(-50%)' }
          }
          className="gebeya-drawing-ui glass-menu pointer-events-auto absolute z-30 flex items-center gap-1 px-1.5 py-1 rounded-[var(--radius-md)] max-w-[94%] select-none"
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
            className="w-4 h-6 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-grab active:cursor-grabbing touch-none shrink-0"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </div>

          {/* Quick Template Switcher */}
          <div className="relative" ref={tplMenuRef}>
            <button
              type="button"
              title="Drawing templates"
              aria-label="Drawing templates"
              onClick={() => setBarTplOpen((v) => !v)}
              className={`w-6 h-6 rounded-[5px] flex items-center justify-center cursor-pointer transition-colors ${
                barTplOpen
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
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

          <div className="h-4 w-px bg-[var(--border-subtle)] mx-0.5 shrink-0" />

          {/* Primary Color + Opacity */}
          <ColorPickerPopover
            compact
            ariaLabel="Drawing color"
            value={selectedDrawing.color}
            opacity={selectedDrawing.opacity ?? 100}
            onOpacityChange={(opacity) => onUpdateDrawing({ ...selectedDrawing, opacity })}
            onChange={(color) => onUpdateDrawing({ ...selectedDrawing, color })}
          />

          {/* Fill Color + Opacity for shapes/channels/fib */}
          {hasShapeFill && (
            <ColorPickerPopover
              compact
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

          {/* Visual SVG Line Thickness & Style Pickers */}
          {selectedDrawing.type !== 'text' &&
            selectedDrawing.type !== 'callout' &&
            selectedDrawing.type !== 'emoji' && (
              <>
                <StrokeWidthPicker
                  compact
                  value={selectedDrawing.lineWidth ?? 1.5}
                  onChange={(lineWidth) => onUpdateDrawing({ ...selectedDrawing, lineWidth })}
                />
                <StrokeStylePicker
                  compact
                  value={selectedDrawing.lineStyle ?? 'solid'}
                  onChange={(lineStyle) => onUpdateDrawing({ ...selectedDrawing, lineStyle })}
                />
              </>
            )}

          {(selectedDrawing.type === 'text' || selectedDrawing.type === 'callout') && (
            <>
              <div className="h-4 w-px bg-[var(--border-subtle)] mx-0.5 shrink-0" />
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
                className="w-6 h-6 rounded-[5px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <div className="h-4 w-px bg-[var(--border-subtle)] mx-0.5 shrink-0" />

          {/* Settings Gear */}
          <button
            type="button"
            title="Settings..."
            aria-label="Drawing properties"
            onClick={() => setObjectModalId(selectedDrawing.id)}
            className="w-6 h-6 rounded-[5px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          {/* Lock Toggle */}
          <button
            type="button"
            title={selectedDrawing.locked ? 'Unlock' : 'Lock'}
            aria-label="Toggle lock this drawing"
            onClick={() =>
              onUpdateDrawing({ ...selectedDrawing, locked: !selectedDrawing.locked })
            }
            className={`w-6 h-6 rounded-[5px] flex items-center justify-center cursor-pointer transition-colors ${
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
              className="w-6 h-6 rounded-[5px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--color-bear)] hover:bg-[var(--color-bear)]/15 cursor-pointer"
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
              className={`w-6 h-6 rounded-[5px] flex items-center justify-center cursor-pointer transition-colors ${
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
            className="w-5 h-6 rounded-[5px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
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

      {contextMenu && (
        <DrawingContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          drawing={contextMenu.drawing}
          onClose={() => setContextMenu(null)}
          onOpenSettings={() => setObjectModalId(contextMenu.drawing.id)}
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
        />
      )}

      {objectModalDrawing && (
        <DrawingObjectModal
          drawing={objectModalDrawing}
          symbolId={symbolId}
          currentTimeframe={timeframe}
          onClose={() => setObjectModalId(null)}
        />
      )}
    </div>
  );
};
