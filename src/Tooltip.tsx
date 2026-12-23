import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { describeClassification, describeSource } from './classification.js';
import { useViewer } from './context.js';
import type { Labels } from './labels.js';
import type { ElementInfo } from './types.js';

// React 18 warns about useLayoutEffect on a server.
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * HTML next to the pointer, in the look of the tooltip. Keep it in `overlay` all the time, and give it
 * children when there is something to say: it has to know where the pointer is.
 */
export function PointerLabel({ children }: { children?: ReactNode }) {
  const { containerRef } = useViewer();
  const ref = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0, y: 0 });

  const place = (): void => {
    if (!ref.current) return;
    const { x, y } = pointer.current;
    ref.current.style.transform = `translate(${x + 14}px, ${y + 16}px)`;
  };
  // Not with React's state, because this changes with every move.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onMove = (e: globalThis.PointerEvent): void => {
      const rect = container.getBoundingClientRect();
      pointer.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      place();
    };
    // Before the layers hear of the pointer, so that the first position is right.
    container.addEventListener('pointerover', onMove, true);
    container.addEventListener('pointermove', onMove, true);
    return () => {
      container.removeEventListener('pointerover', onMove, true);
      container.removeEventListener('pointermove', onMove, true);
    };
  }, [containerRef]);
  useBrowserLayoutEffect(place);

  if (children === undefined || children === null || children === false) return null;
  return (
    <div
      ref={ref}
      role="tooltip"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        pointerEvents: 'none',
        background: 'var(--opf-tooltip, rgb(17 24 39 / 0.9))',
        color: 'var(--opf-tooltip-text, #f9fafb)',
        borderRadius: 6,
        padding: '3px 8px',
        fontSize: 11,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </div>
  );
}

/** Says next to the pointer what is hovered. */
export function Tooltip({ children }: { children?: (info: ElementInfo) => ReactNode }) {
  const { hover, labels } = useViewer();
  return <PointerLabel>{hover && (children ? children(hover) : describe(hover, labels))}</PointerLabel>;
}

function describe(info: ElementInfo, labels: Labels): ReactNode {
  const text = info.text ?? info.name;
  const classification = describeClassification(info.classification);
  return (
    <>
      {labels.elements[info.type]}
      {info.notchType && ` (${info.notchType})`}
      {text && ` “${text}”`}
      {describeSource(info.source, info.confidence)}
      <span style={{ opacity: 0.7 }}>
        {` · ${info.pieceName} · ${info.size}`}
        {classification && ` · ${classification}`}
      </span>
    </>
  );
}
