import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import type { AnyOpfDocument } from '@open-patterns/opf';
import { CameraContext, ViewerContext, type ViewerState } from './context.js';
import { infoAt, isOn, sameTarget, targetOf } from './elements.js';
import { emptyBox, union, type Box, type Pt } from './geometry.js';
import { locate, type ElementPlace } from './locate.js';
import { mergeLabels, type LabelOverrides } from './labels.js';
import { prepareStyle } from './prepare.js';
import { THEME } from './theme.js';
import {
  DEFAULT_DISPLAY_OPTIONS,
  type Camera,
  type DisplayOptions,
  type ElementInfo,
  type ElementTarget,
  type PieceStyleFunction,
  type SelectionMode,
} from './types.js';
import { useControlled } from './useControlled.js';
import { useViewport, type CameraProps, type FitOptions } from './useViewport.js';

export interface PatternCanvasProps extends CameraProps {
  /** A valid OPF document. Pass the same object as long as it does not change. */
  data: AnyOpfDocument;
  /**
   * Says that it is still the same document, for hosts that edit it: the view, the sizes and the
   * selection start again when this changes, instead of with every new `data`.
   */
  documentKey?: string | number;

  /** Layers, drawn in this order. SVG in document coordinates, but with y down: use `-y`. */
  children?: ReactNode;
  /** HTML on top of the drawing, such as `Pin`, `ControlsPanel` or your own toolbar. */
  overlay?: ReactNode;
  /** More space that "fit" shows, for layers that draw outside of the pattern. SVG coordinates. */
  extent?: Box;

  /** The layers that are shown, when the host has this state. */
  options?: DisplayOptions;
  /** What to show at first; the rest is `DEFAULT_DISPLAY_OPTIONS`. */
  defaultOptions?: Partial<DisplayOptions>;
  onOptionsChange?: (options: DisplayOptions) => void;
  /** The sizes that are shown while `grading` is on. Default: all. */
  visibleSizes?: ReadonlySet<string>;
  onVisibleSizesChange?: (sizes: ReadonlySet<string>) => void;
  measureMode?: boolean;
  onMeasureModeChange?: (on: boolean) => void;

  /** What a click selects. Default `none`. */
  selectionMode?: SelectionMode;
  /** Ctrl, Cmd or Shift and a click add to the selection. */
  multiSelect?: boolean;
  selection?: readonly ElementTarget[];
  defaultSelection?: readonly ElementTarget[];
  onSelectionChange?: (selection: readonly ElementTarget[]) => void;
  /** Elements that look hovered, for example those hovered in a list of the host. */
  highlighted?: readonly ElementTarget[];

  /** Called when another element is hovered, with null when none is. */
  onHover?: (info: ElementInfo | null) => void;
  /** Called with null for a click beside the pattern. */
  onElementClick?: (info: ElementInfo | null, event: MouseEvent) => void;
  /** For a menu of your own; call `event.preventDefault()`. */
  onElementContextMenu?: (info: ElementInfo | null, event: MouseEvent) => void;

  /** The look of single pieces. */
  pieceStyle?: PieceStyleFunction;
  /** Default: the `color-scheme` of the page. */
  theme?: 'light' | 'dark';
  labels?: LabelOverrides;
  /**
   * When the wheel and touch belong to the viewer. In a page that scrolls, use `focused`: the page
   * scrolls until the viewer is clicked. Ctrl and the wheel always zoom. Default `always`.
   */
  captureScroll?: 'always' | 'focused';
  /** Keys work while the viewer has the focus. Default true. */
  keyboardShortcuts?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** What a host can tell the viewer to do, with a `ref`. */
export interface PatternViewerHandle {
  /**
   * Zooms to the pieces that the targets are on, to an area in SVG coordinates, or to everything. An area
   * without a size, such as the box of a point, only moves the view.
   */
  fit: (what?: readonly ElementTarget[] | Box, options?: FitOptions) => void;
  /** Zooms around the middle; 2 makes everything twice as large. */
  zoomBy: (factor: number) => void;
  getCamera: () => Camera;
  /**
   * The area that is seen beside `fitPadding`, in SVG coordinates. `fit(area, { margin: 0 })` shows it
   * again, in a viewer of any size; a camera shows more or less there.
   */
  getView: () => Box;
  /**
   * The element of the pattern at the `clientX` and `clientY` of an event, also below your own layers.
   * Only elements that are shown and react to the pointer are found.
   */
  elementAt: (clientX: number, clientY: number) => ElementInfo | null;
  /** Where an element is in `data`, or null when it is not there. See `locate` in `/drawing`. */
  locate: (target: ElementTarget) => ElementPlace | null;
  /** From the `clientX` and `clientY` of an event to document coordinates. */
  toDocument: (clientX: number, clientY: number) => Pt;
  /** From document coordinates to `clientX` and `clientY`. */
  toClient: (point: Pt) => Pt;
}

const GRID_STEPS = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100, 250, 500, 1000];
const CLICK_TOLERANCE_PX = 4;
const KEY_PAN_PX = 60;
const NONE: readonly ElementTarget[] = [];

const isTyping = (target: EventTarget): boolean =>
  target instanceof Element &&
  target.matches('textarea, select, [contenteditable], input:not([type=checkbox], [type=radio], [type=button])');

/** Pan, zoom, selection and the state of a viewer. What it shows are its layers. */
export const PatternCanvas = forwardRef<PatternViewerHandle, PatternCanvasProps>(function PatternCanvas(props, ref) {
  const { data, documentKey, children, overlay, extent, selectionMode = 'none', multiSelect = false } = props;
  const {
    highlighted = NONE,
    pieceStyle,
    theme,
    keyboardShortcuts = true,
    captureScroll = 'always',
    className,
    style,
  } = props;

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pattern = useMemo(() => prepareStyle(data), [data]);
  const byKey = useMemo(() => new Map(pattern.snapshots.map((s) => [s.key, s])), [pattern]);
  const labels = useMemo(() => mergeLabels(props.labels), [props.labels]);

  const [options, setOptions] = useControlled(
    props.options,
    () => ({ ...DEFAULT_DISPLAY_OPTIONS, ...props.defaultOptions }),
    props.onOptionsChange,
  );
  const [visibleSizes, setVisibleSizes] = useControlled<ReadonlySet<string>>(
    props.visibleSizes,
    () => new Set(pattern.sizes),
    props.onVisibleSizesChange,
  );
  const [measureMode, setMeasureMode] = useControlled(props.measureMode, false, props.onMeasureModeChange);
  const [selection, setSelection] = useControlled(
    props.selection,
    props.defaultSelection ?? NONE,
    props.onSelectionChange,
  );
  const [hover, setHover] = useState<ElementInfo | null>(null);

  // With another document, start again with what the host does not have.
  const identity = documentKey ?? data;
  const hostHas = useRef({ sizes: false, selection: false });
  hostHas.current = { sizes: props.visibleSizes !== undefined, selection: props.selection !== undefined };
  const shownIdentity = useRef(identity);
  useEffect(() => {
    if (shownIdentity.current === identity) return;
    shownIdentity.current = identity;
    if (!hostHas.current.sizes) setVisibleSizes(new Set(pattern.sizes));
    if (!hostHas.current.selection) setSelection(NONE);
  }, [identity, pattern, setVisibleSizes, setSelection]);

  // The hovered element can disappear without the pointer leaving it.
  useEffect(() => setHover(null), [pattern, options, visibleSizes, measureMode]);

  // Report changes only, and not again when the host passes a new function.
  const { onHover } = props;
  const onHoverRef = useRef(onHover);
  const reported = useRef<ElementInfo | null>(null);
  useEffect(() => {
    onHoverRef.current = onHover;
  });
  useEffect(() => {
    if (reported.current === hover) return;
    reported.current = hover;
    onHoverRef.current?.(hover);
  }, [hover]);

  // ---------------------------------------------------------------- view

  const everything = useMemo(() => (extent ? union(pattern.bbox, extent) : pattern.bbox), [pattern, extent]);
  // Hosts may write the extent inline, so compare what is in it and not the object.
  const extentKey = extent && [extent.minX, extent.minY, extent.maxX, extent.maxY].join(' ');
  const fitKey = useMemo(() => ({ identity, extentKey }), [identity, extentKey]);
  const viewport = useViewport(containerRef, everything, fitKey, props);
  const { camera, viewBox: box, fitTo, panBy, zoomAt } = viewport;

  const isShown = useCallback(
    ({ size, isDefault }: { size: string; isDefault: boolean }): boolean =>
      options.grading ? visibleSizes.has(size) : isDefault,
    [options.grading, visibleSizes],
  );
  // The default size of a piece comes first, so that its fill is below the other sizes.
  const shown = useMemo(() => {
    const visible = pattern.snapshots.filter(isShown);
    return [...visible.filter((s) => s.isDefault), ...visible.filter((s) => !s.isDefault)];
  }, [pattern, isShown]);

  const fit = useCallback(
    (what?: readonly ElementTarget[] | Box, options?: FitOptions): void => {
      if (!what) return void fitTo(everything, options);
      if ('minX' in what) return void fitTo(what, options);
      const pieces = shown.filter((s) => what.some((t) => isOn(t, s)));
      fitTo(
        pieces.reduce((b, s) => union(b, s.bbox), emptyBox()),
        options,
      );
    },
    [fitTo, everything, shown],
  );

  const elementAt = useCallback(
    (clientX: number, clientY: number): ElementInfo | null => {
      const svg = svgRef.current;
      const root = svg?.getRootNode() as Partial<DocumentOrShadowRoot> | undefined;
      for (const element of root?.elementsFromPoint?.(clientX, clientY) ?? []) {
        const info = svg!.contains(element) && infoAt(element, byKey);
        if (info) return info;
      }
      return null;
    },
    [byKey],
  );
  /** What a click is about. A layer can leave it to what is below. */
  const infoOf = ({ target, clientX, clientY }: MouseEvent): ElementInfo | null =>
    (target as Element).closest('[data-opf-through]') ? elementAt(clientX, clientY) : infoAt(target, byKey);

  const middle = (): Pt => {
    const rect = containerRef.current?.getBoundingClientRect();
    return { x: (rect?.left ?? 0) + (rect?.width ?? 0) / 2, y: (rect?.top ?? 0) + (rect?.height ?? 0) / 2 };
  };
  const zoomBy = (factor: number): void => {
    const { x, y } = middle();
    zoomAt(x, y, factor);
  };
  useImperativeHandle(ref, () => ({
    fit,
    zoomBy,
    getCamera: () => camera,
    getView: () => viewport.freeBox,
    elementAt,
    locate: (target) => locate(pattern, target),
    toDocument: viewport.toDocument,
    toClient: (point) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const { x, y } = viewport.toViewer(point);
      return { x: x + (rect?.left ?? 0), y: y + (rect?.top ?? 0) };
    },
  }));

  // React listens to the wheel passively, but the page must not scroll.
  const [focused, setFocused] = useState(false);
  const captures = captureScroll === 'always' || focused;
  const wheel = useRef({ zoomAt, captures });
  useEffect(() => {
    wheel.current = { zoomAt, captures };
  });
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent): void => {
      if (!wheel.current.captures && !e.ctrlKey) return;
      e.preventDefault();
      wheel.current.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0018)));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  // ---------------------------------------------------------------- pointer

  /** The pointers that are down, for dragging with one and zooming with two. */
  const pointers = useRef(new Map<number, Pt>());
  const moved = useRef(false);

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>): void => {
    if (e.button !== 0 && e.button !== 1) return;
    if (pointers.current.size === 0) moved.current = false;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>): void => {
    const from = pointers.current.get(e.pointerId);
    if (!from) return;
    // The button was released where the viewer did not hear of it, such as in a menu.
    if (e.buttons === 0) return handlePointerEnd(e);
    const to = { x: e.clientX, y: e.clientY };
    if (!moved.current) {
      if (Math.hypot(to.x - from.x, to.y - from.y) <= CLICK_TOLERANCE_PX && pointers.current.size === 1) return;
      moved.current = true;
      setHover(null);
      e.currentTarget.style.cursor = 'grabbing';
    }
    // From here on, the drag goes on outside of the viewer, and nothing in it is hovered or clicked.
    for (const id of pointers.current.keys()) {
      if (!e.currentTarget.hasPointerCapture(id)) e.currentTarget.setPointerCapture(id);
    }
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, to);
    if (!other) return panBy(to.x - from.x, to.y - from.y);
    // The middle of the two fingers moves by half of what the one moves.
    panBy((to.x - from.x) / 2, (to.y - from.y) / 2);
    const distance = (p: Pt): number => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
    zoomAt((to.x + other.x) / 2, (to.y + other.y) / 2, distance(to) / distance(from));
  };

  const handlePointerEnd = (e: PointerEvent<SVGSVGElement>): void => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) e.currentTarget.style.cursor = '';
  };

  const handlePointerOver = (e: PointerEvent): void => {
    if (pointers.current.size && moved.current) return;
    setHover(infoAt(e.target, byKey));
  };

  /** The click that ends a drag is none. */
  const handleClickCapture = (e: MouseEvent): void => {
    if (moved.current) e.stopPropagation();
  };

  const handleClick = (e: MouseEvent): void => {
    const info = infoOf(e);
    if (selectionMode !== 'none') {
      const target = info && targetOf(info, selectionMode);
      const add = multiSelect && (e.ctrlKey || e.metaKey || e.shiftKey);
      setSelection((current) => {
        if (!target) return add || !current.length ? current : NONE;
        const has = current.some((t) => sameTarget(t, target));
        if (!add) return has && current.length === 1 ? current : [target];
        return has ? current.filter((t) => !sameTarget(t, target)) : [...current, target];
      });
    }
    props.onElementClick?.(info, e);
  };

  const handleKeyDown = (e: KeyboardEvent): void => {
    // Leave the shortcuts of the browser alone, such as Ctrl+F, and text fields of the host.
    if (!keyboardShortcuts || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    const pan = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (pan) {
      if (e.target !== e.currentTarget) return;
      e.preventDefault();
      return panBy(pan[0] * KEY_PAN_PX, pan[1] * KEY_PAN_PX);
    }
    const key = e.key.toLowerCase();
    if (key === 'm') setMeasureMode((on) => !on);
    else if (key === 'f' || key === '0') fit();
    else if (key === '+' || key === '=') zoomBy(1.25);
    else if (key === '-') zoomBy(0.8);
    else if (key === 'escape' && measureMode) setMeasureMode(false);
    else if (key === 'escape' && selection.length) setSelection(NONE);
  };

  // ---------------------------------------------------------------- rendering

  const uiScale = 1.2 ** Math.round(Math.log(Math.max(camera.scale, 1e-9)) / Math.log(1.2));
  const state = useMemo(
    (): ViewerState => ({
      pattern,
      shown,
      isShown,
      options,
      setOptions,
      visibleSizes,
      setVisibleSizes,
      hover,
      highlighted,
      selection,
      setSelection,
      measureMode,
      setMeasureMode,
      pieceStyle,
      labels,
      fit,
      elementAt,
      uiScale,
      keyboardShortcuts,
      containerRef,
    }),
    [
      pattern,
      shown,
      isShown,
      options,
      setOptions,
      visibleSizes,
      setVisibleSizes,
      hover,
      highlighted,
      selection,
      setSelection,
      measureMode,
      setMeasureMode,
      pieceStyle,
      labels,
      fit,
      elementAt,
      uiScale,
      keyboardShortcuts,
    ],
  );

  const gridPx = (GRID_STEPS.find((step) => step * camera.scale >= 32) ?? 1000) * camera.scale;
  const origin = viewport.toViewer({ x: 0, y: 0 });

  return (
    <ViewerContext.Provider value={state}>
      <CameraContext.Provider value={viewport}>
        <div
          ref={containerRef}
          className={className}
          role="group"
          aria-label={labels.viewer(pattern.name)}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={(e) => setFocused(e.currentTarget.contains(e.relatedTarget))}
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            overflow: 'hidden',
            ...(theme && { colorScheme: theme }),
            // Colors are inherited as they are computed, so a theme needs its own.
            color: THEME.text,
            fontFamily: THEME.font,
            backgroundColor: THEME.background,
            backgroundImage: `radial-gradient(circle, ${THEME.grid} 1px, transparent 1.4px)`,
            backgroundSize: `${gridPx}px ${gridPx}px`,
            backgroundPosition: `${origin.x % gridPx}px ${origin.y % gridPx}px`,
            ...style,
          }}
        >
          <svg
            ref={svgRef}
            width="100%"
            height="100%"
            viewBox={`${box.minX} ${box.minY} ${box.maxX - box.minX} ${box.maxY - box.minY}`}
            style={{ display: 'block', touchAction: captures ? 'none' : 'pan-y', userSelect: 'none' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onPointerOver={handlePointerOver}
            onPointerLeave={(e) => {
              setHover(null);
              // Without the capture, this is a press that did not become a drag.
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) handlePointerEnd(e);
            }}
            onClickCapture={handleClickCapture}
            onClick={handleClick}
            onDoubleClick={() => !measureMode && fit()}
            onContextMenu={(e) => props.onElementContextMenu?.(infoOf(e), e)}
          >
            {children}
          </svg>
          {overlay}
        </div>
      </CameraContext.Provider>
    </ViewerContext.Provider>
  );
});
