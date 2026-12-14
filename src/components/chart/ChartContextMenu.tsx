import React, { useEffect, useRef, useState } from 'react';
import {
  BellPlus,
  Check,
  ChevronRight,
  Clipboard,
  Copy,
  Layers,
  Lock,
  PlusCircle,
  RotateCcw,
  Settings,
  Trash2,
} from 'lucide-react';
import { useTerminalStore } from '../../store/useTerminalStore';
import { formatWithPrecision } from '../../utils/chartTransforms';

interface ChartContextMenuProps {
  x: number;
  y: number;
  symbolId: string;
  symbolLabel: string;
  price: number;
  copiedText: string | null;
  onClose: () => void;
  onResetView: () => void;
  onCopyPrice: (formattedPrice: string) => void;
  onPasteAtChart: () => void;
  onAddAlert: (price: number) => void;
  onQuickOrder: (side: 'long' | 'short', price: number, size?: number, orderLabel?: string) => void;
  onOpenOrderTicket?: (price: number) => void;
  onOpenObjectTree: () => void;
  onOpenSettings: () => void;
}

export const ChartContextMenu: React.FC<ChartContextMenuProps> = ({
  x,
  y,
  symbolId,
  symbolLabel,
  price,
  copiedText,
  onClose,
  onResetView,
  onCopyPrice,
  onPasteAtChart,
  onAddAlert,
  onQuickOrder,
  onOpenOrderTicket,
  onOpenObjectTree,
  onOpenSettings,
}) => {
  const {
    indicators,
    indicatorTemplates,
    saveIndicatorTemplate,
    applyIndicatorTemplate,
    resetAllIndicators,
    drawingsBySymbol,
    clearDrawings,
    lockVerticalCursorByTime,
    setLockVerticalCursorByTime,
    chartSettings,
  } = useTerminalStore();

  const menuRef = useRef<HTMLDivElement>(null);
  const [templateSubOpen, setTemplateSubOpen] = useState(false);
  const [savingTpl, setSavingTpl] = useState(false);
  const [tplName, setTplName] = useState('');
  const [orderTicketOpen, setOrderTicketOpen] = useState(false);
  const [orderSide, setOrderSide] = useState<'long' | 'short'>('long');
  const [orderSize, setOrderSize] = useState('1');
  const [orderPrice, setOrderPrice] = useState(() =>
    Number.isFinite(price) ? String(Number(price.toFixed(4))) : '0'
  );

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const formattedPrice = formatWithPrecision(price, chartSettings.precisionMode);
  const drawingsCount = (drawingsBySymbol[symbolId] ?? []).length;
  const activeIndicatorCount = Object.values(indicators).filter(Boolean).length;

  const menuW = typeof window !== 'undefined' ? Math.min(300, window.innerWidth - 16) : 300;
  const menuH = orderTicketOpen ? 480 : 425;
  const left = Math.max(8, Math.min(window.innerWidth - menuW - 8, x));
  const top = Math.max(8, Math.min(window.innerHeight - menuH - 8, y));
  const subOnLeft = left + menuW + 210 > window.innerWidth;

  const itemCls =
    'w-full px-3 py-2 flex items-center justify-between gap-3 text-[13px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors';
  const kbdCls = 'text-[11.5px] font-mono-num text-[var(--text-muted)] shrink-0';

  return (
    <div
      ref={menuRef}
      style={{ left, top }}
      onContextMenu={(e) => e.preventDefault()}
      className="gebeya-drawing-ui pointer-events-auto fixed z-[115] w-[300px] max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)] overflow-y-auto rounded-[var(--radius-md)] glass-menu py-1.5 select-none"
    >
      <button
        type="button"
        onClick={() => {
          onResetView();
          onClose();
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5">
          <RotateCcw className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span>Reset chart view</span>
        </span>
        <span className={kbdCls}>Alt + R</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onCopyPrice(formattedPrice);
          onClose();
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5 truncate">
          <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
          <span className="truncate font-mono-num">Copy price {formattedPrice}</span>
        </span>
      </button>

      <button
        type="button"
        disabled={!copiedText}
        onClick={() => {
          onPasteAtChart();
          onClose();
        }}
        className={`${itemCls} ${!copiedText ? 'opacity-45 cursor-not-allowed' : ''}`}
      >
        <span className="flex items-center gap-2.5">
          <Clipboard className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span>Paste</span>
        </span>
        <span className={kbdCls}>Ctrl + V</span>
      </button>

      <div className="my-1 border-t border-[var(--border-subtle)]" />

      <button
        type="button"
        onClick={() => {
          onAddAlert(price);
          onClose();
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5 truncate">
          <BellPlus className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
          <span className="truncate">
            Add alert on {symbolLabel} at {formattedPrice}
          </span>
        </span>
        <span className={kbdCls}>Alt + A</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onQuickOrder('short', price, 1, 'Sell limit');
          onClose();
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5 truncate">
          <span className="w-3.5 text-center font-bold text-[var(--color-bear)]">S</span>
          <span className="truncate">
            Sell 1 {symbolLabel} @ {formattedPrice} limit
          </span>
        </span>
        <span className={kbdCls}>Alt+Shift+S</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onQuickOrder('long', price, 1, 'Buy stop');
          onClose();
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5 truncate">
          <span className="w-3.5 text-center font-bold text-[var(--color-bull)]">B</span>
          <span className="truncate">
            Buy 1 {symbolLabel} @ {formattedPrice} stop
          </span>
        </span>
        <span className={kbdCls}>Alt+Shift+B</span>
      </button>

      <button
        type="button"
        onClick={() => {
          if (onOpenOrderTicket) {
            onOpenOrderTicket(price);
            onClose();
          } else {
            setOrderTicketOpen((v) => !v);
          }
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5 truncate">
          <PlusCircle className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
          <span className="truncate">
            Order Ticket on {symbolLabel} at {formattedPrice}...
          </span>
        </span>
        <span className={kbdCls}>Shift + T</span>
      </button>

      {orderTicketOpen && (
        <div className="mx-2 my-1.5 p-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-input)] border border-[var(--border-default)] space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setOrderSide('long')}
              className={`py-1.5 rounded text-[12.5px] font-semibold cursor-pointer ${
                orderSide === 'long'
                  ? 'bg-[var(--color-bull)] text-white'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              Buy / Long
            </button>
            <button
              type="button"
              onClick={() => setOrderSide('short')}
              className={`py-1.5 rounded text-[12.5px] font-semibold cursor-pointer ${
                orderSide === 'short'
                  ? 'bg-[var(--color-bear)] text-white'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              Sell / Short
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-0.5 text-[11.5px] text-[var(--text-muted)]">
              <span>Units</span>
              <input
                type="number"
                min={0.01}
                step="any"
                value={orderSize}
                onChange={(e) => setOrderSize(e.target.value)}
                className="w-full h-8 px-2 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] text-[12.5px] font-mono-num text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-0.5 text-[11.5px] text-[var(--text-muted)]">
              <span>Price</span>
              <input
                type="number"
                step="any"
                value={orderPrice}
                onChange={(e) => setOrderPrice(e.target.value)}
                className="w-full h-8 px-2 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] text-[12.5px] font-mono-num text-[var(--text-primary)]"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => {
              const qty = Math.max(0.01, Number(orderSize) || 1);
              const px = Number(orderPrice) || price;
              onQuickOrder(orderSide, px, qty);
              onClose();
            }}
            className="w-full py-2 rounded-[var(--radius-sm)] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white text-[12.5px] font-semibold cursor-pointer"
          >
            Place Paper {orderSide === 'long' ? 'Buy' : 'Sell'} Order
          </button>
        </div>
      )}

      <div className="my-1 border-t border-[var(--border-subtle)]" />

      <button
        type="button"
        onClick={() => {
          setLockVerticalCursorByTime(!lockVerticalCursorByTime);
          onClose();
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5">
          <Lock className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span>Lock vertical cursor line by time</span>
        </span>
        {lockVerticalCursorByTime && (
          <Check className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
        )}
      </button>

      <button
        type="button"
        onClick={() => {
          onOpenObjectTree();
          onClose();
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5">
          <Layers className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span>Object tree...</span>
        </span>
      </button>

      {/* Chart template submenu */}
      <div
        className="relative"
        onMouseEnter={() => setTemplateSubOpen(true)}
        onMouseLeave={() => {
          if (!savingTpl) setTemplateSubOpen(false);
        }}
      >
        <button
          type="button"
          onClick={() => setTemplateSubOpen((v) => !v)}
          className={itemCls}
        >
          <span className="flex items-center gap-2.5">
            <span className="w-3.5 h-3.5 inline-flex items-center justify-center text-[11px] font-bold text-[var(--text-secondary)]">
              T
            </span>
            <span>Chart template</span>
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
        </button>

        {templateSubOpen && (
          <div
            style={subOnLeft ? { right: '100%', top: 0 } : { left: '100%', top: 0 }}
            className="absolute z-[85] w-52 rounded-[var(--radius-md)] glass-menu py-1.5"
          >
            <button
              type="button"
              onClick={() => setSavingTpl((v) => !v)}
              className={itemCls}
            >
              <span>Save as...</span>
            </button>
            {savingTpl && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveIndicatorTemplate(tplName || `Template ${indicatorTemplates.length + 1}`);
                  setTplName('');
                  setSavingTpl(false);
                  onClose();
                }}
                className="px-2.5 py-1.5 flex items-center gap-1"
              >
                <input
                  type="text"
                  autoFocus
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Template name..."
                  className="flex-1 min-w-0 h-7 px-2 rounded bg-[var(--bg-input)] border border-[var(--border-default)] text-[11px]"
                />
                <button
                  type="submit"
                  className="px-2 h-7 rounded bg-[var(--color-accent)] text-white text-[11px] cursor-pointer"
                >
                  Save
                </button>
              </form>
            )}
            <button
              type="button"
              onClick={() => {
                resetAllIndicators();
                onClose();
              }}
              className={itemCls}
            >
              <span>Apply Default</span>
            </button>
            {indicatorTemplates.length > 0 && (
              <div className="mt-1 pt-1 border-t border-[var(--border-subtle)] max-h-40 overflow-y-auto">
                {indicatorTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      applyIndicatorTemplate(tpl.id);
                      onClose();
                    }}
                    className={itemCls}
                  >
                    <span className="truncate">{tpl.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="my-1 border-t border-[var(--border-subtle)]" />

      <button
        type="button"
        disabled={drawingsCount === 0}
        onClick={() => {
          clearDrawings(symbolId);
          onClose();
        }}
        className={`${itemCls} ${drawingsCount === 0 ? 'opacity-45 cursor-not-allowed' : ''}`}
      >
        <span className="flex items-center gap-2.5">
          <Trash2 className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span>Remove {drawingsCount > 0 ? `${drawingsCount} ` : ''}drawings</span>
        </span>
      </button>

      <button
        type="button"
        disabled={activeIndicatorCount === 0}
        onClick={() => {
          resetAllIndicators();
          onClose();
        }}
        className={`${itemCls} ${
          activeIndicatorCount === 0 ? 'opacity-45 cursor-not-allowed' : ''
        }`}
      >
        <span className="flex items-center gap-2.5">
          <Trash2 className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span>
            Remove {activeIndicatorCount > 0 ? `${activeIndicatorCount} ` : ''}indicators
          </span>
        </span>
      </button>

      <div className="my-1 border-t border-[var(--border-subtle)]" />

      <button
        type="button"
        onClick={() => {
          onOpenSettings();
          onClose();
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5">
          <Settings className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span>Settings...</span>
        </span>
      </button>
    </div>
  );
};
