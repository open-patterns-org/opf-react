import type { CSSProperties, ReactNode } from 'react';
import { useCamera } from './context.js';

export interface PinProps {
  /** Position in document coordinates: y up, in `asset.unit`. */
  x: number;
  y: number;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** HTML at a point of the pattern, such as a comment. It keeps its size when the view zooms. Use it in `overlay`. */
export function Pin({ x, y, children, className, style }: PinProps) {
  const at = useCamera().toViewer({ x, y });
  return (
    <div
      className={className}
      style={{ position: 'absolute', left: 0, top: 0, transform: `translate(${at.x}px, ${at.y}px)`, ...style }}
    >
      {children}
    </div>
  );
}
