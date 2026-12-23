/**
 * Geometry on contours in document coordinates (y up). Only `pathData` and `contourPath` flip the
 * y axis, for SVG.
 */
import type { Contour, ContourRef, SizeSnapshot } from '@open-patterns/opf';
import type { Unit } from './types.js';

export interface Pt {
  x: number;
  y: number;
}

export interface Box {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export const emptyBox = (): Box => ({ minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });

export const boxValid = (b: Box): boolean => b.minX <= b.maxX && b.minY <= b.maxY;

export function extend(b: Box, x: number, y: number): void {
  b.minX = Math.min(b.minX, x);
  b.minY = Math.min(b.minY, y);
  b.maxX = Math.max(b.maxX, x);
  b.maxY = Math.max(b.maxY, y);
}

export const union = (a: Box, b: Box): Box => ({
  minX: Math.min(a.minX, b.minX),
  minY: Math.min(a.minY, b.minY),
  maxX: Math.max(a.maxX, b.maxX),
  maxY: Math.max(a.maxY, b.maxY),
});

export const vertexAt = (vertices: number[], i: number): Pt => ({ x: vertices[2 * i], y: vertices[2 * i + 1] });

/** Keeps a thousandth of a millimetre in inches too; `+ 0` turns -0 into 0. */
const round = (n: number): number => Math.round(n * 1e4) / 1e4 + 0;

const xy = (p: Pt): string => `${round(p.x)} ${round(-p.y)}`;

/** SVG path data for a polyline. */
export const pathData = (pts: Pt[]): string => pts.map((p, i) => `${i ? 'L' : 'M'} ${xy(p)}`).join(' ');

/** SVG path data for a contour, with its curves. */
export function contourPath(contour: Contour, vertices: number[]): string {
  const at = (i: number): string => xy(vertexAt(vertices, i));
  let d = `M ${at(contour.start)}`;
  for (const s of contour.segments) {
    if (s.type === 'lines') for (const i of s.to) d += ` L ${at(i)}`;
    else d += ` C ${at(s.c1)} ${at(s.c2)} ${at(s.to)}`;
  }
  return contour.closed ? `${d} Z` : d;
}

/** The vertices a contour passes through; not the control points of its curves. */
export const contourVertices = (contour: Contour): number[] => [
  contour.start,
  ...contour.segments.flatMap((s) => s.to),
];

/** A contour as a polyline. The last point of a closed one repeats the first. */
export interface FlatContour {
  pts: Pt[];
  /** The arc length from the start to each point. */
  cum: number[];
  closed: boolean;
}

const CUBIC_SAMPLES = 16;

export function flatten(contour: Contour, vertices: number[]): FlatContour {
  const at = (i: number): Pt => vertexAt(vertices, i);
  const pts: Pt[] = [at(contour.start)];
  for (const s of contour.segments) {
    if (s.type === 'lines') {
      for (const i of s.to) pts.push(at(i));
      continue;
    }
    const [p0, c1, c2, p3] = [pts[pts.length - 1], at(s.c1), at(s.c2), at(s.to)];
    for (let i = 1; i <= CUBIC_SAMPLES; i++) {
      const t = i / CUBIC_SAMPLES;
      const u = 1 - t;
      const blend = (k: 'x' | 'y'): number =>
        u * u * u * p0[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * p3[k];
      pts.push({ x: blend('x'), y: blend('y') });
    }
  }
  if (contour.closed) pts.push({ ...pts[0] });
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  return { pts, cum, closed: contour.closed };
}

export const flatLength = (flat: FlatContour): number => flat.cum[flat.cum.length - 1];

function pointAtLength({ pts, cum }: FlatContour, s: number): Pt {
  const target = Math.min(Math.max(s, 0), cum[cum.length - 1]);
  let lo = 0;
  let hi = cum.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= target) lo = mid;
    else hi = mid;
  }
  const span = cum[hi] - cum[lo];
  const t = span > 0 ? (target - cum[lo]) / span : 0;
  return { x: pts[lo].x + (pts[hi].x - pts[lo].x) * t, y: pts[lo].y + (pts[hi].y - pts[lo].y) * t };
}

/** The polyline between two arc lengths, from <= to. */
function slice(flat: FlatContour, from: number, to: number): Pt[] {
  const inner = flat.pts.filter((_, i) => flat.cum[i] > from && flat.cum[i] < to);
  return [pointAtLength(flat, from), ...inner, pointAtLength(flat, to)];
}

/** The polyline of a range of normalized arc-length parameters (SPEC.md §7.3). */
export function range(flat: FlatContour, start: number, end: number, reversed = false): Pt[] {
  const total = flatLength(flat);
  const [s, e] = [start * total, end * total];
  const [from, to] = reversed ? [e, s] : [s, e];
  let pts: Pt[];
  // On an open contour there is no wrap.
  if (from <= to || !flat.closed) pts = slice(flat, Math.min(from, to), Math.max(from, to));
  else pts = [...slice(flat, from, total), ...slice(flat, 0, to).slice(1)];
  return reversed ? pts.reverse() : pts;
}

/** Twice the enclosed area: positive when the contour runs counter-clockwise. */
function signedArea2({ pts }: FlatContour): number {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) sum += pts[i - 1].x * pts[i].y - pts[i].x * pts[i - 1].y;
  return sum;
}

/** Range ends are rounded, so a range can run a hair past a corner. Offset, that would draw a spur. */
const SLIVER = 1e-3;

/**
 * The line of a topstitch (SPEC.md §8.1): a positive offset is towards the inside of a closed contour
 * and to the left of an open one, whatever the direction of a closed contour is.
 */
export function topstitchLine(flat: FlatContour, start: number, end: number, offset: number): Pt[] {
  const same = (a: Pt, b: Pt): boolean => a.x === b.x && a.y === b.y;
  const shorter = (a: Pt, b: Pt): boolean => Math.hypot(b.x - a.x, b.y - a.y) < flatLength(flat) * SLIVER;
  // Repeated points have no direction.
  let pts = range(flat, start, end).filter((p, i, all) => i === 0 || !same(p, all[i - 1]));
  if (pts.length > 2 && shorter(pts[0], pts[1])) pts = pts.slice(1);
  if (pts.length > 2 && shorter(pts[pts.length - 2], pts[pts.length - 1])) pts = pts.slice(0, -1);
  return offsetLeft(pts, flat.closed && signedArea2(flat) < 0 ? -offset : offset);
}

/** Offsets a polyline to the left of its direction, with mitred corners; very sharp ones are cut off. */
function offsetLeft(p: Pt[], distance: number): Pt[] {
  if (distance === 0 || p.length < 2) return p;
  const last = p.length - 1;
  const loop = last > 2 && p[0].x === p[last].x && p[0].y === p[last].y;
  const normals = p.slice(1).map((q, i) => {
    const [dx, dy] = [q.x - p[i].x, q.y - p[i].y];
    const length = Math.hypot(dx, dy);
    return { x: -dy / length, y: dx / length };
  });
  const shift = (q: Pt, n: Pt, by = distance): Pt => ({ x: q.x + n.x * by, y: q.y + n.y * by });
  const corner = (q: Pt, a: Pt, b: Pt): Pt[] => {
    const cos = a.x * b.x + a.y * b.y;
    if (cos < -0.875) return [shift(q, a), shift(q, b)];
    return [shift(q, { x: a.x + b.x, y: a.y + b.y }, distance / (1 + cos))];
  };
  const inner = p.slice(1, -1).flatMap((q, i) => corner(q, normals[i], normals[i + 1]));
  if (!loop) return [shift(p[0], normals[0]), ...inner, shift(p[last], normals[last - 1])];
  const joint = corner(p[0], normals[last - 1], normals[0]);
  return [...joint, ...inner, joint[0]];
}

/** The contour that a seam or topstitch refers to. */
export const resolveContour = (snapshot: SizeSnapshot, { property, index }: ContourRef): Contour | undefined =>
  property === 'boundary' ? snapshot.boundary : index === undefined ? undefined : snapshot[property][index];

/** A length for display. */
export const formatLength = (value: number, unit: Unit): string =>
  unit === 'inch' ? `${value.toFixed(3)} in` : `${value.toFixed(1)} mm`;
