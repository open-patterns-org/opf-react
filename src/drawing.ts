/**
 * The entry point `@open-patterns/opf-react/drawing`: what the viewer uses to turn a document into SVG
 * paths, for layers of your own. It does not need React.
 */
export {
  boxValid,
  contourPath,
  emptyBox,
  flatten,
  flatLength,
  formatLength,
  pathData,
  range,
  topstitchLine,
  union,
  type Box,
  type FlatContour,
  type Pt,
} from './geometry.js';
export { locate, type ElementPlace } from './locate.js';
export type { ElementInfo, ElementTarget, ElementType } from './types.js';
export {
  flip,
  prepareStyle,
  type PreparedAnnotation,
  type PreparedContour,
  type PreparedPoint,
  type PreparedSnapshot,
  type PreparedStitch,
  type PreparedStyle,
} from './prepare.js';
