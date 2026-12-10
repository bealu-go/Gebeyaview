import React from 'react';
import {
  Activity,
  Anchor,
  ArrowUpRight,
  Calendar,
  Circle,
  Compass,
  Crosshair,
  Dot,
  Eraser,
  GitBranch,
  Highlighter,
  Maximize2,
  MessageSquare,
  Minus,
  MousePointer2,
  MoveDiagonal,
  MoveHorizontal,
  MoveVertical,
  Paintbrush,
  Percent,
  Plus,
  Ruler,
  SeparatorHorizontal,
  Smile,
  Spline,
  Square,
  StickyNote,
  Tag,
  TrendingDown,
  TrendingUp,
  Triangle,
  Type,
  Waves,
} from 'lucide-react';
import { DrawingToolMode } from '../../types/market';

export interface ToolItem {
  id: DrawingToolMode;
  label: string;
  icon: React.ReactNode;
  shortcut?: string;
  section?: string;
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
      { id: 'crosshair', label: 'Crosshair', section: 'CURSORS', icon: <Crosshair className="w-4 h-4" /> },
      { id: 'dot', label: 'Dot', icon: <Dot className="w-4 h-4" /> },
      { id: 'arrow_cursor', label: 'Arrow', icon: <MousePointer2 className="w-4 h-4" /> },
      { id: 'eraser', label: 'Eraser', section: 'UTILITY', icon: <Eraser className="w-4 h-4" /> },
    ],
  },
  {
    id: 'lines',
    label: 'Trend Line Tools',
    items: [
      { id: 'trendline', label: 'Trend Line', section: 'LINES', shortcut: 'Alt + T', icon: <TrendingUp className="w-4 h-4" /> },
      { id: 'ray', label: 'Ray', icon: <MoveDiagonal className="w-4 h-4" /> },
      { id: 'extended', label: 'Extended Line', icon: <Maximize2 className="w-4 h-4" /> },
      { id: 'infoline', label: 'Info Line', icon: <Ruler className="w-4 h-4" /> },
      { id: 'trendangle', label: 'Trend Angle', icon: <Compass className="w-4 h-4" /> },
      { id: 'hline', label: 'Horizontal Line', section: 'HORIZONTALS & VERTICALS', shortcut: 'Alt + H', icon: <Minus className="w-4 h-4" /> },
      { id: 'hray', label: 'Horizontal Ray', shortcut: 'Alt + J', icon: <MoveHorizontal className="w-4 h-4" /> },
      { id: 'vline', label: 'Vertical Line', shortcut: 'Alt + V', icon: <MoveVertical className="w-4 h-4" /> },
      { id: 'crossline', label: 'Cross Line', shortcut: 'Alt + C', icon: <Plus className="w-4 h-4" /> },
    ],
  },
  {
    id: 'channels',
    label: 'Channels & Pitchforks',
    items: [
      { id: 'channel', label: 'Parallel Channel', section: 'CHANNELS', icon: <SeparatorHorizontal className="w-4 h-4" /> },
      { id: 'regression', label: 'Regression Trend', icon: <TrendingUp className="w-4 h-4" /> },
      { id: 'flatchannel', label: 'Flat Top/Bottom', icon: <SeparatorHorizontal className="w-4 h-4" /> },
      { id: 'disjoint', label: 'Disjoint Channel', icon: <SeparatorHorizontal className="w-4 h-4" /> },
      { id: 'pitchfork', label: 'Pitchfork', section: 'PITCHFORKS', icon: <Spline className="w-4 h-4" /> },
      { id: 'andrews', label: 'Andrews Pitchfork', icon: <Spline className="w-4 h-4" /> },
      { id: 'cdpitchfork', label: 'Schiff Pitchfork', icon: <Spline className="w-4 h-4" /> },
    ],
  },
  {
    id: 'fib_gann',
    label: 'Fib & Gann Tools',
    items: [
      { id: 'fib', label: 'Fib Retracement', section: 'FIBONACCI', shortcut: 'Alt + F', icon: <Percent className="w-4 h-4" /> },
      { id: 'fibext', label: 'Trend-Based Fib Extension', icon: <GitBranch className="w-4 h-4" /> },
      { id: 'fibtime', label: 'Fib Time Zone', icon: <Calendar className="w-4 h-4" /> },
      { id: 'fibspeed', label: 'Fib Speed Resistance', icon: <Compass className="w-4 h-4" /> },
      { id: 'fibfan', label: 'Fib Fan', icon: <Compass className="w-4 h-4" /> },
      { id: 'fibchannel', label: 'Fib Channel', icon: <SeparatorHorizontal className="w-4 h-4" /> },
      { id: 'fibarc', label: 'Fib Arcs', icon: <Circle className="w-4 h-4" /> },
      { id: 'fibspiral', label: 'Fib Spiral', icon: <Compass className="w-4 h-4" /> },
      { id: 'gannbox', label: 'Gann Box', section: 'GANN', icon: <Square className="w-4 h-4" /> },
      { id: 'gannfan', label: 'Gann Fan', icon: <Compass className="w-4 h-4" /> },
      { id: 'gannsquare', label: 'Gann Square', icon: <Square className="w-4 h-4" /> },
      { id: 'gannswing', label: 'Gann Swing', icon: <Activity className="w-4 h-4" /> },
    ],
  },
  {
    id: 'shapes',
    label: 'Brushes & Shapes',
    items: [
      { id: 'brush', label: 'Brush', section: 'BRUSHES', icon: <Paintbrush className="w-4 h-4" /> },
      { id: 'highlighter', label: 'Highlighter', icon: <Highlighter className="w-4 h-4" /> },
      { id: 'arrow', label: 'Arrow Marker', section: 'ARROWS', icon: <ArrowUpRight className="w-4 h-4" /> },
      { id: 'rect', label: 'Rectangle', section: 'SHAPES', shortcut: 'Alt + Shift + R', icon: <Square className="w-4 h-4" /> },
      { id: 'rect90', label: 'Rotated Rectangle', icon: <Square className="w-4 h-4" /> },
      { id: 'path', label: 'Path', icon: <Spline className="w-4 h-4" /> },
      { id: 'ellipse', label: 'Ellipse', icon: <Circle className="w-4 h-4" /> },
      { id: 'triangle', label: 'Triangle', icon: <Triangle className="w-4 h-4" /> },
    ],
  },
  {
    id: 'annotations',
    label: 'Annotation & Patterns',
    items: [
      { id: 'text', label: 'Text', section: 'TEXT & NOTES', icon: <Type className="w-4 h-4" /> },
      { id: 'callout', label: 'Callout', icon: <MessageSquare className="w-4 h-4" /> },
      { id: 'pricelabel', label: 'Price Label', icon: <Tag className="w-4 h-4" /> },
      { id: 'pricenote', label: 'Price Note', icon: <StickyNote className="w-4 h-4" /> },
      { id: 'emoji', label: 'Stickers / Emoji', icon: <Smile className="w-4 h-4" /> },
      { id: 'headshoulders', label: 'Head & Shoulders', section: 'PATTERNS', icon: <Waves className="w-4 h-4" /> },
      { id: 'elliott_impulse', label: 'Elliott Impulse (1-5)', icon: <Waves className="w-4 h-4" /> },
      { id: 'elliott_corr', label: 'Elliott Correction (A-B-C)', icon: <Waves className="w-4 h-4" /> },
    ],
  },
  {
    id: 'positions',
    label: 'Forecasting & Measurement',
    items: [
      { id: 'long', label: 'Long Position', section: 'FORECASTING', icon: <TrendingUp className="w-4 h-4 text-[var(--color-bull)]" /> },
      { id: 'short', label: 'Short Position', icon: <TrendingDown className="w-4 h-4 text-[var(--color-bear)]" /> },
      { id: 'pricerange', label: 'Price Range', section: 'MEASURERS', icon: <MoveVertical className="w-4 h-4" /> },
      { id: 'daterange', label: 'Date Range', icon: <MoveHorizontal className="w-4 h-4" /> },
      { id: 'range', label: 'Date & Price Range', icon: <Square className="w-4 h-4" /> },
      { id: 'cycleline', label: 'Cycle Lines', section: 'CYCLES & ANCHORED', icon: <Activity className="w-4 h-4" /> },
      { id: 'cycleband', label: 'Cycle Band', icon: <Activity className="w-4 h-4" /> },
      { id: 'anchored_vwap', label: 'Anchored VWAP', icon: <Anchor className="w-4 h-4" /> },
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
