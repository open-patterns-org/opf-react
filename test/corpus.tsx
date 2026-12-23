/**
 * Renders every OPF document in the folder OPF_CORPUS, for checking against real patterns that cannot be published; skipped when it is not set.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { OpfDocument } from '@open-patterns/opf';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PatternViewer } from '../src/index.js';
import { prepareStyle } from '../src/prepare.js';

const dir = process.env.OPF_CORPUS;
const files = dir ? readdirSync(dir).filter((f) => /\.opf\.json$/i.test(f)) : [];

describe.skipIf(!dir)('corpus', () => {
  it('has files', () => expect(files.length).toBeGreaterThan(0));

  describe.each(files)('%s', (file) => {
    const doc = JSON.parse(readFileSync(join(dir!, file), 'utf8')) as OpfDocument;

    it('draws every piece, seam side and size', () => {
      const { snapshots } = prepareStyle(doc);
      expect(snapshots).toHaveLength(doc.pieces.reduce((n, p) => n + Object.keys(p.sizes).length, 0));
      const sides = new Set(
        snapshots.flatMap((s) => s.stitches.flatMap((t) => (t.kind === 'seam' ? [`${t.index} ${t.side}`] : []))),
      );
      expect(sides.size).toBe(2 * (doc.sewing?.length ?? 0));
      expect(renderToStaticMarkup(<PatternViewer data={doc} />)).not.toMatch(/NaN|undefined|Infinity/);
    });
  });
});
