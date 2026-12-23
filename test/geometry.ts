import type { Contour } from '@open-patterns/opf';
import { describe, expect, it } from 'vitest';
import { contourPath, flatten, formatLength, pathData, range, resolveContour, topstitchLine } from '../src/geometry.js';
import { snapshotsOf, tee } from './helpers.js';

const lines = (n: number, closed: boolean): Contour => ({
  start: 0,
  closed,
  segments: [{ type: 'lines', to: Array.from({ length: n - 1 }, (_, i) => i + 1) }],
});
/** 100 x 100, counter-clockwise from the origin; a quarter of the length is one side. */
const square = flatten(lines(4, true), [0, 0, 100, 0, 100, 100, 0, 100]);
const clockwise = flatten(lines(4, true), [0, 0, 0, 100, 100, 100, 100, 0]);
const open = flatten(lines(2, false), [0, 0, 100, 0]);
const at = (pts: Array<{ x: number; y: number }>) =>
  pts.map((p) => [Math.round(p.x * 1e6) / 1e6, Math.round(p.y * 1e6) / 1e6 + 0]);

describe('paths', () => {
  it('flips the y axis and keeps curves', () => {
    const contour: Contour = { start: 0, closed: true, segments: [{ type: 'cubic', c1: 1, c2: 2, to: 3 }] };
    expect(contourPath(contour, [0, 0, 1, 2, 3, 4, 5, -6])).toBe('M 0 0 C 1 -2 3 -4 5 6 Z');
  });

  it('includes the closing edge of a closed contour in its length', () => {
    expect(square.cum.at(-1)).toBe(400);
    expect(open.cum.at(-1)).toBe(100);
  });
});

describe('ranges (SPEC.md §7.3)', () => {
  it('follows the contour', () =>
    expect(at(range(square, 0.125, 0.5))).toEqual([
      [50, 0],
      [100, 0],
      [100, 100],
    ]));
  it('wraps through the start', () =>
    expect(at(range(square, 0.875, 0.125))).toEqual([
      [0, 50],
      [0, 0],
      [50, 0],
    ]));
  it('runs against the contour', () =>
    expect(at(range(square, 0.5, 0.125, true))).toEqual([
      [100, 100],
      [100, 0],
      [50, 0],
    ]));
  it('wraps against the contour', () =>
    expect(at(range(square, 0.125, 0.875, true))).toEqual([
      [50, 0],
      [0, 0],
      [0, 50],
    ]));
  it('does not wrap on an open contour', () =>
    expect(at(range(open, 1, 0.5, true))).toEqual([
      [100, 0],
      [50, 0],
    ]));
});

describe('topstitches (SPEC.md §8.1)', () => {
  it('puts a positive offset inside a closed contour, whatever its direction', () => {
    expect(at(topstitchLine(square, 0, 0.25, 10))).toEqual([
      [0, 10],
      [100, 10],
    ]);
    expect(at(topstitchLine(clockwise, 0.75, 1, 10))).toEqual([
      [100, 10],
      [0, 10],
    ]);
  });
  it('puts a negative offset outside', () => {
    expect(at(topstitchLine(square, 0, 0.25, -10))).toEqual([
      [0, -10],
      [100, -10],
    ]);
  });
  it('puts a positive offset to the left of an open contour', () => {
    expect(at(topstitchLine(open, 0, 1, 10))).toEqual([
      [0, 10],
      [100, 10],
    ]);
  });
  it('mitres corners, and closes a full loop', () => {
    expect(at(topstitchLine(square, 0, 0.5, 10))).toEqual([
      [0, 10],
      [90, 10],
      [90, 100],
    ]);
    expect(at(topstitchLine(square, 0, 1, 10))).toEqual([
      [10, 10],
      [90, 10],
      [90, 90],
      [10, 90],
      [10, 10],
    ]);
  });
  it('ignores a range end that runs a hair past a corner', () => {
    expect(at(topstitchLine(square, 0, 0.2501, 10))).toEqual([
      [0, 10],
      [100, 10],
    ]);
  });
});

it('finds contours by index only', () => {
  const [snapshot] = snapshotsOf(tee(), 'front');
  expect(resolveContour(snapshot, { property: 'boundary' })).toBe(snapshot.boundary);
  expect(resolveContour(snapshot, { property: 'sewLines', index: 3 })).toBeUndefined();
});

it('formats lengths', () => {
  expect(formatLength(12.34, 'mm')).toBe('12.3 mm');
  expect(formatLength(1.5, 'inch')).toBe('1.500 in');
  expect(pathData([{ x: 0, y: 0 }])).toBe('M 0 0');
});
