import { createContext, useContext, type RefObject } from 'react';
import type { Box, Pt } from './geometry.js';
import type { Labels } from './labels.js';
import type { PreparedSnapshot, PreparedStyle } from './prepare.js';
import type { Camera, DisplayOptions, ElementInfo, ElementTarget, PieceStyleFunction } from './types.js';
import type { FitOptions } from './useViewport.js';
import type { Update } from './useControlled.js';

/** The state of a viewer, for layers and controls. It does not change while the view moves. */
export interface ViewerState {
  /** The document, prepared for drawing. */
  pattern: PreparedStyle;
  /** What is shown, in the order in which it is drawn. */
  shown: PreparedSnapshot[];
  /** Whether a size of a piece is shown. */
  isShown: (snapshot: { size: string; isDefault: boolean }) => boolean;
  options: DisplayOptions;
  setOptions: (update: Update<DisplayOptions>) => void;
  visibleSizes: ReadonlySet<string>;
  setVisibleSizes: (update: Update<ReadonlySet<string>>) => void;
  hover: ElementInfo | null;
  /** Elements that the host highlights. */
  highlighted: readonly ElementTarget[];
  selection: readonly ElementTarget[];
  setSelection: (update: Update<readonly ElementTarget[]>) => void;
  measureMode: boolean;
  setMeasureMode: (update: Update<boolean>) => void;
  pieceStyle?: PieceStyleFunction;
  labels: Labels;
  /**
   * Zooms to the pieces that the targets are on, to an area in SVG coordinates, or to everything. An area
   * without a size, such as the box of a point, only moves the view.
   */
  fit: (what?: readonly ElementTarget[] | Box, options?: FitOptions) => void;
  /**
   * The element of the pattern at the `clientX` and `clientY` of an event, also below your own layers.
   * Only elements that are shown and react to the pointer are found.
   */
  elementAt: (clientX: number, clientY: number) => ElementInfo | null;
  /**
   * Pixels per unit, in steps of 20 %. Divide by it to draw something at a fixed size on the screen
   * without drawing again for every bit of zoom.
   */
  uiScale: number;
  /** Whether the host wants keys to work. */
  keyboardShortcuts: boolean;
  /** The element around the drawing; it has the keyboard focus. */
  containerRef: RefObject<HTMLDivElement | null>;
}

/** Where the view is. This changes with every move, so use it only where that is needed. */
export interface CameraState {
  camera: Camera;
  /** Size of the viewer in pixels. */
  width: number;
  height: number;
  /** From document coordinates to pixels from the top left corner of the viewer. */
  toViewer: (point: Pt) => Pt;
  /** From the `clientX` and `clientY` of an event to document coordinates. */
  toDocument: (clientX: number, clientY: number) => Pt;
}

export const ViewerContext = createContext<ViewerState | null>(null);
export const CameraContext = createContext<CameraState | null>(null);

function use<T>(value: T | null, name: string): T {
  if (!value) throw new Error(`${name} has to be used inside a PatternViewer or PatternCanvas`);
  return value;
}

export const useViewer = (): ViewerState => use(useContext(ViewerContext), 'useViewer');
export const useCamera = (): CameraState => use(useContext(CameraContext), 'useCamera');
