import React from 'react';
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

const TvSvg: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <svg
    viewBox="0 0 18 18"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.3"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`w-[16px] h-[16px] ${className || ''}`}
  >
    {children}
  </svg>
);

export const TOOL_GROUPS: ToolGroup[] = [
  {
    id: 'cursor',
    label: 'Cursors & Eraser',
    items: [
      {
        id: 'crosshair',
        label: 'Crosshair',
        section: 'CURSORS',
        icon: (
          <TvSvg>
            <path d="M9 2v5M9 11v5M2 9h5M11 9h5" />
            <circle cx="9" cy="9" r="1" fill="currentColor" stroke="none" />
          </TvSvg>
        ),
      },
      {
        id: 'dot',
        label: 'Dot',
        icon: (
          <TvSvg>
            <circle cx="9" cy="9" r="2.2" fill="currentColor" stroke="none" />
            <circle cx="9" cy="9" r="5" strokeOpacity="0.35" strokeDasharray="2 2" />
          </TvSvg>
        ),
      },
      {
        id: 'arrow_cursor',
        label: 'Arrow',
        icon: (
          <TvSvg>
            <path d="M4.5 2.5L4.5 14l3.2-3.2 4.8.2z" />
          </TvSvg>
        ),
      },
      {
        id: 'eraser',
        label: 'Eraser',
        section: 'UTILITY',
        icon: (
          <TvSvg>
            <path d="M8.5 3.5l6 6-4.8 4.8H4.5l-2-2z" />
            <path d="M5.5 7.5l5 5M3 14.3h12" />
          </TvSvg>
        ),
      },
    ],
  },
  {
    id: 'lines',
    label: 'Trend Line Tools',
    items: [
      {
        id: 'trendline',
        label: 'Trend Line',
        section: 'LINES',
        shortcut: 'Alt + T',
        icon: (
          <TvSvg>
            <line x1="3.5" y1="14.5" x2="14.5" y2="3.5" />
            <circle cx="3.8" cy="14.2" r="1.4" fill="var(--bg-canvas)" />
            <circle cx="14.2" cy="3.8" r="1.4" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'ray',
        label: 'Ray',
        icon: (
          <TvSvg>
            <line x1="3.5" y1="14.5" x2="15.5" y2="2.5" />
            <circle cx="3.8" cy="14.2" r="1.4" fill="var(--bg-canvas)" />
            <circle cx="9.8" cy="8.2" r="1.4" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'extended',
        label: 'Extended Line',
        icon: (
          <TvSvg>
            <line x1="2" y1="16" x2="16" y2="2" />
            <circle cx="6.2" cy="11.8" r="1.35" fill="var(--bg-canvas)" />
            <circle cx="11.8" cy="6.2" r="1.35" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'infoline',
        label: 'Info Line',
        icon: (
          <TvSvg>
            <line x1="3" y1="14" x2="14.5" y2="4.5" />
            <circle cx="3.5" cy="13.6" r="1.3" fill="var(--bg-canvas)" />
            <circle cx="14" cy="4.9" r="1.3" fill="var(--bg-canvas)" />
            <rect x="8" y="10.5" width="7.5" height="4.5" rx="1" />
          </TvSvg>
        ),
      },
      {
        id: 'trendangle',
        label: 'Trend Angle',
        icon: (
          <TvSvg>
            <path d="M3.5 14h12M3.5 14L13.5 4" />
            <path d="M9.5 14a6 6 0 0 0-1.7-4.2" />
            <circle cx="3.5" cy="14" r="1.3" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'hline',
        label: 'Horizontal Line',
        section: 'HORIZONTALS & VERTICALS',
        shortcut: 'Alt + H',
        icon: (
          <TvSvg>
            <line x1="2" y1="9" x2="16" y2="9" />
            <circle cx="9" cy="9" r="1.5" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'hray',
        label: 'Horizontal Ray',
        shortcut: 'Alt + J',
        icon: (
          <TvSvg>
            <line x1="4.5" y1="9" x2="16" y2="9" />
            <circle cx="4.2" cy="9" r="1.5" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'vline',
        label: 'Vertical Line',
        shortcut: 'Alt + V',
        icon: (
          <TvSvg>
            <line x1="9" y1="2" x2="9" y2="16" />
            <circle cx="9" cy="9" r="1.5" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'crossline',
        label: 'Cross Line',
        shortcut: 'Alt + C',
        icon: (
          <TvSvg>
            <line x1="9" y1="2" x2="9" y2="16" />
            <line x1="2" y1="9" x2="16" y2="9" />
            <circle cx="9" cy="9" r="1.5" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
    ],
  },
  {
    id: 'channels',
    label: 'Channels & Pitchforks',
    items: [
      {
        id: 'channel',
        label: 'Parallel Channel',
        section: 'CHANNELS',
        icon: (
          <TvSvg>
            <line x1="2.5" y1="11.5" x2="13.5" y2="2.5" />
            <line x1="4.5" y1="15.5" x2="15.5" y2="6.5" />
            <line x1="3.5" y1="13.5" x2="14.5" y2="4.5" strokeDasharray="1.8 1.8" strokeOpacity="0.6" />
          </TvSvg>
        ),
      },
      {
        id: 'regression',
        label: 'Regression Trend',
        icon: (
          <TvSvg>
            <line x1="2.5" y1="11" x2="14" y2="3" strokeOpacity="0.65" />
            <line x1="3.2" y1="13.2" x2="14.8" y2="5.2" strokeDasharray="1.5 1.5" />
            <line x1="4" y1="15.4" x2="15.5" y2="7.4" strokeOpacity="0.65" />
          </TvSvg>
        ),
      },
      {
        id: 'flatchannel',
        label: 'Flat Top/Bottom',
        icon: (
          <TvSvg>
            <line x1="2.5" y1="5" x2="15.5" y2="5" />
            <line x1="2.5" y1="14" x2="15.5" y2="9.5" />
            <circle cx="4" cy="5" r="1.2" fill="var(--bg-canvas)" />
            <circle cx="14" cy="10" r="1.2" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'disjoint',
        label: 'Disjoint Channel',
        icon: (
          <TvSvg>
            <line x1="2.5" y1="7" x2="15.5" y2="3.5" />
            <line x1="2.5" y1="11" x2="15.5" y2="14.5" />
            <circle cx="4" cy="6.6" r="1.2" fill="var(--bg-canvas)" />
            <circle cx="14" cy="14" r="1.2" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'pitchfork',
        label: 'Pitchfork',
        section: 'PITCHFORKS',
        icon: (
          <TvSvg>
            <line x1="2.5" y1="15" x2="15.5" y2="3" />
            <line x1="5" y1="7.5" x2="15.5" y2="2" />
            <line x1="10" y1="13" x2="15.5" y2="7.8" />
            <line x1="5" y1="7.5" x2="10" y2="13" strokeOpacity="0.65" />
          </TvSvg>
        ),
      },
      {
        id: 'andrews',
        label: 'Andrews Pitchfork',
        icon: (
          <TvSvg>
            <line x1="2.5" y1="15" x2="15.5" y2="4" />
            <line x1="4.5" y1="6.5" x2="15.5" y2="1.5" />
            <line x1="10.5" y1="12.5" x2="15.5" y2="8.5" />
            <line x1="4.5" y1="6.5" x2="10.5" y2="12.5" />
          </TvSvg>
        ),
      },
      {
        id: 'cdpitchfork',
        label: 'Schiff Pitchfork',
        icon: (
          <TvSvg>
            <line x1="3" y1="12.5" x2="15.5" y2="3" />
            <line x1="6" y1="6" x2="15.5" y2="1.5" />
            <line x1="9" y1="14" x2="15.5" y2="8.5" />
            <circle cx="3" cy="12.5" r="1.2" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
    ],
  },
  {
    id: 'fib_gann',
    label: 'Fib & Gann Tools',
    items: [
      {
        id: 'fib',
        label: 'Fib Retracement',
        section: 'FIBONACCI',
        shortcut: 'Alt + F',
        icon: (
          <TvSvg>
            <line x1="2.5" y1="4" x2="15.5" y2="4" />
            <line x1="2.5" y1="7.3" x2="15.5" y2="7.3" />
            <line x1="2.5" y1="10.7" x2="15.5" y2="10.7" />
            <line x1="2.5" y1="14" x2="15.5" y2="14" />
            <circle cx="4" cy="4" r="1.2" fill="var(--bg-canvas)" />
            <circle cx="14" cy="14" r="1.2" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'fibext',
        label: 'Trend-Based Fib Extension',
        icon: (
          <TvSvg>
            <path d="M2.5 14l4-7.5 3.5 3.5" strokeDasharray="1.5 1.5" />
            <line x1="6.5" y1="3.5" x2="15.5" y2="3.5" />
            <line x1="6.5" y1="7" x2="15.5" y2="7" />
            <line x1="6.5" y1="12.5" x2="15.5" y2="12.5" />
          </TvSvg>
        ),
      },
      {
        id: 'fibtime',
        label: 'Fib Time Zone',
        icon: (
          <TvSvg>
            <line x1="3.5" y1="2.5" x2="3.5" y2="15.5" />
            <line x1="6" y1="2.5" x2="6" y2="15.5" />
            <line x1="9.5" y1="2.5" x2="9.5" y2="15.5" />
            <line x1="14.5" y1="2.5" x2="14.5" y2="15.5" />
          </TvSvg>
        ),
      },
      {
        id: 'fibspeed',
        label: 'Fib Speed Resistance',
        icon: (
          <TvSvg>
            <rect x="3" y="3.5" width="12" height="11" strokeOpacity="0.45" />
            <line x1="3" y1="14.5" x2="15" y2="3.5" />
            <line x1="3" y1="14.5" x2="15" y2="8.5" />
            <line x1="3" y1="14.5" x2="9.5" y2="3.5" />
          </TvSvg>
        ),
      },
      {
        id: 'fibfan',
        label: 'Fib Fan',
        icon: (
          <TvSvg>
            <line x1="3" y1="14.5" x2="15" y2="3" />
            <line x1="3" y1="14.5" x2="15.5" y2="7" />
            <line x1="3" y1="14.5" x2="15.5" y2="11" />
            <circle cx="3" cy="14.5" r="1.2" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'fibchannel',
        label: 'Fib Channel',
        icon: (
          <TvSvg>
            <line x1="2.5" y1="10" x2="12" y2="2.5" />
            <line x1="4" y1="13" x2="13.5" y2="5.5" />
            <line x1="6" y1="15.5" x2="15.5" y2="8" />
          </TvSvg>
        ),
      },
      {
        id: 'fibarc',
        label: 'Fib Arcs',
        icon: (
          <TvSvg>
            <path d="M5 15a4 4 0 0 1 8 0" />
            <path d="M2.5 15a6.5 6.5 0 0 1 13 0" />
            <line x1="9" y1="15" x2="14" y2="5.5" strokeDasharray="1.5 1.5" />
          </TvSvg>
        ),
      },
      {
        id: 'fibspiral',
        label: 'Fib Spiral',
        icon: (
          <TvSvg>
            <path d="M9.5 9.5a1.2 1.2 0 1 0-1.2 1.2 2.4 2.4 0 0 0 2.4-2.4 3.8 3.8 0 0 0-3.8-3.8A5.4 5.4 0 0 0 2.5 9.8 6.5 6.5 0 0 0 9 15.8" />
          </TvSvg>
        ),
      },
      {
        id: 'gannbox',
        label: 'Gann Box',
        section: 'GANN',
        icon: (
          <TvSvg>
            <rect x="2.5" y="3" width="13" height="12" />
            <line x1="2.5" y1="9" x2="15.5" y2="9" strokeOpacity="0.65" />
            <line x1="9" y1="3" x2="9" y2="15" strokeOpacity="0.65" />
            <line x1="2.5" y1="15" x2="15.5" y2="3" />
          </TvSvg>
        ),
      },
      {
        id: 'gannfan',
        label: 'Gann Fan',
        icon: (
          <TvSvg>
            <line x1="3" y1="14.5" x2="15.5" y2="14.5" />
            <line x1="3" y1="14.5" x2="15.5" y2="10" />
            <line x1="3" y1="14.5" x2="15" y2="3" />
            <line x1="3" y1="14.5" x2="9.5" y2="2.5" />
          </TvSvg>
        ),
      },
      {
        id: 'gannsquare',
        label: 'Gann Square',
        icon: (
          <TvSvg>
            <rect x="2.5" y="2.5" width="13" height="13" />
            <circle cx="9" cy="9" r="5.2" strokeOpacity="0.85" />
            <line x1="2.5" y1="2.5" x2="15.5" y2="15.5" strokeOpacity="0.65" />
            <line x1="2.5" y1="15.5" x2="15.5" y2="2.5" strokeOpacity="0.65" />
          </TvSvg>
        ),
      },
      {
        id: 'gannswing',
        label: 'Gann Swing',
        icon: (
          <TvSvg>
            <polyline points="2.5,13.5 5.5,7 9,10.5 12.5,4 15.5,8" />
          </TvSvg>
        ),
      },
    ],
  },
  {
    id: 'shapes',
    label: 'Brushes & Shapes',
    items: [
      {
        id: 'brush',
        label: 'Brush',
        section: 'BRUSHES',
        icon: (
          <TvSvg>
            <path d="M13.5 2.5l2 2-7.5 7.5-2.5.5.5-2.5z" />
            <path d="M3 15c1.5 0 2.5-.8 2.5-2" />
          </TvSvg>
        ),
      },
      {
        id: 'highlighter',
        label: 'Highlighter',
        icon: (
          <TvSvg>
            <path d="M11.5 2.5l4 4-6.5 6.5-4-4z" />
            <path d="M3 15.5h11" strokeWidth="1.8" strokeOpacity="0.55" />
          </TvSvg>
        ),
      },
      {
        id: 'arrow',
        label: 'Arrow Marker',
        section: 'ARROWS',
        icon: (
          <TvSvg>
            <line x1="3.5" y1="14.5" x2="14.5" y2="3.5" />
            <polyline points="8.5,3.5 14.5,3.5 14.5,9.5" />
          </TvSvg>
        ),
      },
      {
        id: 'rect',
        label: 'Rectangle',
        section: 'SHAPES',
        shortcut: 'Alt + Shift + R',
        icon: (
          <TvSvg>
            <rect x="3" y="4" width="12" height="10" />
            <circle cx="3" cy="4" r="1.2" fill="var(--bg-canvas)" />
            <circle cx="15" cy="14" r="1.2" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'rect90',
        label: 'Rotated Rectangle',
        icon: (
          <TvSvg>
            <polygon points="9,2.5 15.5,9 9,15.5 2.5,9" />
            <circle cx="9" cy="2.5" r="1.15" fill="var(--bg-canvas)" />
            <circle cx="15.5" cy="9" r="1.15" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'path',
        label: 'Path',
        icon: (
          <TvSvg>
            <polyline points="2.5,13.5 7,6.5 11.5,11 15.5,4" />
            <polyline points="12.5,4 15.5,4 15.5,7" />
            <circle cx="7" cy="6.5" r="1.1" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'ellipse',
        label: 'Ellipse',
        icon: (
          <TvSvg>
            <circle cx="9" cy="9" r="5.5" />
            <circle cx="9" cy="3.5" r="1.1" fill="var(--bg-canvas)" />
            <circle cx="14.5" cy="9" r="1.1" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
      {
        id: 'triangle',
        label: 'Triangle',
        icon: (
          <TvSvg>
            <polygon points="9,3.2 15,14.2 3,14.2" />
            <circle cx="9" cy="3.2" r="1.15" fill="var(--bg-canvas)" />
          </TvSvg>
        ),
      },
    ],
  },
  {
    id: 'annotations',
    label: 'Annotation & Patterns',
    items: [
      {
        id: 'text',
        label: 'Text',
        section: 'TEXT & NOTES',
        icon: (
          <TvSvg>
            <path d="M4 4h10M9 4v10.5M6.8 14.5h4.4" />
          </TvSvg>
        ),
      },
      {
        id: 'callout',
        label: 'Callout',
        icon: (
          <TvSvg>
            <path d="M3 3.5h12v8.5H8.5l-3 3v-3H3z" />
          </TvSvg>
        ),
      },
      {
        id: 'pricelabel',
        label: 'Price Label',
        icon: (
          <TvSvg>
            <path d="M3 9l3.2-4h8.8v8H6.2z" />
            <circle cx="6.8" cy="9" r="1" fill="currentColor" stroke="none" />
          </TvSvg>
        ),
      },
      {
        id: 'pricenote',
        label: 'Price Note',
        icon: (
          <TvSvg>
            <circle cx="4" cy="14" r="1.5" fill="var(--bg-canvas)" />
            <line x1="5" y1="13" x2="9" y2="8.5" />
            <rect x="8.5" y="3.5" width="7" height="5" rx="1" />
          </TvSvg>
        ),
      },
      {
        id: 'emoji',
        label: 'Stickers / Emoji',
        icon: (
          <TvSvg>
            <circle cx="9" cy="9" r="6" />
            <circle cx="7" cy="7.5" r="0.8" fill="currentColor" stroke="none" />
            <circle cx="11" cy="7.5" r="0.8" fill="currentColor" stroke="none" />
            <path d="M6.5 11a3.2 3.2 0 0 0 5 0" />
          </TvSvg>
        ),
      },
      {
        id: 'headshoulders',
        label: 'Head & Shoulders',
        section: 'HEAD & SHOULDERS',
        icon: (
          <TvSvg>
            <polyline points="2,13.5 4.5,7.5 6.8,11.5 9,3.5 11.2,11.5 13.5,7.5 16,13.5" />
          </TvSvg>
        ),
      },
      {
        id: 'headshoulders_inv',
        label: 'Inverse Head & Shoulders',
        icon: (
          <TvSvg>
            <polyline points="2,4.5 4.5,10.5 6.8,6.5 9,14.5 11.2,6.5 13.5,10.5 16,4.5" />
          </TvSvg>
        ),
      },
      {
        id: 'headshoulders_sloped',
        label: 'Sloped Head & Shoulders',
        icon: (
          <TvSvg>
            <polyline points="2,14 4.5,8.5 6.8,12 9,4 11.2,10.5 13.5,6.5 16,12" />
            <line x1="3" y1="13" x2="15" y2="10" strokeDasharray="1.5 1.5" strokeOpacity="0.65" />
          </TvSvg>
        ),
      },
      {
        id: 'headshoulders_complex',
        label: 'Complex Head & Shoulders',
        icon: (
          <TvSvg>
            <polyline points="1.5,13 3.5,8.5 5,11.5 7,8.5 9,3.5 11,8.5 13,11.5 14.5,8.5 16.5,13" />
          </TvSvg>
        ),
      },
      {
        id: 'elliott_impulse',
        label: 'Elliott Impulse (1-5)',
        section: 'ELLIOTT WAVES',
        icon: (
          <TvSvg>
            <polyline points="2,14 5,6 7.8,10.5 11.2,3 13.5,8 16,2.5" />
          </TvSvg>
        ),
      },
      {
        id: 'elliott_corr',
        label: 'Elliott Correction (A-B-C)',
        icon: (
          <TvSvg>
            <polyline points="2.5,4.5 7,13 11,6.5 15.5,14.5" />
          </TvSvg>
        ),
      },
      {
        id: 'elliott_zigzag',
        label: 'Elliott Zigzag (W-X-Y)',
        icon: (
          <TvSvg>
            <polyline points="2,13.5 6.5,5.5 10.5,11 15.5,3.5" />
          </TvSvg>
        ),
      },
      {
        id: 'elliott_flat',
        label: 'Elliott Flat (A-B-C)',
        icon: (
          <TvSvg>
            <polyline points="2.5,5.5 7,13 11.5,5.5 15.5,13" />
          </TvSvg>
        ),
      },
      {
        id: 'elliott_triangle',
        label: 'Elliott Triangle (A-E)',
        icon: (
          <TvSvg>
            <polyline points="2.5,13 5.5,4.5 8.5,11.5 11.5,6.5 14.5,10" />
            <line x1="2.5" y1="4.5" x2="15.5" y2="8" strokeDasharray="1.5 1.5" strokeOpacity="0.6" />
          </TvSvg>
        ),
      },
      {
        id: 'elliott_wedge',
        label: 'Elliott Diagonal Wedge',
        icon: (
          <TvSvg>
            <polyline points="2,14.5 5.5,7.5 8,11 11.5,4.5 13.5,7.5 16,3" />
            <line x1="2" y1="14.5" x2="16" y2="6.5" strokeDasharray="1.5 1.5" strokeOpacity="0.55" />
          </TvSvg>
        ),
      },
      {
        id: 'elliott_combo',
        label: 'Elliott Double Combo (W-X-Y-X-Z)',
        icon: (
          <TvSvg>
            <polyline points="1.5,13 4.5,6.5 7,10.5 10,5 12.5,9.5 16,3.5" />
          </TvSvg>
        ),
      },
    ],
  },
  {
    id: 'positions',
    label: 'Forecasting & Measurement',
    items: [
      {
        id: 'long',
        label: 'Long Position',
        section: 'FORECASTING',
        icon: (
          <TvSvg>
            <rect x="3" y="3" width="12" height="6" fill="var(--color-bull)" fillOpacity="0.25" stroke="var(--color-bull)" />
            <rect x="3" y="9" width="12" height="5.5" fill="var(--color-bear)" fillOpacity="0.25" stroke="var(--color-bear)" />
            <line x1="2.5" y1="9" x2="15.5" y2="9" />
          </TvSvg>
        ),
      },
      {
        id: 'short',
        label: 'Short Position',
        icon: (
          <TvSvg>
            <rect x="3" y="3.5" width="12" height="5.5" fill="var(--color-bear)" fillOpacity="0.25" stroke="var(--color-bear)" />
            <rect x="3" y="9" width="12" height="6" fill="var(--color-bull)" fillOpacity="0.25" stroke="var(--color-bull)" />
            <line x1="2.5" y1="9" x2="15.5" y2="9" />
          </TvSvg>
        ),
      },
      {
        id: 'pricerange',
        label: 'Price Range',
        section: 'MEASURERS',
        icon: (
          <TvSvg>
            <line x1="4" y1="3.5" x2="14" y2="3.5" />
            <line x1="4" y1="14.5" x2="14" y2="14.5" />
            <line x1="9" y1="3.5" x2="9" y2="14.5" />
            <polyline points="6.5,6 9,3.5 11.5,6" />
          </TvSvg>
        ),
      },
      {
        id: 'daterange',
        label: 'Date Range',
        icon: (
          <TvSvg>
            <line x1="3.5" y1="4" x2="3.5" y2="14" />
            <line x1="14.5" y1="4" x2="14.5" y2="14" />
            <line x1="3.5" y1="9" x2="14.5" y2="9" />
            <polyline points="12,6.5 14.5,9 12,11.5" />
          </TvSvg>
        ),
      },
      {
        id: 'range',
        label: 'Date & Price Range',
        icon: (
          <TvSvg>
            <rect x="3" y="3.5" width="12" height="11" strokeDasharray="2 1.5" />
            <line x1="9" y1="5.5" x2="9" y2="12.5" />
            <line x1="5.5" y1="9" x2="12.5" y2="9" />
          </TvSvg>
        ),
      },
      {
        id: 'cycleline',
        label: 'Cycle Lines',
        section: 'CYCLES & ANCHORED',
        icon: (
          <TvSvg>
            <line x1="3.5" y1="3" x2="3.5" y2="15" />
            <line x1="9" y1="3" x2="9" y2="15" />
            <line x1="14.5" y1="3" x2="14.5" y2="15" />
            <path d="M3.5 12a2.75 2.75 0 0 1 5.5 0 2.75 2.75 0 0 1 5.5 0" strokeOpacity="0.6" />
          </TvSvg>
        ),
      },
      {
        id: 'cycleband',
        label: 'Cycle Band',
        icon: (
          <TvSvg>
            <rect x="3" y="3" width="4" height="12" fill="currentColor" fillOpacity="0.18" />
            <rect x="11" y="3" width="4" height="12" fill="currentColor" fillOpacity="0.18" />
          </TvSvg>
        ),
      },
      {
        id: 'anchored_vwap',
        label: 'Anchored VWAP',
        icon: (
          <TvSvg>
            <circle cx="4" cy="13" r="1.4" fill="var(--bg-canvas)" />
            <path d="M5 12c2.5-2.5 5-5.5 10.5-6.5" />
            <path d="M5 12c3.5-1.2 6.5-2 10.5-2.5" strokeDasharray="1.5 1.5" strokeOpacity="0.65" />
          </TvSvg>
        ),
      },
      {
        id: 'anchored_vp',
        label: 'Anchored Volume Profile',
        icon: (
          <TvSvg>
            <line x1="4" y1="2.5" x2="4" y2="15.5" />
            <rect x="4" y="4" width="6" height="2" fill="currentColor" fillOpacity="0.45" />
            <rect x="4" y="7.5" width="10" height="2.2" fill="currentColor" fillOpacity="0.7" />
            <rect x="4" y="11.2" width="7.5" height="2" fill="currentColor" fillOpacity="0.45" />
          </TvSvg>
        ),
      },
    ],
  },
];

export const EXTRA_TOOLS: ToolItem[] = [
  {
    id: 'measure',
    label: 'Measure',
    icon: (
      <TvSvg>
        <path d="M3 12.5L12.5 3l2.5 2.5L5.5 15z" />
        <line x1="6.5" y1="11.5" x2="8" y2="13" />
        <line x1="9" y1="9" x2="10.5" y2="10.5" />
      </TvSvg>
    ),
  },
];

export const ALL_TOOL_ITEMS: ToolItem[] = [
  ...TOOL_GROUPS.flatMap((g) => g.items),
  ...EXTRA_TOOLS,
];

export function getToolItem(id: DrawingToolMode): ToolItem | undefined {
  return ALL_TOOL_ITEMS.find((t) => t.id === id);
}
