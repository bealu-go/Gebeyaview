import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Infinity as InfinityIcon,
  Layers,
  Lock,
  Magnet,
  Ruler,
  Settings,
  Star,
  Trash2,
  Undo2,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useTerminalStore } from '../../store/useTerminalStore';
import { DrawingToolMode, MagnetMode } from '../../types/market';
import { ToggleSwitch } from '../ui/ToggleSwitch';
import { TOOL_GROUPS } from './toolCatalog';

interface DrawingToolbarProps {
  activeSymbol: string;
  onZoom?: (dir: 'in' | 'out') => void;
  onOpenSettings?: () => void;
  onOpenObjectTree?: () => void;
}

export const DrawingToolbar: React.FC<DrawingToolbarProps> = ({
  activeSymbol,
  onZoom,
  onOpenSettings,
  onOpenObjectTree,
}) => {
  const {
    drawingTool,
    setDrawingTool,
    stayInDrawingMode,
    toggleStayInDrawingMode,
    drawingsLocked,
    toggleDrawingsLocked,
    drawingsHidden,
    toggleDrawingsHidden,
    indicators,
    indicatorsHidden,
    toggleIndicatorsHidden,
    resetAllIndicators,
    positionsHidden,
    togglePositionsHidden,
    lockVerticalCursorByTime,
    setLockVerticalCursorByTime,
    drawingsBySymbol,
    undoLastDrawing,
    clearDrawings,
    chartSettings,
    updateChartSettings,
    favoriteTools,
    toggleFavoriteTool,
    favoritesBarOpen,
    toggleFavoritesBar,
  } = useTerminalStore();

  const [openMenu, setOpenMenu] = useState<{ id: string; top: number } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [groupLastTool, setGroupLastTool] = useState<Record<string, DrawingToolMode>>({
    cursor: 'crosshair',
    lines: 'trendline',
    fib_gann: 'fib',
    shapes: 'rect',
    annotations: 'text',
    positions: 'long',
  });

  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    for (const grp of TOOL_GROUPS) {
      if (grp.items.some((item) => item.id === drawingTool)) {
        setGroupLastTool((prev) =>
          prev[grp.id] === drawingTool ? prev : { ...prev, [grp.id]: drawingTool }
        );
        break;
      }
    }
  }, [drawingTool]);

  useEffect(() => {
    const onDocDown = (e: PointerEvent) => {
      if (railRef.current && !railRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setConfirmClear(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setConfirmClear(false);
      }
    };
    document.addEventListener('pointerdown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const drawingsCount = (drawingsBySymbol[activeSymbol] ?? []).length;
  const activeIndicatorsCount = Object.values(indicators).filter(Boolean).length;
  const magnetMode: MagnetMode = chartSettings.magnetMode;
  const magnetActive = magnetMode !== 'off';
  const anyHidden = drawingsHidden || indicatorsHidden || positionsHidden;
  const allHidden = drawingsHidden && indicatorsHidden && positionsHidden;

  const toggleMenuAtButton = (id: string, anchorEl: HTMLElement, estHeight = 260) => {
    setOpenMenu((prev) => {
      if (prev?.id === id) return null;
      const rect = anchorEl.getBoundingClientRect();
      const top = Math.max(48, Math.min(window.innerHeight - estHeight - 12, rect.top));
      return { id, top };
    });
  };

  const selectTool = (groupId: string | null, toolId: DrawingToolMode) => {
    if (groupId) {
      setGroupLastTool((prev) => ({ ...prev, [groupId]: toolId }));
    }
    setDrawingTool(toolId);
    setOpenMenu(null);
  };

  const cornerBtnCls =
    'absolute right-0 bottom-0 w-3 h-3 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer';

  const menuItemCls =
    'w-full px-3 py-1.5 flex items-center justify-between gap-2 text-[13px] text-left cursor-pointer transition-colors';

  return (
    <aside
      ref={railRef}
      aria-label="Chart drawing tools"
      className="w-[42px] h-full bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] flex flex-col items-center py-1.5 gap-0.5 shrink-0 select-none z-20"
    >
      <div className="flex-1 w-full flex flex-col items-center gap-0.5 overflow-y-auto overflow-x-hidden no-scrollbar">
        {TOOL_GROUPS.map((group) => {
          const activeToolInGroup = group.items.find((i) => i.id === drawingTool);
          const displayedId =
            activeToolInGroup?.id ?? groupLastTool[group.id] ?? group.items[0].id;
          const displayedItem =
            group.items.find((i) => i.id === displayedId) ?? group.items[0];
          const isGroupActive = Boolean(activeToolInGroup);
          const isFlyoutOpen = openMenu?.id === group.id;

          return (
            <div key={group.id} className="relative w-full flex justify-center">
              <div className="relative">
                <button
                  type="button"
                  title={displayedItem.label}
                  aria-label={displayedItem.label}
                  onClick={(e) => {
                    if (isGroupActive || (group.items.length > 1 && isFlyoutOpen)) {
                      toggleMenuAtButton(group.id, e.currentTarget, 340);
                    } else {
                      setDrawingTool(displayedItem.id);
                      setOpenMenu(null);
                    }
                  }}
                  className={`w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer transition-colors ${
                    isGroupActive
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {displayedItem.icon}
                </button>

                {group.items.length > 1 && (
                  <button
                    type="button"
                    aria-label={`More ${group.label}`}
                    title={group.label}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleMenuAtButton(group.id, e.currentTarget, 340);
                    }}
                    className={cornerBtnCls}
                  >
                    <ChevronRight className="w-2.5 h-2.5 rotate-45" />
                  </button>
                )}
              </div>

              {isFlyoutOpen && openMenu && (
                <div
                  style={{ top: openMenu.top }}
                  className="fixed left-[46px] z-50 w-64 max-w-[calc(100vw-54px)] rounded-[var(--radius-md)] glass-menu py-1.5 max-h-[68vh] overflow-y-auto overscroll-contain"
                >
                  {group.items.map((item, idx) => {
                    const active = drawingTool === item.id;
                    const isFav = favoriteTools.includes(item.id);
                    return (
                      <React.Fragment key={item.id}>
                        {item.section && (
                          <div
                            className={`px-3 pt-1.5 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] ${
                              idx > 0 ? 'mt-1 border-t border-[var(--border-subtle)]' : ''
                            }`}
                          >
                            {item.section}
                          </div>
                        )}
                        <div
                          className={`w-full px-2.5 py-1 flex items-center gap-2 text-[13px] transition-colors ${
                            active
                              ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                              : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => selectTool(group.id, item.id)}
                            className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer py-1"
                          >
                            <span className="shrink-0">{item.icon}</span>
                            <span className="truncate flex-1">{item.label}</span>
                            {item.shortcut && (
                              <span className="text-[11px] font-mono-num text-[var(--text-muted)] shrink-0">
                                {item.shortcut}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            title={isFav ? 'Remove from favorites' : 'Add to favorites'}
                            aria-label={isFav ? `Unstar ${item.label}` : `Star ${item.label}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavoriteTool(item.id);
                            }}
                            className={`p-1 rounded cursor-pointer shrink-0 transition-colors ${
                              isFav
                                ? 'text-[#f59e0b]'
                                : 'text-[var(--text-muted)] hover:text-[#f59e0b]'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        <div className="w-5 h-px bg-[var(--border-subtle)] my-1 shrink-0" />

        {/* Measure Tool */}
        <button
          type="button"
          title="Measure (Price & Bars)"
          aria-label="Measure"
          onClick={() => {
            setOpenMenu(null);
            setDrawingTool(drawingTool === 'measure' ? 'crosshair' : 'measure');
          }}
          className={`w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer transition-colors ${
            drawingTool === 'measure'
              ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Ruler className="w-4 h-4" />
        </button>

        {/* Zoom In / Zoom Out */}
        {onZoom && (
          <>
            <button
              type="button"
              title="Zoom In"
              aria-label="Zoom In"
              onClick={() => onZoom('in')}
              className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Zoom Out"
              aria-label="Zoom Out"
              onClick={() => onZoom('out')}
              className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
          </>
        )}

        <div className="w-5 h-px bg-[var(--border-subtle)] my-1 shrink-0" />

        {/* Magnet Mode with Weak / Strong / Off flyout */}
        <div className="relative w-full flex justify-center">
          <div className="relative">
            <button
              type="button"
              title={
                magnetMode === 'strong'
                  ? 'Strong Magnet (OHLC)'
                  : magnetMode === 'weak' || magnetMode === 'magnet'
                  ? 'Weak Magnet (OHLC)'
                  : 'Magnet Mode: Off'
              }
              aria-label="Toggle OHLC magnet"
              onClick={() =>
                updateChartSettings({
                  magnetMode: magnetActive ? 'off' : 'weak',
                })
              }
              className={`w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer transition-colors ${
                magnetActive
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Magnet className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label="Magnet options"
              title="Magnet options"
              onClick={(e) => {
                e.stopPropagation();
                toggleMenuAtButton('magnet', e.currentTarget, 150);
              }}
              className={cornerBtnCls}
            >
              <ChevronRight className="w-2.5 h-2.5 rotate-45" />
            </button>
          </div>

          {openMenu?.id === 'magnet' && (
            <div
              style={{ top: openMenu.top }}
              className="fixed left-[46px] z-50 w-48 rounded-[var(--radius-md)] glass-menu py-1.5"
            >
              <div className="px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Magnet Mode
              </div>
              {(
                [
                  { id: 'weak', label: 'Weak Magnet' },
                  { id: 'strong', label: 'Strong Magnet' },
                  { id: 'off', label: 'Off' },
                ] as const
              ).map((m) => {
                const isSelected =
                  m.id === 'weak'
                    ? magnetMode === 'weak' || magnetMode === 'magnet'
                    : magnetMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      updateChartSettings({ magnetMode: m.id });
                      setOpenMenu(null);
                    }}
                    className={`${menuItemCls} ${
                      isSelected
                        ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Magnet className="w-4 h-4 shrink-0" />
                      <span>{m.label}</span>
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Stay in Drawing Mode */}
        <button
          type="button"
          title={stayInDrawingMode ? 'Keep drawing: On' : 'Keep drawing: Off'}
          aria-label="Toggle stay in drawing mode"
          onClick={toggleStayInDrawingMode}
          className={`w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer transition-colors ${
            stayInDrawingMode
              ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          <InfinityIcon className="w-4 h-4" />
        </button>

        {/* Lock Drawings + Submenu (matching screen recording) */}
        <div className="relative w-full flex justify-center">
          <div className="relative">
            <button
              type="button"
              title={drawingsLocked ? 'Unlock all drawings' : 'Lock all drawings'}
              aria-label="Toggle lock drawings"
              onClick={toggleDrawingsLocked}
              className={`w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer transition-colors ${
                drawingsLocked
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              {drawingsLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Lock options"
              title="Lock options"
              onClick={(e) => {
                e.stopPropagation();
                toggleMenuAtButton('lock', e.currentTarget, 150);
              }}
              className={cornerBtnCls}
            >
              <ChevronRight className="w-2.5 h-2.5 rotate-45" />
            </button>
          </div>

          {openMenu?.id === 'lock' && (
            <div
              style={{ top: openMenu.top }}
              className="fixed left-[46px] z-50 w-56 rounded-[var(--radius-md)] glass-menu py-1.5"
            >
              <button
                type="button"
                onClick={() => {
                  toggleDrawingsLocked();
                  setOpenMenu(null);
                }}
                className={`${menuItemCls} text-[var(--text-primary)] hover:bg-[var(--bg-hover)]`}
              >
                <span>Lock drawings</span>
                {drawingsLocked && <Check className="w-3.5 h-3.5 text-[var(--color-accent)]" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLockVerticalCursorByTime(!lockVerticalCursorByTime);
                  setOpenMenu(null);
                }}
                className={`${menuItemCls} text-[var(--text-primary)] hover:bg-[var(--bg-hover)]`}
              >
                <span>Lock cursor by time</span>
                {lockVerticalCursorByTime && (
                  <Check className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleStayInDrawingMode();
                  setOpenMenu(null);
                }}
                className={`${menuItemCls} text-[var(--text-primary)] hover:bg-[var(--bg-hover)]`}
              >
                <span>Keep drawing</span>
                {stayInDrawingMode && (
                  <Check className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                )}
              </button>
            </div>
          )}
        </div>

        {/* Hide Drawings / Indicators / Positions + Submenu (matching screen recording) */}
        <div className="relative w-full flex justify-center">
          <div className="relative">
            <button
              type="button"
              title={drawingsHidden ? 'Show all drawings' : 'Hide all drawings'}
              aria-label="Toggle hide drawings"
              onClick={toggleDrawingsHidden}
              className={`w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer transition-colors ${
                anyHidden
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              {anyHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Hide options"
              title="Hide options"
              onClick={(e) => {
                e.stopPropagation();
                toggleMenuAtButton('hide', e.currentTarget, 170);
              }}
              className={cornerBtnCls}
            >
              <ChevronRight className="w-2.5 h-2.5 rotate-45" />
            </button>
          </div>

          {openMenu?.id === 'hide' && (
            <div
              style={{ top: openMenu.top }}
              className="fixed left-[46px] z-50 w-56 rounded-[var(--radius-md)] glass-menu py-1.5"
            >
              <button
                type="button"
                onClick={() => {
                  toggleDrawingsHidden();
                  setOpenMenu(null);
                }}
                className={`${menuItemCls} text-[var(--text-primary)] hover:bg-[var(--bg-hover)]`}
              >
                <span>Hide drawings</span>
                {drawingsHidden && <Check className="w-3.5 h-3.5 text-[var(--color-accent)]" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleIndicatorsHidden();
                  setOpenMenu(null);
                }}
                className={`${menuItemCls} text-[var(--text-primary)] hover:bg-[var(--bg-hover)]`}
              >
                <span>Hide indicators</span>
                {indicatorsHidden && <Check className="w-3.5 h-3.5 text-[var(--color-accent)]" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  togglePositionsHidden();
                  setOpenMenu(null);
                }}
                className={`${menuItemCls} text-[var(--text-primary)] hover:bg-[var(--bg-hover)]`}
              >
                <span>Hide positions and orders</span>
                {positionsHidden && <Check className="w-3.5 h-3.5 text-[var(--color-accent)]" />}
              </button>
              <div className="my-1 border-t border-[var(--border-subtle)]" />
              <button
                type="button"
                onClick={() => {
                  const target = !allHidden;
                  if (drawingsHidden !== target) toggleDrawingsHidden();
                  if (indicatorsHidden !== target) toggleIndicatorsHidden();
                  if (positionsHidden !== target) togglePositionsHidden();
                  setOpenMenu(null);
                }}
                className={`${menuItemCls} text-[var(--text-primary)] hover:bg-[var(--bg-hover)]`}
              >
                <span>{allHidden ? 'Show all' : 'Hide all'}</span>
                {allHidden && <Check className="w-3.5 h-3.5 text-[var(--color-accent)]" />}
              </button>
            </div>
          )}
        </div>

        {/* Toggle Floating Favorites Toolbar */}
        <button
          type="button"
          title={favoritesBarOpen ? 'Hide Favorite Tools Toolbar' : 'Show Favorite Tools Toolbar'}
          aria-label="Toggle favorite drawing tools bar"
          onClick={toggleFavoritesBar}
          className={`w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer transition-colors ${
            favoritesBarOpen
              ? 'bg-[var(--color-accent-soft)] text-[#f59e0b]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[#f59e0b]'
          }`}
        >
          <Star className={`w-4 h-4 ${favoritesBarOpen ? 'fill-current' : ''}`} />
        </button>

        {/* Undo Last Drawing */}
        {drawingsCount > 0 && (
          <button
            type="button"
            title="Undo Last Drawing"
            aria-label="Undo last drawing"
            onClick={() => undoLastDrawing(activeSymbol)}
            className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            <Undo2 className="w-4 h-4" />
          </button>
        )}

        {/* Remove Objects + Submenu (matching screen recording) */}
        <div className="relative w-full flex justify-center">
          <div className="relative">
            <button
              type="button"
              title="Remove objects"
              aria-label="Remove drawings"
              onClick={() => {
                if (drawingsCount === 0) return;
                if (chartSettings.confirmClearDrawings && !confirmClear) {
                  setConfirmClear(true);
                  return;
                }
                clearDrawings(activeSymbol);
                setConfirmClear(false);
              }}
              className={`w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center transition-colors ${
                drawingsCount > 0
                  ? 'text-[var(--text-secondary)] hover:bg-[var(--color-bear)]/15 hover:text-[var(--color-bear)] cursor-pointer'
                  : 'text-[var(--text-muted)]/60 hover:bg-[var(--bg-hover)] cursor-pointer'
              }`}
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label="Remove options"
              title="Remove options"
              onClick={(e) => {
                e.stopPropagation();
                toggleMenuAtButton('remove', e.currentTarget, 175);
              }}
              className={cornerBtnCls}
            >
              <ChevronRight className="w-2.5 h-2.5 rotate-45" />
            </button>
          </div>

          {confirmClear && (
            <div className="fixed left-[46px] bottom-14 z-50 px-2.5 py-1.5 rounded-[var(--radius-md)] glass-menu flex items-center gap-2 whitespace-nowrap">
              <span className="text-[12px] text-[var(--text-primary)]">Clear all drawings?</span>
              <button
                type="button"
                onClick={() => {
                  clearDrawings(activeSymbol);
                  setConfirmClear(false);
                }}
                className="px-2 py-0.5 rounded bg-[var(--color-bear)] text-white text-[11.5px] font-medium cursor-pointer"
              >
                Confirm
              </button>
            </div>
          )}

          {openMenu?.id === 'remove' && (
            <div
              style={{ top: openMenu.top }}
              className="fixed left-[46px] z-50 w-64 rounded-[var(--radius-md)] glass-menu py-1.5"
            >
              <button
                type="button"
                disabled={drawingsCount === 0}
                onClick={() => {
                  clearDrawings(activeSymbol);
                  setOpenMenu(null);
                }}
                className={`${menuItemCls} text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-45 disabled:cursor-not-allowed`}
              >
                <span>
                  Remove {drawingsCount} drawing{drawingsCount === 1 ? '' : 's'}
                </span>
              </button>
              <button
                type="button"
                disabled={activeIndicatorsCount === 0}
                onClick={() => {
                  resetAllIndicators();
                  setOpenMenu(null);
                }}
                className={`${menuItemCls} text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-45 disabled:cursor-not-allowed`}
              >
                <span>
                  Remove {activeIndicatorsCount} indicator{activeIndicatorsCount === 1 ? '' : 's'}
                </span>
              </button>
              <button
                type="button"
                disabled={drawingsCount === 0 && activeIndicatorsCount === 0}
                onClick={() => {
                  clearDrawings(activeSymbol);
                  resetAllIndicators();
                  setOpenMenu(null);
                }}
                className={`${menuItemCls} text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-45 disabled:cursor-not-allowed`}
              >
                <span>
                  Remove {drawingsCount} drawings &amp; {activeIndicatorsCount} indicators
                </span>
              </button>
              <div className="my-1 border-t border-[var(--border-subtle)]" />
              <div className="px-3 py-1.5 flex items-center justify-between gap-2 text-[12.5px] text-[var(--text-secondary)]">
                <span>Confirm before clearing</span>
                <ToggleSwitch
                  size="sm"
                  ariaLabel="Confirm before clearing drawings"
                  checked={chartSettings.confirmClearDrawings}
                  onChange={(c) => updateChartSettings({ confirmClearDrawings: c })}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Object Tree & Settings buttons on left rail */}
      {onOpenObjectTree && (
        <button
          type="button"
          title="Object Tree"
          aria-label="Object Tree"
          onClick={onOpenObjectTree}
          className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer transition-colors shrink-0 mt-1"
        >
          <Layers className="w-4 h-4" />
        </button>
      )}
      {onOpenSettings && (
        <button
          type="button"
          title="Chart & Drawing Settings"
          aria-label="Chart settings"
          onClick={onOpenSettings}
          className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer transition-colors shrink-0 mt-0.5"
        >
          <Settings className="w-4 h-4" />
        </button>
      )}
    </aside>
  );
};
