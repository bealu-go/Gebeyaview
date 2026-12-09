import React, { useEffect, useRef, useState } from 'react';
import { GripVertical, X } from 'lucide-react';
import { useTerminalStore } from '../../store/useTerminalStore';
import { getToolItem } from './toolCatalog';

export const FloatingFavoritesBar: React.FC = () => {
  const {
    favoriteTools,
    favoritesBarOpen,
    favoritesBarPos,
    drawingTool,
    setDrawingTool,
    setFavoritesBarPos,
    toggleFavoritesBar,
  } = useTerminalStore();

  const barRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const clampPos = (x: number, y: number) => {
    const w = barRef.current?.offsetWidth ?? 180;
    const h = barRef.current?.offsetHeight ?? 36;
    const maxX = Math.max(46, window.innerWidth - w - 12);
    const maxY = Math.max(46, window.innerHeight - h - 12);
    return {
      x: Math.max(44, Math.min(maxX, x)),
      y: Math.max(46, Math.min(maxY, y)),
    };
  };

  useEffect(() => {
    const onResize = () => {
      const clamped = clampPos(favoritesBarPos.x, favoritesBarPos.y);
      if (clamped.x !== favoritesBarPos.x || clamped.y !== favoritesBarPos.y) {
        setFavoritesBarPos(clamped);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [favoritesBarPos.x, favoritesBarPos.y, setFavoritesBarPos]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const next = clampPos(
        e.clientX - dragOffset.current.dx,
        e.clientY - dragOffset.current.dy
      );
      setFavoritesBarPos(next);
    };
    const onUp = () => setDragging(false);

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging, setFavoritesBarPos]);

  if (!favoritesBarOpen || favoriteTools.length === 0) return null;

  const clampedPos =
    typeof window !== 'undefined'
      ? {
          x: Math.max(44, Math.min(window.innerWidth - 140, favoritesBarPos.x)),
          y: Math.max(46, Math.min(window.innerHeight - 48, favoritesBarPos.y)),
        }
      : favoritesBarPos;

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label="Favorite drawing tools"
      style={{ left: clampedPos.x, top: clampedPos.y }}
      className="fixed z-30 flex items-center gap-0.5 px-1 py-1 rounded-[var(--radius-md)] bg-[var(--bg-popover)]/95 backdrop-blur border border-[var(--border-subtle)] shadow-[var(--shadow-popover)] select-none"
    >
      <div
        role="button"
        tabIndex={0}
        aria-label="Drag favorites toolbar"
        title="Drag to move anywhere"
        onPointerDown={(e) => {
          e.preventDefault();
          dragOffset.current = {
            dx: e.clientX - clampedPos.x,
            dy: e.clientY - clampedPos.y,
          };
          setDragging(true);
        }}
        className="w-4 h-7 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-grab active:cursor-grabbing touch-none shrink-0"
      >
        <GripVertical className="w-3.5 h-3.5" />
      </div>

      {favoriteTools.map((toolId) => {
        const item = getToolItem(toolId);
        if (!item) return null;
        const active = drawingTool === item.id;
        return (
          <button
            key={item.id}
            type="button"
            title={item.label}
            aria-label={item.label}
            onClick={() => setDrawingTool(active ? 'crosshair' : item.id)}
            className={`w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center cursor-pointer transition-colors ${
              active
                ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            {item.icon}
          </button>
        );
      })}

      <button
        type="button"
        title="Hide favorite tools bar"
        aria-label="Hide favorite tools bar"
        onClick={toggleFavoritesBar}
        className="w-5 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors ml-0.5"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
};
