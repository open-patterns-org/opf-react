/** Computes everything that is drawn, once per document. */
import type {
  AnyOpfDocument,
  Notch,
  OpfDocument,
  Piece,
  SizeSnapshot,
  Source,
  TextAnnotation,
} from '@open-patterns/opf';
import {
  contourPath,
  contourVertices,
  emptyBox,
  extend,
  flatten,
  pathData,
  range,
  resolveContour,
  topstitchLine,
  union,
  vertexAt,
  type Box,
  type Pt,
} from './geometry.js';
import type { ElementType, Unit } from './types.js';

const CONTOURS = [
  ['internalLines', 'internalLine'],
  ['internalCutouts', 'internalCutout'],
  ['sewLines', 'sewLine'],
  ['stripeReferences', 'stripeReference'],
  ['plaidReferences', 'plaidReference'],
  ['gradeReferences', 'gradeReference'],
] as const;

const POINTS = [
  ['turnPoints', 'turnPoint'],
  ['curvePoints', 'curvePoint'],
  ['drillHoles', 'drillHole'],
] as const;

export type ContourType = Exclude<
  ElementType,
  'piece' | 'boundary' | 'annotation' | 'seam' | 'topstitch' | PreparedPoint['type']
>;

export interface PreparedContour {
  type: ContourType;
  index: number;
  d: string;
}

/** A point in SVG coordinates (y down), like everything that is drawn. */
export interface PreparedPoint extends Pt {
  type: 'notch' | 'drillHole' | 'turnPoint' | 'curvePoint';
  index: number;
  vertex: number;
  notchType?: Notch['type'];
}

export interface PreparedAnnotation {
  index: number;
  annotation: TextAnnotation;
}

/** One side of a seam, or a topstitch. */
export interface PreparedStitch {
  kind: 'seam' | 'topstitch';
  /** Index in `sewing` or `topstitching`. */
  index: number;
  side?: 'first' | 'second';
  name?: string;
  /** Only for seams. */
  source?: Source;
  confidence?: number;
  d: string;
  /** The line as points, in document coordinates (y up). */
  line: Pt[];
}

/** One piece in one size. */
export interface PreparedSnapshot {
  /** Unique in the document. */
  key: string;
  piece: Piece;
  pieceIndex: number;
  size: string;
  /** The size that stands for the piece: the base size or, when the piece does not have it, its first. */
  isDefault: boolean;
  /** The snapshot, scaled. */
  data: SizeSnapshot;
  boundary: string;
  contours: PreparedContour[];
  points: PreparedPoint[];
  annotations: PreparedAnnotation[];
  stitches: PreparedStitch[];
  /** What the measure tool snaps to, in SVG coordinates. */
  snapPoints: Pt[];
  /** In SVG coordinates. */
  bbox: Box;
}

export interface PreparedStyle {
  snapshots: PreparedSnapshot[];
  bbox: Box;
  unit: Unit;
  sizes: string[];
  baseSize: string;
  name: string;
}

export const flip = ({ x, y }: Pt): Pt => ({ x, y: -y });

/** @param scale Factor for all lengths, to draw a document next to one in another unit. */
export function prepareStyle(document: AnyOpfDocument, scale = 1): PreparedStyle {
  // Newer versions only add optional properties, so older documents have the current type too.
  const doc = document as OpfDocument;
  const { baseSize, name } = doc.style;
  const byPiece = doc.pieces.map((piece, pieceIndex) => {
    const sizes = doc.sizes.filter((size) => piece.sizes[size]);
    const defaultSize = piece.sizes[baseSize] ? baseSize : sizes[0];
    return sizes.map((size) => prepareSnapshot(piece, pieceIndex, size, size === defaultSize, scale));
  });
  addStitches(doc, byPiece, scale);
  const snapshots = byPiece.flat();
  return {
    snapshots,
    bbox: snapshots.reduce((box, s) => union(box, s.bbox), emptyBox()),
    unit: doc.asset.unit,
    sizes: doc.sizes,
    baseSize,
    name,
  };
}

function scaled(snapshot: SizeSnapshot, scale: number): SizeSnapshot {
  if (scale === 1) return snapshot;
  return {
    ...snapshot,
    vertices: snapshot.vertices.map((v) => v * scale),
    annotations: snapshot.annotations.map((a) => ({
      ...a,
      ...(a.position && { position: { x: a.position.x * scale, y: a.position.y * scale } }),
      ...(a.height !== undefined && { height: a.height * scale }),
    })),
  };
}

function prepareSnapshot(
  piece: Piece,
  pieceIndex: number,
  size: string,
  isDefault: boolean,
  scale: number,
): PreparedSnapshot {
  const data = scaled(piece.sizes[size], scale);
  const { vertices, grainLine, mirrorLine } = data;
  const bbox = emptyBox();
  const onCurve = new Set<number>();

  const path = (contour: SizeSnapshot['boundary']): string => {
    for (const p of flatten(contour, vertices).pts) extend(bbox, p.x, -p.y);
    for (const i of contourVertices(contour)) onCurve.add(i);
    return contourPath(contour, vertices);
  };
  const point = (type: PreparedPoint['type'], index: number, vertex: number): PreparedPoint => {
    const p = flip(vertexAt(vertices, vertex));
    extend(bbox, p.x, p.y);
    onCurve.add(vertex);
    return { type, index, vertex, ...p };
  };

  return {
    key: `${pieceIndex} ${size}`,
    piece,
    pieceIndex,
    size,
    isDefault,
    data,
    boundary: path(data.boundary),
    contours: [
      ...CONTOURS.flatMap(([key, type]) => data[key].map((c, index) => ({ type, index, d: path(c) }))),
      ...(grainLine ? [{ type: 'grainLine' as const, index: 0, d: path(grainLine) }] : []),
      ...(mirrorLine ? [{ type: 'mirrorLine' as const, index: 0, d: path(mirrorLine) }] : []),
    ],
    points: [
      ...data.notches.map((n, i) => ({ ...point('notch', i, n.vertex), notchType: n.type })),
      ...POINTS.flatMap(([key, type]) => data[key].map((vertex, i) => point(type, i, vertex))),
    ],
    // Text with a source repeats what the geometry says (SPEC.md §5.8).
    annotations: data.annotations.flatMap((annotation, index) =>
      annotation.source === undefined ? [{ index, annotation }] : [],
    ),
    stitches: [],
    snapPoints: [...onCurve].map((i) => flip(vertexAt(vertices, i))),
    bbox,
  };
}

function addStitches(doc: OpfDocument, byPiece: PreparedSnapshot[][], scale: number): void {
  /** A reference is an id or, when no piece has that id, a name (SPEC.md §7.1). */
  const resolve = (ref: string): PreparedSnapshot[] => {
    const byId = doc.pieces.findIndex((p) => p.id === ref);
    return byPiece[byId >= 0 ? byId : doc.pieces.findIndex((p) => p.name === ref)] ?? [];
  };

  doc.sewing?.forEach(({ name, source = 'authored', confidence, ...seam }, index) => {
    for (const side of ['first', 'second'] as const) {
      const { piece, contour: ref, start, end, reversed } = seam[side];
      for (const { data, stitches } of resolve(piece)) {
        const contour = resolveContour(data, ref);
        if (!contour) continue;
        const line = range(flatten(contour, data.vertices), start, end, reversed);
        stitches.push({ kind: 'seam', index, side, name, source, confidence, d: pathData(line), line });
      }
    }
  });

  doc.topstitching?.forEach(({ name, target, offset = 0 }, index) => {
    // Without a contour it is not known where on the piece the line runs.
    if (!target?.contour) return;
    for (const { data, stitches } of resolve(target.piece)) {
      const contour = resolveContour(data, target.contour);
      if (!contour) continue;
      const line = topstitchLine(flatten(contour, data.vertices), target.start ?? 0, target.end ?? 1, offset * scale);
      stitches.push({ kind: 'topstitch', index, name, d: pathData(line), line });
    }
  });
}
