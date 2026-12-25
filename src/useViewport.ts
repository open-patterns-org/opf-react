import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { CameraState } from './context.js';
import { boxValid, type Box, type Pt } from './geometry.js';
import type { Camera } from './types.js';
import { useControlled } from './useControlled.js';

/** Part of the viewer that "fit" leaves free. */
const MARGIN = 0.08;

export interface FitOptions {
  /** The part of the viewer that stays free around it, from 0 to 1. Default 0.08. */
  margin?: number;
}

export interface Viewport extends CameraState {
  /** The part of the drawing that is seen, for the SVG. */
  viewBox: Box;
  /** The part that `fitPadding` leaves, which `fitTo` without a margin restores. */
  freeBox: Box;
  fitTo: (box: Box, options?: FitOptions) => Camera | undefined;
  panBy: (dx: number, dy: number) => void;
  zoomAt: (clientX: number, clientY: number, factor: number) => void;
}

/** Space in pixels that something else covers. */
export interface Padding {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export interface CameraProps {
  /** Space that "fit" leaves free, such as for a toolbar. Not where that would be over half of the viewer. */
  fitPadding?: Padding;
  /** Where the view is, when the host has it. */
  camera?: Camera;
  /** Where the view starts. Without it, the pattern is fitted. */
  defaultCamera?: Camera;
  onCameraChange?: (camera: Camera) => void;
}

/**
 * @param content What "fit" shows, in SVG coordinates.
 * @param fitKey When this changes, the content is fitted.
 */
export function useViewport(
  containerRef: RefObject<HTMLElement | null>,
  content: Box,
  fitKey: object,
  { camera: controlled, defaultCamera, onCameraChange, fitPadding = {} }: CameraProps,
): Viewport {
  const [camera, setCamera] = useControlled(controlled, defaultCamera ?? { x: 0, y: 0, scale: 1 }, onCameraChange);
  const [{ width, height }, setSize] = useState({ width: 1, height: 1 });

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      if (contentRect.width > 0 && contentRect.height > 0) {
        setSize({ width: contentRect.width, height: contentRect.height });
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [containerRef]);

  const { top = 0, right = 0, bottom = 0, left = 0 } = fitPadding;
  const [padLeft, padRight] = left + right > width / 2 ? [0, 0] : [left, right];
  const [padTop, padBottom] = top + bottom > height / 2 ? [0, 0] : [top, bottom];

  const scaleFor = useCallback(
    (box: Box, margin = MARGIN): number => {
      const w = Math.max(box.maxX - box.minX, 1e-6);
      const h = Math.max(box.maxY - box.minY, 1e-6);
      return Math.min((width - padLeft - padRight) / w, (height - padTop - padBottom) / h) * (1 - margin);
    },
    [width, height, padLeft, padRight, padTop, padBottom],
  );

  const latestCamera = useRef(camera);
  latestCamera.current = camera;

  const fitTo = useCallback(
    (box: Box, { margin }: FitOptions = {}): Camera | undefined => {
      if (!boxValid(box)) return undefined;
      // Something without a size, such as a point, says where to look but not how closely.
      const isPoint = Math.max(box.maxX - box.minX, box.maxY - box.minY) < 1e-6;
      const scale = isPoint ? latestCamera.current.scale : scaleFor(box, margin);
      const next = {
        x: (box.minX + box.maxX + (padRight - padLeft) / scale) / 2,
        y: 0 - (box.minY + box.maxY + (padBottom - padTop) / scale) / 2,
        scale,
      };
      setCamera(next);
      return next;
    },
    [scaleFor, setCamera, padLeft, padRight, padTop, padBottom],
  );

  // Fit when the size is known and the content is new. While nobody moves the view, it stays fitted when
  // the size changes too. A camera of the host is left alone.
  const fitted = useRef<{ key: object | null; space?: string; camera?: Camera }>({
    key: controlled || defaultCamera ? fitKey : null,
  });
  const space = [width, height, padLeft, padRight, padTop, padBottom].join(' ');
  useEffect(() => {
    if (width <= 1) return;
    const { key, space: before, camera: last } = fitted.current;
    const resized = before !== space && last === latestCamera.current;
    if (key === fitKey && !resized) return;
    fitted.current = { key: fitKey, space, camera: controlled ? undefined : fitTo(content) };
  }, [width, space, content, fitKey, controlled, fitTo]);

  const panBy = useCallback(
    (dx: number, dy: number) => setCamera((c) => ({ ...c, x: c.x - dx / c.scale, y: c.y + dy / c.scale })),
    [setCamera],
  );

  /** Pixels from the middle of the viewer. */
  const fromMiddle = useCallback(
    (clientX: number, clientY: number): Pt => {
      const rect = containerRef.current?.getBoundingClientRect();
      return { x: clientX - (rect?.left ?? 0) - width / 2, y: clientY - (rect?.top ?? 0) - height / 2 };
    },
    [containerRef, width, height],
  );

  const zoomAt = useCallback(
    (clientX: number, clientY: number, factor: number) => {
      const p = fromMiddle(clientX, clientY);
      const reference = boxValid(content) ? scaleFor(content) : 1;
      setCamera((c) => {
        const scale = Math.min(Math.max(c.scale * factor, reference * 0.05), reference * 800);
        // The point under the pointer stays where it is.
        const by = 1 / c.scale - 1 / scale;
        return scale === c.scale ? c : { x: c.x + p.x * by, y: c.y - p.y * by, scale };
      });
    },
    [fromMiddle, content, scaleFor, setCamera],
  );

  return useMemo(() => {
    const { x, y, scale } = camera;
    const [w, h] = [width / 2 / scale, height / 2 / scale];
    return {
      camera,
      width,
      height,
      viewBox: { minX: x - w, minY: -y - h, maxX: x + w, maxY: -y + h },
      freeBox: {
        minX: x - w + padLeft / scale,
        minY: -y - h + padTop / scale,
        maxX: x + w - padRight / scale,
        maxY: -y + h - padBottom / scale,
      },
      toViewer: (p) => ({ x: width / 2 + (p.x - x) * scale, y: height / 2 - (p.y - y) * scale }),
      toDocument: (clientX, clientY) => {
        const p = fromMiddle(clientX, clientY);
        return { x: x + p.x / scale, y: y - p.y / scale };
      },
      fitTo,
      panBy,
      zoomAt,
    };
  }, [camera, width, height, padLeft, padRight, padTop, padBottom, fromMiddle, fitTo, panBy, zoomAt]);
}
