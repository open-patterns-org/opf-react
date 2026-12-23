import { useEffect, useRef } from 'react';
import { useCamera, useViewer } from './context.js';
import { THEME } from './theme.js';

/** The position of the pointer, and how to measure. */
export function Readout() {
  const { containerRef, measureMode, labels, pattern } = useViewer();
  const { toDocument } = useCamera();
  const boxRef = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const { unit } = pattern;

  // Written to the page directly, because it changes with every move.
  useEffect(() => {
    const container = containerRef.current;
    const write = (text: string): void => {
      if (!ref.current || !boxRef.current) return;
      ref.current.textContent = text;
      boxRef.current.style.opacity = text || measureMode ? '1' : '0';
    };
    const digits = unit === 'inch' ? 3 : 1;
    const onMove = (e: globalThis.PointerEvent): void => {
      const { x, y } = toDocument(e.clientX, e.clientY);
      write(`x ${x.toFixed(digits)}  y ${y.toFixed(digits)} ${unit}`);
    };
    const onLeave = (): void => write('');
    if (!ref.current?.textContent) onLeave();
    container?.addEventListener('pointermove', onMove);
    container?.addEventListener('pointerleave', onLeave);
    return () => {
      container?.removeEventListener('pointermove', onMove);
      container?.removeEventListener('pointerleave', onLeave);
    };
  }, [containerRef, toDocument, unit, measureMode]);

  return (
    <div
      ref={boxRef}
      style={{
        position: 'absolute',
        right: 10,
        bottom: 8,
        display: 'flex',
        gap: 12,
        fontSize: 11,
        fontVariantNumeric: 'tabular-nums',
        color: THEME.muted,
        background: THEME.surface,
        borderRadius: 5,
        padding: '2px 7px',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      {measureMode && <span style={{ color: THEME.measure }}>{labels.measureHint}</span>}
      <span ref={ref} />
    </div>
  );
}
