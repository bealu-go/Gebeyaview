import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ColorType,
  CrosshairMode,
  IChartApi,
  IPriceLine,
  ISeriesApi,
  LineStyle,
  MouseEventParams,
  PriceScaleMode,
  TickMarkType,
  Time,
  createChart,
} from 'lightweight-charts';
import {
  AsianSessionSettings,
  AssetClass,
  Candle,
  ChartDrawing,
  ChartSettings,
  ChartType,
  CompareOverlayItem,
  CustomChartEvent,
  DataSourceMode,
  DrawingToolMode,
  ForexFactoryEvent,
  IndicatorColorSettings,
  IndicatorSettings,
  PineScriptItem,
  PriceAlert,
  ReplayTrade,
  SimulatedPosition,
  ThemeMode,
  Timeframe,
} from '../../types/market';
import {
  getInstrumentById,
  loadHistoricalCandlesWithMeta,
} from '../../data/providers/ProviderRegistry';
import { formatWithPrecision, transformCandlesForType } from '../../utils/chartTransforms';
import { evaluateFormulaPlots } from '../../utils/formulaEngine';
import {
  computeATR,
  computeAwesomeOscillator,
  computeBollinger,
  computeCCI,
  computeDonchian,
  computeEMA,
  computeHMA,
  computeKeltner,
  computeMACD,
  computeOBV,
  computeParabolicSAR,
  computePivotLevel,
  computeRSI,
  computeSMA,
  computeStochastic,
  computeSupertrend,
  computeVWAP,
  computeWMA,
  computeWilliamsR,
  precisionFor,
} from '../../utils/indicators';
import {
  TimezoneId,
  formatEthiopianTime,
  formatTimeInZone,
  getTimezoneOption,
} from '../../utils/timezone';
import { DrawingOverlayCanvas } from './DrawingOverlayCanvas';

interface LightweightChartCanvasProps {
  symbolId: string;
  symbolLabel?: string;
  displayName?: string;
  assetClass?: AssetClass;
  timeframe: Timeframe;
  candles: Candle[];
  timeframeSeconds: number;
  theme: ThemeMode;
  timezoneId: TimezoneId;
  chartType: ChartType;
  showVolume: boolean;
  chartSettings: ChartSettings;
  indicators: IndicatorSettings;
  indicatorColors: IndicatorColorSettings;
  asianSessionSettings: AsianSessionSettings;
  scripts?: PineScriptItem[];
  alerts?: PriceAlert[];
  positions?: SimulatedPosition[];
  customEvents?: CustomChartEvent[];
  economicEvents?: ForexFactoryEvent[];
  drawingTool: DrawingToolMode;
  stayInDrawingMode: boolean;
  drawings: ChartDrawing[];
  drawingsLocked: boolean;
  drawingsHidden: boolean;
  indicatorsHidden?: boolean;
  fitSignal: number;
  zoomRequest: { seq: number; dir: 'in' | 'out' } | null;
  panRequest?: { seq: number; bars: number } | null;
  goToTimeRequest?: { seq: number; timeSec: number } | null;
  rangeRequest?: { seq: number; rangeId: '1D' | '5D' | '1M' | '3M' | '6M' | 'YTD' | '1Y' | '5Y' | 'ALL' } | null;
  replayTrades?: ReplayTrade[];
  syncedCrosshairTime?: number | null;
  onCrosshairTimeChange?: (timeSec: number | null) => void;
  onAddDrawing: (drawing: ChartDrawing) => void;
  onUpdateDrawing: (drawing: ChartDrawing) => void;
  onRemoveDrawing: (id: string) => void;
  onReorderDrawing: (id: string, action: 'front' | 'back' | 'up' | 'down') => void;
  onUndoDrawing: () => void;
  onRedoDrawing?: () => void;
  onSetDrawingTool: (tool: DrawingToolMode) => void;
  onReversePosition?: (id: string) => void;
  onHoverCandle: (candle: Candle | null, prevCandle: Candle | null) => void;
  onChartContextMenu?: (info: { x: number; y: number; price: number; time: number }) => void;
  dataSource?: DataSourceMode;
  lowBandwidth?: boolean;
  compareSymbols?: CompareOverlayItem[];
  onQuickAlert?: (price: number) => void;
  onOpenSymbolSettings?: () => void;
  onOpenOrderTicketAtPrice?: (price: number) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatDateByMode(d: Date, mode: ChartSettings['dateFormat']): string {
  const yyyy = d.getUTCFullYear();
  const yy = String(yyyy).slice(-2);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  if (mode === 'YYYY-MM-DD') return `${yyyy}-${mm}-${dd}`;
  if (mode === 'DD/MM/YY') return `${dd}/${mm}/${yy}`;
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function formatClockByMode(
  d: Date,
  timeFormat: ChartSettings['timeFormat'],
  showSeconds: boolean
): string {
  const h24 = d.getUTCHours();
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  const sec = String(d.getUTCSeconds()).padStart(2, '0');
  if (timeFormat === '12h') {
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 || 12;
    return showSeconds ? `${h12}:${min}:${sec} ${ampm}` : `${h12}:${min} ${ampm}`;
  }
  const hh = String(h24).padStart(2, '0');
  return showSeconds ? `${hh}:${min}:${sec}` : `${hh}:${min}`;
}

function buildTickFormatter(
  timezoneId: TimezoneId,
  chartSettings: ChartSettings
) {
  return (time: Time, tickMarkType: TickMarkType) => {
    const utcSec = Number(time);
    const tz = getTimezoneOption(timezoneId);
    if (tz.isEthiopianClock) {
      const et = formatEthiopianTime(utcSec);
      if (
        tickMarkType === TickMarkType.Year ||
        tickMarkType === TickMarkType.Month ||
        tickMarkType === TickMarkType.DayOfMonth
      ) {
        return et.dateStr;
      }
      return et.fullStr;
    }

    const d = new Date((utcSec + tz.offsetHours * 3600) * 1000);
    if (tickMarkType === TickMarkType.Year) return String(d.getUTCFullYear());
    if (tickMarkType === TickMarkType.Month) return MONTHS[d.getUTCMonth()];
    if (tickMarkType === TickMarkType.DayOfMonth) {
      const base = formatDateByMode(d, chartSettings.dateFormat);
      return chartSettings.showWeekdays
        ? `${WEEKDAYS[d.getUTCDay()]} ${base}`
        : base;
    }
    return formatClockByMode(d, chartSettings.timeFormat, chartSettings.showSeconds);
  };
}

function mapScaleMode(mode: ChartSettings['scaleMode']): PriceScaleMode {
  switch (mode) {
    case 'log':
      return PriceScaleMode.Logarithmic;
    case 'percentage':
      return PriceScaleMode.Percentage;
    case 'indexed100':
      return PriceScaleMode.IndexedTo100;
    default:
      return PriceScaleMode.Normal;
  }
}

function mapLineStyle(style: ChartSettings['crosshairStyle']): LineStyle {
  switch (style) {
    case 'solid':
      return LineStyle.Solid;
    case 'dotted':
      return LineStyle.Dotted;
    default:
      return LineStyle.Dashed;
  }
}

export const LightweightChartCanvas: React.FC<LightweightChartCanvasProps> = ({
  symbolId,
  symbolLabel,
  displayName,
  assetClass,
  timeframe,
  candles,
  timeframeSeconds,
  theme,
  timezoneId,
  chartType,
  showVolume,
  chartSettings,
  indicators,
  indicatorColors,
  asianSessionSettings,
  scripts = [],
  alerts = [],
  positions = [],
  customEvents = [],
  economicEvents = [],
  drawingTool,
  stayInDrawingMode,
  drawings,
  drawingsLocked,
  drawingsHidden,
  indicatorsHidden = false,
  fitSignal,
  zoomRequest,
  panRequest,
  goToTimeRequest,
  rangeRequest,
  replayTrades = [],
  syncedCrosshairTime = null,
  onCrosshairTimeChange,
  onAddDrawing,
  onUpdateDrawing,
  onRemoveDrawing,
  onReorderDrawing,
  onUndoDrawing,
  onRedoDrawing,
  onSetDrawingTool,
  onReversePosition,
  onHoverCandle,
  onChartContextMenu,
  dataSource = 'auto',
  lowBandwidth = false,
  compareSymbols = [],
  onQuickAlert,
  onOpenSymbolSettings,
  onOpenOrderTicketAtPrice,
}) => {
  const mainContainerRef = useRef<HTMLDivElement>(null);
  const rsiContainerRef = useRef<HTMLDivElement>(null);
  const macdContainerRef = useRef<HTMLDivElement>(null);
  const stochContainerRef = useRef<HTMLDivElement>(null);
  const cciContainerRef = useRef<HTMLDivElement>(null);
  const williamsContainerRef = useRef<HTMLDivElement>(null);
  const atrContainerRef = useRef<HTMLDivElement>(null);
  const obvContainerRef = useRef<HTMLDivElement>(null);
  const aoContainerRef = useRef<HTMLDivElement>(null);

  const mainChartRef = useRef<IChartApi | null>(null);
  const rsiChartRef = useRef<IChartApi | null>(null);
  const macdChartRef = useRef<IChartApi | null>(null);
  const stochChartRef = useRef<IChartApi | null>(null);
  const cciChartRef = useRef<IChartApi | null>(null);
  const williamsChartRef = useRef<IChartApi | null>(null);
  const atrChartRef = useRef<IChartApi | null>(null);
  const obvChartRef = useRef<IChartApi | null>(null);
  const aoChartRef = useRef<IChartApi | null>(null);

  const [mainChartApi, setMainChartApi] = useState<IChartApi | null>(null);
  const [mainSeriesApi, setMainSeriesApi] = useState<
    ISeriesApi<'Candlestick' | 'Bar' | 'Line' | 'Area' | 'Baseline'> | null
  >(null);

  const mainSeriesRef = useRef<
    ISeriesApi<'Candlestick' | 'Bar' | 'Line' | 'Area' | 'Baseline'> | null
  >(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);

  // Overlay indicator series refs
  const sma20Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const sma50Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const sma200Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const ema9Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const ema20Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const ema50Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const wma20Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const hma20Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const bbUpperRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bbLowerRef = useRef<ISeriesApi<'Line'> | null>(null);
  const kcUpperRef = useRef<ISeriesApi<'Line'> | null>(null);
  const kcLowerRef = useRef<ISeriesApi<'Line'> | null>(null);
  const dcUpperRef = useRef<ISeriesApi<'Line'> | null>(null);
  const dcLowerRef = useRef<ISeriesApi<'Line'> | null>(null);
  const vwapRef = useRef<ISeriesApi<'Line'> | null>(null);
  const psarRef = useRef<ISeriesApi<'Line'> | null>(null);
  const supertrendRef = useRef<ISeriesApi<'Line'> | null>(null);
  const scriptLinesRef = useRef<ISeriesApi<'Line'>[]>([]);
  const compareSeriesRef = useRef<Map<string, ISeriesApi<'Line'>>>(new Map());
  const [compareCandlesMap, setCompareCandlesMap] = useState<Record<string, Candle[]>>({});
  const priceLinesRef = useRef<IPriceLine[]>([]);

  // Sub-pane series refs
  const rsiSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const macdLineRef = useRef<ISeriesApi<'Line'> | null>(null);
  const macdSignalRef = useRef<ISeriesApi<'Line'> | null>(null);
  const macdHistRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const stochKRef = useRef<ISeriesApi<'Line'> | null>(null);
  const stochDRef = useRef<ISeriesApi<'Line'> | null>(null);
  const cciSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const williamsSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const atrSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const obvSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const aoSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);

  const candlesRef = useRef<Candle[]>(candles);
  candlesRef.current = candles;
  const onCrosshairTimeChangeRef = useRef(onCrosshairTimeChange);
  onCrosshairTimeChangeRef.current = onCrosshairTimeChange;
  const isExternalCrosshairRef = useRef(false);

  const sessionCandles = useMemo(() => {
    if (
      chartSettings.dataAdjustment === 'regular' &&
      !chartSettings.showExtendedHours &&
      assetClass &&
      assetClass !== 'Crypto' &&
      timeframeSeconds < 86400 &&
      candles.length > 0
    ) {
      const filtered = candles.filter((c) => {
        const d = new Date((c.time - 5 * 3600) * 1000);
        const mins = d.getUTCHours() * 60 + d.getUTCMinutes();
        return mins >= 9 * 60 + 30 && mins <= 16 * 60;
      });
      if (filtered.length >= 10) return filtered;
    }
    return candles;
  }, [candles, chartSettings.dataAdjustment, chartSettings.showExtendedHours, assetClass, timeframeSeconds]);

  const transformedCandles = useMemo(
    () => transformCandlesForType(sessionCandles, chartType),
    [sessionCandles, chartType]
  );

  const themeColors = useMemo(() => {
    const dark = theme === 'dark';
    const defaultBg = dark ? '#0b0e14' : '#ffffff';
    const defaultBg2 = dark ? '#131722' : '#eef2f7';
    const fallbackGrid =
      chartSettings.gridColor ||
      (dark ? 'rgba(38, 47, 66, 0.42)' : 'rgba(214, 220, 230, 0.55)');
    return {
      bg: chartSettings.customBgColor || defaultBg,
      bg2: chartSettings.customBgColor2 || defaultBg2,
      text: chartSettings.scaleTextColor || (dark ? '#9aa3b5' : '#4c5567'),
      vertGrid: chartSettings.vertGridColor || fallbackGrid,
      horzGrid: chartSettings.horzGridColor || fallbackGrid,
      border: dark ? '#1e2534' : '#e5e9f0',
      crosshair: chartSettings.crosshairColor || (dark ? '#687287' : '#788296'),
      crossLabel: dark ? '#252e42' : '#1e2534',
    };
  }, [
    theme,
    chartSettings.customBgColor,
    chartSettings.customBgColor2,
    chartSettings.scaleTextColor,
    chartSettings.gridColor,
    chartSettings.vertGridColor,
    chartSettings.horzGridColor,
    chartSettings.crosshairColor,
  ]);

  const layoutBg = useMemo(() => {
    return chartSettings.bgType === 'gradient'
      ? {
          type: ColorType.VerticalGradient as const,
          topColor: themeColors.bg,
          bottomColor: themeColors.bg2,
        }
      : {
          type: ColorType.Solid as const,
          color: themeColors.bg,
        };
  }, [chartSettings.bgType, themeColors.bg, themeColors.bg2]);

  const enabledScripts = useMemo(
    () => scripts.filter((s) => s.enabled),
    [scripts]
  );

  // Create main chart instance once (attributionLogo: false ensures no TradingView logo)
  useEffect(() => {
    const el = mainContainerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight,
      layout: {
        background: layoutBg,
        textColor: themeColors.text,
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: chartSettings.scaleFontSize,
        attributionLogo: false,
      },
      localization: {
        timeFormatter: (time: Time) => formatTimeInZone(Number(time), timezoneId),
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: chartSettings.showSeconds,
        borderColor: themeColors.border,
        rightOffset: chartSettings.rightOffsetBars,
        barSpacing: chartSettings.barSpacing,
        tickMarkFormatter: buildTickFormatter(timezoneId, chartSettings),
      },
      rightPriceScale: {
        visible: chartSettings.scalePosition === 'right',
        borderColor: themeColors.border,
      },
      leftPriceScale: {
        visible: chartSettings.scalePosition === 'left',
        borderColor: themeColors.border,
      },
      crosshair: {
        mode:
          chartSettings.magnetMode !== 'off'
            ? CrosshairMode.Magnet
            : CrosshairMode.Normal,
        vertLine: {
          color: themeColors.crosshair,
          labelBackgroundColor: themeColors.crossLabel,
          width: 1,
          style: mapLineStyle(chartSettings.crosshairStyle),
        },
        horzLine: {
          color: themeColors.crosshair,
          labelBackgroundColor: themeColors.crossLabel,
          width: 1,
          style: mapLineStyle(chartSettings.crosshairStyle),
        },
      },
      grid: {
        vertLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'vert',
          color: themeColors.vertGrid,
        },
        horzLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'horz',
          color: themeColors.horzGrid,
        },
      },
      handleScale: {
        axisDoubleClickReset: {
          time: true,
          price: true,
        },
        axisPressedMouseMove: {
          time: true,
          price: true,
        },
        mouseWheel: true,
        pinch: true,
      },
    });

    mainChartRef.current = chart;
    setMainChartApi(chart);

    const ro = new ResizeObserver(() => {
      if (!mainContainerRef.current) return;
      chart.applyOptions({
        width: mainContainerRef.current.clientWidth,
        height: mainContainerRef.current.clientHeight,
      });
    });
    ro.observe(el);

    const handleCrosshair = (param: MouseEventParams<Time>) => {
      const list = candlesRef.current;
      if (!param || param.time === undefined || list.length === 0) {
        onHoverCandle(null, null);
        if (!isExternalCrosshairRef.current) onCrosshairTimeChangeRef.current?.(null);
        return;
      }
      const t = Number(param.time);
      if (!isExternalCrosshairRef.current) {
        onCrosshairTimeChangeRef.current?.(t);
      }
      const idx = list.findIndex((c) => c.time === t);
      if (idx >= 0) {
        onHoverCandle(list[idx], idx > 0 ? list[idx - 1] : null);
      } else {
        onHoverCandle(null, null);
      }
    };

    chart.subscribeCrosshairMove(handleCrosshair);

    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshair);
      ro.disconnect();
      chart.remove();
      mainChartRef.current = null;
      setMainChartApi(null);
      mainSeriesRef.current = null;
      setMainSeriesApi(null);
      volumeSeriesRef.current = null;
      sma20Ref.current = null;
      sma50Ref.current = null;
      sma200Ref.current = null;
      ema9Ref.current = null;
      ema20Ref.current = null;
      ema50Ref.current = null;
      wma20Ref.current = null;
      hma20Ref.current = null;
      bbUpperRef.current = null;
      bbLowerRef.current = null;
      kcUpperRef.current = null;
      kcLowerRef.current = null;
      dcUpperRef.current = null;
      dcLowerRef.current = null;
      vwapRef.current = null;
      psarRef.current = null;
      supertrendRef.current = null;
      scriptLinesRef.current = [];
      compareSeriesRef.current.clear();
      priceLinesRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Apply Canvas, Crosshair, TimeScale, and PriceScale options dynamically
  useEffect(() => {
    const chart = mainChartRef.current;
    if (!chart) return;

    const lineStyle = mapLineStyle(chartSettings.crosshairStyle);
    const scaleId = chartSettings.scalePosition;
    const hideCrosshairLines = drawingTool === 'arrow_cursor' || drawingTool === 'dot';
    const hasCompare = (compareSymbols ?? []).some((c) => c.visible);

    chart.applyOptions({
      layout: {
        background: layoutBg,
        textColor: themeColors.text,
        fontSize: chartSettings.scaleFontSize,
        attributionLogo: false,
      },
      localization: {
        timeFormatter: (time: Time) => {
          const tz = getTimezoneOption(timezoneId);
          if (tz.isEthiopianClock) return formatTimeInZone(Number(time), timezoneId);
          const d = new Date((Number(time) + tz.offsetHours * 3600) * 1000);
          return `${formatDateByMode(d, chartSettings.dateFormat)} · ${formatClockByMode(
            d,
            chartSettings.timeFormat,
            chartSettings.showSeconds
          )}`;
        },
      },
      timeScale: {
        borderColor: themeColors.border,
        secondsVisible: chartSettings.showSeconds,
        rightOffset: chartSettings.rightOffsetBars,
        barSpacing: chartSettings.barSpacing,
        tickMarkFormatter: buildTickFormatter(timezoneId, chartSettings),
      },
      rightPriceScale: {
        visible:
          scaleId === 'right' ||
          chartSettings.scalesStackMode === 'stack_right' ||
          (hasCompare && chartSettings.scalesStackMode !== 'stack_left'),
        borderColor: themeColors.border,
      },
      leftPriceScale: {
        visible:
          scaleId === 'left' ||
          chartSettings.scalesStackMode === 'stack_left',
        borderColor: themeColors.border,
      },
      grid: {
        vertLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'vert',
          color: themeColors.vertGrid,
        },
        horzLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'horz',
          color: themeColors.horzGrid,
        },
      },
      crosshair: {
        mode:
          chartSettings.magnetMode !== 'off'
            ? CrosshairMode.Magnet
            : CrosshairMode.Normal,
        vertLine: {
          visible: !hideCrosshairLines,
          color: themeColors.crosshair,
          labelBackgroundColor: themeColors.crossLabel,
          style: lineStyle,
        },
        horzLine: {
          visible: !hideCrosshairLines,
          color: themeColors.crosshair,
          labelBackgroundColor: themeColors.crossLabel,
          style: lineStyle,
        },
      },
    });

    chart.priceScale(scaleId).applyOptions({
      mode: mapScaleMode(chartSettings.scaleMode),
      invertScale: chartSettings.invertScale,
      autoScale: chartSettings.lockPriceToBarRatio ? false : chartSettings.autoScale,
      scaleMargins: {
        top: chartSettings.marginTop / 100,
        bottom:
          (showVolume
            ? Math.max(chartSettings.marginBottom, 18)
            : chartSettings.marginBottom) / 100,
      },
    });
  }, [layoutBg, themeColors, timezoneId, chartSettings, showVolume, drawingTool, compareSymbols]);

  // Fetch comparison symbol candles
  useEffect(() => {
    if (!compareSymbols || compareSymbols.length === 0) return;
    let cancelled = false;
    for (const cmp of compareSymbols) {
      if (!cmp.visible) continue;
      const inst = getInstrumentById(cmp.symbolId);
      loadHistoricalCandlesWithMeta(inst, timeframe, dataSource, lowBandwidth)
        .then((res) => {
          if (cancelled) return;
          setCompareCandlesMap((prev) => ({
            ...prev,
            [`${cmp.symbolId}:${timeframe}`]: res.candles,
          }));
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [compareSymbols, timeframe, dataSource, lowBandwidth]);

  // Sync multi-symbol % comparison series
  useEffect(() => {
    const chart = mainChartRef.current;
    if (!chart) return;
    const activeMap = new Map<string, CompareOverlayItem>();
    for (const cmp of compareSymbols ?? []) {
      if (cmp.visible) activeMap.set(cmp.symbolId, cmp);
    }

    for (const [symId, ser] of compareSeriesRef.current.entries()) {
      if (!activeMap.has(symId)) {
        try {
          chart.removeSeries(ser);
        } catch {
          // ignore
        }
        compareSeriesRef.current.delete(symId);
      }
    }

    if (activeMap.size === 0) return;

    const compareScaleId =
      chartSettings.scalesStackMode === 'stack_left'
        ? 'left'
        : chartSettings.scalesStackMode === 'stack_right'
        ? 'right'
        : 'compare';

    chart.priceScale(compareScaleId).applyOptions({
      mode: PriceScaleMode.Percentage,
      visible: true,
      scaleMargins: {
        top: chartSettings.marginTop / 100,
        bottom:
          (showVolume
            ? Math.max(chartSettings.marginBottom, 18)
            : chartSettings.marginBottom) / 100,
      },
    });

    const minTime = candles.length > 0 ? candles[0].time : 0;
    for (const [symId, cmp] of activeMap.entries()) {
      let ser = compareSeriesRef.current.get(symId);
      if (!ser) {
        ser = chart.addLineSeries({
          priceScaleId: compareScaleId,
          color: cmp.color,
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: true,
          title: getInstrumentById(symId).symbol,
        });
        compareSeriesRef.current.set(symId, ser);
      } else {
        ser.applyOptions({ color: cmp.color, priceScaleId: compareScaleId });
      }
      const data = compareCandlesMap[`${symId}:${timeframe}`] ?? [];
      const sliced = minTime > 0 ? data.filter((c) => c.time >= minTime) : data;
      ser.setData(sliced.map((c) => ({ time: c.time as Time, value: c.close })));
    }
  }, [
    compareSymbols,
    compareCandlesMap,
    timeframe,
    candles,
    chartSettings.marginTop,
    chartSettings.marginBottom,
    chartSettings.scalesStackMode,
    showVolume,
    mainChartApi,
  ]);

  // Rebuild main & overlay series
  useEffect(() => {
    const chart = mainChartRef.current;
    if (!chart) return;

    const removeIf = (ref: React.MutableRefObject<ISeriesApi<any> | null>) => {
      if (ref.current) {
        try {
          chart.removeSeries(ref.current);
        } catch {
          // ignore
        }
        ref.current = null;
      }
    };

    removeIf(mainSeriesRef);
    removeIf(volumeSeriesRef);
    removeIf(sma20Ref);
    removeIf(sma50Ref);
    removeIf(sma200Ref);
    removeIf(ema9Ref);
    removeIf(ema20Ref);
    removeIf(ema50Ref);
    removeIf(wma20Ref);
    removeIf(hma20Ref);
    removeIf(bbUpperRef);
    removeIf(bbLowerRef);
    removeIf(kcUpperRef);
    removeIf(kcLowerRef);
    removeIf(dcUpperRef);
    removeIf(dcLowerRef);
    removeIf(vwapRef);
    removeIf(psarRef);
    removeIf(supertrendRef);
    for (const sl of scriptLinesRef.current) {
      try {
        chart.removeSeries(sl);
      } catch {
        // ignore
      }
    }
    scriptLinesRef.current = [];
    priceLinesRef.current = [];

    const scaleId = chartSettings.scalePosition;
    const indicatorScaleId =
      chartSettings.scalesStackMode === 'stack_left'
        ? 'left'
        : chartSettings.scalesStackMode === 'stack_right'
        ? 'right'
        : scaleId;
    const seriesAxisTitle = chartSettings.showSymbolScaleLabel
      ? chartSettings.symbolLabelFormat === 'name'
        ? displayName || symbolLabel || symbolId
        : symbolLabel || symbolId
      : '';

    if (showVolume) {
      volumeSeriesRef.current = chart.addHistogramSeries({
        priceFormat: { type: 'volume' },
        priceScaleId: 'volume',
        lastValueVisible: false,
        priceLineVisible: false,
      });
      chart.priceScale('volume').applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
    }

    const bodyUp = chartSettings.bodyVisible ? chartSettings.upColor : 'transparent';
    const bodyDown = chartSettings.bodyVisible ? chartSettings.downColor : 'transparent';

    if (
      chartType === 'candles' ||
      chartType === 'heikin_ashi' ||
      chartType === 'renko' ||
      chartType === 'kagi' ||
      chartType === 'line_break'
    ) {
      mainSeriesRef.current = chart.addCandlestickSeries({
        priceScaleId: scaleId,
        title: seriesAxisTitle,
        upColor: bodyUp,
        downColor: bodyDown,
        borderVisible: chartSettings.borderVisible,
        borderUpColor: chartSettings.borderUpColor,
        borderDownColor: chartSettings.borderDownColor,
        wickVisible: chartSettings.wickVisible,
        wickUpColor: chartSettings.wickUpColor,
        wickDownColor: chartSettings.wickDownColor,
        priceLineVisible: chartSettings.showLastPriceLine,
        priceLineColor: chartSettings.lastPriceLineColor || undefined,
        priceLineStyle: mapLineStyle(chartSettings.lastPriceLineStyle),
        lastValueVisible: chartSettings.showLastPriceLabel,
      });
    } else if (chartType === 'hollow') {
      mainSeriesRef.current = chart.addCandlestickSeries({
        priceScaleId: scaleId,
        title: seriesAxisTitle,
        upColor: 'transparent',
        downColor: bodyDown,
        borderVisible: true,
        borderUpColor: chartSettings.borderUpColor || chartSettings.upColor,
        borderDownColor: chartSettings.borderDownColor || chartSettings.downColor,
        wickVisible: chartSettings.wickVisible,
        wickUpColor: chartSettings.wickUpColor || chartSettings.upColor,
        wickDownColor: chartSettings.wickDownColor || chartSettings.downColor,
        priceLineVisible: chartSettings.showLastPriceLine,
        priceLineColor: chartSettings.lastPriceLineColor || undefined,
        priceLineStyle: mapLineStyle(chartSettings.lastPriceLineStyle),
        lastValueVisible: chartSettings.showLastPriceLabel,
      });
    } else if (chartType === 'bar') {
      mainSeriesRef.current = chart.addBarSeries({
        priceScaleId: scaleId,
        title: seriesAxisTitle,
        upColor: chartSettings.upColor,
        downColor: chartSettings.downColor,
        priceLineVisible: chartSettings.showLastPriceLine,
        priceLineColor: chartSettings.lastPriceLineColor || undefined,
        priceLineStyle: mapLineStyle(chartSettings.lastPriceLineStyle),
        lastValueVisible: chartSettings.showLastPriceLabel,
      });
    } else if (chartType === 'baseline') {
      const baseP = candlesRef.current[0]?.close ?? 0;
      mainSeriesRef.current = chart.addBaselineSeries({
        priceScaleId: scaleId,
        title: seriesAxisTitle,
        baseValue: { type: 'price', price: baseP },
        topLineColor: chartSettings.upColor,
        topFillColor1: `${chartSettings.upColor}44`,
        topFillColor2: `${chartSettings.upColor}05`,
        bottomLineColor: chartSettings.downColor,
        bottomFillColor1: `${chartSettings.downColor}05`,
        bottomFillColor2: `${chartSettings.downColor}44`,
        lineWidth: 2,
        priceLineVisible: chartSettings.showLastPriceLine,
        priceLineColor: chartSettings.lastPriceLineColor || undefined,
        priceLineStyle: mapLineStyle(chartSettings.lastPriceLineStyle),
        lastValueVisible: chartSettings.showLastPriceLabel,
      });
    } else if (chartType === 'line') {
      mainSeriesRef.current = chart.addLineSeries({
        priceScaleId: scaleId,
        title: seriesAxisTitle,
        color: '#2962ff',
        lineWidth: 2,
        priceLineVisible: chartSettings.showLastPriceLine,
        priceLineColor: chartSettings.lastPriceLineColor || undefined,
        priceLineStyle: mapLineStyle(chartSettings.lastPriceLineStyle),
        lastValueVisible: chartSettings.showLastPriceLabel,
      });
    } else {
      mainSeriesRef.current = chart.addAreaSeries({
        priceScaleId: scaleId,
        title: seriesAxisTitle,
        lineColor: '#2962ff',
        topColor: 'rgba(41, 98, 255, 0.30)',
        bottomColor: 'rgba(41, 98, 255, 0.02)',
        lineWidth: 2,
        priceLineVisible: chartSettings.showLastPriceLine,
        priceLineColor: chartSettings.lastPriceLineColor || undefined,
        priceLineStyle: mapLineStyle(chartSettings.lastPriceLineStyle),
        lastValueVisible: chartSettings.showLastPriceLabel,
      });
    }
    setMainSeriesApi(mainSeriesRef.current);

    chart.priceScale(scaleId).applyOptions({
      mode: mapScaleMode(chartSettings.scaleMode),
      invertScale: chartSettings.invertScale,
      autoScale: chartSettings.lockPriceToBarRatio ? false : chartSettings.autoScale,
      scaleMargins: {
        top: chartSettings.marginTop / 100,
        bottom:
          (showVolume
            ? Math.max(chartSettings.marginBottom, 18)
            : chartSettings.marginBottom) / 100,
      },
    });

    const addOverlayLine = (
      color: string,
      lineStyle = LineStyle.Solid,
      width: 1 | 2 | 3 | 4 = 1
    ) =>
      chart.addLineSeries({
        priceScaleId: indicatorScaleId,
        color,
        lineWidth: width,
        lineStyle,
        priceLineVisible: false,
        lastValueVisible: chartSettings.showIndicatorScaleLabels,
        ...(chartSettings.scalePriceOnly
          ? { autoscaleInfoProvider: () => null }
          : {}),
      });

    if (!indicatorsHidden) {
      if (indicators.sma20) sma20Ref.current = addOverlayLine(indicatorColors.sma20);
      if (indicators.sma50) sma50Ref.current = addOverlayLine(indicatorColors.sma50);
      if (indicators.sma200) sma200Ref.current = addOverlayLine(indicatorColors.sma200);
      if (indicators.ema9) ema9Ref.current = addOverlayLine(indicatorColors.ema9);
      if (indicators.ema20) ema20Ref.current = addOverlayLine(indicatorColors.ema20);
      if (indicators.ema50) ema50Ref.current = addOverlayLine(indicatorColors.ema50);
      if (indicators.wma20) wma20Ref.current = addOverlayLine(indicatorColors.wma20);
      if (indicators.hma20) hma20Ref.current = addOverlayLine(indicatorColors.hma20);
      if (indicators.vwap) vwapRef.current = addOverlayLine(indicatorColors.vwap);
      if (indicators.bollinger) {
        bbUpperRef.current = addOverlayLine(indicatorColors.bollinger, LineStyle.Dashed);
        bbLowerRef.current = addOverlayLine(indicatorColors.bollinger, LineStyle.Dashed);
      }
      if (indicators.keltner) {
        kcUpperRef.current = addOverlayLine(indicatorColors.keltner, LineStyle.Dotted);
        kcLowerRef.current = addOverlayLine(indicatorColors.keltner, LineStyle.Dotted);
      }
      if (indicators.donchian) {
        dcUpperRef.current = addOverlayLine(indicatorColors.donchian, LineStyle.Solid);
        dcLowerRef.current = addOverlayLine(indicatorColors.donchian, LineStyle.Solid);
      }
      if (indicators.psar) {
        psarRef.current = addOverlayLine(indicatorColors.psar, LineStyle.Dotted, 2);
      }
      if (indicators.supertrend) {
        supertrendRef.current = addOverlayLine(indicatorColors.supertrend, LineStyle.Solid, 2);
      }

      // Enabled custom AST formula script lines
      const scriptPalette = ['#f59e0b', '#06b6d4', '#ec4899', '#84cc16'];
      let colorIdx = 0;
      for (const sc of enabledScripts) {
        const lineCount = Math.max(1, Math.min(4, sc.code.split('\n').length));
        for (let i = 0; i < lineCount; i++) {
          scriptLinesRef.current.push(
            addOverlayLine(scriptPalette[colorIdx % scriptPalette.length], LineStyle.Solid, 2)
          );
          colorIdx++;
        }
      }
    }
  }, [
    indicatorsHidden,
    chartType,
    showVolume,
    chartSettings.scalePosition,
    chartSettings.scalesStackMode,
    chartSettings.showSymbolScaleLabel,
    chartSettings.symbolLabelFormat,
    chartSettings.lockPriceToBarRatio,
    symbolId,
    symbolLabel,
    displayName,
    chartSettings.bodyVisible,
    chartSettings.upColor,
    chartSettings.downColor,
    chartSettings.borderVisible,
    chartSettings.borderUpColor,
    chartSettings.borderDownColor,
    chartSettings.wickVisible,
    chartSettings.wickUpColor,
    chartSettings.wickDownColor,
    chartSettings.showLastPriceLine,
    chartSettings.lastPriceLineColor,
    chartSettings.lastPriceLineStyle,
    chartSettings.showLastPriceLabel,
    chartSettings.showIndicatorScaleLabels,
    chartSettings.scalePriceOnly,
    chartSettings.scaleMode,
    chartSettings.invertScale,
    chartSettings.autoScale,
    chartSettings.marginTop,
    chartSettings.marginBottom,
    indicators.sma20,
    indicators.sma50,
    indicators.sma200,
    indicators.ema9,
    indicators.ema20,
    indicators.ema50,
    indicators.wma20,
    indicators.hma20,
    indicators.bollinger,
    indicators.keltner,
    indicators.donchian,
    indicators.vwap,
    indicators.psar,
    indicators.supertrend,
    indicatorColors,
    enabledScripts,
  ]);

  // Populate main chart data, overlays, price lines, and custom script curves
  useEffect(() => {
    const mainSeries = mainSeriesRef.current;
    if (!mainSeries || transformedCandles.length === 0) return;

    const lastPrice = transformedCandles[transformedCandles.length - 1].close;
    const precMode = chartSettings.precisionMode;
    const minMove = precMode.startsWith('1/')
      ? 1 / (Number(precMode.slice(2)) || 8)
      : precMode === 'auto'
      ? Math.pow(10, -precisionFor(lastPrice))
      : Math.pow(10, -Math.min(15, Number(precMode)));

    mainSeries.applyOptions({
      priceFormat: {
        type: 'custom',
        minMove,
        formatter: (p: number) => formatWithPrecision(p, precMode),
      },
      ...(chartSettings.lockPriceToBarRatio
        ? {
            autoscaleInfoProvider: () => {
              const range = mainChartRef.current?.timeScale().getVisibleLogicalRange();
              const span = range ? Math.max(8, range.to - range.from) : 80;
              const barsSlice = transformedCandles.slice(
                Math.max(0, Math.floor(range?.from ?? 0)),
                Math.min(transformedCandles.length, Math.ceil(range?.to ?? transformedCandles.length))
              );
              const mid =
                barsSlice.length > 0
                  ? (Math.max(...barsSlice.map((b) => b.high)) +
                      Math.min(...barsSlice.map((b) => b.low))) *
                    0.5
                  : lastPrice;
              const unit = Math.max(minMove * 4, lastPrice * 0.0005);
              const halfH = span * Math.max(0.01, chartSettings.priceToBarRatio) * unit * 0.5;
              return { priceRange: { minValue: mid - halfH, maxValue: mid + halfH } };
            },
          }
        : { autoscaleInfoProvider: undefined }),
    });

    if (
      chartType === 'candles' ||
      chartType === 'hollow' ||
      chartType === 'bar' ||
      chartType === 'heikin_ashi' ||
      chartType === 'renko' ||
      chartType === 'kagi' ||
      chartType === 'line_break'
    ) {
      const usePrevClose = chartSettings.colorBasedOnPrevClose;
      (mainSeries as ISeriesApi<'Candlestick' | 'Bar'>).setData(
        transformedCandles.map((c, idx) => {
          const prevC = idx > 0 ? transformedCandles[idx - 1].close : c.open;
          const isUp = usePrevClose ? c.close >= prevC : c.close >= c.open;
          if (!usePrevClose) {
            return {
              time: c.time as Time,
              open: c.open,
              high: c.high,
              low: c.low,
              close: c.close,
            };
          }
          const bodyClr = chartSettings.bodyVisible
            ? isUp
              ? chartSettings.upColor
              : chartSettings.downColor
            : 'transparent';
          return {
            time: c.time as Time,
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
            color: chartType === 'hollow' && isUp ? 'transparent' : bodyClr,
            borderColor: isUp ? chartSettings.borderUpColor : chartSettings.borderDownColor,
            wickColor: isUp ? chartSettings.wickUpColor : chartSettings.wickDownColor,
          };
        })
      );
    } else if (chartType === 'baseline') {
      (mainSeries as ISeriesApi<'Baseline'>).applyOptions({
        baseValue: { type: 'price', price: transformedCandles[0].close },
      });
      (mainSeries as ISeriesApi<'Baseline'>).setData(
        transformedCandles.map((c) => ({
          time: c.time as Time,
          value: c.close,
        }))
      );
    } else {
      (mainSeries as ISeriesApi<'Line' | 'Area'>).setData(
        transformedCandles.map((c) => ({
          time: c.time as Time,
          value: c.close,
        }))
      );
    }

    if (volumeSeriesRef.current) {
      volumeSeriesRef.current.setData(
        candles.map((c) => ({
          time: c.time as Time,
          value: c.volume,
          color:
            c.close >= c.open
              ? `${chartSettings.upColor}55`
              : `${chartSettings.downColor}55`,
        }))
      );
    }

    if (sma20Ref.current) {
      sma20Ref.current.setData(
        computeSMA(candles, 20).map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (sma50Ref.current) {
      sma50Ref.current.setData(
        computeSMA(candles, 50).map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (sma200Ref.current) {
      sma200Ref.current.setData(
        computeSMA(candles, 200).map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (ema9Ref.current) {
      ema9Ref.current.setData(
        computeEMA(candles, 9).map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (ema20Ref.current) {
      ema20Ref.current.setData(
        computeEMA(candles, 20).map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (ema50Ref.current) {
      ema50Ref.current.setData(
        computeEMA(candles, 50).map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (wma20Ref.current) {
      wma20Ref.current.setData(
        computeWMA(candles, 20).map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (hma20Ref.current) {
      hma20Ref.current.setData(
        computeHMA(candles, 20).map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (vwapRef.current) {
      vwapRef.current.setData(
        computeVWAP(candles).map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (bbUpperRef.current && bbLowerRef.current) {
      const bb = computeBollinger(candles, 20, 2);
      bbUpperRef.current.setData(
        bb.upper.map((p) => ({ time: p.time as Time, value: p.value }))
      );
      bbLowerRef.current.setData(
        bb.lower.map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (kcUpperRef.current && kcLowerRef.current) {
      const kc = computeKeltner(candles, 20, 1.5);
      kcUpperRef.current.setData(
        kc.upper.map((p) => ({ time: p.time as Time, value: p.value }))
      );
      kcLowerRef.current.setData(
        kc.lower.map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (dcUpperRef.current && dcLowerRef.current) {
      const dc = computeDonchian(candles, 20);
      dcUpperRef.current.setData(
        dc.upper.map((p) => ({ time: p.time as Time, value: p.value }))
      );
      dcLowerRef.current.setData(
        dc.lower.map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (psarRef.current) {
      psarRef.current.setData(
        computeParabolicSAR(candles).map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (supertrendRef.current) {
      supertrendRef.current.setData(
        computeSupertrend(candles).map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }

    // Script series curves via safe AST evaluator
    let lineCursor = 0;
    for (const sc of enabledScripts) {
      const evaluated = evaluateFormulaPlots(candles, sc.code);
      const slots = Math.max(1, Math.min(4, sc.code.split('\n').length));
      for (let sIdx = 0; sIdx < slots; sIdx++) {
        const ser = scriptLinesRef.current[lineCursor++];
        if (!ser) continue;
        const plot = evaluated[sIdx];
        if (plot) {
          ser.setData(plot.points.map((p) => ({ time: p.time as Time, value: p.value })));
        } else {
          ser.setData([]);
        }
      }
    }

    // Replay Entry & Exit markers
    const replayMarkers: {
      time: Time;
      position: 'belowBar' | 'aboveBar';
      color: string;
      shape: 'arrowUp' | 'arrowDown';
      text: string;
    }[] = [];
    for (const tr of replayTrades) {
      if (tr.symbolId !== symbolId) continue;
      replayMarkers.push({
        time: tr.entryTime as Time,
        position: tr.side === 'long' ? 'belowBar' : 'aboveBar',
        color: tr.side === 'long' ? chartSettings.upColor : chartSettings.downColor,
        shape: tr.side === 'long' ? 'arrowUp' : 'arrowDown',
        text: tr.side === 'long' ? 'BUY' : 'SELL',
      });
      if (tr.exitTime !== undefined) {
        replayMarkers.push({
          time: tr.exitTime as Time,
          position: tr.side === 'long' ? 'aboveBar' : 'belowBar',
          color: '#f59e0b',
          shape: tr.side === 'long' ? 'arrowDown' : 'arrowUp',
          text: 'EXIT',
        });
      }
    }
    replayMarkers.sort((a, b) => Number(a.time) - Number(b.time));
    try {
      mainSeries.setMarkers(replayMarkers);
    } catch {
      // ignore if series doesn't support markers in current mode
    }

    // Clear & re-apply High/Low, Prev Close, Bid/Ask, and Pivot price lines
    for (const pl of priceLinesRef.current) {
      try {
        mainSeries.removePriceLine(pl);
      } catch {
        // ignore
      }
    }
    priceLinesRef.current = [];

    if (chartSettings.showHighLowLines && candles.length > 0) {
      let maxH = -Infinity;
      let minL = Infinity;
      for (const c of candles) {
        if (c.high > maxH) maxH = c.high;
        if (c.low < minL) minL = c.low;
      }
      priceLinesRef.current.push(
        mainSeries.createPriceLine({
          price: maxH,
          color: chartSettings.highLineColor || chartSettings.upColor,
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: chartSettings.showHighLowLabels,
          title: 'High',
        }),
        mainSeries.createPriceLine({
          price: minL,
          color: chartSettings.lowLineColor || chartSettings.downColor,
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: chartSettings.showHighLowLabels,
          title: 'Low',
        })
      );
    }

    if (chartSettings.showPrevCloseLine && candles.length > 1) {
      const lastDay = Math.floor(candles[candles.length - 1].time / 86400);
      let prevClose = candles[candles.length - 2].close;
      for (let i = candles.length - 2; i >= 0; i--) {
        if (Math.floor(candles[i].time / 86400) < lastDay) {
          prevClose = candles[i].close;
          break;
        }
      }
      priceLinesRef.current.push(
        mainSeries.createPriceLine({
          price: prevClose,
          color: chartSettings.prevCloseLineColor || '#787b86',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: chartSettings.showPrevCloseLabel,
          title: 'Prev Close',
        })
      );
    }

    if (chartSettings.showBidAskLines && candles.length > 0) {
      const close = candles[candles.length - 1].close;
      const spread = Math.max(close * 0.00025, minMove);
      priceLinesRef.current.push(
        mainSeries.createPriceLine({
          price: close - spread * 0.5,
          color: chartSettings.bidColor || '#2962ff',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: 'Bid',
        }),
        mainSeries.createPriceLine({
          price: close + spread * 0.5,
          color: chartSettings.askColor || '#f23645',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: 'Ask',
        })
      );
    }

    if (indicators.pivots) {
      const piv = computePivotLevel(candles);
      if (piv) {
        priceLinesRef.current.push(
          mainSeries.createPriceLine({
            price: piv.p,
            color: indicatorColors.pivots,
            lineWidth: 1,
            lineStyle: LineStyle.Dashed,
            axisLabelVisible: true,
            title: 'P',
          }),
          mainSeries.createPriceLine({
            price: piv.r1,
            color: chartSettings.upColor,
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            axisLabelVisible: true,
            title: 'R1',
          }),
          mainSeries.createPriceLine({
            price: piv.s1,
            color: chartSettings.downColor,
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            axisLabelVisible: true,
            title: 'S1',
          })
        );
      }
    }
  }, [candles, transformedCandles, chartType, chartSettings, indicators, indicatorColors, enabledScripts, replayTrades, symbolId]);

  // Synchronize crosshair position from sibling panes
  useEffect(() => {
    const chart = mainChartRef.current;
    const ser = mainSeriesRef.current;
    if (!chart || !ser) return;
    isExternalCrosshairRef.current = true;
    try {
      if (syncedCrosshairTime === null) {
        chart.clearCrosshairPosition();
      } else if (candles.length > 0) {
        let best = candles[0];
        let minDiff = Math.abs(candles[0].time - syncedCrosshairTime);
        for (let i = 1; i < candles.length; i++) {
          const d = Math.abs(candles[i].time - syncedCrosshairTime);
          if (d < minDiff) {
            minDiff = d;
            best = candles[i];
          }
        }
        chart.setCrosshairPosition(best.close, best.time as Time, ser);
      }
    } catch {
      // ignore chart crosshair bounds
    } finally {
      isExternalCrosshairRef.current = false;
    }
  }, [syncedCrosshairTime, candles]);

  // Fit content on symbol change or Fit click (or pin to left on interval change)
  useEffect(() => {
    if (candles.length === 0) return;
    const charts = [
      mainChartRef.current,
      rsiChartRef.current,
      macdChartRef.current,
      stochChartRef.current,
      cciChartRef.current,
      williamsChartRef.current,
      atrChartRef.current,
      obvChartRef.current,
      aoChartRef.current,
    ];
    if (chartSettings.pinToLeftOnInterval) {
      mainChartRef.current?.timeScale().setVisibleLogicalRange({
        from: 0,
        to: Math.min(candles.length, 90),
      });
    } else {
      charts.forEach((c) => c?.timeScale().fitContent());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolId, fitSignal]);

  // Zoom In / Zoom Out from left toolbar or keyboard (+/-)
  useEffect(() => {
    if (!zoomRequest || !mainChartRef.current) return;
    const range = mainChartRef.current.timeScale().getVisibleLogicalRange();
    if (!range) return;
    const span = range.to - range.from;
    const factor = zoomRequest.dir === 'in' ? 0.78 : 1.28;
    const nextSpan = Math.max(8, Math.min(candles.length + 80, span * factor));
    const rightAnchor = range.to;
    mainChartRef.current.timeScale().setVisibleLogicalRange({
      from: rightAnchor - nextSpan,
      to: rightAnchor,
    });
  }, [zoomRequest, candles.length]);

  // Keyboard bar panning (ArrowLeft / ArrowRight / Ctrl+Arrow)
  useEffect(() => {
    if (!panRequest || !mainChartRef.current || candles.length === 0) return;
    const range = mainChartRef.current.timeScale().getVisibleLogicalRange();
    if (!range) return;
    const span = range.to - range.from;
    const minFrom = -Math.max(10, span * 0.5);
    const maxTo = candles.length - 1 + Math.max(16, chartSettings.rightOffsetBars ?? 6);
    let nextFrom = range.from + panRequest.bars;
    let nextTo = range.to + panRequest.bars;
    if (nextFrom < minFrom) {
      nextFrom = minFrom;
      nextTo = minFrom + span;
    }
    if (nextTo > maxTo) {
      nextTo = maxTo;
      nextFrom = maxTo - span;
    }
    mainChartRef.current.timeScale().setVisibleLogicalRange({
      from: nextFrom,
      to: nextTo,
    });
  }, [panRequest, candles.length, chartSettings.rightOffsetBars]);

  // Go to Date & Time navigation (Alt+G)
  useEffect(() => {
    if (!goToTimeRequest || !mainChartRef.current || candles.length === 0) return;
    const targetSec = goToTimeRequest.timeSec;
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < candles.length; i++) {
      const diff = Math.abs(candles[i].time - targetSec);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    const range = mainChartRef.current.timeScale().getVisibleLogicalRange();
    const span = range ? Math.max(20, range.to - range.from) : 80;
    const half = span * 0.5;
    mainChartRef.current.timeScale().setVisibleLogicalRange({
      from: bestIdx - half,
      to: bestIdx + half,
    });
  }, [goToTimeRequest, candles]);

  // Quick Time-Range zoom presets (1D, 5D, 1M, 3M, 6M, YTD, 1Y, 5Y, ALL)
  useEffect(() => {
    if (!rangeRequest || !mainChartRef.current || candles.length === 0) return;
    const chart = mainChartRef.current;
    const lastSec = candles[candles.length - 1].time;
    const id = rangeRequest.rangeId;
    if (id === 'ALL') {
      chart.timeScale().fitContent();
      return;
    }
    const nowD = new Date(lastSec * 1000);
    const ytdStart = Math.floor(Date.UTC(nowD.getUTCFullYear(), 0, 1) / 1000);
    const secMap: Record<Exclude<typeof id, 'ALL'>, number> = {
      '1D': 86400,
      '5D': 86400 * 5,
      '1M': 86400 * 30,
      '3M': 86400 * 90,
      '6M': 86400 * 180,
      'YTD': Math.max(86400, lastSec - ytdStart),
      '1Y': 86400 * 365,
      '5Y': 86400 * 365 * 5,
    };
    const lookbackSec = secMap[id];
    const targetFromTime = lastSec - lookbackSec;
    let fromIdx = candles.findIndex((c) => c.time >= targetFromTime);
    if (fromIdx < 0) fromIdx = 0;
    // Ensure at least 12 bars visible so chart doesn't over-zoom into a single candle
    const maxFrom = Math.max(0, candles.length - 12);
    fromIdx = Math.min(fromIdx, maxFrom);
    chart.timeScale().setVisibleLogicalRange({
      from: fromIdx,
      to: candles.length - 1 + (chartSettings.rightOffsetBars ?? 6),
    });
  }, [rangeRequest, candles, chartSettings.rightOffsetBars]);

  const visibleSubpanes = [
    indicators.rsi14 && 'rsi14',
    indicators.macd && 'macd',
    indicators.stochastic && 'stochastic',
    indicators.cci20 && 'cci20',
    indicators.williamsR && 'williamsR',
    indicators.atr14 && 'atr14',
    indicators.obv && 'obv',
    indicators.ao && 'ao',
  ].filter(Boolean) as string[];
  const lastSubpane = visibleSubpanes[visibleSubpanes.length - 1] ?? null;

  const createSubChart = (el: HTMLDivElement, showTimeAxis: boolean) =>
    createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight,
      layout: {
        background: layoutBg,
        textColor: themeColors.text,
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 10,
        attributionLogo: false,
      },
      localization: {
        timeFormatter: (time: Time) => formatTimeInZone(Number(time), timezoneId),
      },
      timeScale: {
        visible: showTimeAxis,
        timeVisible: true,
        borderColor: themeColors.border,
        tickMarkFormatter: buildTickFormatter(timezoneId, chartSettings),
      },
      rightPriceScale: {
        visible: chartSettings.scalePosition === 'right',
        borderColor: themeColors.border,
      },
      leftPriceScale: {
        visible: chartSettings.scalePosition === 'left',
        borderColor: themeColors.border,
      },
      grid: {
        vertLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'vert',
          color: themeColors.vertGrid,
        },
        horzLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'horz',
          color: themeColors.horzGrid,
        },
      },
    });

  // RSI Sub-pane
  useEffect(() => {
    if (!indicators.rsi14) return;
    const el = rsiContainerRef.current;
    if (!el) return;
    const chart = createSubChart(el, lastSubpane === 'rsi14');
    const line = chart.addLineSeries({
      priceScaleId: chartSettings.scalePosition,
      color: indicatorColors.rsi14,
      lineWidth: 1,
      priceFormat: { type: 'price', precision: 1, minMove: 0.1 },
    });
    line.createPriceLine({
      price: 70,
      color: 'rgba(242, 54, 69, 0.45)',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: false,
    });
    line.createPriceLine({
      price: 30,
      color: 'rgba(8, 153, 129, 0.45)',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: false,
    });
    rsiChartRef.current = chart;
    rsiSeriesRef.current = line;
    const ro = new ResizeObserver(() => {
      if (rsiContainerRef.current) {
        chart.applyOptions({
          width: rsiContainerRef.current.clientWidth,
          height: rsiContainerRef.current.clientHeight,
        });
      }
    });
    ro.observe(el);
    const syncMain = mainChartRef.current;
    const onRange = (r: { from: number; to: number } | null) => {
      if (r) chart.timeScale().setVisibleLogicalRange(r);
    };
    syncMain?.timeScale().subscribeVisibleLogicalRangeChange(onRange);
    return () => {
      syncMain?.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      ro.disconnect();
      chart.remove();
      rsiChartRef.current = null;
      rsiSeriesRef.current = null;
    };
  }, [indicators.rsi14, indicatorColors.rsi14, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  useEffect(() => {
    if (!rsiSeriesRef.current || candles.length === 0) return;
    rsiSeriesRef.current.setData(
      computeRSI(candles, 14).map((p) => ({ time: p.time as Time, value: p.value }))
    );
    const range = mainChartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) rsiChartRef.current?.timeScale().setVisibleLogicalRange(range);
  }, [candles, indicators.rsi14, indicatorColors.rsi14, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  // MACD Sub-pane
  useEffect(() => {
    if (!indicators.macd) return;
    const el = macdContainerRef.current;
    if (!el) return;
    const chart = createSubChart(el, lastSubpane === 'macd');
    const hist = chart.addHistogramSeries({
      priceScaleId: chartSettings.scalePosition,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const macdLine = chart.addLineSeries({
      priceScaleId: chartSettings.scalePosition,
      color: indicatorColors.macdLine,
      lineWidth: 1,
      priceLineVisible: false,
    });
    const sigLine = chart.addLineSeries({
      priceScaleId: chartSettings.scalePosition,
      color: indicatorColors.macdSignal,
      lineWidth: 1,
      priceLineVisible: false,
    });
    macdChartRef.current = chart;
    macdHistRef.current = hist;
    macdLineRef.current = macdLine;
    macdSignalRef.current = sigLine;
    const ro = new ResizeObserver(() => {
      if (macdContainerRef.current) {
        chart.applyOptions({
          width: macdContainerRef.current.clientWidth,
          height: macdContainerRef.current.clientHeight,
        });
      }
    });
    ro.observe(el);
    const syncMain = mainChartRef.current;
    const onRange = (r: { from: number; to: number } | null) => {
      if (r) chart.timeScale().setVisibleLogicalRange(r);
    };
    syncMain?.timeScale().subscribeVisibleLogicalRangeChange(onRange);
    return () => {
      syncMain?.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      ro.disconnect();
      chart.remove();
      macdChartRef.current = null;
      macdHistRef.current = null;
      macdLineRef.current = null;
      macdSignalRef.current = null;
    };
  }, [indicators.macd, indicatorColors.macdLine, indicatorColors.macdSignal, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  useEffect(() => {
    if (!macdLineRef.current || !macdSignalRef.current || !macdHistRef.current || candles.length === 0)
      return;
    const macd = computeMACD(candles, 12, 26, 9);
    macdLineRef.current.setData(macd.map((m) => ({ time: m.time as Time, value: m.macd })));
    macdSignalRef.current.setData(macd.map((m) => ({ time: m.time as Time, value: m.signal })));
    macdHistRef.current.setData(
      macd.map((m) => ({
        time: m.time as Time,
        value: m.histogram,
        color:
          m.histogram >= 0
            ? `${chartSettings.upColor}88`
            : `${chartSettings.downColor}88`,
      }))
    );
    const range = mainChartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) macdChartRef.current?.timeScale().setVisibleLogicalRange(range);
  }, [candles, indicators.macd, indicatorColors.macdLine, indicatorColors.macdSignal, lastSubpane, chartSettings.upColor, chartSettings.downColor, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  // Stochastic Sub-pane
  useEffect(() => {
    if (!indicators.stochastic) return;
    const el = stochContainerRef.current;
    if (!el) return;
    const chart = createSubChart(el, lastSubpane === 'stochastic');
    const kLine = chart.addLineSeries({
      priceScaleId: chartSettings.scalePosition,
      color: indicatorColors.stochK,
      lineWidth: 1,
      priceFormat: { type: 'price', precision: 1, minMove: 0.1 },
    });
    const dLine = chart.addLineSeries({
      priceScaleId: chartSettings.scalePosition,
      color: indicatorColors.stochD,
      lineWidth: 1,
      priceFormat: { type: 'price', precision: 1, minMove: 0.1 },
    });
    kLine.createPriceLine({
      price: 80,
      color: 'rgba(242, 54, 69, 0.45)',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: false,
    });
    kLine.createPriceLine({
      price: 20,
      color: 'rgba(8, 153, 129, 0.45)',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: false,
    });
    stochChartRef.current = chart;
    stochKRef.current = kLine;
    stochDRef.current = dLine;
    const ro = new ResizeObserver(() => {
      if (stochContainerRef.current) {
        chart.applyOptions({
          width: stochContainerRef.current.clientWidth,
          height: stochContainerRef.current.clientHeight,
        });
      }
    });
    ro.observe(el);
    const syncMain = mainChartRef.current;
    const onRange = (r: { from: number; to: number } | null) => {
      if (r) chart.timeScale().setVisibleLogicalRange(r);
    };
    syncMain?.timeScale().subscribeVisibleLogicalRangeChange(onRange);
    return () => {
      syncMain?.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      ro.disconnect();
      chart.remove();
      stochChartRef.current = null;
      stochKRef.current = null;
      stochDRef.current = null;
    };
  }, [indicators.stochastic, indicatorColors.stochK, indicatorColors.stochD, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  useEffect(() => {
    if (!stochKRef.current || !stochDRef.current || candles.length === 0) return;
    const stoch = computeStochastic(candles, 14, 3);
    stochKRef.current.setData(stoch.map((p) => ({ time: p.time as Time, value: p.k })));
    stochDRef.current.setData(stoch.map((p) => ({ time: p.time as Time, value: p.d })));
    const range = mainChartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) stochChartRef.current?.timeScale().setVisibleLogicalRange(range);
  }, [candles, indicators.stochastic, indicatorColors.stochK, indicatorColors.stochD, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  // CCI Sub-pane
  useEffect(() => {
    if (!indicators.cci20) return;
    const el = cciContainerRef.current;
    if (!el) return;
    const chart = createSubChart(el, lastSubpane === 'cci20');
    const line = chart.addLineSeries({
      priceScaleId: chartSettings.scalePosition,
      color: indicatorColors.cci20,
      lineWidth: 1,
      priceFormat: { type: 'price', precision: 1, minMove: 0.1 },
    });
    line.createPriceLine({
      price: 100,
      color: 'rgba(242, 54, 69, 0.45)',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: false,
    });
    line.createPriceLine({
      price: -100,
      color: 'rgba(8, 153, 129, 0.45)',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: false,
    });
    cciChartRef.current = chart;
    cciSeriesRef.current = line;
    const ro = new ResizeObserver(() => {
      if (cciContainerRef.current) {
        chart.applyOptions({
          width: cciContainerRef.current.clientWidth,
          height: cciContainerRef.current.clientHeight,
        });
      }
    });
    ro.observe(el);
    const syncMain = mainChartRef.current;
    const onRange = (r: { from: number; to: number } | null) => {
      if (r) chart.timeScale().setVisibleLogicalRange(r);
    };
    syncMain?.timeScale().subscribeVisibleLogicalRangeChange(onRange);
    return () => {
      syncMain?.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      ro.disconnect();
      chart.remove();
      cciChartRef.current = null;
      cciSeriesRef.current = null;
    };
  }, [indicators.cci20, indicatorColors.cci20, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  useEffect(() => {
    if (!cciSeriesRef.current || candles.length === 0) return;
    cciSeriesRef.current.setData(
      computeCCI(candles, 20).map((p) => ({ time: p.time as Time, value: p.value }))
    );
    const range = mainChartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) cciChartRef.current?.timeScale().setVisibleLogicalRange(range);
  }, [candles, indicators.cci20, indicatorColors.cci20, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  // Williams %R Sub-pane
  useEffect(() => {
    if (!indicators.williamsR) return;
    const el = williamsContainerRef.current;
    if (!el) return;
    const chart = createSubChart(el, lastSubpane === 'williamsR');
    const line = chart.addLineSeries({
      priceScaleId: chartSettings.scalePosition,
      color: indicatorColors.williamsR,
      lineWidth: 1,
      priceFormat: { type: 'price', precision: 1, minMove: 0.1 },
    });
    williamsChartRef.current = chart;
    williamsSeriesRef.current = line;
    const ro = new ResizeObserver(() => {
      if (williamsContainerRef.current) {
        chart.applyOptions({
          width: williamsContainerRef.current.clientWidth,
          height: williamsContainerRef.current.clientHeight,
        });
      }
    });
    ro.observe(el);
    const syncMain = mainChartRef.current;
    const onRange = (r: { from: number; to: number } | null) => {
      if (r) chart.timeScale().setVisibleLogicalRange(r);
    };
    syncMain?.timeScale().subscribeVisibleLogicalRangeChange(onRange);
    return () => {
      syncMain?.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      ro.disconnect();
      chart.remove();
      williamsChartRef.current = null;
      williamsSeriesRef.current = null;
    };
  }, [indicators.williamsR, indicatorColors.williamsR, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  useEffect(() => {
    if (!williamsSeriesRef.current || candles.length === 0) return;
    williamsSeriesRef.current.setData(
      computeWilliamsR(candles, 14).map((p) => ({ time: p.time as Time, value: p.value }))
    );
    const range = mainChartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) williamsChartRef.current?.timeScale().setVisibleLogicalRange(range);
  }, [candles, indicators.williamsR, indicatorColors.williamsR, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  // ATR Sub-pane
  useEffect(() => {
    if (!indicators.atr14) return;
    const el = atrContainerRef.current;
    if (!el) return;
    const chart = createSubChart(el, lastSubpane === 'atr14');
    const line = chart.addLineSeries({
      priceScaleId: chartSettings.scalePosition,
      color: indicatorColors.atr14,
      lineWidth: 1,
    });
    atrChartRef.current = chart;
    atrSeriesRef.current = line;
    const ro = new ResizeObserver(() => {
      if (atrContainerRef.current) {
        chart.applyOptions({
          width: atrContainerRef.current.clientWidth,
          height: atrContainerRef.current.clientHeight,
        });
      }
    });
    ro.observe(el);
    const syncMain = mainChartRef.current;
    const onRange = (r: { from: number; to: number } | null) => {
      if (r) chart.timeScale().setVisibleLogicalRange(r);
    };
    syncMain?.timeScale().subscribeVisibleLogicalRangeChange(onRange);
    return () => {
      syncMain?.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      ro.disconnect();
      chart.remove();
      atrChartRef.current = null;
      atrSeriesRef.current = null;
    };
  }, [indicators.atr14, indicatorColors.atr14, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  useEffect(() => {
    if (!atrSeriesRef.current || candles.length === 0) return;
    const lastPrice = candles[candles.length - 1].close;
    const prec = precisionFor(lastPrice);
    atrSeriesRef.current.applyOptions({
      priceFormat: { type: 'price', precision: prec, minMove: Math.pow(10, -prec) },
    });
    atrSeriesRef.current.setData(
      computeATR(candles, 14).map((p) => ({ time: p.time as Time, value: p.value }))
    );
    const range = mainChartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) atrChartRef.current?.timeScale().setVisibleLogicalRange(range);
  }, [candles, indicators.atr14, indicatorColors.atr14, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  // OBV Sub-pane
  useEffect(() => {
    if (!indicators.obv) return;
    const el = obvContainerRef.current;
    if (!el) return;
    const chart = createSubChart(el, lastSubpane === 'obv');
    const line = chart.addLineSeries({
      priceScaleId: chartSettings.scalePosition,
      color: indicatorColors.obv,
      lineWidth: 1,
      priceFormat: { type: 'volume' },
    });
    obvChartRef.current = chart;
    obvSeriesRef.current = line;
    const ro = new ResizeObserver(() => {
      if (obvContainerRef.current) {
        chart.applyOptions({
          width: obvContainerRef.current.clientWidth,
          height: obvContainerRef.current.clientHeight,
        });
      }
    });
    ro.observe(el);
    const syncMain = mainChartRef.current;
    const onRange = (r: { from: number; to: number } | null) => {
      if (r) chart.timeScale().setVisibleLogicalRange(r);
    };
    syncMain?.timeScale().subscribeVisibleLogicalRangeChange(onRange);
    return () => {
      syncMain?.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      ro.disconnect();
      chart.remove();
      obvChartRef.current = null;
      obvSeriesRef.current = null;
    };
  }, [indicators.obv, indicatorColors.obv, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  useEffect(() => {
    if (!obvSeriesRef.current || candles.length === 0) return;
    obvSeriesRef.current.setData(
      computeOBV(candles).map((p) => ({ time: p.time as Time, value: p.value }))
    );
    const range = mainChartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) obvChartRef.current?.timeScale().setVisibleLogicalRange(range);
  }, [candles, indicators.obv, indicatorColors.obv, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  // Awesome Oscillator Sub-pane
  useEffect(() => {
    if (!indicators.ao) return;
    const el = aoContainerRef.current;
    if (!el) return;
    const chart = createSubChart(el, lastSubpane === 'ao');
    const hist = chart.addHistogramSeries({
      priceScaleId: chartSettings.scalePosition,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    aoChartRef.current = chart;
    aoSeriesRef.current = hist;
    const ro = new ResizeObserver(() => {
      if (aoContainerRef.current) {
        chart.applyOptions({
          width: aoContainerRef.current.clientWidth,
          height: aoContainerRef.current.clientHeight,
        });
      }
    });
    ro.observe(el);
    const syncMain = mainChartRef.current;
    const onRange = (r: { from: number; to: number } | null) => {
      if (r) chart.timeScale().setVisibleLogicalRange(r);
    };
    syncMain?.timeScale().subscribeVisibleLogicalRangeChange(onRange);
    return () => {
      syncMain?.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      ro.disconnect();
      chart.remove();
      aoChartRef.current = null;
      aoSeriesRef.current = null;
    };
  }, [indicators.ao, indicatorColors.ao, lastSubpane, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  useEffect(() => {
    if (!aoSeriesRef.current || candles.length === 0) return;
    const pts = computeAwesomeOscillator(candles);
    aoSeriesRef.current.setData(
      pts.map((p, idx) => ({
        time: p.time as Time,
        value: p.value,
        color:
          idx > 0 && p.value >= pts[idx - 1].value
            ? `${chartSettings.upColor}aa`
            : `${chartSettings.downColor}aa`,
      }))
    );
    const range = mainChartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) aoChartRef.current?.timeScale().setVisibleLogicalRange(range);
  }, [candles, indicators.ao, indicatorColors.ao, lastSubpane, chartSettings.upColor, chartSettings.downColor, layoutBg, themeColors, chartSettings.gridMode, chartSettings.scalePosition, timezoneId]);

  return (
    <div className="flex-1 min-h-0 flex flex-col relative">
      <div
        className="flex-1 min-h-[160px] relative"
        onContextMenu={(e) => {
          if (!onChartContextMenu || !mainContainerRef.current || !mainSeriesRef.current) return;
          e.preventDefault();
          const rect = mainContainerRef.current.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          const rawPrice = mainSeriesRef.current.coordinateToPrice(y);
          const price =
            rawPrice !== null && Number.isFinite(Number(rawPrice))
              ? Number(rawPrice)
              : candles[candles.length - 1]?.close ?? 0;
          const logical = mainChartRef.current?.timeScale().coordinateToLogical(x);
          const idx = logical !== null && logical !== undefined ? Math.round(Number(logical)) : candles.length - 1;
          const time =
            idx >= 0 && idx < candles.length
              ? candles[idx].time
              : candles[candles.length - 1]?.time ?? Math.floor(Date.now() / 1000);
          onChartContextMenu({ x: e.clientX, y: e.clientY, price, time });
        }}
      >
        <div ref={mainContainerRef} className="w-full h-full" />
        <DrawingOverlayCanvas
          symbolId={symbolId}
          timeframe={timeframe}
          chart={mainChartApi}
          series={mainSeriesApi}
          candles={sessionCandles}
          timeframeSeconds={timeframeSeconds}
          chartSettings={chartSettings}
          drawingTool={drawingTool}
          stayInDrawingMode={stayInDrawingMode}
          drawings={drawings}
          drawingsLocked={drawingsLocked}
          drawingsHidden={drawingsHidden}
          alerts={alerts}
          positions={positions}
          customEvents={customEvents}
          economicEvents={economicEvents}
          asianSessionEnabled={!indicatorsHidden && indicators.asianSession}
          asianSessionSettings={asianSessionSettings}
          volumeProfileEnabled={!indicatorsHidden && indicators.volumeProfile}
          sessionVolumeProfileEnabled={!indicatorsHidden && indicators.sessionVolumeProfile}
          keyLevelsEnabled={!indicatorsHidden && indicators.keyLevels}
          marketStructureEnabled={!indicatorsHidden && indicators.marketStructure}
          utcOffsetHours={getTimezoneOption(timezoneId).offsetHours}
          onQuickAlertAtPrice={onQuickAlert}
          onOpenSymbolSettings={onOpenSymbolSettings}
          onOpenOrderTicketAtPrice={onOpenOrderTicketAtPrice}
          onAddDrawing={onAddDrawing}
          onUpdateDrawing={onUpdateDrawing}
          onRemoveDrawing={onRemoveDrawing}
          onReorderDrawing={onReorderDrawing}
          onUndoDrawing={onUndoDrawing}
          onRedoDrawing={onRedoDrawing}
          onSetDrawingTool={onSetDrawingTool}
          onReversePosition={onReversePosition}
        />
      </div>

      {!indicatorsHidden && indicators.rsi14 && (
        <div className="h-[92px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            RSI (14)
          </div>
          <div ref={rsiContainerRef} className="w-full h-full" />
        </div>
      )}

      {!indicatorsHidden && indicators.macd && (
        <div className="h-[96px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            MACD (12, 26, 9)
          </div>
          <div ref={macdContainerRef} className="w-full h-full" />
        </div>
      )}

      {!indicatorsHidden && indicators.stochastic && (
        <div className="h-[92px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            Stoch (14, 3)
          </div>
          <div ref={stochContainerRef} className="w-full h-full" />
        </div>
      )}

      {!indicatorsHidden && indicators.cci20 && (
        <div className="h-[88px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            CCI (20)
          </div>
          <div ref={cciContainerRef} className="w-full h-full" />
        </div>
      )}

      {!indicatorsHidden && indicators.williamsR && (
        <div className="h-[88px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            Williams %R (14)
          </div>
          <div ref={williamsContainerRef} className="w-full h-full" />
        </div>
      )}

      {!indicatorsHidden && indicators.atr14 && (
        <div className="h-[88px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            ATR (14)
          </div>
          <div ref={atrContainerRef} className="w-full h-full" />
        </div>
      )}

      {!indicatorsHidden && indicators.obv && (
        <div className="h-[88px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            OBV
          </div>
          <div ref={obvContainerRef} className="w-full h-full" />
        </div>
      )}

      {!indicatorsHidden && indicators.ao && (
        <div className="h-[88px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            Awesome Oscillator
          </div>
          <div ref={aoContainerRef} className="w-full h-full" />
        </div>
      )}
    </div>
  );
};
