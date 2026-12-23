import { forwardRef, type ReactNode } from 'react';
import { ControlsPanel } from './ControlsPanel.js';
import { MeasureLayer } from './MeasureLayer.js';
import { PatternCanvas, type PatternCanvasProps, type PatternViewerHandle } from './PatternCanvas.js';
import { PiecesLayer } from './PiecesLayer.js';
import { Readout } from './Readout.js';
import { Tooltip } from './Tooltip.js';
import type { ElementInfo } from './types.js';

export interface PatternViewerProps extends PatternCanvasProps {
  /** The panel with sizes and layers. Default true. */
  showControls?: boolean;
  /** More sections in the panel; see `ControlsSection`. */
  controls?: ReactNode;
  /** The name of the hovered element next to the pointer. Default true. */
  showTooltip?: boolean;
  /** What the tooltip says instead. */
  renderTooltip?: (info: ElementInfo) => ReactNode;
  /** The position of the pointer, and the hint for measuring. Default true. */
  showReadout?: boolean;
}

/** Beside the panel, so that it does not cover the pattern. */
const BESIDE_CONTROLS = { left: 262 };

/**
 * Shows an OPF document. It fills its parent element, which needs a size.
 *
 * It is a `PatternCanvas` with the usual layers and controls. For another combination, build your own.
 */
export const PatternViewer = forwardRef<PatternViewerHandle, PatternViewerProps>(function PatternViewer(
  {
    showControls = true,
    controls,
    showTooltip = true,
    renderTooltip,
    showReadout = true,
    children,
    overlay,
    ...canvas
  },
  ref,
) {
  return (
    <PatternCanvas
      fitPadding={showControls ? BESIDE_CONTROLS : undefined}
      {...canvas}
      ref={ref}
      overlay={
        <>
          {overlay}
          {showControls && <ControlsPanel>{controls}</ControlsPanel>}
          {showReadout && <Readout />}
          {showTooltip && <Tooltip>{renderTooltip}</Tooltip>}
        </>
      }
    >
      <PiecesLayer />
      {children}
      <MeasureLayer />
    </PatternCanvas>
  );
});
