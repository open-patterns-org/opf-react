import type { Asset, Notch, Piece, PieceClassification, Source } from '@open-patterns/opf';

export type Unit = Asset['unit'];

/** The kinds of elements of a pattern. */
export type ElementType =
  | 'piece'
  | 'boundary'
  | 'internalLine'
  | 'internalCutout'
  | 'sewLine'
  | 'stripeReference'
  | 'plaidReference'
  | 'gradeReference'
  | 'grainLine'
  | 'mirrorLine'
  | 'notch'
  | 'drillHole'
  | 'turnPoint'
  | 'curvePoint'
  | 'annotation'
  | 'seam'
  | 'topstitch';

/**
 * Names elements, for selecting and highlighting them. What is left out matches everything: without
 * `size` it is the element in all sizes, and a seam without a piece is both of its sides.
 */
export interface ElementTarget {
  type: ElementType;
  /** The `id` of the piece. */
  pieceId?: string;
  /** Index in `pieces`, for pieces without an id. Not used when there is a `pieceId`. */
  pieceIndex?: number;
  size?: string;
  /** Index in the array of the document that has the element: `notches`, `sewing` and so on. */
  index?: number;
}

/** What the viewer reports about an element. It is an `ElementTarget` too. */
export interface ElementInfo extends ElementTarget {
  pieceIndex: number;
  /** Names may repeat. */
  pieceName: string;
  size: string;
  notchType?: Notch['type'];
  /** The text of an annotation. */
  text?: string;
  /** Vertex index of a point. */
  vertex?: number;
  /** Position of a point or annotation in document coordinates: y up, in `asset.unit`. */
  position?: { x: number; y: number };
  /** Name of a seam or topstitch. */
  name?: string;
  /** Which side of the seam it is. */
  side?: 'first' | 'second';
  /** For seams: where the seam comes from. An `inferred` seam is a hypothesis. */
  source?: Source;
  /** For seams: the probability that the seam is right, when the document has one. */
  confidence?: number;
  /** For pieces: the classification, as it is in the document. */
  classification?: PieceClassification;
}

/** The layers of the pattern. */
export interface DisplayOptions {
  /** All sizes; off shows the base size only. */
  grading: boolean;
  notches: boolean;
  drillHoles: boolean;
  turnPoints: boolean;
  curvePoints: boolean;
  internalLines: boolean;
  internalCutouts: boolean;
  sewLines: boolean;
  grainLine: boolean;
  mirrorLine: boolean;
  annotations: boolean;
  /** Stripe, plaid and grade references. */
  references: boolean;
  sewing: boolean;
  topstitching: boolean;
}

export const DEFAULT_DISPLAY_OPTIONS: DisplayOptions = {
  grading: true,
  notches: true,
  drillHoles: true,
  turnPoints: false,
  curvePoints: false,
  internalLines: true,
  internalCutouts: true,
  sewLines: true,
  grainLine: true,
  mirrorLine: true,
  annotations: true,
  references: false,
  sewing: true,
  topstitching: true,
};

/** Where the view is, in document coordinates. */
export interface Camera {
  /** The point in the middle. */
  x: number;
  y: number;
  /** Pixels per unit of the document. */
  scale: number;
}

/** How one piece is drawn. What is left out stays as it is. */
export interface PieceStyle {
  fill?: string;
  /** Color of the boundary. */
  stroke?: string;
  opacity?: number;
}

export type PieceStyleFunction = (piece: Piece, info: { pieceIndex: number; size: string }) => PieceStyle | undefined;

/** `piece` selects the piece that any clicked element belongs to; `element` the element itself. */
export type SelectionMode = 'none' | 'piece' | 'element';
