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
  Candle,
  ChartDrawing,
  ChartSettings,
  ChartType,
  DrawingToolMode,
  IndicatorColorSettings,
  IndicatorSettings,
  ThemeMode,
} from '../../types/market';
import {
  computeATR,
  computeBollinger,
  computeEMA,
  computeMACD,
  computeRSI,
  computeSMA,
  computeStochastic,
  computeVWAP,
  precisionFor,
} from '../../utils/indicators';
import {
  TimezoneId,
  formatEthiopianTime,
  formatShortClockInZone,
  formatTimeInZone,
  getTimezoneOption,
} from '../../utils/timezone';
import { DrawingOverlayCanvas } from './DrawingOverlayCanvas';

interface LightweightChartCanvasProps {
  symbolId: string;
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
  drawingTool: DrawingToolMode;
  stayInDrawingMode: boolean;
  drawings: ChartDrawing[];
  drawingsLocked: boolean;
  drawingsHidden: boolean;
  fitSignal: number;
  zoomRequest: { seq: number; dir: 'in' | 'out' } | null;
  onAddDrawing: (drawing: ChartDrawing) => void;
  onUpdateDrawing: (drawing: ChartDrawing) => void;
  onRemoveDrawing: (id: string) => void;
  onUndoDrawing: () => void;
  onSetDrawingTool: (tool: DrawingToolMode) => void;
  onHoverCandle: (candle: Candle | null, prevCandle: Candle | null) => void;
}

function buildTickFormatter(timezoneId: TimezoneId) {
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
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    if (tickMarkType === TickMarkType.Year) return String(d.getUTCFullYear());
    if (tickMarkType === TickMarkType.Month) return months[d.getUTCMonth()];
    if (tickMarkType === TickMarkType.DayOfMonth) {
      return `${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
    }
    return formatShortClockInZone(utcSec, timezoneId);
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
  drawingTool,
  stayInDrawingMode,
  drawings,
  drawingsLocked,
  drawingsHidden,
  fitSignal,
  zoomRequest,
  onAddDrawing,
  onUpdateDrawing,
  onRemoveDrawing,
  onUndoDrawing,
  onSetDrawingTool,
  onHoverCandle,
}) => {
  const mainContainerRef = useRef<HTMLDivElement>(null);
  const rsiContainerRef = useRef<HTMLDivElement>(null);
  const macdContainerRef = useRef<HTMLDivElement>(null);
  const stochContainerRef = useRef<HTMLDivElement>(null);
  const atrContainerRef = useRef<HTMLDivElement>(null);

  const mainChartRef = useRef<IChartApi | null>(null);
  const rsiChartRef = useRef<IChartApi | null>(null);
  const macdChartRef = useRef<IChartApi | null>(null);
  const stochChartRef = useRef<IChartApi | null>(null);
  const atrChartRef = useRef<IChartApi | null>(null);

  const [mainChartApi, setMainChartApi] = useState<IChartApi | null>(null);
  const [mainSeriesApi, setMainSeriesApi] = useState<
    ISeriesApi<'Candlestick' | 'Bar' | 'Line' | 'Area'> | null
  >(null);

  const mainSeriesRef = useRef<ISeriesApi<'Candlestick' | 'Bar' | 'Line' | 'Area'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);

  // Overlay indicator series refs
  const sma20Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const sma50Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const sma200Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const ema9Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const ema20Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const ema50Ref = useRef<ISeriesApi<'Line'> | null>(null);
  const bbUpperRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bbLowerRef = useRef<ISeriesApi<'Line'> | null>(null);
  const vwapRef = useRef<ISeriesApi<'Line'> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);

  // Sub-pane series refs
  const rsiSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const macdLineRef = useRef<ISeriesApi<'Line'> | null>(null);
  const macdSignalRef = useRef<ISeriesApi<'Line'> | null>(null);
  const macdHistRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const stochKRef = useRef<ISeriesApi<'Line'> | null>(null);
  const stochDRef = useRef<ISeriesApi<'Line'> | null>(null);
  const atrSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);

  const candlesRef = useRef<Candle[]>(candles);
  candlesRef.current = candles;

  const themeColors = useMemo(() => {
    const dark = theme === 'dark';
    const defaultBg = dark ? '#0b0e14' : '#ffffff';
    const defaultBg2 = dark ? '#131722' : '#eef2f7';
    return {
      bg: chartSettings.customBgColor || defaultBg,
      bg2: chartSettings.customBgColor2 || defaultBg2,
      text: chartSettings.scaleTextColor || (dark ? '#9aa3b5' : '#4c5567'),
      grid:
        chartSettings.gridColor ||
        (dark ? 'rgba(38, 47, 66, 0.42)' : 'rgba(214, 220, 230, 0.55)'),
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
        tickMarkFormatter: buildTickFormatter(timezoneId),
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
          color: themeColors.grid,
        },
        horzLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'horz',
          color: themeColors.grid,
        },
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
        return;
      }
      const t = Number(param.time);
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
      bbUpperRef.current = null;
      bbLowerRef.current = null;
      vwapRef.current = null;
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

    chart.applyOptions({
      layout: {
        background: layoutBg,
        textColor: themeColors.text,
        fontSize: chartSettings.scaleFontSize,
        attributionLogo: false,
      },
      localization: {
        timeFormatter: (time: Time) => formatTimeInZone(Number(time), timezoneId),
      },
      timeScale: {
        borderColor: themeColors.border,
        secondsVisible: chartSettings.showSeconds,
        rightOffset: chartSettings.rightOffsetBars,
        barSpacing: chartSettings.barSpacing,
        tickMarkFormatter: buildTickFormatter(timezoneId),
      },
      rightPriceScale: {
        visible: scaleId === 'right',
        borderColor: themeColors.border,
      },
      leftPriceScale: {
        visible: scaleId === 'left',
        borderColor: themeColors.border,
      },
      grid: {
        vertLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'vert',
          color: themeColors.grid,
        },
        horzLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'horz',
          color: themeColors.grid,
        },
      },
      crosshair: {
        mode:
          chartSettings.magnetMode !== 'off'
            ? CrosshairMode.Magnet
            : CrosshairMode.Normal,
        vertLine: {
          color: themeColors.crosshair,
          labelBackgroundColor: themeColors.crossLabel,
          style: lineStyle,
        },
        horzLine: {
          color: themeColors.crosshair,
          labelBackgroundColor: themeColors.crossLabel,
          style: lineStyle,
        },
      },
    });

    chart.priceScale(scaleId).applyOptions({
      mode: mapScaleMode(chartSettings.scaleMode),
      invertScale: chartSettings.invertScale,
      autoScale: chartSettings.autoScale,
      scaleMargins: {
        top: chartSettings.marginTop / 100,
        bottom:
          (showVolume ? Math.max(chartSettings.marginBottom, 18) : chartSettings.marginBottom) /
          100,
      },
    });
  }, [layoutBg, themeColors, timezoneId, chartSettings, showVolume]);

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
    removeIf(bbUpperRef);
    removeIf(bbLowerRef);
    removeIf(vwapRef);
    priceLinesRef.current = [];

    const scaleId = chartSettings.scalePosition;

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

    if (chartType === 'candles') {
      mainSeriesRef.current = chart.addCandlestickSeries({
        priceScaleId: scaleId,
        upColor: chartSettings.upColor,
        downColor: chartSettings.downColor,
        borderVisible: chartSettings.borderVisible,
        borderUpColor: chartSettings.borderUpColor,
        borderDownColor: chartSettings.borderDownColor,
        wickVisible: chartSettings.wickVisible,
        wickUpColor: chartSettings.wickUpColor,
        wickDownColor: chartSettings.wickDownColor,
        priceLineVisible: chartSettings.showLastPriceLine,
        lastValueVisible: chartSettings.showLastPriceLabel,
      });
    } else if (chartType === 'hollow') {
      mainSeriesRef.current = chart.addCandlestickSeries({
        priceScaleId: scaleId,
        upColor: 'transparent',
        downColor: chartSettings.downColor,
        borderVisible: true,
        borderUpColor: chartSettings.borderUpColor || chartSettings.upColor,
        borderDownColor: chartSettings.borderDownColor || chartSettings.downColor,
        wickVisible: chartSettings.wickVisible,
        wickUpColor: chartSettings.wickUpColor || chartSettings.upColor,
        wickDownColor: chartSettings.wickDownColor || chartSettings.downColor,
        priceLineVisible: chartSettings.showLastPriceLine,
        lastValueVisible: chartSettings.showLastPriceLabel,
      });
    } else if (chartType === 'bar') {
      mainSeriesRef.current = chart.addBarSeries({
        priceScaleId: scaleId,
        upColor: chartSettings.upColor,
        downColor: chartSettings.downColor,
        priceLineVisible: chartSettings.showLastPriceLine,
        lastValueVisible: chartSettings.showLastPriceLabel,
      });
    } else if (chartType === 'line') {
      mainSeriesRef.current = chart.addLineSeries({
        priceScaleId: scaleId,
        color: '#2962ff',
        lineWidth: 2,
        priceLineVisible: chartSettings.showLastPriceLine,
        lastValueVisible: chartSettings.showLastPriceLabel,
      });
    } else {
      mainSeriesRef.current = chart.addAreaSeries({
        priceScaleId: scaleId,
        lineColor: '#2962ff',
        topColor: 'rgba(41, 98, 255, 0.30)',
        bottomColor: 'rgba(41, 98, 255, 0.02)',
        lineWidth: 2,
        priceLineVisible: chartSettings.showLastPriceLine,
        lastValueVisible: chartSettings.showLastPriceLabel,
      });
    }
    setMainSeriesApi(mainSeriesRef.current);

    chart.priceScale(scaleId).applyOptions({
      mode: mapScaleMode(chartSettings.scaleMode),
      invertScale: chartSettings.invertScale,
      autoScale: chartSettings.autoScale,
      scaleMargins: {
        top: chartSettings.marginTop / 100,
        bottom:
          (showVolume ? Math.max(chartSettings.marginBottom, 18) : chartSettings.marginBottom) /
          100,
      },
    });

    const addOverlayLine = (color: string, lineStyle = LineStyle.Solid) =>
      chart.addLineSeries({
        priceScaleId: scaleId,
        color,
        lineWidth: 1,
        lineStyle,
        priceLineVisible: false,
        lastValueVisible: false,
      });

    if (indicators.sma20) sma20Ref.current = addOverlayLine(indicatorColors.sma20);
    if (indicators.sma50) sma50Ref.current = addOverlayLine(indicatorColors.sma50);
    if (indicators.sma200) sma200Ref.current = addOverlayLine(indicatorColors.sma200);
    if (indicators.ema9) ema9Ref.current = addOverlayLine(indicatorColors.ema9);
    if (indicators.ema20) ema20Ref.current = addOverlayLine(indicatorColors.ema20);
    if (indicators.ema50) ema50Ref.current = addOverlayLine(indicatorColors.ema50);
    if (indicators.vwap) vwapRef.current = addOverlayLine(indicatorColors.vwap);
    if (indicators.bollinger) {
      bbUpperRef.current = addOverlayLine(indicatorColors.bollinger, LineStyle.Dashed);
      bbLowerRef.current = addOverlayLine(indicatorColors.bollinger, LineStyle.Dashed);
    }
  }, [
    chartType,
    showVolume,
    chartSettings.scalePosition,
    chartSettings.upColor,
    chartSettings.downColor,
    chartSettings.borderVisible,
    chartSettings.borderUpColor,
    chartSettings.borderDownColor,
    chartSettings.wickVisible,
    chartSettings.wickUpColor,
    chartSettings.wickDownColor,
    chartSettings.showLastPriceLine,
    chartSettings.showLastPriceLabel,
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
    indicators.bollinger,
    indicators.vwap,
    indicatorColors,
  ]);

  // Populate main chart data, overlays, and high/low/prev-close lines
  useEffect(() => {
    const mainSeries = mainSeriesRef.current;
    if (!mainSeries || candles.length === 0) return;

    const lastPrice = candles[candles.length - 1].close;
    const prec =
      chartSettings.precisionMode === 'auto'
        ? precisionFor(lastPrice)
        : Number(chartSettings.precisionMode);
    mainSeries.applyOptions({
      priceFormat: {
        type: 'price',
        precision: prec,
        minMove: Math.pow(10, -prec),
      },
    });

    if (chartType === 'candles' || chartType === 'hollow' || chartType === 'bar') {
      (mainSeries as ISeriesApi<'Candlestick' | 'Bar'>).setData(
        candles.map((c) => ({
          time: c.time as Time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
    } else {
      (mainSeries as ISeriesApi<'Line' | 'Area'>).setData(
        candles.map((c) => ({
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

    // Clear & re-apply High / Low / Prev Close price lines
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
          color: chartSettings.upColor,
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: 'High',
        }),
        mainSeries.createPriceLine({
          price: minL,
          color: chartSettings.downColor,
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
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
          color: '#787b86',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: 'Prev Close',
        })
      );
    }
  }, [candles, chartType, chartSettings, indicators, indicatorColors]);

  // Fit content on symbol change or Fit click
  useEffect(() => {
    if (candles.length > 0) {
      mainChartRef.current?.timeScale().fitContent();
      rsiChartRef.current?.timeScale().fitContent();
      macdChartRef.current?.timeScale().fitContent();
      stochChartRef.current?.timeScale().fitContent();
      atrChartRef.current?.timeScale().fitContent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolId, fitSignal]);

  // Zoom In / Zoom Out from left toolbar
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

  const showRsiTime = !indicators.macd && !indicators.stochastic && !indicators.atr14;
  const showMacdTime = !indicators.stochastic && !indicators.atr14;
  const showStochTime = !indicators.atr14;

  // RSI Sub-pane
  useEffect(() => {
    if (!indicators.rsi14) return;
    const el = rsiContainerRef.current;
    if (!el) return;

    const chart = createChart(el, {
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
        visible: showRsiTime,
        timeVisible: true,
        borderColor: themeColors.border,
        tickMarkFormatter: buildTickFormatter(timezoneId),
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
          color: themeColors.grid,
        },
        horzLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'horz',
          color: themeColors.grid,
        },
      },
    });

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
    const onRange = (
      range: ReturnType<IChartApi['timeScale']>['getVisibleLogicalRange'] extends () => infer R
        ? R
        : never
    ) => {
      if (range) chart.timeScale().setVisibleLogicalRange(range);
    };
    syncMain?.timeScale().subscribeVisibleLogicalRangeChange(onRange);

    return () => {
      syncMain?.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      ro.disconnect();
      chart.remove();
      rsiChartRef.current = null;
      rsiSeriesRef.current = null;
    };
  }, [
    indicators.rsi14,
    indicatorColors.rsi14,
    showRsiTime,
    layoutBg,
    themeColors,
    chartSettings.gridMode,
    chartSettings.scalePosition,
    timezoneId,
  ]);

  useEffect(() => {
    if (!rsiSeriesRef.current || candles.length === 0) return;
    rsiSeriesRef.current.setData(
      computeRSI(candles, 14).map((p) => ({ time: p.time as Time, value: p.value }))
    );
    const range = mainChartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) rsiChartRef.current?.timeScale().setVisibleLogicalRange(range);
  }, [
    candles,
    indicators.rsi14,
    indicatorColors.rsi14,
    showRsiTime,
    layoutBg,
    themeColors,
    chartSettings.gridMode,
    chartSettings.scalePosition,
    timezoneId,
  ]);

  // MACD Sub-pane
  useEffect(() => {
    if (!indicators.macd) return;
    const el = macdContainerRef.current;
    if (!el) return;

    const chart = createChart(el, {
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
        visible: showMacdTime,
        timeVisible: true,
        borderColor: themeColors.border,
        tickMarkFormatter: buildTickFormatter(timezoneId),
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
          color: themeColors.grid,
        },
        horzLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'horz',
          color: themeColors.grid,
        },
      },
    });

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
    const onRange = (
      range: ReturnType<IChartApi['timeScale']>['getVisibleLogicalRange'] extends () => infer R
        ? R
        : never
    ) => {
      if (range) chart.timeScale().setVisibleLogicalRange(range);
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
  }, [
    indicators.macd,
    indicatorColors.macdLine,
    indicatorColors.macdSignal,
    showMacdTime,
    layoutBg,
    themeColors,
    chartSettings.gridMode,
    chartSettings.scalePosition,
    timezoneId,
  ]);

  useEffect(() => {
    if (!macdLineRef.current || !macdSignalRef.current || !macdHistRef.current) return;
    if (candles.length === 0) return;
    const macd = computeMACD(candles, 12, 26, 9);
    macdLineRef.current.setData(
      macd.map((m) => ({ time: m.time as Time, value: m.macd }))
    );
    macdSignalRef.current.setData(
      macd.map((m) => ({ time: m.time as Time, value: m.signal }))
    );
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
  }, [
    candles,
    indicators.macd,
    indicatorColors.macdLine,
    indicatorColors.macdSignal,
    showMacdTime,
    chartSettings.upColor,
    chartSettings.downColor,
    layoutBg,
    themeColors,
    chartSettings.gridMode,
    chartSettings.scalePosition,
    timezoneId,
  ]);

  // Stochastic Sub-pane
  useEffect(() => {
    if (!indicators.stochastic) return;
    const el = stochContainerRef.current;
    if (!el) return;

    const chart = createChart(el, {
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
        visible: showStochTime,
        timeVisible: true,
        borderColor: themeColors.border,
        tickMarkFormatter: buildTickFormatter(timezoneId),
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
          color: themeColors.grid,
        },
        horzLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'horz',
          color: themeColors.grid,
        },
      },
    });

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
    const onRange = (
      range: ReturnType<IChartApi['timeScale']>['getVisibleLogicalRange'] extends () => infer R
        ? R
        : never
    ) => {
      if (range) chart.timeScale().setVisibleLogicalRange(range);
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
  }, [
    indicators.stochastic,
    indicatorColors.stochK,
    indicatorColors.stochD,
    showStochTime,
    layoutBg,
    themeColors,
    chartSettings.gridMode,
    chartSettings.scalePosition,
    timezoneId,
  ]);

  useEffect(() => {
    if (!stochKRef.current || !stochDRef.current || candles.length === 0) return;
    const stoch = computeStochastic(candles, 14, 3);
    stochKRef.current.setData(
      stoch.map((p) => ({ time: p.time as Time, value: p.k }))
    );
    stochDRef.current.setData(
      stoch.map((p) => ({ time: p.time as Time, value: p.d }))
    );
    const range = mainChartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) stochChartRef.current?.timeScale().setVisibleLogicalRange(range);
  }, [
    candles,
    indicators.stochastic,
    indicatorColors.stochK,
    indicatorColors.stochD,
    showStochTime,
    layoutBg,
    themeColors,
    chartSettings.gridMode,
    chartSettings.scalePosition,
    timezoneId,
  ]);

  // ATR Sub-pane
  useEffect(() => {
    if (!indicators.atr14) return;
    const el = atrContainerRef.current;
    if (!el) return;

    const chart = createChart(el, {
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
        visible: true,
        timeVisible: true,
        borderColor: themeColors.border,
        tickMarkFormatter: buildTickFormatter(timezoneId),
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
          color: themeColors.grid,
        },
        horzLines: {
          visible:
            chartSettings.gridMode === 'both' || chartSettings.gridMode === 'horz',
          color: themeColors.grid,
        },
      },
    });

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
    const onRange = (
      range: ReturnType<IChartApi['timeScale']>['getVisibleLogicalRange'] extends () => infer R
        ? R
        : never
    ) => {
      if (range) chart.timeScale().setVisibleLogicalRange(range);
    };
    syncMain?.timeScale().subscribeVisibleLogicalRangeChange(onRange);

    return () => {
      syncMain?.timeScale().unsubscribeVisibleLogicalRangeChange(onRange);
      ro.disconnect();
      chart.remove();
      atrChartRef.current = null;
      atrSeriesRef.current = null;
    };
  }, [
    indicators.atr14,
    indicatorColors.atr14,
    layoutBg,
    themeColors,
    chartSettings.gridMode,
    chartSettings.scalePosition,
    timezoneId,
  ]);

  useEffect(() => {
    if (!atrSeriesRef.current || candles.length === 0) return;
    const lastPrice = candles[candles.length - 1].close;
    const prec = precisionFor(lastPrice);
    atrSeriesRef.current.applyOptions({
      priceFormat: {
        type: 'price',
        precision: prec,
        minMove: Math.pow(10, -prec),
      },
    });
    atrSeriesRef.current.setData(
      computeATR(candles, 14).map((p) => ({ time: p.time as Time, value: p.value }))
    );
    const range = mainChartRef.current?.timeScale().getVisibleLogicalRange();
    if (range) atrChartRef.current?.timeScale().setVisibleLogicalRange(range);
  }, [
    candles,
    indicators.atr14,
    indicatorColors.atr14,
    layoutBg,
    themeColors,
    chartSettings.gridMode,
    chartSettings.scalePosition,
    timezoneId,
  ]);

  return (
    <div className="flex-1 min-h-0 flex flex-col relative">
      <div className="flex-1 min-h-[180px] relative">
        <div ref={mainContainerRef} className="w-full h-full" />
        <DrawingOverlayCanvas
          chart={mainChartApi}
          series={mainSeriesApi}
          candles={candles}
          timeframeSeconds={timeframeSeconds}
          scalePosition={chartSettings.scalePosition}
          drawingTool={drawingTool}
          stayInDrawingMode={stayInDrawingMode}
          drawings={drawings}
          drawingsLocked={drawingsLocked}
          drawingsHidden={drawingsHidden}
          magnetMode={chartSettings.magnetMode}
          upColor={chartSettings.upColor}
          downColor={chartSettings.downColor}
          showSessionBreaks={chartSettings.showSessionBreaks}
          asianSessionEnabled={indicators.asianSession}
          asianSessionSettings={asianSessionSettings}
          onAddDrawing={onAddDrawing}
          onUpdateDrawing={onUpdateDrawing}
          onRemoveDrawing={onRemoveDrawing}
          onUndoDrawing={onUndoDrawing}
          onSetDrawingTool={onSetDrawingTool}
        />
      </div>

      {indicators.rsi14 && (
        <div className="h-[100px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            RSI (14)
          </div>
          <div ref={rsiContainerRef} className="w-full h-full" />
        </div>
      )}

      {indicators.macd && (
        <div className="h-[108px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            MACD (12, 26, 9)
          </div>
          <div ref={macdContainerRef} className="w-full h-full" />
        </div>
      )}

      {indicators.stochastic && (
        <div className="h-[100px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            Stoch (14, 3)
          </div>
          <div ref={stochContainerRef} className="w-full h-full" />
        </div>
      )}

      {indicators.atr14 && (
        <div className="h-[92px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            ATR (14)
          </div>
          <div ref={atrContainerRef} className="w-full h-full" />
        </div>
      )}
    </div>
  );
};
