import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  CandlestickChart,
  Clock,
  Database,
  LayoutGrid,
  LineChart,
  RotateCcw,
  Sliders,
  TrendingUp,
  X,
} from 'lucide-react';
import { t } from '../../i18n/translations';
import {
  DEFAULT_ASIAN_SESSION_SETTINGS,
  DEFAULT_INDICATOR_COLORS,
  useTerminalStore,
} from '../../store/useTerminalStore';
import {
  ChartSettings,
  ChartType,
  DataSourceMode,
  GridMode,
  IndicatorColorSettings,
  LanguageCode,
  LineStyleMode,
  MagnetMode,
  PrecisionMode,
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
  | 'trading'
  | 'alerts'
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
    <div className="shrink-0 flex items-center gap-2 flex-wrap justify-end">{children}</div>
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
    timeframe,
    chartType,
    setChartType,
    chartSettings,
    updateChartSettings,
    drawingsLocked,
    setDrawingsLocked,
    indicators,
    toggleIndicator,
    indicatorColors,
    updateIndicatorColors,
    indicatorTemplates,
    saveIndicatorTemplate,
    applyIndicatorTemplate,
    deleteIndicatorTemplate,
    asianSessionSettings,
    updateAsianSessionSettings,
    dataSource,
    setDataSource,
    lowBandwidth,
    setLowBandwidth,
    resetPreferences,
  } = useTerminalStore();

  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab ?? 'symbol');
  const [tplName, setTplName] = useState('');
  const [tplIncludeInterval, setTplIncludeInterval] = useState(false);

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
    { id: 'trading', label: 'Trading', icon: <TrendingUp className="w-3.5 h-3.5" /> },
    { id: 'alerts', label: 'Alerts & Events', icon: <Bell className="w-3.5 h-3.5" /> },
    { id: 'indicators', label: 'Indicators', icon: <LineChart className="w-3.5 h-3.5" /> },
    { id: 'asian', label: 'Asian Session', icon: <Clock className="w-3.5 h-3.5" /> },
    { id: 'data', label: 'Data & Help', icon: <Database className="w-3.5 h-3.5" /> },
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
    { key: 'wma20', label: 'WMA (20)', toggleKey: 'wma20' },
    { key: 'hma20', label: 'HMA (20)', toggleKey: 'hma20' },
    { key: 'bollinger', label: 'Bollinger Bands (20, 2)', toggleKey: 'bollinger' },
    { key: 'keltner', label: 'Keltner Channel (20)', toggleKey: 'keltner' },
    { key: 'donchian', label: 'Donchian Channel (20)', toggleKey: 'donchian' },
    { key: 'vwap', label: 'VWAP', toggleKey: 'vwap' },
    { key: 'psar', label: 'Parabolic SAR', toggleKey: 'psar' },
    { key: 'supertrend', label: 'Supertrend (10, 3)', toggleKey: 'supertrend' },
    { key: 'pivots', label: 'Pivot Points', toggleKey: 'pivots' },
    { key: 'rsi14', label: 'RSI (14)', toggleKey: 'rsi14' },
    { key: 'macdLine', label: 'MACD Line (12, 26)', toggleKey: 'macd' },
    { key: 'macdSignal', label: 'MACD Signal (9)' },
    { key: 'stochK', label: 'Stochastic %K (14)', toggleKey: 'stochastic' },
    { key: 'stochD', label: 'Stochastic %D (3)' },
    { key: 'cci20', label: 'CCI (20)', toggleKey: 'cci20' },
    { key: 'williamsR', label: 'Williams %R (14)', toggleKey: 'williamsR' },
    { key: 'atr14', label: 'ATR (14)', toggleKey: 'atr14' },
    { key: 'obv', label: 'On-Balance Volume', toggleKey: 'obv' },
    { key: 'ao', label: 'Awesome Oscillator', toggleKey: 'ao' },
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
        className="w-full max-w-[740px] max-h-[88vh] rounded-[var(--radius-lg)] bg-[var(--bg-popover)] shadow-[var(--shadow-modal)] flex flex-col overflow-hidden touch-auto"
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
                      { value: 'heikin_ashi', label: 'Heikin Ashi' },
                      { value: 'bar', label: 'Bars' },
                      { value: 'line', label: 'Line' },
                      { value: 'area', label: 'Area' },
                      { value: 'baseline', label: 'Baseline' },
                      { value: 'renko', label: 'Renko' },
                      { value: 'kagi', label: 'Kagi' },
                      { value: 'line_break', label: 'Line Break' },
                    ]}
                    className="w-40"
                  />
                </SettingRow>

                <SettingRow label="Body" hint="Show/hide & up/down body color">
                  <ToggleBox
                    ariaLabel="Show candle body"
                    checked={chartSettings.bodyVisible}
                    onChange={(c) => updateChartSettings({ bodyVisible: c })}
                  />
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

                <SettingRow label="Color bars based on previous close">
                  <ToggleBox
                    ariaLabel="Color bars based on previous close"
                    checked={chartSettings.colorBasedOnPrevClose}
                    onChange={(c) => updateChartSettings({ colorBasedOnPrevClose: c })}
                  />
                </SettingRow>

                <SettingRow label="Pre/post-market data">
                  <ToggleBox
                    ariaLabel="Pre/post-market data"
                    checked={chartSettings.showExtendedHours}
                    onChange={(c) => updateChartSettings({ showExtendedHours: c })}
                  />
                </SettingRow>

                <SettingRow label="Last price line">
                  <ToggleBox
                    ariaLabel="Show last price line"
                    checked={chartSettings.showLastPriceLine}
                    onChange={(c) => updateChartSettings({ showLastPriceLine: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Last price line color"
                    value={chartSettings.lastPriceLineColor}
                    fallbackColor={chartSettings.upColor}
                    presetCategory="bull"
                    allowAuto
                    onChange={(v) => updateChartSettings({ lastPriceLineColor: v })}
                  />
                  <Select
                    aria-label="Last price line style"
                    value={chartSettings.lastPriceLineStyle}
                    onChange={(e) =>
                      updateChartSettings({
                        lastPriceLineStyle: e.target.value as LineStyleMode,
                      })
                    }
                    options={[
                      { value: 'dotted', label: 'Dotted' },
                      { value: 'dashed', label: 'Dashed' },
                      { value: 'solid', label: 'Solid' },
                    ]}
                    className="w-24"
                  />
                </SettingRow>

                <SettingRow label="Previous day close line">
                  <ToggleBox
                    ariaLabel="Show previous day close line"
                    checked={chartSettings.showPrevCloseLine}
                    onChange={(c) => updateChartSettings({ showPrevCloseLine: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Previous close color"
                    value={chartSettings.prevCloseLineColor}
                    presetCategory="canvas"
                    onChange={(v) => updateChartSettings({ prevCloseLineColor: v })}
                  />
                </SettingRow>

                <SettingRow label="High & low price lines">
                  <ToggleBox
                    ariaLabel="Show high and low price lines"
                    checked={chartSettings.showHighLowLines}
                    onChange={(c) => updateChartSettings({ showHighLowLines: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="High line color"
                    value={chartSettings.highLineColor}
                    presetCategory="bull"
                    onChange={(v) => updateChartSettings({ highLineColor: v })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Low line color"
                    value={chartSettings.lowLineColor}
                    presetCategory="bear"
                    onChange={(v) => updateChartSettings({ lowLineColor: v })}
                  />
                </SettingRow>

                <SettingRow label="Bid & ask lines">
                  <ToggleBox
                    ariaLabel="Show bid and ask lines"
                    checked={chartSettings.showBidAskLines}
                    onChange={(c) => updateChartSettings({ showBidAskLines: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Bid line color"
                    value={chartSettings.bidColor}
                    presetCategory="bull"
                    onChange={(v) => updateChartSettings({ bidColor: v })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Ask line color"
                    value={chartSettings.askColor}
                    presetCategory="bear"
                    onChange={(v) => updateChartSettings({ askColor: v })}
                  />
                </SettingRow>

                <SettingRow label="Symbol label format">
                  <Select
                    aria-label="Symbol label format"
                    value={chartSettings.symbolLabelFormat}
                    onChange={(e) =>
                      updateChartSettings({
                        symbolLabelFormat: e.target.value as 'symbol' | 'name' | 'both',
                      })
                    }
                    options={[
                      { value: 'symbol', label: 'Ticker (Symbol)' },
                      { value: 'name', label: 'Description (Name)' },
                      { value: 'both', label: 'Symbol + Name' },
                    ]}
                    className="w-40"
                  />
                </SettingRow>

                <SettingRow label="Precision" hint="Decimals (0–15) or fractions">
                  <Select
                    aria-label="Price precision"
                    value={chartSettings.precisionMode}
                    onChange={(e) =>
                      updateChartSettings({
                        precisionMode: e.target.value as PrecisionMode,
                      })
                    }
                    options={[
                      { value: 'auto', label: 'Default (Auto)' },
                      { value: '0', label: 'Integer (0)' },
                      { value: '1', label: '1 decimal' },
                      { value: '2', label: '2 decimals' },
                      { value: '3', label: '3 decimals' },
                      { value: '4', label: '4 decimals' },
                      { value: '5', label: '5 decimals' },
                      { value: '6', label: '6 decimals' },
                      { value: '8', label: '8 decimals' },
                      { value: '10', label: '10 decimals' },
                      { value: '12', label: '12 decimals' },
                      { value: '15', label: '15 decimals' },
                      { value: '1/2', label: 'Fraction 1/2' },
                      { value: '1/4', label: 'Fraction 1/4' },
                      { value: '1/8', label: 'Fraction 1/8' },
                      { value: '1/16', label: 'Fraction 1/16' },
                      { value: '1/32', label: 'Fraction 1/32' },
                    ]}
                    className="w-40"
                  />
                </SettingRow>

                <SettingRow label="Data adjustments">
                  <Select
                    aria-label="Data adjustments"
                    value={chartSettings.dataAdjustment}
                    onChange={(e) =>
                      updateChartSettings({
                        dataAdjustment: e.target.value as
                          | 'regular'
                          | 'extended'
                          | 'backadjusted'
                          | 'dividend',
                      })
                    }
                    options={[
                      { value: 'regular', label: 'Regular session' },
                      { value: 'extended', label: 'Extended hours' },
                      { value: 'backadjusted', label: 'Back-adjusted' },
                      { value: 'dividend', label: 'Dividend-adjusted' },
                    ]}
                    className="w-40"
                  />
                </SettingRow>

                <SettingRow label="Dividends data">
                  <ToggleBox
                    ariaLabel="Show dividends data"
                    checked={chartSettings.showDividends}
                    onChange={(c) => updateChartSettings({ showDividends: c })}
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
                <SettingRow label="Bar change values (abs & %)">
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
                <SettingRow label="Indicator inputs">
                  <ToggleBox
                    ariaLabel="Show indicator inputs"
                    checked={chartSettings.statusShowIndicatorInputs}
                    onChange={(c) => updateChartSettings({ statusShowIndicatorInputs: c })}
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
                <SettingRow label="Status line background" hint="Solid card behind HUD">
                  <ToggleBox
                    ariaLabel="Status line background"
                    checked={chartSettings.statusBgEnabled}
                    onChange={(c) => updateChartSettings({ statusBgEnabled: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Status background color"
                    value={chartSettings.statusBgColor}
                    presetCategory="canvas"
                    onChange={(v) => updateChartSettings({ statusBgColor: v })}
                  />
                  <input
                    type="range"
                    min={10}
                    max={95}
                    value={chartSettings.statusBgOpacity}
                    onChange={(e) =>
                      updateChartSettings({ statusBgOpacity: Number(e.target.value) })
                    }
                    className="w-20 accent-[var(--color-accent)] cursor-pointer"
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

                <SettingRow label="Scale placement & stacking">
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
                    className="w-24"
                  />
                  <Select
                    aria-label="Scales stack mode"
                    value={chartSettings.scalesStackMode}
                    onChange={(e) =>
                      updateChartSettings({
                        scalesStackMode: e.target.value as 'auto' | 'stack_left' | 'stack_right',
                      })
                    }
                    options={[
                      { value: 'auto', label: 'Auto' },
                      { value: 'stack_left', label: 'Stack Left' },
                      { value: 'stack_right', label: 'Stack Right' },
                    ]}
                    className="w-28"
                  />
                </SettingRow>

                <SettingRow label="A / L / % quick scale buttons">
                  <Select
                    aria-label="Scale buttons visibility"
                    value={chartSettings.scaleButtonsMode}
                    onChange={(e) =>
                      updateChartSettings({
                        scaleButtonsMode: e.target.value as 'hover' | 'always' | 'hidden',
                      })
                    }
                    options={[
                      { value: 'always', label: 'Always visible' },
                      { value: 'hover', label: 'On mouse over' },
                      { value: 'hidden', label: 'Always invisible' },
                    ]}
                    className="w-36"
                  />
                </SettingRow>

                <SettingRow label="Lock price to bar ratio">
                  <ToggleBox
                    ariaLabel="Lock price to bar ratio"
                    checked={chartSettings.lockPriceToBarRatio}
                    onChange={(c) => updateChartSettings({ lockPriceToBarRatio: c })}
                  />
                  <input
                    type="number"
                    step="0.05"
                    min={0.01}
                    max={100}
                    value={chartSettings.priceToBarRatio}
                    onChange={(e) =>
                      updateChartSettings({
                        priceToBarRatio: Number(e.target.value) || 0.5,
                      })
                    }
                    className="w-16 h-7 px-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px]"
                  />
                </SettingRow>

                <SettingRow label="Scale price chart only" hint="Indicators do not affect scale">
                  <ToggleBox
                    ariaLabel="Scale price chart only"
                    checked={chartSettings.scalePriceOnly}
                    onChange={(c) => updateChartSettings({ scalePriceOnly: c })}
                  />
                </SettingRow>

                <SettingRow label="Invert scale">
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

                <SettingRow label="Labels on price scale">
                  <label className="inline-flex items-center gap-1 text-[11px]">
                    <input
                      type="checkbox"
                      checked={chartSettings.showLastPriceLabel}
                      onChange={(e) =>
                        updateChartSettings({ showLastPriceLabel: e.target.checked })
                      }
                      className="accent-[var(--color-accent)]"
                    />
                    <span>Last</span>
                  </label>
                  <label className="inline-flex items-center gap-1 text-[11px]">
                    <input
                      type="checkbox"
                      checked={chartSettings.showPrevCloseLabel}
                      onChange={(e) =>
                        updateChartSettings({ showPrevCloseLabel: e.target.checked })
                      }
                      className="accent-[var(--color-accent)]"
                    />
                    <span>Prev Close</span>
                  </label>
                  <label className="inline-flex items-center gap-1 text-[11px]">
                    <input
                      type="checkbox"
                      checked={chartSettings.showHighLowLabels}
                      onChange={(e) =>
                        updateChartSettings({ showHighLowLabels: e.target.checked })
                      }
                      className="accent-[var(--color-accent)]"
                    />
                    <span>Hi/Lo</span>
                  </label>
                  <label className="inline-flex items-center gap-1 text-[11px]">
                    <input
                      type="checkbox"
                      checked={chartSettings.showIndicatorScaleLabels}
                      onChange={(e) =>
                        updateChartSettings({ showIndicatorScaleLabels: e.target.checked })
                      }
                      className="accent-[var(--color-accent)]"
                    />
                    <span>Indicators</span>
                  </label>
                </SettingRow>

                <SettingRow label="No overlapping labels / Plus button">
                  <label className="inline-flex items-center gap-1 text-[11px]">
                    <input
                      type="checkbox"
                      checked={chartSettings.noOverlappingLabels}
                      onChange={(e) =>
                        updateChartSettings({ noOverlappingLabels: e.target.checked })
                      }
                      className="accent-[var(--color-accent)]"
                    />
                    <span>No overlap</span>
                  </label>
                  <label className="inline-flex items-center gap-1 text-[11px]">
                    <input
                      type="checkbox"
                      checked={chartSettings.showPlusButton}
                      onChange={(e) =>
                        updateChartSettings({ showPlusButton: e.target.checked })
                      }
                      className="accent-[var(--color-accent)]"
                    />
                    <span>+ Quick Alert</span>
                  </label>
                </SettingRow>

                <SettingRow label="Countdown to bar close">
                  <ToggleBox
                    ariaLabel="Show bar countdown"
                    checked={chartSettings.showCountdown}
                    onChange={(c) => updateChartSettings({ showCountdown: c })}
                  />
                </SettingRow>

                <SettingRow label="Time scale format">
                  <Select
                    aria-label="Date format"
                    value={chartSettings.dateFormat}
                    onChange={(e) =>
                      updateChartSettings({
                        dateFormat: e.target.value as ChartSettings['dateFormat'],
                      })
                    }
                    options={[
                      { value: 'MMM DD', label: 'MMM DD' },
                      { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
                      { value: 'DD/MM/YY', label: 'DD/MM/YY' },
                    ]}
                    className="w-28"
                  />
                  <Select
                    aria-label="Hours format"
                    value={chartSettings.timeFormat}
                    onChange={(e) =>
                      updateChartSettings({ timeFormat: e.target.value as '24h' | '12h' })
                    }
                    options={[
                      { value: '24h', label: '24h' },
                      { value: '12h', label: '12h' },
                    ]}
                    className="w-20"
                  />
                  <label className="inline-flex items-center gap-1 text-[11px]">
                    <input
                      type="checkbox"
                      checked={chartSettings.showWeekdays}
                      onChange={(e) =>
                        updateChartSettings({ showWeekdays: e.target.checked })
                      }
                      className="accent-[var(--color-accent)]"
                    />
                    <span>Day</span>
                  </label>
                  <label className="inline-flex items-center gap-1 text-[11px]">
                    <input
                      type="checkbox"
                      checked={chartSettings.showSeconds}
                      onChange={(e) =>
                        updateChartSettings({ showSeconds: e.target.checked })
                      }
                      className="accent-[var(--color-accent)]"
                    />
                    <span>Sec</span>
                  </label>
                </SettingRow>

                <SettingRow label="Pin chart to left on interval change">
                  <ToggleBox
                    ariaLabel="Pin chart to left on interval change"
                    checked={chartSettings.pinToLeftOnInterval}
                    onChange={(c) => updateChartSettings({ pinToLeftOnInterval: c })}
                  />
                </SettingRow>

                <SettingRow label="Top / Bottom margin (%)" hint="Padding above & below candles">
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
                    className="w-14 h-7 px-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px]"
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
                    className="w-14 h-7 px-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px]"
                  />
                </SettingRow>

                <SettingRow label="Right offset (bars) & spacing (px)">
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
                    className="w-14 h-7 px-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px]"
                  />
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
                    className="w-14 h-7 px-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] font-mono-num text-[12px]"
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

                <SettingRow label="Grid lines (Vert / Horz colors)">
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
                    className="w-32"
                  />
                  <ColorPickerPopover
                    ariaLabel="Vertical grid color"
                    value={chartSettings.vertGridColor}
                    fallbackColor={defaultGrid}
                    presetCategory="canvas"
                    allowAuto
                    onChange={(v) => updateChartSettings({ vertGridColor: v })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Horizontal grid color"
                    value={chartSettings.horzGridColor}
                    fallbackColor={defaultGrid}
                    presetCategory="canvas"
                    allowAuto
                    onChange={(v) => updateChartSettings({ horzGridColor: v })}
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
                    className="w-28"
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

                <SettingRow label="Crosshair magnet" hint="Snaps crosshair & drawings to OHLC">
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
                      { value: 'weak', label: 'Weak Magnet' },
                      { value: 'strong', label: 'Strong Magnet (OHLC)' },
                    ]}
                    className="w-40"
                  />
                </SettingRow>

                <SettingRow label="Lock all drawings" hint="Drawings are unlocked & movable by default">
                  <ToggleBox
                    ariaLabel="Lock all drawings"
                    checked={drawingsLocked}
                    onChange={setDrawingsLocked}
                  />
                </SettingRow>

                <SettingRow label="Global text size & color">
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
                      { value: '14', label: '14 px' },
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

                <SettingRow label="Watermark" hint="Custom text, color & opacity behind candles">
                  <ToggleBox
                    ariaLabel="Show chart watermark"
                    checked={chartSettings.showWatermark}
                    onChange={(c) => updateChartSettings({ showWatermark: c })}
                  />
                  <input
                    type="text"
                    placeholder="Symbol"
                    value={chartSettings.watermarkText}
                    onChange={(e) =>
                      updateChartSettings({ watermarkText: e.target.value })
                    }
                    className="w-24 h-7 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
                  />
                  <ColorPickerPopover
                    ariaLabel="Watermark color"
                    value={chartSettings.watermarkColor}
                    fallbackColor="#9aa3b5"
                    presetCategory="canvas"
                    allowAuto
                    onChange={(v) => updateChartSettings({ watermarkColor: v })}
                  />
                  <input
                    type="range"
                    min={2}
                    max={30}
                    value={chartSettings.watermarkOpacity}
                    onChange={(e) =>
                      updateChartSettings({ watermarkOpacity: Number(e.target.value) })
                    }
                    className="w-16 accent-[var(--color-accent)] cursor-pointer"
                  />
                </SettingRow>

                <SettingRow label="Session breaks" hint="00:00 UTC day divider style">
                  <ToggleBox
                    ariaLabel="Show session breaks"
                    checked={chartSettings.showSessionBreaks}
                    onChange={(c) => updateChartSettings({ showSessionBreaks: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Session break color"
                    value={chartSettings.sessionBreakColor}
                    presetCategory="session"
                    onChange={(v) => updateChartSettings({ sessionBreakColor: v })}
                  />
                  <Select
                    aria-label="Session break style"
                    value={chartSettings.sessionBreakStyle}
                    onChange={(e) =>
                      updateChartSettings({
                        sessionBreakStyle: e.target.value as LineStyleMode,
                      })
                    }
                    options={[
                      { value: 'dashed', label: 'Dashed' },
                      { value: 'dotted', label: 'Dotted' },
                      { value: 'solid', label: 'Solid' },
                    ]}
                    className="w-24"
                  />
                </SettingRow>
              </>
            )}

            {activeTab === 'trading' && (
              <>
                <SettingRow label="One-click paper trading" hint="Buy/Sell buttons directly on chart">
                  <ToggleBox
                    ariaLabel="One-click trading"
                    checked={chartSettings.oneClickTrading}
                    onChange={(c) => updateChartSettings({ oneClickTrading: c })}
                  />
                </SettingRow>
                <SettingRow label="Show positions on chart">
                  <ToggleBox
                    ariaLabel="Show positions on chart"
                    checked={chartSettings.showPositionsOnChart}
                    onChange={(c) => updateChartSettings({ showPositionsOnChart: c })}
                  />
                </SettingRow>
                <SettingRow label="Show orders & TP/SL brackets">
                  <ToggleBox
                    ariaLabel="Show orders"
                    checked={chartSettings.showOrdersOnChart}
                    onChange={(c) => updateChartSettings({ showOrdersOnChart: c })}
                  />
                  <ToggleBox
                    ariaLabel="Show brackets"
                    checked={chartSettings.showBrackets}
                    onChange={(c) => updateChartSettings({ showBrackets: c })}
                  />
                </SettingRow>
                <SettingRow label="Reverse position button">
                  <ToggleBox
                    ariaLabel="Reverse position button"
                    checked={chartSettings.showReverseButton}
                    onChange={(c) => updateChartSettings({ showReverseButton: c })}
                  />
                </SettingRow>
                <SettingRow label="Profit & Loss display mode">
                  <Select
                    aria-label="PnL display mode"
                    value={chartSettings.pnlDisplayMode}
                    onChange={(e) =>
                      updateChartSettings({
                        pnlDisplayMode: e.target.value as 'money' | 'ticks' | 'percent',
                      })
                    }
                    options={[
                      { value: 'money', label: 'Money ($)' },
                      { value: 'ticks', label: 'Ticks' },
                      { value: 'percent', label: 'Percentage (%)' },
                    ]}
                    className="w-36"
                  />
                </SettingRow>
                <SettingRow label="Execution sound effects">
                  <ToggleBox
                    ariaLabel="Execution sounds"
                    checked={chartSettings.executionSounds}
                    onChange={(c) => updateChartSettings({ executionSounds: c })}
                  />
                </SettingRow>
                <SettingRow label="Trade notifications">
                  <ToggleBox
                    ariaLabel="Trade notifications"
                    checked={chartSettings.tradeNotifications}
                    onChange={(c) => updateChartSettings({ tradeNotifications: c })}
                  />
                </SettingRow>
              </>
            )}

            {activeTab === 'alerts' && (
              <>
                <SettingRow label="Alert price lines on chart">
                  <ToggleBox
                    ariaLabel="Alert lines visibility"
                    checked={chartSettings.showAlertLines}
                    onChange={(c) => updateChartSettings({ showAlertLines: c })}
                  />
                </SettingRow>
                <SettingRow label="Earnings markers">
                  <ToggleBox
                    ariaLabel="Earnings markers"
                    checked={chartSettings.showEarningsMarkers}
                    onChange={(c) => updateChartSettings({ showEarningsMarkers: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Earnings marker color"
                    value={chartSettings.earningsColor}
                    presetCategory="indicator"
                    onChange={(v) => updateChartSettings({ earningsColor: v })}
                  />
                </SettingRow>
                <SettingRow label="Splits markers">
                  <ToggleBox
                    ariaLabel="Splits markers"
                    checked={chartSettings.showSplitsMarkers}
                    onChange={(c) => updateChartSettings({ showSplitsMarkers: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Splits marker color"
                    value={chartSettings.splitsColor}
                    presetCategory="indicator"
                    onChange={(v) => updateChartSettings({ splitsColor: v })}
                  />
                </SettingRow>
                <SettingRow label="Dividends markers">
                  <ToggleBox
                    ariaLabel="Dividend markers"
                    checked={chartSettings.showDividendMarkers}
                    onChange={(c) => updateChartSettings({ showDividendMarkers: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Dividend marker color"
                    value={chartSettings.dividendColor}
                    presetCategory="bull"
                    onChange={(v) => updateChartSettings({ dividendColor: v })}
                  />
                </SettingRow>
                <SettingRow label="Economic events markers">
                  <ToggleBox
                    ariaLabel="Economic markers"
                    checked={chartSettings.showEconomicMarkers}
                    onChange={(c) => updateChartSettings({ showEconomicMarkers: c })}
                  />
                  <ColorPickerPopover
                    ariaLabel="Economic marker color"
                    value={chartSettings.economicColor}
                    presetCategory="session"
                    onChange={(v) => updateChartSettings({ economicColor: v })}
                  />
                </SettingRow>
              </>
            )}

            {activeTab === 'indicators' && (
              <>
                {/* Indicator Templates */}
                <div className="pb-3 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Indicator Templates
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      type="text"
                      placeholder="Template name..."
                      value={tplName}
                      onChange={(e) => setTplName(e.target.value)}
                      className="flex-1 min-w-[140px] h-7 px-2 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
                    />
                    <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                      <input
                        type="checkbox"
                        checked={tplIncludeInterval}
                        onChange={(e) => setTplIncludeInterval(e.target.checked)}
                        className="accent-[var(--color-accent)]"
                      />
                      <span>Save interval ({timeframe})</span>
                    </label>
                    <Button
                      size="xs"
                      variant="primary"
                      onClick={() => {
                        saveIndicatorTemplate(
                          tplName || `Preset ${indicatorTemplates.length + 1}`,
                          tplIncludeInterval ? timeframe : 'any'
                        );
                        setTplName('');
                      }}
                    >
                      Save Template
                    </Button>
                  </div>
                  {indicatorTemplates.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {indicatorTemplates.map((tpl) => (
                        <div
                          key={tpl.id}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]"
                        >
                          <button
                            type="button"
                            onClick={() => applyIndicatorTemplate(tpl.id)}
                            className="hover:text-[var(--color-accent)] cursor-pointer font-medium"
                          >
                            {tpl.name}
                            {tpl.interval && tpl.interval !== 'any'
                              ? ` (${tpl.interval})`
                              : ''}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteIndicatorTemplate(tpl.id)}
                            className="text-[var(--text-muted)] hover:text-[var(--color-bear)] cursor-pointer ml-1"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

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

                <div className="pt-3 space-y-1.5 text-[11px] text-[var(--text-secondary)]">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Quick Guide & Shortcuts
                  </div>
                  <p className="m-0">
                    • <strong>Drawings:</strong> Unlocked by default — drag any point or shape to adjust. Right-click or double-click any drawing for full Object Properties, Z-order, or Lock toggle.
                  </p>
                  <p className="m-0">
                    • <strong>Keyboard:</strong> <kbd className="px-1 py-0.5 bg-[var(--bg-elevated)] rounded">Cmd/Ctrl+K</kbd> or <kbd className="px-1 py-0.5 bg-[var(--bg-elevated)] rounded">/</kbd> Symbol Search, <kbd className="px-1 py-0.5 bg-[var(--bg-elevated)] rounded">Esc</kbd> cancel drawing, <kbd className="px-1 py-0.5 bg-[var(--bg-elevated)] rounded">Del</kbd> delete selected drawing.
                  </p>
                  <p className="m-0">
                    • <strong>Favorites:</strong> Star any tool in the left rail flyout to add it to the movable Floating Favorites Bar.
                  </p>
                </div>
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
