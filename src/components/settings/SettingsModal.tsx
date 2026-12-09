import React, { useEffect, useState } from 'react';
import {
  Activity,
  CandlestickChart,
  Clock,
  Database,
  LayoutGrid,
  LineChart,
  RotateCcw,
  Sliders,
  X,
} from 'lucide-react';
import { t } from '../../i18n/translations';
import {
  DEFAULT_ASIAN_SESSION_SETTINGS,
  DEFAULT_INDICATOR_COLORS,
  useTerminalStore,
} from '../../store/useTerminalStore';
import {
  ChartType,
  DataSourceMode,
  GridMode,
  IndicatorColorSettings,
  LanguageCode,
  LineStyleMode,
  MagnetMode,
  PriceScaleModeType,
  ScalePosition,
  ThemeMode,
} from '../../types/market';
import { TIMEZONE_OPTIONS, TimezoneId } from '../../utils/timezone';
import { Button } from '../ui/Button';
import { ColorPickerPopover } from '../ui/ColorPickerPopover';
import { Select } from '../ui/Select';

export type SettingsTab =
  | 'symbol'
  | 'status'
  | 'scales'
  | 'canvas'
  | 'indicators'
  | 'asian'
  | 'data';

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTab;
  onClose: () => void;
}

const SettingRow: React.FC<{
  label: string;
  hint?: string;
  children: React.ReactNode;
}> = ({ label, hint, children }) => (
  <div className="flex items-center justify-between gap-3 py-2">
    <div className="min-w-0">
      <div className="text-[12px] text-[var(--text-primary)]">{label}</div>
      {hint && <div className="text-[11px] text-[var(--text-muted)]">{hint}</div>}
    </div>
    <div className="shrink-0 flex items-center gap-2">{children}</div>
  </div>
);

const ToggleBox: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <input
    type="checkbox"
    aria-label={ariaLabel}
    checked={checked}
    onChange={(e) => onChange(e.target.checked)}
    className="w-4 h-4 accent-[var(--color-accent)] cursor-pointer"
  />
);

function formatHHMM(h: number, m: number): string {
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  initialTab,
  onClose,
}) => {
  const {
    theme,
    setTheme,
    language,
    setLanguage,
    timezoneId,
    setTimezoneId,
    chartType,
    setChartType,
    chartSettings,
    updateChartSettings,
    indicators,
    toggleIndicator,
    indicatorColors,
    updateIndicatorColors,
    asianSessionSettings,
    updateAsianSessionSettings,
    dataSource,
    setDataSource,
    lowBandwidth,
    setLowBandwidth,
    resetPreferences,
  } = useTerminalStore();

  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab ?? 'symbol');

  useEffect(() => {
    if (open && initialTab) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'symbol', label: 'Symbol', icon: <CandlestickChart className="w-3.5 h-3.5" /> },
    { id: 'status', label: 'Status line', icon: <Activity className="w-3.5 h-3.5" /> },
    { id: 'scales', label: 'Scales & lines', icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'canvas', label: 'Canvas', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { id: 'indicators', label: 'Indicators', icon: <LineChart className="w-3.5 h-3.5" /> },
    { id: 'asian', label: 'Asian Session', icon: <Clock className="w-3.5 h-3.5" /> },
    { id: 'data', label: 'Data & alerts', icon: <Database className="w-3.5 h-3.5" /> },
  ];

  const indicatorColorRows: {
    key: keyof IndicatorColorSettings;
    label: string;
    toggleKey?: keyof typeof indicators;
  }[] = [
    { key: 'sma20', label: 'SMA (20)', toggleKey: 'sma20' },
    { key: 'sma50', label: 'SMA (50)', toggleKey: 'sma50' },
    { key: 'sma200', label: 'SMA (200)', toggleKey: 'sma200' },
    { key: 'ema9', label: 'EMA (9)', toggleKey: 'ema9' },
    { key: 'ema20', label: 'EMA (20)', toggleKey: 'ema20' },
    { key: 'ema50', label: 'EMA (50)', toggleKey: 'ema50' },
    { key: 'bollinger', label: 'Bollinger Bands (20, 2)', toggleKey: 'bollinger' },
    { key: 'vwap', label: 'VWAP', toggleKey: 'vwap' },
    { key: 'rsi14', label: 'RSI (14)', toggleKey: 'rsi14' },
    { key: 'macdLine', label: 'MACD Line (12, 26)', toggleKey: 'macd' },
    { key: 'macdSignal', label: 'MACD Signal (9)' },
    { key: 'stochK', label: 'Stochastic %K (14)', toggleKey: 'stochastic' },
    { key: 'stochD', label: 'Stochastic %D (3)' },
    { key: 'atr14', label: 'ATR (14)', toggleKey: 'atr14' },
  ];

  const defaultBg1 = theme === 'dark' ? '#0b0e14' : '#ffffff';
  const defaultBg2 = theme === 'dark' ? '#131722' : '#eef2f7';
  const defaultGrid = theme === 'dark' ? '#262f42' : '#d6dce6';
  const defaultCrosshair = theme === 'dark' ? '#687287' : '#788296';
  const defaultScaleText = theme === 'dark' ? '#9aa3b5' : '#4c5567';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chart settings"
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2 sm:p-4 touch-none overflow-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[680px] max-h-[86vh] rounded-[var(--radius-lg)] bg-[var(--bg-popover)] shadow-[var(--shadow-modal)] flex flex-col overflow-hidden touch-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0">
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)] m-0">
            {t(language, 'settings')}
          </h2>
          <Button size="xs" onClick={onClose} aria-label="Close settings">
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          <nav
            aria-label="Settings sections"
            className="sm:w-44 bg-[var(--bg-elevated)] border-b sm:border-b-0 sm:border-r border-[var(--border-subtle)] p-1.5 flex sm:flex-col gap-0.5 overflow-x-auto shrink-0"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-2 rounded-[var(--radius-sm)] flex items-center gap-2 text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Tab Content */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 divide-y divide-[var(--border-subtle)]/50">
            {activeTab === 'symbol' && (
              <>
                <SettingRow label="Chart type">
                  <Select
                    aria-label="Chart type"
                    value={chartType}
                    onChange={(e) => setChartType(e.target.value as ChartType)}
                    options={[
                      { value: 'candles', label: 'Candles' },
                      { value: 'hollow', label: 'Hollow candles' },
                      { value: 'bar', label: 'Bars' },
                      { value: 'line', label: 'Line' },
                      { value: 'area', label: 'Area' },
                    ]}
                    className="w-40"
                  />
                </SettingRow>

                <SettingRow label="Body colors" hint="Bullish / Bearish candle body">
                  <ColorPickerPopover
                    ariaLabel="Body up color"
                    value={chartSettings.upColor}
                    presetCategory="bull"
                    onChange={(v) => updateChartSettings({ upColor: v })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Body down color"
                    value={chartSettings.downColor}
                    presetCategory="bear"
                    onChange={(v) => updateChartSettings({ downColor: v })}
                  />
                </SettingRow>

                <SettingRow label="Borders">
                  <ToggleBox
                    ariaLabel="Show candle borders"
                    checked={chartSettings.borderVisible}
                    onChange={(c) => updateChartSettings({ borderVisible: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Border up color"
                    value={chartSettings.borderUpColor}
                    presetCategory="bull"
                    onChange={(v) => updateChartSettings({ borderUpColor: v })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Border down color"
                    value={chartSettings.borderDownColor}
                    presetCategory="bear"
                    onChange={(v) => updateChartSettings({ borderDownColor: v })}
                  />
                </SettingRow>

                <SettingRow label="Wicks">
                  <ToggleBox
                    ariaLabel="Show candle wicks"
                    checked={chartSettings.wickVisible}
                    onChange={(c) => updateChartSettings({ wickVisible: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Wick up color"
                    value={chartSettings.wickUpColor}
                    presetCategory="bull"
                    onChange={(v) => updateChartSettings({ wickUpColor: v })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Wick down color"
                    value={chartSettings.wickDownColor}
                    presetCategory="bear"
                    onChange={(v) => updateChartSettings({ wickDownColor: v })}
                  />
                </SettingRow>

                <SettingRow label="Last price line">
                  <ToggleBox
                    ariaLabel="Show last price line"
                    checked={chartSettings.showLastPriceLine}
                    onChange={(c) => updateChartSettings({ showLastPriceLine: c })}
                  />
                </SettingRow>

                <SettingRow label="Previous day close line">
                  <ToggleBox
                    ariaLabel="Show previous day close line"
                    checked={chartSettings.showPrevCloseLine}
                    onChange={(c) => updateChartSettings({ showPrevCloseLine: c })}
                  />
                </SettingRow>

                <SettingRow label="High & low price lines">
                  <ToggleBox
                    ariaLabel="Show high and low price lines"
                    checked={chartSettings.showHighLowLines}
                    onChange={(c) => updateChartSettings({ showHighLowLines: c })}
                  />
                </SettingRow>

                <SettingRow label="Price precision">
                  <Select
                    aria-label="Price precision"
                    value={chartSettings.precisionMode}
                    onChange={(e) =>
                      updateChartSettings({
                        precisionMode: e.target.value as 'auto' | '2' | '4' | '6',
                      })
                    }
                    options={[
                      { value: 'auto', label: 'Default (Auto)' },
                      { value: '2', label: '2 decimals (1/100)' },
                      { value: '4', label: '4 decimals' },
                      { value: '6', label: '6 decimals' },
                    ]}
                    className="w-36"
                  />
                </SettingRow>

                <SettingRow label={t(language, 'timezone')}>
                  <Select
                    aria-label={t(language, 'timezone')}
                    value={timezoneId}
                    onChange={(e) => setTimezoneId(e.target.value as TimezoneId)}
                    options={TIMEZONE_OPTIONS.map((tz) => ({
                      value: tz.id,
                      label: tz.label,
                    }))}
                    className="w-44"
                  />
                </SettingRow>
              </>
            )}

            {activeTab === 'status' && (
              <>
                <SettingRow label="Symbol & timeframe title">
                  <ToggleBox
                    ariaLabel="Show symbol title"
                    checked={chartSettings.statusShowSymbol}
                    onChange={(c) => updateChartSettings({ statusShowSymbol: c })}
                  />
                </SettingRow>
                <SettingRow label="Live price & 24h change">
                  <ToggleBox
                    ariaLabel="Show live price change"
                    checked={chartSettings.statusShowChange}
                    onChange={(c) => updateChartSettings({ statusShowChange: c })}
                  />
                </SettingRow>
                <SettingRow label="OHLC values">
                  <ToggleBox
                    ariaLabel="Show OHLC values"
                    checked={chartSettings.statusShowOhlc}
                    onChange={(c) => updateChartSettings({ statusShowOhlc: c })}
                  />
                </SettingRow>
                <SettingRow label="Bar change values">
                  <ToggleBox
                    ariaLabel="Show bar change values"
                    checked={chartSettings.statusShowBarChange}
                    onChange={(c) => updateChartSettings({ statusShowBarChange: c })}
                  />
                </SettingRow>
                <SettingRow label="Volume">
                  <ToggleBox
                    ariaLabel="Show volume in status line"
                    checked={chartSettings.statusShowVolume}
                    onChange={(c) => updateChartSettings({ statusShowVolume: c })}
                  />
                </SettingRow>
                <SettingRow label="Indicator titles">
                  <ToggleBox
                    ariaLabel="Show active indicator titles"
                    checked={chartSettings.statusShowIndicators}
                    onChange={(c) => updateChartSettings({ statusShowIndicators: c })}
                  />
                </SettingRow>
                <SettingRow label="Indicator values" hint="Live numeric readouts in status line">
                  <ToggleBox
                    ariaLabel="Show indicator values"
                    checked={chartSettings.statusShowIndicatorValues}
                    onChange={(c) =>
                      updateChartSettings({ statusShowIndicatorValues: c })
                    }
                  />
                </SettingRow>
              </>
            )}

            {activeTab === 'scales' && (
              <>
                <SettingRow label="Price scale mode">
                  <Select
                    aria-label="Price scale mode"
                    value={chartSettings.scaleMode}
                    onChange={(e) =>
                      updateChartSettings({
                        scaleMode: e.target.value as PriceScaleModeType,
                      })
                    }
                    options={[
                      { value: 'normal', label: 'Regular' },
                      { value: 'log', label: 'Logarithmic' },
                      { value: 'percentage', label: 'Percentage (%)' },
                      { value: 'indexed100', label: 'Indexed to 100' },
                    ]}
                    className="w-40"
                  />
                </SettingRow>

                <SettingRow label="Scale placement">
                  <Select
                    aria-label="Scale placement"
                    value={chartSettings.scalePosition}
                    onChange={(e) =>
                      updateChartSettings({
                        scalePosition: e.target.value as ScalePosition,
                      })
                    }
                    options={[
                      { value: 'right', label: 'Right' },
                      { value: 'left', label: 'Left' },
                    ]}
                    className="w-32"
                  />
                </SettingRow>

                <SettingRow label="Invert price scale">
                  <ToggleBox
                    ariaLabel="Invert price scale"
                    checked={chartSettings.invertScale}
                    onChange={(c) => updateChartSettings({ invertScale: c })}
                  />
                </SettingRow>

                <SettingRow label="Auto-scale fits data">
                  <ToggleBox
                    ariaLabel="Auto scale"
                    checked={chartSettings.autoScale}
                    onChange={(c) => updateChartSettings({ autoScale: c })}
                  />
                </SettingRow>

                <SettingRow label="Last price scale label">
                  <ToggleBox
                    ariaLabel="Show last price label"
                    checked={chartSettings.showLastPriceLabel}
                    onChange={(c) => updateChartSettings({ showLastPriceLabel: c })}
                  />
                </SettingRow>

                <SettingRow label="Countdown to bar close">
                  <ToggleBox
                    ariaLabel="Show bar countdown"
                    checked={chartSettings.showCountdown}
                    onChange={(c) => updateChartSettings({ showCountdown: c })}
                  />
                </SettingRow>

                <SettingRow label="Show seconds on time axis">
                  <ToggleBox
                    ariaLabel="Show seconds"
                    checked={chartSettings.showSeconds}
                    onChange={(c) => updateChartSettings({ showSeconds: c })}
                  />
                </SettingRow>

                <SettingRow label="Top / Bottom margin (%)" hint="Padding above and below candles">
                  <input
                    type="number"
                    min={2}
                    max={40}
                    value={chartSettings.marginTop}
                    onChange={(e) =>
                      updateChartSettings({
                        marginTop: Math.min(40, Math.max(2, Number(e.target.value) || 8)),
                      })
                    }
                    className="w-14 h-7 px-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] text-[var(--text-primary)]"
                  />
                  <input
                    type="number"
                    min={2}
                    max={40}
                    value={chartSettings.marginBottom}
                    onChange={(e) =>
                      updateChartSettings({
                        marginBottom: Math.min(40, Math.max(2, Number(e.target.value) || 18)),
                      })
                    }
                    className="w-14 h-7 px-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] text-[var(--text-primary)]"
                  />
                </SettingRow>

                <SettingRow label="Right margin (bars)">
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={chartSettings.rightOffsetBars}
                    onChange={(e) =>
                      updateChartSettings({
                        rightOffsetBars: Math.min(50, Math.max(0, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-16 h-7 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] text-[var(--text-primary)]"
                  />
                </SettingRow>

                <SettingRow label="Candle spacing (px)">
                  <input
                    type="number"
                    min={3}
                    max={25}
                    value={chartSettings.barSpacing}
                    onChange={(e) =>
                      updateChartSettings({
                        barSpacing: Math.min(25, Math.max(3, Number(e.target.value) || 7)),
                      })
                    }
                    className="w-16 h-7 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] text-[var(--text-primary)]"
                  />
                </SettingRow>
              </>
            )}

            {activeTab === 'canvas' && (
              <>
                <SettingRow label={t(language, 'theme')}>
                  <Select
                    aria-label={t(language, 'theme')}
                    value={theme}
                    onChange={(e) => setTheme(e.target.value as ThemeMode)}
                    options={[
                      { value: 'dark', label: t(language, 'dark') },
                      { value: 'light', label: t(language, 'light') },
                    ]}
                    className="w-36"
                  />
                </SettingRow>

                <SettingRow label={t(language, 'language')}>
                  <Select
                    aria-label={t(language, 'language')}
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                    options={[
                      { value: 'en', label: 'English' },
                      { value: 'am', label: 'አማርኛ (Amharic)' },
                    ]}
                    className="w-40"
                  />
                </SettingRow>

                <SettingRow label="Background" hint="Solid or vertical gradient canvas">
                  <Select
                    aria-label="Background type"
                    value={chartSettings.bgType}
                    onChange={(e) =>
                      updateChartSettings({
                        bgType: e.target.value as 'solid' | 'gradient',
                      })
                    }
                    options={[
                      { value: 'solid', label: 'Solid' },
                      { value: 'gradient', label: 'Gradient' },
                    ]}
                    className="w-24"
                  />
                  <ColorPickerPopover
                    ariaLabel="Canvas background color"
                    value={chartSettings.customBgColor}
                    fallbackColor={defaultBg1}
                    presetCategory="canvas"
                    allowAuto
                    onChange={(v) => updateChartSettings({ customBgColor: v })}
                  />
                  {chartSettings.bgType === 'gradient' && (
                    <ColorPickerPopover
                      ariaLabel="Canvas bottom gradient color"
                      value={chartSettings.customBgColor2}
                      fallbackColor={defaultBg2}
                      presetCategory="canvas"
                      allowAuto
                      onChange={(v) => updateChartSettings({ customBgColor2: v })}
                    />
                  )}
                </SettingRow>

                <SettingRow label="Grid lines">
                  <Select
                    aria-label="Grid lines"
                    value={chartSettings.gridMode}
                    onChange={(e) =>
                      updateChartSettings({ gridMode: e.target.value as GridMode })
                    }
                    options={[
                      { value: 'both', label: 'Vert and Horz' },
                      { value: 'vert', label: 'Vertical only' },
                      { value: 'horz', label: 'Horizontal only' },
                      { value: 'none', label: 'None' },
                    ]}
                    className="w-36"
                  />
                  <ColorPickerPopover
                    ariaLabel="Grid color"
                    value={chartSettings.gridColor}
                    fallbackColor={defaultGrid}
                    presetCategory="canvas"
                    allowAuto
                    onChange={(v) => updateChartSettings({ gridColor: v })}
                  />
                </SettingRow>

                <SettingRow label="Crosshair style">
                  <Select
                    aria-label="Crosshair style"
                    value={chartSettings.crosshairStyle}
                    onChange={(e) =>
                      updateChartSettings({
                        crosshairStyle: e.target.value as LineStyleMode,
                      })
                    }
                    options={[
                      { value: 'dashed', label: 'Dashed' },
                      { value: 'dotted', label: 'Dotted' },
                      { value: 'solid', label: 'Solid' },
                    ]}
                    className="w-32"
                  />
                  <ColorPickerPopover
                    ariaLabel="Crosshair color"
                    value={chartSettings.crosshairColor}
                    fallbackColor={defaultCrosshair}
                    presetCategory="indicator"
                    allowAuto
                    onChange={(v) => updateChartSettings({ crosshairColor: v })}
                  />
                </SettingRow>

                <SettingRow label="Crosshair magnet" hint="Snaps crosshair to OHLC">
                  <Select
                    aria-label="Crosshair magnet"
                    value={
                      chartSettings.magnetMode === 'magnet'
                        ? 'weak'
                        : chartSettings.magnetMode
                    }
                    onChange={(e) =>
                      updateChartSettings({ magnetMode: e.target.value as MagnetMode })
                    }
                    options={[
                      { value: 'off', label: 'Off' },
                      { value: 'weak', label: 'Weak Magnet (OHLC)' },
                      { value: 'strong', label: 'Strong Magnet (OHLC)' },
                    ]}
                    className="w-40"
                  />
                </SettingRow>

                <SettingRow label="Scales text">
                  <Select
                    aria-label="Scale text size"
                    value={String(chartSettings.scaleFontSize)}
                    onChange={(e) =>
                      updateChartSettings({ scaleFontSize: Number(e.target.value) })
                    }
                    options={[
                      { value: '10', label: '10 px' },
                      { value: '11', label: '11 px' },
                      { value: '12', label: '12 px' },
                      { value: '13', label: '13 px' },
                    ]}
                    className="w-24"
                  />
                  <ColorPickerPopover
                    ariaLabel="Scale text color"
                    value={chartSettings.scaleTextColor}
                    fallbackColor={defaultScaleText}
                    presetCategory="canvas"
                    allowAuto
                    onChange={(v) => updateChartSettings({ scaleTextColor: v })}
                  />
                </SettingRow>

                <SettingRow label="Watermark" hint="Symbol & timeframe behind candles">
                  <ToggleBox
                    ariaLabel="Show chart watermark"
                    checked={chartSettings.showWatermark}
                    onChange={(c) => updateChartSettings({ showWatermark: c })}
                  />
                </SettingRow>

                <SettingRow label="Session breaks" hint="Vertical lines at 00:00 UTC day change">
                  <ToggleBox
                    ariaLabel="Show session breaks"
                    checked={chartSettings.showSessionBreaks}
                    onChange={(c) => updateChartSettings({ showSessionBreaks: c })}
                  />
                </SettingRow>
              </>
            )}

            {activeTab === 'indicators' && (
              <>
                {indicatorColorRows.map((row) => (
                  <SettingRow key={row.key} label={row.label}>
                    {row.toggleKey && (
                      <ToggleBox
                        ariaLabel={`Toggle ${row.label}`}
                        checked={indicators[row.toggleKey]}
                        onChange={() => row.toggleKey && toggleIndicator(row.toggleKey)}
                      />
                    )}
                    <ColorPickerPopover
                      ariaLabel={`${row.label} color`}
                      value={indicatorColors[row.key]}
                      presetCategory="indicator"
                      onChange={(v) => updateIndicatorColors({ [row.key]: v })}
                    />
                  </SettingRow>
                ))}

                <SettingRow label="Reset indicator colors">
                  <Button
                    size="xs"
                    onClick={() => updateIndicatorColors(DEFAULT_INDICATOR_COLORS)}
                  >
                    Reset defaults
                  </Button>
                </SettingRow>
              </>
            )}

            {activeTab === 'asian' && (
              <>
                <SettingRow
                  label="Asian Session Settings by - Gebeyaview"
                  hint="Shades Asian session, marks ARH / ARL & 00:00 Midnight Open"
                >
                  <ToggleBox
                    ariaLabel="Enable Asian Session indicator"
                    checked={indicators.asianSession}
                    onChange={() => toggleIndicator('asianSession')}
                  />
                </SettingRow>

                <SettingRow
                  label="History (days back)"
                  hint="Default shows only the present day"
                >
                  <Select
                    aria-label="Asian session days back"
                    value={String(asianSessionSettings.daysBack ?? 1)}
                    onChange={(e) =>
                      updateAsianSessionSettings({
                        daysBack: Number(e.target.value),
                      })
                    }
                    options={[
                      { value: '1', label: 'Present day only' },
                      { value: '2', label: 'Last 2 days' },
                      { value: '3', label: 'Last 3 days' },
                      { value: '5', label: 'Last 5 days' },
                      { value: '7', label: 'Last 7 days' },
                      { value: '0', label: 'All loaded days' },
                    ]}
                    className="w-40"
                  />
                </SettingRow>

                <SettingRow label="Session timezone (UTC offset)" hint="Default UTC-5 (New York EST)">
                  <Select
                    aria-label="Asian session UTC offset"
                    value={String(asianSessionSettings.utcOffsetHours)}
                    onChange={(e) =>
                      updateAsianSessionSettings({ utcOffsetHours: Number(e.target.value) })
                    }
                    options={[
                      { value: '-5', label: 'UTC-5 (NY EST)' },
                      { value: '-4', label: 'UTC-4 (NY EDT)' },
                      { value: '0', label: 'UTC+0 (London)' },
                      { value: '3', label: 'UTC+3 (Ethiopia EAT)' },
                      { value: '4', label: 'UTC+4 (Dubai)' },
                      { value: '8', label: 'UTC+8 (Singapore)' },
                      { value: '9', label: 'UTC+9 (Tokyo)' },
                    ]}
                    className="w-40"
                  />
                </SettingRow>

                <SettingRow label="Session start time" hint="Default 19:00">
                  <input
                    type="time"
                    aria-label="Asian session start time"
                    value={formatHHMM(
                      asianSessionSettings.startHour,
                      asianSessionSettings.startMinute
                    )}
                    onChange={(e) => {
                      const [hh, mm] = e.target.value.split(':').map(Number);
                      if (Number.isFinite(hh) && Number.isFinite(mm)) {
                        updateAsianSessionSettings({ startHour: hh, startMinute: mm });
                      }
                    }}
                    className="h-7 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] text-[var(--text-primary)]"
                  />
                </SettingRow>

                <SettingRow label="Session end time" hint="Default 00:00">
                  <input
                    type="time"
                    aria-label="Asian session end time"
                    value={formatHHMM(
                      asianSessionSettings.endHour,
                      asianSessionSettings.endMinute
                    )}
                    onChange={(e) => {
                      const [hh, mm] = e.target.value.split(':').map(Number);
                      if (Number.isFinite(hh) && Number.isFinite(mm)) {
                        updateAsianSessionSettings({ endHour: hh, endMinute: mm });
                      }
                    }}
                    className="h-7 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] text-[var(--text-primary)]"
                  />
                </SettingRow>

                <SettingRow label="Midnight open time" hint="Dotted ray anchor (default 00:00)">
                  <input
                    type="time"
                    aria-label="Midnight open time"
                    value={formatHHMM(
                      asianSessionSettings.midnightHour,
                      asianSessionSettings.midnightMinute
                    )}
                    onChange={(e) => {
                      const [hh, mm] = e.target.value.split(':').map(Number);
                      if (Number.isFinite(hh) && Number.isFinite(mm)) {
                        updateAsianSessionSettings({ midnightHour: hh, midnightMinute: mm });
                      }
                    }}
                    className="h-7 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px] text-[var(--text-primary)]"
                  />
                </SettingRow>

                <SettingRow label="Session shading color & opacity" hint="Clean borderless rectangle">
                  <ColorPickerPopover
                    ariaLabel="Asian session fill color"
                    value={asianSessionSettings.fillColor}
                    presetCategory="session"
                    onChange={(v) => updateAsianSessionSettings({ fillColor: v })}
                  />
                  <input
                    type="range"
                    min={5}
                    max={45}
                    value={Math.round(asianSessionSettings.fillOpacity * 100)}
                    onChange={(e) =>
                      updateAsianSessionSettings({
                        fillOpacity: Number(e.target.value) / 100,
                      })
                    }
                    aria-label="Asian session shading opacity"
                    className="w-20 accent-[var(--color-accent)] cursor-pointer"
                  />
                </SettingRow>

                <SettingRow label="ARH / ARL horizontal rays" hint="Asian Range High & Low">
                  <ToggleBox
                    ariaLabel="Show ARH and ARL rays"
                    checked={asianSessionSettings.showArhArl}
                    onChange={(c) => updateAsianSessionSettings({ showArhArl: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="ARH color"
                    value={asianSessionSettings.arhColor}
                    presetCategory="bull"
                    onChange={(v) => updateAsianSessionSettings({ arhColor: v })}
                  />
                  <ColorPickerPopover
                    ariaLabel="ARL color"
                    value={asianSessionSettings.arlColor}
                    presetCategory="bear"
                    onChange={(v) => updateAsianSessionSettings({ arlColor: v })}
                  />
                </SettingRow>

                <SettingRow label="00:00 Midnight open dotted ray">
                  <ToggleBox
                    ariaLabel="Show 00:00 Midnight Open dotted ray"
                    checked={asianSessionSettings.showMidnightOpen}
                    onChange={(c) => updateAsianSessionSettings({ showMidnightOpen: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Midnight open ray color"
                    value={asianSessionSettings.midnightOpenColor}
                    presetCategory="session"
                    onChange={(v) => updateAsianSessionSettings({ midnightOpenColor: v })}
                  />
                </SettingRow>

                <SettingRow label="Reset Asian Session defaults">
                  <Button
                    size="xs"
                    onClick={() => updateAsianSessionSettings(DEFAULT_ASIAN_SESSION_SETTINGS)}
                  >
                    Reset defaults
                  </Button>
                </SettingRow>
              </>
            )}

            {activeTab === 'data' && (
              <>
                <SettingRow label={t(language, 'dataSource')}>
                  <Select
                    aria-label={t(language, 'dataSource')}
                    value={dataSource}
                    onChange={(e) => setDataSource(e.target.value as DataSourceMode)}
                    options={[
                      { value: 'auto', label: 'Auto (Live + Fallback)' },
                      { value: 'binance', label: 'Binance Live' },
                      { value: 'low-bandwidth', label: 'Low-Bandwidth Polling' },
                      { value: 'local', label: 'Offline Reference' },
                    ]}
                    className="w-44"
                  />
                </SettingRow>

                <SettingRow
                  label={t(language, 'lowBandwidth')}
                  hint="Reduces candle payload and switches to 12s polling"
                >
                  <ToggleBox
                    ariaLabel={t(language, 'lowBandwidth')}
                    checked={lowBandwidth}
                    onChange={setLowBandwidth}
                  />
                </SettingRow>

                <SettingRow label="Confirm before clearing drawings">
                  <ToggleBox
                    ariaLabel="Confirm before clearing drawings"
                    checked={chartSettings.confirmClearDrawings}
                    onChange={(c) => updateChartSettings({ confirmClearDrawings: c })}
                  />
                </SettingRow>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-between shrink-0">
          <Button size="sm" variant="secondary" onClick={resetPreferences}>
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t(language, 'resetPreferences')}</span>
          </Button>
          <Button size="sm" variant="primary" onClick={onClose}>
            {t(language, 'done')}
          </Button>
        </div>
      </div>
    </div>
  );
};
