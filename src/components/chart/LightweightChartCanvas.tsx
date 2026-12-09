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
  Candle,
  ChartDrawing,
  ChartSettings,
  ChartType,
  DrawingToolMode,
  IndicatorSettings,
  ThemeMode,
} from '../../types/market';
import {
  computeBollinger,
  computeEMA,
  computeMACD,
  computeRSI,
  computeSMA,
  precisionFor,
} from '../../utils/indicators';
import {
  TimezoneId,
  formatEthiopianTime,
  formatShortClockInZone,
  formatTimeInZone,
  getTimezoneOption,
} from '../../utils/timezone';

interface LightweightChartCanvasProps {
  symbolId: string;
  candles: Candle[];
  theme: ThemeMode;
  timezoneId: TimezoneId;
  chartType: ChartType;
  showVolume: boolean;
  chartSettings: ChartSettings;
  indicators: IndicatorSettings;
  drawingTool: DrawingToolMode;
  drawings: ChartDrawing[];
  fitSignal: number;
  onAddDrawing: (drawing: ChartDrawing) => void;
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
  theme,
  timezoneId,
  chartType,
  showVolume,
  chartSettings,
  indicators,
  drawingTool,
  drawings,
  fitSignal,
  onAddDrawing,
  onSetDrawingTool,
  onHoverCandle,
}) => {
  const mainContainerRef = useRef<HTMLDivElement>(null);
  const rsiContainerRef = useRef<HTMLDivElement>(null);
  const macdContainerRef = useRef<HTMLDivElement>(null);

  const mainChartRef = useRef<IChartApi | null>(null);
  const rsiChartRef = useRef<IChartApi | null>(null);
  const macdChartRef = useRef<IChartApi | null>(null);

  const mainSeriesRef = useRef<ISeriesApi<'Candlestick' | 'Bar' | 'Line' | 'Area'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const smaSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const emaSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bbUpperRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bbLowerRef = useRef<ISeriesApi<'Line'> | null>(null);
  const drawingLineSeriesRef = useRef<ISeriesApi<'Line'>[]>([]);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const highLowLinesRef = useRef<IPriceLine[]>([]);

  const rsiSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const macdLineRef = useRef<ISeriesApi<'Line'> | null>(null);
  const macdSignalRef = useRef<ISeriesApi<'Line'> | null>(null);
  const macdHistRef = useRef<ISeriesApi<'Histogram'> | null>(null);

  const candlesRef = useRef<Candle[]>(candles);
  candlesRef.current = candles;
  const drawingToolRef = useRef<DrawingToolMode>(drawingTool);
  drawingToolRef.current = drawingTool;
  const pendingTrendStartRef = useRef<{ time: number; price: number } | null>(null);
  const [trendHint, setTrendHint] = useState<string | null>(null);

  useEffect(() => {
    if (drawingTool !== 'trendline') {
      pendingTrendStartRef.current = null;
      setTrendHint(null);
    } else {
      setTrendHint('Click first point on chart');
    }
  }, [drawingTool]);

  const themeColors = useMemo(() => {
    const dark = theme === 'dark';
    const defaultBg = dark ? '#0b0e14' : '#ffffff';
    return {
      bg: chartSettings.customBgColor || defaultBg,
      text: dark ? '#9aa3b5' : '#4c5567',
      grid: dark ? 'rgba(38, 47, 66, 0.42)' : 'rgba(214, 220, 230, 0.55)',
      border: dark ? '#1e2534' : '#e5e9f0',
      crosshair: dark ? '#687287' : '#788296',
      crossLabel: dark ? '#252e42' : '#1e2534',
    };
  }, [theme, chartSettings.customBgColor]);

  // Create main chart instance once (attributionLogo: false removes TradingView logo)
  useEffect(() => {
    const el = mainContainerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight,
      layout: {
        background: { type: ColorType.Solid, color: themeColors.bg },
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
          chartSettings.magnetMode === 'magnet'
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

    const handleClick = (param: MouseEventParams<Time>) => {
      const mode = drawingToolRef.current;
      if (mode === 'crosshair' || !mainSeriesRef.current || !param.point) return;
      const price = mainSeriesRef.current.coordinateToPrice(param.point.y);
      if (price === null || !Number.isFinite(price)) return;

      if (mode === 'hline') {
        onAddDrawing({
          id: `hl-${Date.now()}`,
          type: 'hline',
          price: Number(price),
          color: '#2962ff',
        });
        onSetDrawingTool('crosshair');
        return;
      }

      if (mode === 'trendline') {
        const timeVal = param.time !== undefined ? Number(param.time) : null;
        if (timeVal === null) return;
        const start = pendingTrendStartRef.current;
        if (!start) {
          pendingTrendStartRef.current = { time: timeVal, price: Number(price) };
          setTrendHint('Click second point to finish trendline');
        } else {
          const ordered =
            start.time <= timeVal
              ? { sT: start.time, sP: start.price, eT: timeVal, eP: Number(price) }
              : { sT: timeVal, sP: Number(price), eT: start.time, eP: start.price };
          if (ordered.sT !== ordered.eT) {
            onAddDrawing({
              id: `tl-${Date.now()}`,
              type: 'trendline',
              startTime: ordered.sT,
              startPrice: ordered.sP,
              endTime: ordered.eT,
              endPrice: ordered.eP,
              color: '#f59e0b',
            });
          }
          pendingTrendStartRef.current = null;
          setTrendHint(null);
          onSetDrawingTool('crosshair');
        }
      }
    };

    chart.subscribeCrosshairMove(handleCrosshair);
    chart.subscribeClick(handleClick);

    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshair);
      chart.unsubscribeClick(handleClick);
      ro.disconnect();
      chart.remove();
      mainChartRef.current = null;
      mainSeriesRef.current = null;
      volumeSeriesRef.current = null;
      smaSeriesRef.current = null;
      emaSeriesRef.current = null;
      bbUpperRef.current = null;
      bbLowerRef.current = null;
      drawingLineSeriesRef.current = [];
      priceLinesRef.current = [];
      highLowLinesRef.current = [];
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
        background: { type: ColorType.Solid, color: themeColors.bg },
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
          chartSettings.magnetMode === 'magnet'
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
  }, [themeColors, timezoneId, chartSettings, showVolume]);

  // Rebuild main & overlay series
  useEffect(() => {
    const chart = mainChartRef.current;
    if (!chart) return;

    if (mainSeriesRef.current) {
      chart.removeSeries(mainSeriesRef.current);
      mainSeriesRef.current = null;
    }
    if (volumeSeriesRef.current) {
      chart.removeSeries(volumeSeriesRef.current);
      volumeSeriesRef.current = null;
    }
    if (smaSeriesRef.current) {
      chart.removeSeries(smaSeriesRef.current);
      smaSeriesRef.current = null;
    }
    if (emaSeriesRef.current) {
      chart.removeSeries(emaSeriesRef.current);
      emaSeriesRef.current = null;
    }
    if (bbUpperRef.current) {
      chart.removeSeries(bbUpperRef.current);
      bbUpperRef.current = null;
    }
    if (bbLowerRef.current) {
      chart.removeSeries(bbLowerRef.current);
      bbLowerRef.current = null;
    }
    priceLinesRef.current = [];
    highLowLinesRef.current = [];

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

    if (indicators.sma20) {
      smaSeriesRef.current = chart.addLineSeries({
        priceScaleId: scaleId,
        color: '#eab308',
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
    }
    if (indicators.ema50) {
      emaSeriesRef.current = chart.addLineSeries({
        priceScaleId: scaleId,
        color: '#3b82f6',
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
    }
    if (indicators.bollinger) {
      bbUpperRef.current = chart.addLineSeries({
        priceScaleId: scaleId,
        color: '#06b6d4',
        lineWidth: 1,
        lineStyle: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      bbLowerRef.current = chart.addLineSeries({
        priceScaleId: scaleId,
        color: '#06b6d4',
        lineWidth: 1,
        lineStyle: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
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
    indicators.ema50,
    indicators.bollinger,
  ]);

  // Populate main chart data, overlays, and high/low lines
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

    if (chartType === 'candles' || chartType === 'bar') {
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

    if (smaSeriesRef.current) {
      smaSeriesRef.current.setData(
        computeSMA(candles, 20).map((p) => ({ time: p.time as Time, value: p.value }))
      );
    }
    if (emaSeriesRef.current) {
      emaSeriesRef.current.setData(
        computeEMA(candles, 50).map((p) => ({ time: p.time as Time, value: p.value }))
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

    // High / Low price lines
    for (const pl of highLowLinesRef.current) {
      try {
        mainSeries.removePriceLine(pl);
      } catch {
        // ignore
      }
    }
    highLowLinesRef.current = [];
    if (chartSettings.showHighLowLines && candles.length > 0) {
      let maxH = -Infinity;
      let minL = Infinity;
      for (const c of candles) {
        if (c.high > maxH) maxH = c.high;
        if (c.low < minL) minL = c.low;
      }
      highLowLinesRef.current.push(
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
  }, [
    candles,
    chartType,
    chartSettings,
    indicators.sma20,
    indicators.ema50,
    indicators.bollinger,
  ]);

  // Fit content on symbol change or Fit click
  useEffect(() => {
    if (candles.length > 0) {
      mainChartRef.current?.timeScale().fitContent();
      rsiChartRef.current?.timeScale().fitContent();
      macdChartRef.current?.timeScale().fitContent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolId, fitSignal]);

  // Render user drawings
  useEffect(() => {
    const chart = mainChartRef.current;
    const series = mainSeriesRef.current;
    if (!chart || !series) return;

    for (const pl of priceLinesRef.current) {
      try {
        series.removePriceLine(pl);
      } catch {
        // ignore
      }
    }
    priceLinesRef.current = [];

    for (const s of drawingLineSeriesRef.current) {
      try {
        chart.removeSeries(s);
      } catch {
        // ignore
      }
    }
    drawingLineSeriesRef.current = [];

    for (const d of drawings) {
      if (d.type === 'hline') {
        const pl = series.createPriceLine({
          price: d.price,
          color: d.color,
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: true,
          title: d.label ?? 'Level',
        });
        priceLinesRef.current.push(pl);
      } else if (d.type === 'trendline') {
        const lineSeries = chart.addLineSeries({
          priceScaleId: chartSettings.scalePosition,
          color: d.color,
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        lineSeries.setData([
          { time: d.startTime as Time, value: d.startPrice },
          { time: d.endTime as Time, value: d.endPrice },
        ]);
        drawingLineSeriesRef.current.push(lineSeries);
      }
    }
  }, [
    drawings,
    chartType,
    showVolume,
    chartSettings.scalePosition,
    indicators.sma20,
    indicators.ema50,
    indicators.bollinger,
  ]);

  // RSI Sub-pane
  useEffect(() => {
    if (!indicators.rsi14) return;
    const el = rsiContainerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight,
      layout: {
        background: { type: ColorType.Solid, color: themeColors.bg },
        textColor: themeColors.text,
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 10,
        attributionLogo: false,
      },
      localization: {
        timeFormatter: (time: Time) => formatTimeInZone(Number(time), timezoneId),
      },
      timeScale: {
        visible: !indicators.macd,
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
      color: '#a855f7',
      lineWidth: 1,
      priceFormat: { type: 'price', precision: 1, minMove: 0.1 },
    });
    line.createPriceLine({
      price: 70,
      color: 'rgba(242, 54, 69, 0.45)',
      lineWidth: 1,
      lineStyle: 2,
      axisLabelVisible: false,
    });
    line.createPriceLine({
      price: 30,
      color: 'rgba(8, 153, 129, 0.45)',
      lineWidth: 1,
      lineStyle: 2,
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
    indicators.macd,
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
  }, [
    candles,
    indicators.rsi14,
    indicators.macd,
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
        background: { type: ColorType.Solid, color: themeColors.bg },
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

    const hist = chart.addHistogramSeries({
      priceScaleId: chartSettings.scalePosition,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const macdLine = chart.addLineSeries({
      priceScaleId: chartSettings.scalePosition,
      color: '#3b82f6',
      lineWidth: 1,
      priceLineVisible: false,
    });
    const sigLine = chart.addLineSeries({
      priceScaleId: chartSettings.scalePosition,
      color: '#f59e0b',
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
  }, [
    candles,
    indicators.macd,
    chartSettings.upColor,
    chartSettings.downColor,
    themeColors,
    chartSettings.gridMode,
    chartSettings.scalePosition,
    timezoneId,
  ]);

  return (
    <div className="flex-1 min-h-0 flex flex-col relative">
      {trendHint && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-[var(--radius-sm)] bg-[var(--bg-popover)] border border-[var(--color-accent)] text-[11px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-popover)] pointer-events-none">
          {trendHint}
        </div>
      )}

      <div
        ref={mainContainerRef}
        className={`flex-1 min-h-[180px] relative ${
          drawingTool !== 'crosshair' ? 'cursor-crosshair' : ''
        }`}
      />

      {indicators.rsi14 && (
        <div className="h-[104px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            RSI (14)
          </div>
          <div ref={rsiContainerRef} className="w-full h-full" />
        </div>
      )}

      {indicators.macd && (
        <div className="h-[112px] border-t border-[var(--border-subtle)] relative shrink-0">
          <div className="absolute top-1 left-2.5 z-10 text-[10px] font-medium text-[var(--text-muted)] pointer-events-none">
            MACD (12, 26, 9)
          </div>
          <div ref={macdContainerRef} className="w-full h-full" />
        </div>
      )}
    </div>
  );
};
