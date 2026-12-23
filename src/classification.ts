import type { PieceClassification } from '@open-patterns/opf';
import { taxonomies, TAXONOMY_VERSION } from '@open-patterns/opf/taxonomy';

/**
 * A classification in a few words, such as "sleeve / sleeve-upper (inferred, 82 %)". Undefined when
 * the group is not known; a role that is not known is left out (SPEC.md §11.4).
 */
export function describeClassification(classification: PieceClassification | undefined): string | undefined {
  const group = taxonomies[TAXONOMY_VERSION].pieceGroups.find((g) => g.id === classification?.group);
  if (!classification || !group) return undefined;
  const { role, source, confidence } = classification;
  const known = group.roles.some((r) => r.id === role);
  return `${group.id}${known ? ` / ${role}` : ''}${describeSource(source, confidence)}`;
}

/** Marks what no person or authoring tool stated, so that it is not read as a fact. */
export function describeSource(source: PieceClassification['source'] = 'authored', confidence?: number): string {
  if (source === 'authored') return '';
  return ` (${source}${confidence === undefined ? '' : `, ${Math.round(confidence * 100)} %`})`;
}
