import type { Contour, OpfDocument, Piece, SizeSnapshot } from '@open-patterns/opf';

const SIZES = Array.from({ length: 15 }, (_, i) => String(32 + 2 * i));
const PIECES = 18;
const COLUMNS = 6;

/** A panel with a curved outline, a sew line, internal lines, notches and drill holes. */
function panel(index: number, step: number): SizeSnapshot {
  const [left, bottom] = [(index % COLUMNS) * 620, -Math.floor(index / COLUMNS) * 900];
  const width = 300 + (index % 5) * 40 + step * 8;
  const height = 520 + (index % 4) * 60 + step * 10;
  const vertices: number[] = [];
  const add = (x: number, y: number): number => vertices.push(left + x, bottom + y) / 2 - 1;

  const outline = (inset: number): Contour => {
    const [w, h] = [width - inset, height - inset];
    const start = add(inset, inset);
    const sides = [
      add(w, inset),
      // The armhole and the neck, as many short lines, like a pattern from a CAD system.
      ...Array.from({ length: 24 }, (_, i) => {
        const a = ((i / 23) * Math.PI) / 2;
        return add(w - Math.sin(a) * width * 0.18, h * (0.62 + 0.3 * (1 - Math.cos(a))));
      }),
      ...Array.from({ length: 16 }, (_, i) => {
        const a = (i / 15) * Math.PI;
        return add(w * 0.52 + Math.cos(a) * width * 0.16, h - Math.sin(a) * width * 0.1);
      }),
      add(inset, h * 0.92),
    ];
    return { start, closed: true, segments: [{ type: 'lines', to: sides }] };
  };
  const line = (x1: number, y1: number, x2: number, y2: number): Contour => ({
    start: add(x1, y1),
    closed: false,
    segments: [{ type: 'lines', to: [add(x2, y2)] }],
  });

  const boundary = outline(0);
  const corners = (boundary.segments[0] as { to: number[] }).to;
  return {
    boundary,
    sewLines: [outline(10)],
    internalLines: Array.from({ length: 6 }, (_, i) =>
      line(width * 0.2, height * (0.1 + i * 0.07), width * 0.75, height * (0.1 + i * 0.07)),
    ),
    grainLine: line(width / 2, height * 0.15, width / 2, height * 0.6),
    notches: [0, 6, 12, 18, 26, 32, 38].map((i) => ({ type: 't', vertex: corners[i] })),
    drillHoles: [add(width * 0.3, height * 0.55), add(width * 0.6, height * 0.55)],
    internalCutouts: [],
    stripeReferences: [],
    plaidReferences: [],
    gradeReferences: [],
    turnPoints: [],
    curvePoints: [],
    annotations: [],
    vertices,
  };
}

/** A made-up pattern as large as those of a real jacket: 18 pieces in 15 sizes. */
export const large: OpfDocument = {
  version: '0.5.0',
  asset: {
    authoringTool: 'opf-react playbook',
    authoringToolVersion: '0.5.0',
    authoringVendor: 'Open Patterns',
    creationDate: '2026-12-23',
    creationTime: '12:00',
    unit: 'mm',
  },
  style: { name: 'Large pattern', baseSize: '46' },
  sizes: SIZES,
  pieces: Array.from({ length: PIECES }, (_, i): Piece => ({
    id: `panel-${i + 1}`,
    name: `PANEL ${i + 1}`,
    sizes: Object.fromEntries(SIZES.map((size, step) => [size, panel(i, step)])),
  })),
};
