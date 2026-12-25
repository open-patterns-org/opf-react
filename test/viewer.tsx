// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PatternCanvas,
  PatternViewer,
  PiecesLayer,
  Pin,
  useCamera,
  useViewer,
  type ElementInfo,
  type ElementTarget,
  type PatternViewerHandle,
} from '../src/index.js';
import { edited, pieceOf, tee } from './helpers.js';

const doc = tee();
const [WIDTH, HEIGHT] = [800, 600];

beforeEach(() => {
  // There is no layout here, so give the container a size.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private callback: (entries: unknown[]) => void) {}
      observe() {
        this.callback([{ contentRect: { width: WIDTH, height: HEIGHT } }]);
      }
      disconnect() {}
    },
  );
  const captured = new Set<number>();
  Object.assign(Element.prototype, {
    setPointerCapture: (id: number) => captured.add(id),
    hasPointerCapture: (id: number) => captured.has(id),
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const svgOf = (c: HTMLElement) => c.querySelector('svg')!;
const viewOf = (c: HTMLElement) => svgOf(c).getAttribute('viewBox')!;
const outlines = (c: HTMLElement) => c.querySelectorAll('path[stroke-linejoin="round"]');
/** Where an element reacts to the pointer. */
const hit = (c: HTMLElement, key: string) => c.querySelector(`[data-opf-hit="${key}"]`)!;
const areas = (c: HTMLElement) => c.querySelectorAll('[data-opf-hit$="|piece||"]');
const viewer = () => screen.getByRole('group', { name: /^Pattern/ });
const wheel = (c: HTMLElement) =>
  act(() => {
    svgOf(c).dispatchEvent(new WheelEvent('wheel', { deltaY: -300, cancelable: true }));
  });

const FRONT: ElementTarget = { type: 'piece', pieceId: 'front', pieceIndex: 0 };
const BACK: ElementTarget = { type: 'piece', pieceId: 'back', pieceIndex: 1 };

describe('PatternViewer', () => {
  it('shows all sizes, single sizes and only the base size', () => {
    const { container } = render(<PatternViewer data={doc} />);
    expect(outlines(container)).toHaveLength(15);
    fireEvent.click(screen.getByRole('button', { name: 'S' }));
    expect(outlines(container)).toHaveLength(10);
    fireEvent.click(screen.getByLabelText('Show all sizes'));
    expect(outlines(container)).toHaveLength(5);
  });

  it('keeps every piece reachable when the base size is hidden or missing', () => {
    const data = edited((d) => delete pieceOf(d, 'neckband').sizes.M);
    const { container } = render(<PatternViewer data={data} />);
    expect(areas(container)).toHaveLength(5);
    fireEvent.click(screen.getByLabelText('Show all sizes'));
    expect(outlines(container)).toHaveLength(5);
    fireEvent.click(screen.getByLabelText('Show all sizes'));
    fireEvent.click(screen.getByRole('button', { name: 'M' }));
    expect(areas(container)).toHaveLength(5);
  });

  it('marks seams that are not authored', () => {
    const data = edited((d) => Object.assign(d.sewing![0], { source: 'inferred' }));
    const { container } = render(<PatternViewer data={data} defaultOptions={{ grading: false }} />);
    const dash = (source: string) =>
      container.querySelector(`[data-source="${source}"]`)!.getAttribute('stroke-dasharray');
    expect(dash('inferred')).not.toBe(dash('authored'));
    screen.getByText('Dashed seams are derived or inferred.');
  });

  it('can do without its controls, and speaks other languages', () => {
    const { container, rerender } = render(<PatternViewer data={doc} labels={{ options: { notches: 'Knipse' } }} />);
    screen.getByLabelText('Knipse');
    screen.getByLabelText('Drill holes');
    rerender(<PatternViewer data={doc} showControls={false} showReadout={false} showTooltip={false} />);
    expect(viewer().children).toHaveLength(1);
    fireEvent.pointerOver(areas(container)[0]);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});

describe('the state of the host', () => {
  it('decides, when there is one', () => {
    const onOptionsChange = vi.fn();
    const onVisibleSizesChange = vi.fn();
    const onMeasureModeChange = vi.fn();
    const base = render(<PatternViewer data={doc} />);
    const { options } = { options: { grading: true, notches: false } };
    base.unmount();
    const { container } = render(
      <PatternViewer
        data={doc}
        defaultOptions={options}
        visibleSizes={new Set(['S'])}
        measureMode={false}
        {...{ onOptionsChange, onVisibleSizesChange, onMeasureModeChange }}
      />,
    );
    expect(outlines(container)).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'M' }));
    expect(onVisibleSizesChange).toHaveBeenCalledWith(new Set(['S', 'M']));
    expect(outlines(container)).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Measure' }));
    expect(onMeasureModeChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('button', { name: 'Measure' }).getAttribute('aria-pressed')).toBe('false');
    expect(hit(container, '0 S|notch|0|')).toBeNull();
    fireEvent.click(screen.getByLabelText('Notches'));
    expect(onOptionsChange.mock.calls[0][0]).toMatchObject({ grading: true, notches: true });
    expect(hit(container, '0 S|notch|0|')).not.toBeNull();
  });

  it('can include the camera', () => {
    const onCameraChange = vi.fn();
    const camera = { x: 100, y: 50, scale: 2 };
    const { container } = render(<PatternViewer data={doc} camera={camera} onCameraChange={onCameraChange} />);
    expect(viewOf(container)).toBe('-100 -200 400 300');
    expect(onCameraChange).not.toHaveBeenCalled();
    wheel(container);
    expect(onCameraChange.mock.calls[0][0].scale).toBeGreaterThan(2);
    expect(viewOf(container)).toBe('-100 -200 400 300');
  });

  it('does not move the view when the host renders again', () => {
    let rerender = () => {};
    function Host() {
      const [, set] = useState(0);
      rerender = () => set((n) => n + 1);
      return <PatternViewer data={doc} extent={{ minX: -900, minY: -900, maxX: 0, maxY: 0 }} />;
    }
    const { container } = render(<Host />);
    const fitted = viewOf(container);
    wheel(container);
    const zoomed = viewOf(container);
    expect(zoomed).not.toBe(fitted);
    act(() => rerender());
    expect(viewOf(container)).toBe(zoomed);
    fireEvent.keyDown(viewer(), { key: 'f', ctrlKey: true });
    expect(viewOf(container)).toBe(zoomed);
    fireEvent.keyDown(viewer(), { key: 'f' });
    expect(viewOf(container)).toBe(fitted);
  });

  it('starts again with another document, but not with another version of it', () => {
    const next = edited((d) => pieceOf(d, 'front').sizes.M.vertices.forEach((v, i, all) => (all[i] = v * 1.01)));
    const { container, rerender } = render(<PatternViewer data={doc} documentKey="a" />);
    fireEvent.click(screen.getByRole('button', { name: 'S' }));
    wheel(container);
    const zoomed = viewOf(container);
    rerender(<PatternViewer data={next} documentKey="a" />);
    expect(viewOf(container)).toBe(zoomed);
    expect(outlines(container)).toHaveLength(10);
    rerender(<PatternViewer data={next} documentKey="b" />);
    expect(viewOf(container)).not.toBe(zoomed);
    expect(outlines(container)).toHaveLength(15);
  });
});

describe('a view that nobody has moved', () => {
  it('is not fitted again when the host renders again', () => {
    const onCameraChange = vi.fn();
    let rerender = () => {};
    function Host() {
      const [, set] = useState({});
      rerender = () => set({});
      const extent = { minX: -900, minY: -900, maxX: 0, maxY: 0 };
      return (
        <PatternViewer data={doc} extent={extent} onCameraChange={(camera) => (onCameraChange(camera), set(camera))} />
      );
    }
    render(<Host />);
    const calls = onCameraChange.mock.calls.length;
    expect(calls).toBeLessThanOrEqual(2);
    act(() => rerender());
    expect(onCameraChange).toHaveBeenCalledTimes(calls);
  });

  it('stays where it is while the document is edited', () => {
    const next = edited((d) => pieceOf(d, 'front').sizes.M.vertices.forEach((v, i, all) => (all[i] = v * 2)));
    const { container, rerender } = render(<PatternViewer data={doc} documentKey="a" />);
    const view = viewOf(container);
    rerender(<PatternViewer data={next} documentKey="a" />);
    expect(viewOf(container)).toBe(view);
    rerender(<PatternViewer data={next} documentKey="b" />);
    expect(viewOf(container)).not.toBe(view);
  });
});

describe('hover and selection', () => {
  it('reports what is hovered, once', () => {
    const seen: Array<ElementInfo | null> = [];
    const { container } = render(<PatternViewer data={doc} onHover={(info) => seen.push(info)} />);
    expect(seen).toEqual([]);
    fireEvent.pointerOver(hit(container, '2 M|piece||'));
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({
      type: 'piece',
      pieceId: 'sleeveL',
      size: 'M',
      classification: { group: 'sleeve' },
    });
    expect(screen.getByRole('tooltip').textContent).toBe('Piece · LEFT SLEEVE · M · sleeve / sleeve (inferred, 94 %)');
    fireEvent.pointerOver(svgOf(container));
    expect(seen.at(-1)).toBeNull();
  });

  it('selects pieces, with several at a time when wanted', () => {
    const onSelectionChange = vi.fn();
    const { container } = render(
      <PatternViewer data={doc} selectionMode="piece" multiSelect onSelectionChange={onSelectionChange} />,
    );
    const last = () => onSelectionChange.mock.lastCall![0];
    fireEvent.click(hit(container, '0 M|notch|0|'));
    expect(last()).toEqual([FRONT]);
    fireEvent.click(hit(container, '1 M|piece||'), { ctrlKey: true });
    expect(last()).toEqual([FRONT, BACK]);
    fireEvent.click(hit(container, '0 M|piece||'), { shiftKey: true });
    expect(last()).toEqual([BACK]);
    // Beside the pattern: with a key, one that wants to add more has missed.
    fireEvent.click(svgOf(container), { ctrlKey: true });
    expect(last()).toEqual([BACK]);
    fireEvent.keyDown(viewer(), { key: 'Escape' });
    expect(last()).toEqual([]);
  });

  it('selects elements, and seams with both sides', () => {
    const onSelectionChange = vi.fn();
    const { container } = render(
      <PatternViewer data={doc} selectionMode="element" onSelectionChange={onSelectionChange} />,
    );
    const accented = () => container.querySelectorAll('[data-source][stroke*="--opf-accent"]');
    fireEvent.click(container.querySelector('[data-opf-hit*="|seam|0|first"]')!);
    expect(onSelectionChange).toHaveBeenLastCalledWith([{ type: 'seam', index: 0 }]);
    // Both sides, in three sizes.
    expect(accented()).toHaveLength(6);
    fireEvent.click(hit(container, '0 M|notch|0|'));
    expect(onSelectionChange).toHaveBeenLastCalledWith([{ ...FRONT, type: 'notch', index: 0, size: 'M' }]);
    expect(accented()).toHaveLength(0);
  });

  it('highlights what the host says, by id or by index', () => {
    const accented = (target: ElementTarget) => {
      const { container, unmount } = render(<PatternViewer data={doc} highlighted={[target]} />);
      const count = [...outlines(container)].filter((p) => p.getAttribute('stroke')!.includes('--opf-accent')).length;
      unmount();
      return count;
    };
    expect(accented({ type: 'piece', pieceId: 'front' })).toBe(3);
    expect(accented({ type: 'piece', pieceIndex: 0, size: 'M' })).toBe(1);
    expect(accented({ type: 'piece', pieceId: 'none', pieceIndex: 0 })).toBe(0);
  });

  it('tells about clicks, but not about the end of a drag', () => {
    const onElementClick = vi.fn();
    const onElementContextMenu = vi.fn();
    const { container } = render(<PatternViewer data={doc} {...{ onElementClick, onElementContextMenu }} />);
    const piece = hit(container, '0 M|piece||');
    const press = (to: number) => {
      fireEvent.pointerDown(piece, { pointerId: 1, button: 0, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(piece, { pointerId: 1, buttons: 1, clientX: to, clientY: 10 });
      fireEvent.pointerUp(piece, { pointerId: 1, button: 0, clientX: to, clientY: 10 });
      fireEvent.click(piece, { clientX: to, clientY: 10 });
    };
    press(60);
    expect(onElementClick).not.toHaveBeenCalled();
    press(12);
    expect(onElementClick.mock.calls[0][0]).toMatchObject({ type: 'piece', pieceId: 'front', size: 'M' });
    fireEvent.contextMenu(svgOf(container));
    expect(onElementContextMenu.mock.calls[0][0]).toBeNull();
  });

  it('styles single pieces', () => {
    const { container } = render(
      <PatternViewer
        data={doc}
        defaultOptions={{ grading: false }}
        pieceStyle={(piece) => (piece.id === 'front' ? { fill: 'gold', stroke: 'navy', opacity: 0.5 } : undefined)}
      />,
    );
    const [front, back] = outlines(container);
    expect([front.getAttribute('fill'), front.getAttribute('stroke')]).toEqual(['gold', 'navy']);
    expect(back.getAttribute('fill')).toContain('--opf-piece');
  });
});

describe('the view', () => {
  const drag = { pointerId: 1, buttons: 1, clientY: 10 };

  it('pans, and stops when the drag is cancelled', () => {
    const { container } = render(<PatternViewer data={doc} />);
    const svg = svgOf(container);
    const start = viewOf(container);
    fireEvent.pointerDown(svg, { ...drag, button: 0, clientX: 10 });
    fireEvent.pointerMove(svg, { ...drag, clientX: 60 });
    const panned = viewOf(container);
    expect(panned).not.toBe(start);
    fireEvent.pointerCancel(svg, { pointerId: 1 });
    fireEvent.pointerMove(svg, { ...drag, clientX: 90 });
    expect(viewOf(container)).toBe(panned);
  });

  it('forgets a press that was released elsewhere', () => {
    const { container } = render(<PatternViewer data={doc} />);
    const svg = svgOf(container);
    const start = viewOf(container);
    fireEvent.pointerDown(svg, { ...drag, button: 0, clientX: 10 });
    fireEvent.pointerMove(svg, { ...drag, buttons: 0, clientX: 60 });
    fireEvent.pointerMove(svg, { ...drag, clientX: 90 });
    expect(viewOf(container)).toBe(start);
  });

  it('zooms with two fingers around the point between them', () => {
    const ref = createRef<PatternViewerHandle>();
    const { container } = render(<PatternViewer ref={ref} data={doc} />);
    const svg = svgOf(container);
    const { scale } = ref.current!.getCamera();
    const between = ref.current!.toDocument(300, 200);
    const finger = (pointerId: number, clientX: number) => ({ pointerId, buttons: 1, clientX, clientY: 200 });
    fireEvent.pointerDown(svg, { ...finger(1, 250), button: 0 });
    fireEvent.pointerDown(svg, { ...finger(2, 350), button: 0 });
    fireEvent.pointerMove(svg, finger(1, 200));
    fireEvent.pointerMove(svg, finger(2, 400));
    expect(ref.current!.getCamera().scale / scale).toBeCloseTo(2);
    const after = ref.current!.toDocument(300, 200);
    expect(after.x).toBeCloseTo(between.x);
    expect(after.y).toBeCloseTo(between.y);
  });

  it('goes where the host says, and converts positions', () => {
    const ref = createRef<PatternViewerHandle>();
    render(<PatternViewer ref={ref} data={doc} showControls={false} />);
    const handle = () => ref.current!;
    const all = handle().getCamera();
    act(() => handle().fit([{ type: 'piece', pieceId: 'neckband' }]));
    expect(handle().getCamera().scale).toBeGreaterThan(all.scale);
    act(() => handle().fit({ minX: 0, minY: -100, maxX: 100, maxY: 0 }));
    expect(handle().getCamera()).toMatchObject({ x: 50, y: 50 });
    const at = handle().toClient({ x: 12, y: 34 });
    const back = handle().toDocument(at.x, at.y);
    expect(back.x).toBeCloseTo(12);
    expect(back.y).toBeCloseTo(34);
    act(() => handle().zoomBy(2));
    expect(handle().getCamera().scale).toBeCloseTo((HEIGHT / 100) * 0.92 * 2);
    act(() => handle().fit());
    expect(handle().getCamera()).toEqual(all);
  });
});

it('leaves the wheel to the page until it has the focus', () => {
  const { container } = render(<PatternViewer data={doc} captureScroll="focused" />);
  const start = viewOf(container);
  wheel(container);
  expect(viewOf(container)).toBe(start);
  act(() => viewer().focus());
  wheel(container);
  expect(viewOf(container)).not.toBe(start);
});

it('stays fitted when its size changes, until the view is moved', () => {
  let resize = (_: number) => {};
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: (entries: unknown[]) => void) {
        resize = (width) => act(() => callback([{ contentRect: { width, height: HEIGHT } }]));
      }
      observe() {}
      disconnect() {}
    },
  );
  const ref = createRef<PatternViewerHandle>();
  const { container } = render(<PatternCanvas ref={ref} data={doc} />);
  const scale = () => ref.current!.getCamera().scale;
  resize(800);
  const large = scale();
  resize(300);
  expect(scale()).toBeLessThan(large);
  wheel(container);
  const zoomed = scale();
  resize(800);
  expect(scale()).toBe(zoomed);
});

it('fits beside what covers the viewer, if there is room', () => {
  const middle = (left: number) => {
    const ref = createRef<PatternViewerHandle>();
    const { unmount } = render(<PatternCanvas ref={ref} data={doc} fitPadding={{ left }} />);
    const { x } = ref.current!.toClient({ x: 0, y: 0 });
    const right = ref.current!.toClient({ x: 860, y: 0 }).x;
    unmount();
    return { x, right };
  };
  expect(middle(300).x).toBeGreaterThan(middle(0).x);
  expect(middle(300).right).toBeLessThanOrEqual(WIDTH);
  expect(middle(500)).toEqual(middle(0));
});

describe('measuring', () => {
  it('measures between vertices, and leaves the selection alone', () => {
    const onElementClick = vi.fn();
    const { container } = render(
      <PatternViewer data={doc} defaultOptions={{ grading: false }} onElementClick={onElementClick} />,
    );
    fireEvent.keyDown(viewer(), { key: 'm' });
    const svg = svgOf(container);
    const area = () => container.querySelector('[data-opf-tool="measure"]');
    const [x, y, w, h] = viewOf(container).split(' ').map(Number);
    // The hem of the front goes from (-260, 0) to (260, 0) in size M; click a few pixels beside the ends.
    for (const px of [-260, 260]) {
      const at = { clientX: ((px - x) / w) * WIDTH + 3, clientY: ((0 - y) / h) * HEIGHT - 3 };
      fireEvent.pointerMove(area()!, at);
      fireEvent.click(area()!, at);
    }
    expect(svg.textContent).toContain('520.0 mm');
    expect(onElementClick).not.toHaveBeenCalled();
    fireEvent.keyDown(viewer(), { key: 'Escape' });
    expect(svg.textContent).not.toContain('520.0 mm');
    expect(area()).not.toBeNull();
    fireEvent.keyDown(viewer(), { key: 'Escape' });
    expect(area()).toBeNull();
  });
});

describe('viewers of your own', () => {
  it('draw layers and HTML in document coordinates', () => {
    function Cross() {
      const { shown, uiScale } = useViewer();
      return <circle data-testid="layer" r={5 / uiScale} data-shown={shown.length} />;
    }
    function Scale() {
      return <output>{useCamera().camera.scale}</output>;
    }
    const { container } = render(
      <PatternCanvas
        data={doc}
        camera={{ x: 0, y: 0, scale: 2 }}
        overlay={
          <>
            <Pin x={10} y={20}>
              here
            </Pin>
            <Scale />
          </>
        }
      >
        <PiecesLayer />
        <Cross />
      </PatternCanvas>,
    );
    expect(screen.getByTestId('layer').getAttribute('data-shown')).toBe('15');
    // 10 to the right of the middle and 20 above it, at 2 pixels per mm.
    expect(screen.getByText('here').style.transform).toBe('translate(420px, 260px)');
    expect(screen.getByText('2').tagName).toBe('OUTPUT');
    expect(svgOf(container).querySelectorAll('[data-opf-hit]').length).toBeGreaterThan(0);
  });

  it('are told when a part is used outside of a viewer', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderToStaticMarkup(<PiecesLayer />)).toThrow('inside a PatternViewer');
  });
});

describe('a host', () => {
  /** Says what is at a point, because there is no layout here. */
  const stubPoint = (...elements: Element[]) => {
    Object.assign(document, { elementsFromPoint: () => elements });
  };
  afterEach(() => {
    delete (document as Partial<Document>).elementsFromPoint;
  });

  it('gets the view, and can show it again in a viewer of another size', () => {
    const ref = createRef<PatternViewerHandle>();
    const { unmount } = render(<PatternViewer ref={ref} data={doc} />);
    act(() => ref.current!.zoomBy(3));
    const camera = ref.current!.getCamera();
    const view = ref.current!.getView();
    // The panel covers a part of the 800 pixels.
    expect((view.maxX - view.minX) * camera.scale).toBeCloseTo(WIDTH - 262);
    act(() => ref.current!.fit());
    act(() => ref.current!.fit(view, { margin: 0 }));
    const again = ref.current!.getCamera();
    for (const key of ['x', 'y', 'scale'] as const) expect(again[key]).toBeCloseTo(camera[key], 6);
    unmount();

    const other = createRef<PatternViewerHandle>();
    render(<PatternViewer ref={other} data={doc} showControls={false} />);
    act(() => other.current!.fit(view, { margin: 0 }));
    const wider = other.current!.getView();
    expect(wider.minX).toBeLessThanOrEqual(view.minX + 1e-6);
    expect(wider.maxX).toBeGreaterThanOrEqual(view.maxX - 1e-6);
    expect(wider.maxY - wider.minY).toBeCloseTo(view.maxY - view.minY);
  });

  it('finds the place of an element, and can go there without zooming', () => {
    const ref = createRef<PatternViewerHandle>();
    render(<PatternViewer ref={ref} data={doc} showControls={false} />);
    const notch = ref.current!.locate({ type: 'notch', pieceId: 'front', size: 'M', index: 0 })!;
    const { scale } = ref.current!.getCamera();
    act(() => ref.current!.fit(notch.box));
    const camera = ref.current!.getCamera();
    expect(camera.scale).toBe(scale);
    expect(camera.x).toBeCloseTo(notch.position.x);
    expect(camera.y).toBeCloseTo(notch.position.y);
    expect(ref.current!.locate({ type: 'notch', pieceId: 'front', size: 'M', index: 99 })).toBeNull();
  });

  it('gets the element below a layer, for which a click can be too', () => {
    const ref = createRef<PatternViewerHandle>();
    const onElementClick = vi.fn();
    const onSelectionChange = vi.fn();
    const { container } = render(
      <PatternViewer ref={ref} data={doc} selectionMode="element" {...{ onElementClick, onSelectionChange }}>
        <rect data-testid="opaque" />
        <rect data-testid="through" data-opf-through="" />
      </PatternViewer>,
    );
    const notch = hit(container, '0 M|notch|0|');
    stubPoint(document.body, screen.getByTestId('through'), notch, hit(container, '0 M|piece||'));
    expect(ref.current!.elementAt(1, 1)).toMatchObject({ type: 'notch', pieceId: 'front', size: 'M', index: 0 });
    fireEvent.click(screen.getByTestId('through'));
    expect(onElementClick.mock.lastCall![0]).toMatchObject({ type: 'notch', index: 0 });
    expect(onSelectionChange).toHaveBeenLastCalledWith([expect.objectContaining({ type: 'notch', size: 'M' })]);
    fireEvent.click(screen.getByTestId('opaque'));
    expect(onElementClick.mock.lastCall![0]).toBeNull();
    stubPoint(document.body);
    expect(ref.current!.elementAt(1, 1)).toBeNull();
  });
});
