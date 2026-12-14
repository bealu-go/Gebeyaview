import React, { useEffect } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Lock,
  PlusCircle,
  Settings,
  Trash2,
  Unlock,
} from 'lucide-react';
import { ChartDrawing } from '../../types/market';

interface DrawingContextMenuProps {
  x: number;
  y: number;
  drawing: ChartDrawing;
  onClose: () => void;
  onOpenSettings: () => void;
  onCreateOrder?: () => void;
  onToggleLock: () => void;
  onBringFront: () => void;
  onSendBack: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export const DrawingContextMenu: React.FC<DrawingContextMenuProps> = ({
  x,
  y,
  drawing,
  onClose,
  onOpenSettings,
  onCreateOrder,
  onToggleLock,
  onBringFront,
  onSendBack,
  onDuplicate,
  onDelete,
}) => {
  useEffect(() => {
    const onDown = () => onClose();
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

  const isPosition = drawing.type === 'long' || drawing.type === 'short';
  const left = Math.max(8, Math.min(window.innerWidth - 224, x));
  const top = Math.max(8, Math.min(window.innerHeight - (isPosition ? 305 : 270), y));

  const itemCls =
    'w-full px-3 py-1.5 flex items-center justify-between gap-3 text-[13px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors';

  return (
    <div
      style={{ left, top }}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      className="gebeya-drawing-ui pointer-events-auto fixed z-[115] w-56 rounded-[var(--radius-md)] glass-menu py-1.5 select-none"
    >
      {isPosition && onCreateOrder && (
        <>
          <button
            type="button"
            onClick={() => {
              onCreateOrder();
              onClose();
            }}
            className="w-full px-3 py-1.5 flex items-center justify-between gap-3 text-[13px] font-medium text-left text-[var(--color-accent)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Create Limit Order...</span>
            </span>
          </button>
          <div className="my-1 border-t border-[var(--border-subtle)]" />
        </>
      )}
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
      <button
        type="button"
        onClick={() => {
          onToggleLock();
          onClose();
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5">
          {drawing.locked ? (
            <Unlock className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          ) : (
            <Lock className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          )}
          <span>{drawing.locked ? 'Unlock' : 'Lock'}</span>
        </span>
      </button>
      <div className="my-1 border-t border-[var(--border-subtle)]" />
      <button
        type="button"
        onClick={() => {
          onBringFront();
          onClose();
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5">
          <ArrowUp className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span>Bring to front</span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => {
          onSendBack();
          onClose();
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5">
          <ArrowDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span>Send to back</span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => {
          onDuplicate();
          onClose();
        }}
        className={itemCls}
      >
        <span className="flex items-center gap-2.5">
          <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span>Clone</span>
        </span>
      </button>
      <div className="my-1 border-t border-[var(--border-subtle)]" />
      <button
        type="button"
        onClick={() => {
          onDelete();
          onClose();
        }}
        className="w-full px-3 py-1.5 flex items-center justify-between gap-3 text-[13px] text-left text-[var(--color-bear)] hover:bg-[var(--color-bear)]/15 cursor-pointer transition-colors"
      >
        <span className="flex items-center gap-2.5">
          <Trash2 className="w-3.5 h-3.5" />
          <span>Remove</span>
        </span>
        <span className="text-[11px] font-mono-num text-[var(--text-muted)]">Del</span>
      </button>
    </div>
  );
};
