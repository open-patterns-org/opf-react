import { describe, expect, it } from 'vitest';
import { describeClassification } from '../src/classification.js';
import { prepareStyle } from '../src/prepare.js';
import { edited, inInch, numbers, pieceOf, snapshotsOf, tee } from './helpers.js';

const find = (style: ReturnType<typeof prepareStyle>, id: string, size = 'M') =>
  style.snapshots.find((s) => s.piece.id === id && s.size === size)!;

describe('prepareStyle', () => {
  it('has every piece in every size, with its seams and topstitches', () => {
    const doc = tee();
    const style = prepareStyle(doc);
    expect(style.snapshots).toHaveLength(15);
    const sides = style.snapshots.filter((s) => s.size === 'M').flatMap((s) => s.stitches);
    expect(sides.filter((s) => s.kind === 'seam')).toHaveLength(2 * doc.sewing!.length);
    expect(sides.filter((s) => s.kind === 'topstitch')).toHaveLength(doc.topstitching!.length);
  });

  it('finds pieces by id first, then by name (§7.1)', () => {
    const doc = edited((d) => {
      d.sewing![0].first.piece = 'FRONT';
      pieceOf(d, 'neckband').name = 'back'; // the id of another piece
    });
    const style = prepareStyle(doc);
    expect(find(style, 'front').stitches.some((s) => s.kind === 'seam' && s.index === 0)).toBe(true);
    expect(find(style, 'back').stitches).toEqual(find(prepareStyle(tee()), 'back').stitches);
  });

  it('shows a piece without the base size in the first size it has (§4.4)', () => {
    const doc = edited((d) => delete pieceOf(d, 'neckband').sizes.M);
    const defaults = prepareStyle(doc).snapshots.filter((s) => s.isDefault);
    expect(defaults.map((s) => `${s.piece.id} ${s.size}`)).toEqual([
      'front M',
      'back M',
      'sleeveL M',
      'sleeveR M',
      'neckband S',
    ]);
  });

  it('reads a seam without source as authored (§7.6)', () => {
    const doc = edited((d) => Object.assign(d.sewing![1], { source: 'inferred', confidence: 0.6 }));
    const [first, second] = find(prepareStyle(doc), 'front').stitches;
    expect([first.source, second.source, second.confidence]).toEqual(['authored', 'inferred', 0.6]);
  });

  it('leaves out generated text, but keeps the index of the rest', () => {
    const doc = edited((d) => {
      for (const s of snapshotsOf(d, 'front')) {
        s.annotations = [{ text: 'generated', source: 'boundary' }, { text: 'Cut 1' }];
      }
    });
    expect(find(prepareStyle(doc), 'front').annotations).toEqual([{ index: 1, annotation: { text: 'Cut 1' } }]);
  });

  it('draws nothing for a topstitch without contour', () => {
    const doc = edited((d) => (d.topstitching = [{ target: { piece: 'front' }, offset: 5 }]));
    expect(find(prepareStyle(doc), 'front').stitches.filter((s) => s.kind === 'topstitch')).toEqual([]);
  });

  it('scales to another unit', () => {
    const mm = find(prepareStyle(tee()), 'sleeveL');
    const inch = find(prepareStyle(inInch(tee()), 25.4), 'sleeveL');
    const paths = (s: typeof mm) => [s.boundary, ...s.stitches.map((t) => t.d)].map(numbers);
    paths(mm).forEach((path, i) => path.forEach((n, j) => expect(Math.abs(n - paths(inch)[i][j])).toBeLessThan(1e-3)));
  });
});

describe('describeClassification (§11.4)', () => {
  it('does not present an estimate as a fact', () => {
    expect(describeClassification({ group: 'sleeve', role: 'sleeve', source: 'inferred', confidence: 0.94 })).toBe(
      'sleeve / sleeve (inferred, 94 %)',
    );
    expect(describeClassification({ group: 'band', source: 'authored' })).toBe('band');
  });
  it('leaves out what it does not know', () => {
    expect(describeClassification({ group: 'sleeve', role: 'x-wing', source: 'authored' })).toBe('sleeve');
    expect(describeClassification({ group: 'x-other', source: 'authored' })).toBeUndefined();
    expect(describeClassification(undefined)).toBeUndefined();
  });
});
