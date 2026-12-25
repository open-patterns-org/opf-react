export { PatternViewer, type PatternViewerProps } from './PatternViewer.js';

// The parts, for viewers of your own.
export type { Padding } from './useViewport.js';
export { PatternCanvas, type PatternCanvasProps, type PatternViewerHandle } from './PatternCanvas.js';
export { PiecesLayer } from './PiecesLayer.js';
export { MeasureLayer } from './MeasureLayer.js';
export { ControlsPanel, ControlsSection } from './ControlsPanel.js';
export { PointerLabel, Tooltip } from './Tooltip.js';
export { Readout } from './Readout.js';
export { Pin, type PinProps } from './Pin.js';
export { useCamera, useViewer, type CameraState, type ViewerState } from './context.js';

export { describeClassification, describeSource } from './classification.js';
export type { ElementPlace } from './locate.js';
export type { FitOptions } from './useViewport.js';
export { isOn, sameTarget, targetOf } from './elements.js';
export { DEFAULT_LABELS, type LabelOverrides, type Labels } from './labels.js';
export { sizeColor, THEME } from './theme.js';
export {
  DEFAULT_DISPLAY_OPTIONS,
  type Camera,
  type DisplayOptions,
  type ElementInfo,
  type ElementTarget,
  type ElementType,
  type PieceStyle,
  type PieceStyleFunction,
  type SelectionMode,
} from './types.js';
export type { AnyOpfDocument, OpfDocument } from '@open-patterns/opf';
