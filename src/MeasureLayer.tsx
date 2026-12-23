import { useEffect, useState, type PointerEvent } from 'react';
import { useCamera, useViewer } from './context.js';
import { formatLength, type Pt } from './geometry.js';
import { flip } from './prepare.js';
import { THEME } from './theme.js';

const SNAP_RADIUS_PX = 14;

/**
 * Measures between two clicks while `measureMode` is on, and snaps to vertices. It is an example of a
 * tool too: an area above everything that takes the pointer.
 */
export function MeasureLayer() {
  const { measureMode } = useViewer();
  return measureMode ? <MeasureTool /> : null;
}

function MeasureTool() {
  const { shown, pattern, containerRef, keyboardShortcuts } = useViewer();
  const { camera, width, height, toDocument } = useCamera();
  const { scale } = camera;
  const { unit } = pattern;
  const [points, setPoints] = useState<Pt[]>([]);
  const [cursor, setCursor] = useState<{ at: Pt; snap: Pt | null } | null>(null);
  const started = points.length > 0;

  useEffect(() => setPoints([]), [pattern]);

  // The first Esc clears, and only the next one leaves the tool.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !started || !keyboardShortcuts) return;
    const onKeyDown = (e: globalThis.KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setPoints([]);
    };
    container.addEventListener('keydown', onKeyDown, true);
    return () => container.removeEventListener('keydown', onKeyDown, true);
  }, [containerRef, started, keyboardShortcuts]);

  const at = (e: { clientX: number; clientY: number }): { at: Pt; snap: Pt | null } => {
    const p = flip(toDocument(e.clientX, e.clientY));
    let snap: Pt | null = null;
    let nearest = SNAP_RADIUS_PX / scale;
    for (const { snapPoints } of shown) {
      for (const q of snapPoints) {
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < nearest) [nearest, snap] = [d, q];
      }
    }
    return { at: p, snap };
  };

  const [a, second] = points;
  const b = second ?? (a && (cursor?.snap ?? cursor?.at));
  const [w, h] = [width / scale, height / scale];
  return (
    <g>
      <rect
        data-opf-tool="measure"
        x={camera.x - w / 2}
        y={-camera.y - h / 2}
        width={w}
        height={h}
        fill="transparent"
        style={{ cursor: 'crosshair' }}
        onPointerMove={(e: PointerEvent) => setCursor(at(e))}
        onPointerLeave={() => setCursor(null)}
        onClick={(e) => {
          // Measuring does not change the selection.
          e.stopPropagation();
          const { at: p, snap } = at(e);
          // The third click starts again.
          setPoints((current) => [...(current.length === 1 ? current : []), snap ?? p]);
        }}
      />
      <g pointerEvents="none" stroke={THEME.measure} strokeWidth={1.5 / scale} fill="none">
        {cursor?.snap && <circle cx={cursor.snap.x} cy={cursor.snap.y} r={6 / scale} />}
        {a && b && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeDasharray={`${5 / scale} ${3 / scale}`} />}
        {[a, second].map((p, i) => p && <circle key={i} cx={p.x} cy={p.y} r={4 / scale} />)}
      </g>
      {a && b && (
        <g
          pointerEvents="none"
          textAnchor="middle"
          fontSize={13 / scale}
          style={{ paintOrder: 'stroke' }}
          stroke={THEME.background}
          strokeWidth={4 / scale}
          strokeLinejoin="round"
        >
          <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 10 / scale} fontWeight={600} fill={THEME.measure}>
            {formatLength(Math.hypot(b.x - a.x, b.y - a.y), unit)}
          </text>
          <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 + 16 / scale} fontSize={10 / scale} fill={THEME.muted}>
            {`Δx ${formatLength(Math.abs(b.x - a.x), unit)}   Δy ${formatLength(Math.abs(b.y - a.y), unit)}`}
          </text>
        </g>
      )}
    </g>
  );
}
