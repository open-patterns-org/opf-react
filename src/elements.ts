/** Tells which element is meant, in the page, in events and in targets. */
import type { PreparedSnapshot } from './prepare.js';
import type { ElementInfo, ElementTarget, ElementType } from './types.js';

/** Marks an SVG element as the place where an element of the pattern reacts to the pointer. */
export const hitProps = (snapshotKey: string, type: ElementType, index?: number, side?: string) => ({
  'data-opf-hit': [snapshotKey, type, index ?? '', side ?? ''].join('|'),
});

/** The element of the pattern at an event target, or null. */
export function infoAt(target: EventTarget | null, snapshots: ReadonlyMap<string, PreparedSnapshot>) {
  const hit = target instanceof Element ? target.closest('[data-opf-hit]')?.getAttribute('data-opf-hit') : undefined;
  if (!hit) return null;
  // The key can contain a separator, because sizes are free text; the rest cannot.
  const parts = hit.split('|');
  const [type, index, side] = parts.splice(-3) as [ElementType, string, 'first' | 'second' | ''];
  const snapshot = snapshots.get(parts.join('|'));
  return snapshot ? describeElement(snapshot, type, index === '' ? undefined : Number(index), side || undefined) : null;
}

export function describeElement(
  { piece, pieceIndex, size, points, annotations, stitches }: PreparedSnapshot,
  type: ElementType,
  index?: number,
  side?: 'first' | 'second',
): ElementInfo {
  const info: ElementInfo = {
    type,
    ...(piece.id !== undefined && { pieceId: piece.id }),
    pieceIndex,
    pieceName: piece.name,
    size,
    ...(index !== undefined && { index }),
  };
  switch (type) {
    case 'piece':
      return { ...info, ...(piece.classification && { classification: piece.classification }) };
    case 'annotation': {
      const a = annotations.find((x) => x.index === index)?.annotation;
      return { ...info, ...(a && { text: a.text }), ...(a?.position && { position: a.position }) };
    }
    case 'seam':
    case 'topstitch': {
      const s = stitches.find((x) => x.kind === type && x.index === index && x.side === side);
      return {
        ...info,
        ...(side && { side }),
        ...(s?.name !== undefined && { name: s.name }),
        ...(s?.source && { source: s.source }),
        ...(s?.confidence !== undefined && { confidence: s.confidence }),
      };
    }
    default: {
      const p = points.find((x) => x.type === type && x.index === index);
      if (!p) return info;
      return {
        ...info,
        ...(p.notchType && { notchType: p.notchType }),
        vertex: p.vertex,
        position: { x: p.x, y: 0 - p.y },
      };
    }
  }
}

/** What a click on an element selects: a piece in all sizes, a seam with both sides. */
export function targetOf(info: ElementInfo, mode: 'piece' | 'element' = 'element'): ElementTarget {
  const { type, pieceId, pieceIndex, size, index } = info;
  const piece = { ...(pieceId !== undefined && { pieceId }), pieceIndex };
  if (mode === 'piece' || type === 'piece') return { type: 'piece', ...piece };
  if (type === 'seam') return { type, index };
  return { type, ...piece, size, ...(index !== undefined && { index }) };
}

export const sameTarget = (a: ElementTarget, b: ElementTarget): boolean =>
  a.type === b.type &&
  a.size === b.size &&
  a.index === b.index &&
  a.pieceId === b.pieceId &&
  (a.pieceId !== undefined || a.pieceIndex === b.pieceIndex);

/** Whether a target is about this piece and size. */
export function isOn(target: ElementTarget, { piece, pieceIndex, size, stitches }: PreparedSnapshot): boolean {
  if (target.size !== undefined && target.size !== size) return false;
  if (target.pieceId !== undefined) return target.pieceId === piece.id;
  if (target.pieceIndex !== undefined) return target.pieceIndex === pieceIndex;
  const { type, index } = target;
  if (type !== 'seam' && type !== 'topstitch') return true;
  return stitches.some((s) => s.kind === type && (index === undefined || s.index === index));
}

/** The elements of a piece that a list of targets means, as text, which React can compare. */
export const marksFor = (targets: readonly ElementTarget[], snapshot: PreparedSnapshot): string =>
  targets.flatMap((t) => (isOn(t, snapshot) ? [`${t.type} ${t.index ?? '*'}`] : [])).join('|');

export type IsMarked = (type: ElementType, index?: number) => boolean;

export function readMarks(marks: string): IsMarked {
  if (!marks) return () => false;
  const set = new Set(marks.split('|'));
  return (type, index) => set.has(`${type} *`) || set.has(`${type} ${index}`);
}
