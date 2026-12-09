import React from 'react';
import {
  ArrowUpRight,
  Circle,
  Crosshair,
  Dot,
  Eraser,
  GitBranch,
  Highlighter,
  Maximize2,
  MessageSquare,
  Minus,
  MoveDiagonal,
  MoveHorizontal,
  MoveVertical,
  Paintbrush,
  Percent,
  Plus,
  Ruler,
  SeparatorHorizontal,
  Spline,
  Square,
  Tag,
  TrendingDown,
  TrendingUp,
  Triangle,
  Type,
} from 'lucide-react';
import { DrawingToolMode } from '../../types/market';

export interface ToolItem {
  id: DrawingToolMode;
  label: string;
  icon: React.ReactNode;
}

export interface ToolGroup {
  id: string;
  label: string;
  items: ToolItem[];
}

export const TOOL_GROUPS: ToolGroup[] = [
  {
    id: 'cursor',
    label: 'Cursors & Eraser',
    items: [
      { id: 'crosshair', label: 'Crosshair', icon: <Crosshair className="w-4 h-4" /> },
      { id: 'dot', label: 'Dot', icon: <Dot className="w-4 h-4" /> },
      { id: 'eraser', label: 'Eraser', icon: <Eraser className="w-4 h-4" /> },
    ],
  },
  {
    id: 'lines',
    label: 'Trend Line Tools',
    items: [
      { id: 'trendline', label: 'Trend Line', icon: <TrendingUp className="w-4 h-4" /> },
      { id: 'ray', label: 'Ray', icon: <MoveDiagonal className="w-4 h-4" /> },
      { id: 'extended', label: 'Extended Line', icon: <Maximize2 className="w-4 h-4" /> },
      { id: 'infoline', label: 'Info Line', icon: <Ruler className="w-4 h-4" /> },
      { id: 'hline', label: 'Horizontal Line', icon: <Minus className="w-4 h-4" /> },
      { id: 'hray', label: 'Horizontal Ray', icon: <MoveHorizontal className="w-4 h-4" /> },
      { id: 'vline', label: 'Vertical Line', icon: <MoveVertical className="w-4 h-4" /> },
      { id: 'crossline', label: 'Cross Line', icon: <Plus className="w-4 h-4" /> },
      { id: 'channel', label: 'Parallel Channel', icon: <SeparatorHorizontal className="w-4 h-4" /> },
    ],
  },
  {
    id: 'fib',
    label: 'Gann & Fibonacci Tools',
    items: [
      { id: 'fib', label: 'Fib Retracement', icon: <Percent className="w-4 h-4" /> },
      { id: 'fibext', label: 'Trend-Based Fib Extension', icon: <GitBranch className="w-4 h-4" /> },
      { id: 'pitchfork', label: 'Pitchfork', icon: <Spline className="w-4 h-4" /> },
    ],
  },
  {
    id: 'shapes',
    label: 'Geometric Shapes',
    items: [
      { id: 'brush', label: 'Brush', icon: <Paintbrush className="w-4 h-4" /> },
      { id: 'highlighter', label: 'Highlighter', icon: <Highlighter className="w-4 h-4" /> },
      { id: 'rect', label: 'Rectangle', icon: <Square className="w-4 h-4" /> },
      { id: 'ellipse', label: 'Ellipse', icon: <Circle className="w-4 h-4" /> },
      { id: 'triangle', label: 'Triangle', icon: <Triangle className="w-4 h-4" /> },
      { id: 'path', label: 'Path', icon: <Spline className="w-4 h-4" /> },
    ],
  },
  {
    id: 'annotations',
    label: 'Annotation Tools',
    items: [
      { id: 'text', label: 'Text', icon: <Type className="w-4 h-4" /> },
      { id: 'callout', label: 'Callout', icon: <MessageSquare className="w-4 h-4" /> },
      { id: 'pricelabel', label: 'Price Label', icon: <Tag className="w-4 h-4" /> },
      { id: 'arrow', label: 'Arrow', icon: <ArrowUpRight className="w-4 h-4" /> },
    ],
  },
  {
    id: 'positions',
    label: 'Prediction & Measurement',
    items: [
      { id: 'long', label: 'Long Position', icon: <TrendingUp className="w-4 h-4 text-[var(--color-bull)]" /> },
      { id: 'short', label: 'Short Position', icon: <TrendingDown className="w-4 h-4 text-[var(--color-bear)]" /> },
      { id: 'range', label: 'Date & Price Range', icon: <Square className="w-4 h-4" /> },
    ],
  },
];

export const EXTRA_TOOLS: ToolItem[] = [
  { id: 'measure', label: 'Measure', icon: <Ruler className="w-4 h-4" /> },
];

export const ALL_TOOL_ITEMS: ToolItem[] = [
  ...TOOL_GROUPS.flatMap((g) => g.items),
  ...EXTRA_TOOLS,
];

export function getToolItem(id: DrawingToolMode): ToolItem | undefined {
  return ALL_TOOL_ITEMS.find((t) => t.id === id);
}
