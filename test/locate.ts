import { describe, expect, it } from 'vitest';
import { locate, prepareStyle, type ElementTarget } from '../src/drawing.js';
import { vertexAt } from '../src/geometry.js';
import { edited, pieceOf, tee } from './helpers.js';

const doc = tee();
const pattern = prepareStyle(doc);
const at = (target: ElementTarget) => locate(pattern, target);

describe('locate', () => {
  it('finds points where the document has them', () => {
    const { vertices, notches } = pieceOf(doc, 'front').sizes.L;
    const place = at({ type: 'notch', pieceId: 'front', size: 'L', index: 1 })!;
    const { x, y } = vertexAt(vertices, notches[1].vertex);
    expect(place.position).toEqual({ x, y });
    expect(place.box).toEqual({ minX: x, minY: -y, maxX: x, maxY: -y });
    expect(place.info).toMatchObject({ type: 'notch', pieceName: 'FRONT', size: 'L', index: 1 });
  });

  it('takes the default size when the target has none, and pieces by index', () => {
    const inM = at({ type: 'notch', pieceId: 'front', size: 'M', index: 0 });
    expect(at({ type: 'notch', pieceId: 'front', index: 0 })).toEqual(inM);
    expect(at({ type: 'notch', pieceIndex: 0, index: 0 })).toEqual(inM);
  });

  it('finds everything that is drawn', () => {
    let count = 0;
    for (const s of pattern.snapshots) {
      const on = { pieceIndex: s.pieceIndex, size: s.size };
      const targets: ElementTarget[] = [
        { type: 'piece', ...on },
        { type: 'boundary', ...on },
        ...[...s.contours, ...s.points].map(({ type, index }) => ({ type, index, ...on })),
        ...s.stitches.map(({ kind, index }) => ({ type: kind, index, ...on })),
      ];
      for (const target of targets) {
        const place = locate(pattern, target)!;
        const { box, position } = place;
        expect(place.info).toMatchObject(target);
        // The position lies in the box, and that on the piece.
        expect(position.x).toBeGreaterThanOrEqual(box.minX - 1e-6);
        expect(position.x).toBeLessThanOrEqual(box.maxX + 1e-6);
        expect(-position.y).toBeGreaterThanOrEqual(box.minY - 1e-6);
        expect(-position.y).toBeLessThanOrEqual(box.maxY + 1e-6);
        expect(box.minX).toBeGreaterThanOrEqual(s.bbox.minX - 1e-6);
        expect(box.maxY).toBeLessThanOrEqual(s.bbox.maxY + 1e-6);
        count++;
      }
    }
    expect(count).toBeGreaterThan(80);
  });

  it('shows both sides of a seam, or that of one piece', () => {
    const { first, second } = doc.sewing![0];
    const both = at({ type: 'seam', index: 0 })!;
    const one = at({ type: 'seam', index: 0, pieceId: second.piece })!;
    expect(both.info.pieceId).toBe(first.piece);
    expect(one.info.pieceId).toBe(second.piece);
    expect(both.box.maxX - both.box.minX).toBeGreaterThan(one.box.maxX - one.box.minX);
  });

  it('is null for what is not there or not clear', () => {
    expect(at({ type: 'piece', pieceId: 'gone', pieceIndex: 0 })).toBeNull();
    expect(at({ type: 'piece', pieceId: 'front', size: 'XXL' })).toBeNull();
    expect(at({ type: 'notch', pieceId: 'front', index: 99 })).toBeNull();
    expect(at({ type: 'notch', pieceId: 'front' })).toBeNull();
    expect(at({ type: 'notch', index: 0 })).toBeNull();
    expect(at({ type: 'seam', index: 99 })).toBeNull();
    const without = edited((d) => {
      pieceOf(d, 'front').sizes.M.annotations = [{ text: 'A' }, { text: 'B', position: { x: 1, y: 2 } }];
    });
    const annotation = (index: number) =>
      locate(prepareStyle(without), { type: 'annotation', pieceId: 'front', size: 'M', index });
    expect(annotation(0)).toBeNull();
    expect(annotation(1)!.position).toEqual({ x: 1, y: 2 });
  });
});
