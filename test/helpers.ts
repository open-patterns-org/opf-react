import type { OpfDocument, SizeSnapshot } from '@open-patterns/opf';
import { validate } from '@open-patterns/opf/validate';
import fixture from './fixtures/tee.opf.json' with { type: 'json' };

export const tee = (): OpfDocument => structuredClone(fixture) as unknown as OpfDocument;

/** An edited copy of the T-shirt, which has to be valid. */
export function edited(edit: (doc: OpfDocument) => void, doc = tee()): OpfDocument {
  edit(doc);
  const { errors } = validate(JSON.parse(JSON.stringify(doc)));
  if (errors.length) throw new Error(errors.join('\n'));
  return doc;
}

export const pieceOf = (doc: OpfDocument, id: string) => doc.pieces.find((p) => p.id === id)!;

export const snapshotsOf = (doc: OpfDocument, id: string): SizeSnapshot[] => Object.values(pieceOf(doc, id).sizes);

export function move(doc: OpfDocument, id: string, dx: number, dy = 0): void {
  for (const s of snapshotsOf(doc, id)) s.vertices = s.vertices.map((v, i) => v + (i % 2 ? dy : dx));
}

export function inInch(doc: OpfDocument): OpfDocument {
  return edited((d) => {
    d.asset.unit = 'inch';
    for (const s of d.pieces.flatMap((p) => Object.values(p.sizes))) s.vertices = s.vertices.map((v) => v / 25.4);
    for (const t of d.topstitching ?? []) if (t.offset !== undefined) t.offset /= 25.4;
  }, structuredClone(doc));
}

/** The numbers of SVG path data. */
export const numbers = (d: string): number[] => (d.match(/-?[\d.]+(e-?\d+)?/g) ?? []).map(Number);
