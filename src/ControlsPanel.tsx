import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react';
import { useViewer } from './context.js';
import { sizeColor, THEME } from './theme.js';
import type { DisplayOptions } from './types.js';

const LAYERS: Array<keyof DisplayOptions> = [
  'notches',
  'drillHoles',
  'sewLines',
  'internalLines',
  'internalCutouts',
  'grainLine',
  'mirrorLine',
  'annotations',
  'turnPoints',
  'curvePoints',
  'references',
];

const MAX_WIDTH = 250;

const button: CSSProperties = {
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: THEME.border,
  background: 'none',
  color: 'inherit',
  borderRadius: 6,
  padding: '3px 10px',
  font: 'inherit',
  cursor: 'pointer',
};

const row: CSSProperties = { display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' };

/** A titled part of the panel, for sections of your own. */
export function ControlsSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} style={{ marginTop: 8 }}>
      <div
        id={id}
        style={{
          fontSize: 10,
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: THEME.muted,
        }}
      >
        {title}
      </div>
      {children}
    </div>
  );
}

/** A panel with buttons, sizes and layers. `children` are more sections. */
export function ControlsPanel({ children }: { children?: ReactNode }) {
  const {
    pattern,
    options,
    setOptions,
    visibleSizes,
    setVisibleSizes,
    measureMode,
    setMeasureMode,
    labels,
    fit,
    containerRef,
  } = useViewer();
  const { sizes, baseSize, name, unit, snapshots } = pattern;
  const [open, setOpen] = useState(true);
  // Closed at first where it would cover most of the pattern.
  useEffect(() => {
    const width = containerRef.current?.clientWidth;
    if (width && width < 2 * MAX_WIDTH) setOpen(false);
  }, [containerRef]);
  const stitches = snapshots.flatMap((s) => s.stitches);
  // Many documents have no seams or topstitches.
  const layers = [
    ...LAYERS,
    ...(stitches.some((s) => s.kind === 'seam') ? (['sewing'] as const) : []),
    ...(stitches.some((s) => s.kind === 'topstitch') ? (['topstitching'] as const) : []),
  ];

  const toggle = (key: keyof DisplayOptions) => (
    <label key={key} style={row}>
      <input
        type="checkbox"
        checked={options[key]}
        onChange={(e) => {
          const { checked } = e.target;
          setOptions((o) => ({ ...o, [key]: checked }));
        }}
      />
      {labels.options[key]}
    </label>
  );
  const toggleSize = (size: string): void =>
    setVisibleSizes((current) => {
      const next = new Set(current);
      if (!next.delete(size)) next.add(size);
      return next;
    });

  return (
    <div
      style={{
        position: 'absolute',
        top: 12,
        left: 12,
        maxWidth: MAX_WIDTH,
        maxHeight: 'calc(100% - 24px)',
        overflow: 'auto',
        boxSizing: 'border-box',
        padding: '10px 12px',
        borderRadius: 10,
        background: THEME.surface,
        boxShadow: '0 2px 12px rgb(15 23 42 / 0.16)',
        fontSize: 12,
        lineHeight: 1.5,
        userSelect: 'none',
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        title={open ? labels.collapse : labels.expand}
        onClick={() => setOpen((o) => !o)}
        style={{ ...button, ...row, gap: 8, width: '100%', borderWidth: 0, padding: 0, fontWeight: 600 }}
      >
        <span aria-hidden="true" style={{ fontSize: 10, color: THEME.muted }}>
          {open ? '▾' : '▸'}
        </span>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
        <span style={{ marginLeft: 'auto', fontWeight: 400, color: THEME.muted }}>{unit}</span>
      </button>

      {open && (
        <>
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            <button type="button" style={button} title={`${labels.fit} (F)`} onClick={() => fit()}>
              {labels.fit}
            </button>
            <button
              type="button"
              aria-pressed={measureMode}
              title={`${labels.measure} (M)`}
              onClick={() => setMeasureMode((on) => !on)}
              style={
                measureMode
                  ? { ...button, background: THEME.accent, borderColor: THEME.accent, color: THEME.background }
                  : button
              }
            >
              {labels.measure}
            </button>
          </div>

          {sizes.length > 1 && (
            <ControlsSection title={labels.grading}>
              {toggle('grading')}
              {options.grading && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                  {sizes.map((size) => {
                    const active = visibleSizes.has(size);
                    return (
                      <button
                        key={size}
                        type="button"
                        aria-pressed={active}
                        title={labels.size(size, size === baseSize)}
                        onClick={() => toggleSize(size)}
                        style={{
                          ...button,
                          ...row,
                          gap: 4,
                          borderRadius: 999,
                          padding: '1px 8px 1px 5px',
                          fontSize: 11,
                          fontWeight: size === baseSize ? 700 : 400,
                          color: active ? 'inherit' : THEME.muted,
                        }}
                      >
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: active ? sizeColor(size, sizes) : THEME.border,
                          }}
                        />
                        {size}
                      </button>
                    );
                  })}
                </div>
              )}
            </ControlsSection>
          )}

          {children}

          <ControlsSection title={labels.layers}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 10 }}>{layers.map(toggle)}</div>
            {options.sewing && stitches.some((s) => s.source === 'derived' || s.source === 'inferred') && (
              <div style={{ marginTop: 3, fontSize: 11, color: THEME.muted }}>{labels.uncertainSeams}</div>
            )}
          </ControlsSection>
        </>
      )}
    </div>
  );
}
