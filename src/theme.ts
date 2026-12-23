/**
 * Colors. Each can be set in CSS with its variable, on the viewer or anything around it. Without that,
 * `light-dark()` picks the default for the `color-scheme` in effect.
 */
import type { ElementType } from './types.js';

export const THEME = {
  background: 'var(--opf-background, light-dark(#f5f6f8, #14161a))',
  grid: 'var(--opf-grid, light-dark(#ccd1d9, #333941))',
  ink: 'var(--opf-ink, light-dark(#111827, #e5e7eb))',
  piece: 'var(--opf-piece, light-dark(#e7e9ee, #22262d))',
  accent: 'var(--opf-accent, light-dark(#2563eb, #60a5fa))',
  surface: 'var(--opf-surface, light-dark(rgb(255 255 255 / 0.94), rgb(28 31 36 / 0.94)))',
  text: 'var(--opf-text, light-dark(#1f2937, #e5e7eb))',
  muted: 'var(--opf-muted, light-dark(#5b6472, #9ca3af))',
  border: 'var(--opf-border, light-dark(#d1d5db, #3f454e))',
  measure: 'var(--opf-measure, light-dark(#0d7d74, #2dd4bf))',
  font: 'var(--opf-font, system-ui, sans-serif)',
} as const;

/** The accent color for areas. */
export const ACCENT_FILL = `color-mix(in srgb, ${THEME.accent} 16%, transparent)`;

/**
 * The color of a size: from violet for the first to red for the last. The same in both themes, so
 * that people who talk about a color mean the same size.
 */
export function sizeColor(size: string, sizes: readonly string[]): string {
  const t = sizes.length > 1 ? Math.max(0, sizes.indexOf(size)) / (sizes.length - 1) : 0.5;
  return `hsl(${Math.round(285 - t * 265)}, 70%, 46%)`;
}

export interface ElementStyle {
  stroke: string;
  dashArray?: string;
}

/** Element colors mean something too, so they do not depend on the theme, except for black and gray. */
export const ELEMENT_STYLES: Record<Exclude<ElementType, 'piece' | 'boundary'>, ElementStyle> = {
  internalLine: { stroke: '#2f6fd0' },
  internalCutout: { stroke: '#8b3fc9' },
  sewLine: { stroke: '#c2299b', dashArray: '4 2' },
  stripeReference: { stroke: '#8a8f98', dashArray: '8 4' },
  plaidReference: { stroke: '#8a8f98', dashArray: '2 2' },
  gradeReference: { stroke: '#1f9d55' },
  grainLine: { stroke: THEME.muted },
  mirrorLine: { stroke: THEME.muted, dashArray: '10 3 2 3' },
  notch: { stroke: '#dc2626' },
  drillHole: { stroke: '#dc2626' },
  turnPoint: { stroke: '#ea580c' },
  curvePoint: { stroke: '#0891b2' },
  annotation: { stroke: THEME.muted },
  seam: { stroke: '#0e8aa8' },
  topstitch: { stroke: '#c2620f' },
};
