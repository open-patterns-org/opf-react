import type { DisplayOptions, ElementType } from './types.js';

/** Every text of the viewer. Pass your own with `labels`, for example to translate them. */
export interface Labels {
  elements: Record<ElementType, string>;
  options: Record<keyof DisplayOptions, string>;
  /** Name of the viewer for assistive technology. */
  viewer: (styleName: string) => string;
  expand: string;
  collapse: string;
  fit: string;
  measure: string;
  grading: string;
  layers: string;
  size: (size: string, isBase: boolean) => string;
  uncertainSeams: string;
  measureHint: string;
}

export const DEFAULT_LABELS: Labels = {
  elements: {
    piece: 'Piece',
    boundary: 'Boundary',
    internalLine: 'Internal line',
    internalCutout: 'Cutout',
    sewLine: 'Sew line',
    stripeReference: 'Stripe reference',
    plaidReference: 'Plaid reference',
    gradeReference: 'Grade reference',
    grainLine: 'Grain line',
    mirrorLine: 'Mirror line',
    notch: 'Notch',
    drillHole: 'Drill hole',
    turnPoint: 'Turn point',
    curvePoint: 'Curve point',
    annotation: 'Annotation',
    seam: 'Seam',
    topstitch: 'Topstitch',
  },
  options: {
    grading: 'Show all sizes',
    notches: 'Notches',
    drillHoles: 'Drill holes',
    turnPoints: 'Turn points',
    curvePoints: 'Curve points',
    internalLines: 'Internal lines',
    internalCutouts: 'Cutouts',
    sewLines: 'Sew lines',
    grainLine: 'Grain line',
    mirrorLine: 'Mirror line',
    annotations: 'Annotations',
    references: 'References',
    sewing: 'Seams',
    topstitching: 'Topstitching',
  },
  viewer: (styleName) => `Pattern ${styleName}`,
  expand: 'Expand',
  collapse: 'Collapse',
  fit: 'Fit',
  measure: 'Measure',
  grading: 'Grading',
  layers: 'Layers',
  size: (size, isBase) => (isBase ? `Size ${size} (base size)` : `Size ${size}`),
  uncertainSeams: 'Dashed seams are derived or inferred.',
  measureHint: 'Click two points. Esc to clear.',
};

/** Labels as a host passes them: only those that are different. */
export type LabelOverrides = Partial<Omit<Labels, 'elements' | 'options'>> & {
  elements?: Partial<Labels['elements']>;
  options?: Partial<Labels['options']>;
};

export const mergeLabels = (own: LabelOverrides = {}): Labels => ({
  ...DEFAULT_LABELS,
  ...own,
  elements: { ...DEFAULT_LABELS.elements, ...own.elements },
  options: { ...DEFAULT_LABELS.options, ...own.options },
});
