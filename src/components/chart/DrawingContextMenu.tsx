import React, { useEffect } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Lock,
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
  onToggleLock,
  onBringFront,
  onSendBack,
  onDuplicate,
  onDelete,
}) => {
  useEffect(() => {
    const onDown = () => onClose();
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [onClose]);

  const left = Math.max(8, Math.min(window.innerWidth - 190, x));
  const top = Math.max(8, Math.min(window.innerHeight - 230, y));

  const itemCls =
    'w-full px-3 py-1.5 flex items-center gap-2 text-[12px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer';

  return (
    <div
      style={{ left, top }}
      onPointerDown={(e) => e.stopPropagation()}
      className="gebeya-drawing-ui fixed z-[75] w-44 rounded-[var(--radius-md)] bg-[var(--bg-popover)] border border-[var(--border-subtle)] shadow-[var(--shadow-popover)] py-1"
    >
      <button
        type="button"
        onClick={() => {
          onOpenSettings();
          onClose();
        }}
        className={itemCls}
      >
        <Settings className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
        <span>Settings...</span>
      </button>
      <button
        type="button"
        onClick={() => {
          onToggleLock();
          onClose();
        }}
        className={itemCls}
      >
        {drawing.locked ? (
          <Unlock className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
        ) : (
          <Lock className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
        )}
        <span>{drawing.locked ? 'Unlock' : 'Lock Position'}</span>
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
        <ArrowUp className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
        <span>Bring to Front</span>
      </button>
      <button
        type="button"
        onClick={() => {
          onSendBack();
          onClose();
        }}
        className={itemCls}
      >
        <ArrowDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
        <span>Send to Back</span>
      </button>
      <button
        type="button"
        onClick={() => {
          onDuplicate();
          onClose();
        }}
        className={itemCls}
      >
        <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
        <span>Clone Drawing</span>
      </button>
      <div className="my-1 border-t border-[var(--border-subtle)]" />
      <button
        type="button"
        onClick={() => {
          onDelete();
          onClose();
        }}
        className="w-full px-3 py-1.5 flex items-center gap-2 text-[12px] text-left text-[var(--color-bear)] hover:bg-[var(--color-bear)]/15 cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Remove</span>
      </button>
    </div>
  );
};
