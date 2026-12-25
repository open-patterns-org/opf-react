/** Finds the place of an element that is only known by name, such as one that was stored. */
import { describeElement, isOn } from './elements.js';
import { emptyBox, extend, flatten, union, type Box, type Pt } from './geometry.js';
import type { PreparedSnapshot, PreparedStyle } from './prepare.js';
import type { ElementInfo, ElementTarget } from './types.js';

export interface ElementPlace {
  info: ElementInfo;
  /**
   * In document coordinates, as `Pin` takes it: the point itself, halfway along a line, or the middle of
   * a piece.
   */
  position: Pt;
  /** What the element covers, in SVG coordinates, as `fit` takes it. For a point it has no size. */
  box: Box;
}

const CONTOURS = {
  internalLine: 'internalLines',
  internalCutout: 'internalCutouts',
  sewLine: 'sewLines',
  stripeReference: 'stripeReferences',
  plaidReference: 'plaidReferences',
  gradeReference: 'gradeReferences',
} as const;

/**
 * Where an element is, whether it is shown or not. Without a `size`, it is the place in the default size
 * of the piece. A seam without a piece has the box of both sides and the position of one.
 *
 * Null when there is no such element, when it has no place, such as an annotation without a position, or
 * when the target leaves out which one it is.
 */
export function locate(pattern: PreparedStyle, target: ElementTarget): ElementPlace | null {
  const { type, index, size } = target;
  const isStitch = type === 'seam' || type === 'topstitch';
  if (!isStitch && target.pieceId === undefined && target.pieceIndex === undefined) return null;
  const snapshots = pattern.snapshots.filter((s) => (size !== undefined || s.isDefault) && isOn(target, s));
  if (isStitch) {
    const lines = snapshots.flatMap((s) =>
      s.stitches
        .filter((x) => x.kind === type && x.index === index)
        .map(({ line, side }) => alongLine(describeElement(s, type, index, side), line)),
    );
    const first = lines.find((l) => l.info.side !== 'second') ?? lines[0];
    return first ? { ...first, box: lines.reduce((box, l) => union(box, l.box), emptyBox()) } : null;
  }
  return snapshots[0] ? locateOn(snapshots[0], target) : null;
}

function locateOn(snapshot: PreparedSnapshot, { type, index }: ElementTarget): ElementPlace | null {
  const { data, bbox } = snapshot;
  const info = describeElement(snapshot, type, index);
  switch (type) {
    case 'piece':
      return { info, position: { x: (bbox.minX + bbox.maxX) / 2, y: 0 - (bbox.minY + bbox.maxY) / 2 }, box: bbox };
    case 'notch':
    case 'drillHole':
    case 'turnPoint':
    case 'curvePoint':
      return info.position ? atPoint(info, info.position) : null;
    case 'annotation': {
      const position = index === undefined ? undefined : data.annotations[index]?.position;
      return position ? atPoint(info, { x: position.x, y: position.y }) : null;
    }
    default: {
      const contour =
        type === 'boundary' || type === 'grainLine' || type === 'mirrorLine'
          ? data[type]
          : index !== undefined && type in CONTOURS
            ? data[CONTOURS[type as keyof typeof CONTOURS]][index]
            : undefined;
      return contour ? alongLine(info, flatten(contour, data.vertices).pts) : null;
    }
  }
}

const atPoint = (info: ElementInfo, position: Pt): ElementPlace => ({ info, position, box: boxOf([position]) });

const alongLine = (info: ElementInfo, line: Pt[]): ElementPlace => ({
  info,
  position: halfway(line),
  box: boxOf(line),
});

function boxOf(points: Pt[]): Box {
  const box = emptyBox();
  for (const { x, y } of points) extend(box, x, 0 - y);
  return box;
}

function halfway(line: Pt[]): Pt {
  const lengths = line.slice(1).map((p, i) => Math.hypot(p.x - line[i].x, p.y - line[i].y));
  let rest = lengths.reduce((sum, l) => sum + l, 0) / 2;
  for (const [i, length] of lengths.entries()) {
    if (rest <= length && length > 0) {
      const t = rest / length;
      return { x: line[i].x + (line[i + 1].x - line[i].x) * t, y: line[i].y + (line[i + 1].y - line[i].y) * t };
    }
    rest -= length;
  }
  return line[line.length - 1];
}
