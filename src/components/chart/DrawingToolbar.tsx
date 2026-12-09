import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Eye,
  EyeOff,
  Infinity as InfinityIcon,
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
import { TOOL_GROUPS } from './toolCatalog';

interface DrawingToolbarProps {
  activeSymbol: string;
  onZoom?: (dir: 'in' | 'out') => void;
  onOpenSettings?: () => void;
}

export const DrawingToolbar: React.FC<DrawingToolbarProps> = ({
  activeSymbol,
  onZoom,
  onOpenSettings,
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

  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [groupLastTool, setGroupLastTool] = useState<Record<string, DrawingToolMode>>({
    cursor: 'crosshair',
    lines: 'trendline',
    fib: 'fib',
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
    const onDocDown = (e: MouseEvent) => {
      if (railRef.current && !railRef.current.contains(e.target as Node)) {
        setOpenGroupId(null);
        setConfirmClear(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, []);

  const drawingsCount = (drawingsBySymbol[activeSymbol] ?? []).length;
  const magnetMode: MagnetMode = chartSettings.magnetMode;
  const magnetActive = magnetMode !== 'off';

  const selectTool = (groupId: string | null, toolId: DrawingToolMode) => {
    if (groupId) {
      setGroupLastTool((prev) => ({ ...prev, [groupId]: toolId }));
    }
    setDrawingTool(toolId);
    setOpenGroupId(null);
  };

  return (
    <aside
      ref={railRef}
      aria-label="Chart drawing tools"
      className="w-[38px] bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] flex flex-col items-center py-1.5 gap-0.5 shrink-0 select-none z-20"
    >
      <div className="flex-1 w-full flex flex-col items-center gap-0.5 overflow-y-auto overflow-x-hidden">
        {TOOL_GROUPS.map((group) => {
          const activeToolInGroup = group.items.find((i) => i.id === drawingTool);
          const displayedId =
            activeToolInGroup?.id ?? groupLastTool[group.id] ?? group.items[0].id;
          const displayedItem =
            group.items.find((i) => i.id === displayedId) ?? group.items[0];
          const isGroupActive = Boolean(activeToolInGroup);
          const isFlyoutOpen = openGroupId === group.id;

          return (
            <div key={group.id} className="relative w-full flex justify-center">
              <div className="relative">
                <button
                  type="button"
                  title={displayedItem.label}
                  aria-label={displayedItem.label}
                  onClick={() => {
                    if (isGroupActive || (group.items.length > 1 && isFlyoutOpen)) {
                      setOpenGroupId((prev) => (prev === group.id ? null : group.id));
                    } else {
                      setDrawingTool(displayedItem.id);
                      setOpenGroupId(null);
                    }
                  }}
                  className={`w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer transition-colors ${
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
                      setOpenGroupId((prev) => (prev === group.id ? null : group.id));
                    }}
                    className="absolute right-0 bottom-0 w-3 h-3 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <ChevronRight className="w-2.5 h-2.5 rotate-45" />
                  </button>
                )}
              </div>

              {isFlyoutOpen && (
                <div className="fixed left-[40px] z-50 w-56 rounded-[var(--radius-md)] bg-[var(--bg-popover)] shadow-[var(--shadow-popover)] border border-[var(--border-subtle)] py-1 max-h-[65vh] overflow-y-auto overscroll-contain">
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {group.label}
                  </div>
                  {group.items.map((item) => {
                    const active = drawingTool === item.id;
                    const isFav = favoriteTools.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`w-full px-2 py-1 flex items-center gap-2 text-[12px] transition-colors ${
                          active
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectTool(group.id, item.id)}
                          className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer py-0.5"
                        >
                          <span className="shrink-0">{item.icon}</span>
                          <span className="truncate">{item.label}</span>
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
            setOpenGroupId(null);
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
                setOpenGroupId((prev) => (prev === 'magnet' ? null : 'magnet'));
              }}
              className="absolute right-0 bottom-0 w-3 h-3 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronRight className="w-2.5 h-2.5 rotate-45" />
            </button>
          </div>

          {openGroupId === 'magnet' && (
            <div className="fixed left-[40px] z-50 w-44 rounded-[var(--radius-md)] bg-[var(--bg-popover)] shadow-[var(--shadow-popover)] border border-[var(--border-subtle)] py-1">
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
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
                      setOpenGroupId(null);
                    }}
                    className={`w-full px-2.5 py-1.5 flex items-center gap-2 text-[12px] text-left cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] font-medium'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <Magnet className="w-3.5 h-3.5 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Stay in Drawing Mode */}
        <button
          type="button"
          title={stayInDrawingMode ? 'Stay in Drawing Mode: On' : 'Stay in Drawing Mode: Off'}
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

        {/* Lock All Drawings */}
        <button
          type="button"
          title={drawingsLocked ? 'Unlock All Drawings' : 'Lock All Drawings'}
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

        {/* Hide All Drawings */}
        <button
          type="button"
          title={drawingsHidden ? 'Show All Drawings' : 'Hide All Drawings'}
          aria-label="Toggle hide drawings"
          onClick={toggleDrawingsHidden}
          className={`w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer transition-colors ${
            drawingsHidden
              ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          {drawingsHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>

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

        {/* Clear All Drawings */}
        {drawingsCount > 0 && (
          <div className="relative">
            <button
              type="button"
              title="Remove All Drawings"
              aria-label="Remove all drawings"
              onClick={() => {
                if (chartSettings.confirmClearDrawings && !confirmClear) {
                  setConfirmClear(true);
                  return;
                }
                clearDrawings(activeSymbol);
                setConfirmClear(false);
              }}
              className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--color-bear)]/15 hover:text-[var(--color-bear)] cursor-pointer transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            {confirmClear && (
              <div className="fixed left-[40px] bottom-10 z-50 px-2.5 py-1.5 rounded-[var(--radius-md)] bg-[var(--bg-popover)] shadow-[var(--shadow-popover)] border border-[var(--border-subtle)] flex items-center gap-2 whitespace-nowrap">
                <span className="text-[11px] text-[var(--text-primary)]">Clear all?</span>
                <button
                  type="button"
                  onClick={() => {
                    clearDrawings(activeSymbol);
                    setConfirmClear(false);
                  }}
                  className="px-2 py-0.5 rounded bg-[var(--color-bear)] text-white text-[11px] font-medium cursor-pointer"
                >
                  Confirm
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Chart & Drawing Settings button on left rail */}
      {onOpenSettings && (
        <button
          type="button"
          title="Chart & Drawing Settings"
          aria-label="Chart settings"
          onClick={onOpenSettings}
          className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer transition-colors shrink-0 mt-1"
        >
          <Settings className="w-4 h-4" />
        </button>
      )}
    </aside>
  );
};
