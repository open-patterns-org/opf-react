# opf-react

**A React viewer for garment patterns, and the parts to build your own.** opf-react shows [Open Pattern Format (OPF)](https://open-patterns.org/) documents: pieces, graded sizes, seams, topstitches and all points and lines. Use it as it is, or as the base of a viewer with your own layers, controls and tools.

[![npm](https://img.shields.io/npm/v/@open-patterns/opf-react)](https://www.npmjs.com/package/@open-patterns/opf-react)
[![CI](https://github.com/open-patterns-org/opf-react/actions/workflows/ci.yml/badge.svg)](https://github.com/open-patterns-org/opf-react/actions/workflows/ci.yml)
[![OPF 0.5.0](https://img.shields.io/badge/OPF-0.5.0-1f7a8c)](https://open-patterns.org/spec/)
[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-555)](LICENSE)

![A T-shirt pattern in three sizes in the viewer](docs/viewer.png)

## Use

```bash
npm install @open-patterns/opf-react react
```

```tsx
import { PatternViewer } from '@open-patterns/opf-react';

<div style={{ height: 600 }}>
  <PatternViewer data={document} />
</div>;
```

The viewer fills its parent element, which needs a height. `data` is a valid OPF document; check files from elsewhere with `validate` from [`@open-patterns/opf`](https://www.npmjs.com/package/@open-patterns/opf), and convert DXF files with [dxf2opf](https://github.com/open-patterns-org/dxf2opf). Pass the same object as long as the document does not change.

Drag to pan, and scroll or pinch to zoom. Keys: `F` fits the pattern, `M` measures, `+` and `-` zoom, the arrows pan, `Esc` clears.

The **[playbook](https://open-patterns-org.github.io/opf-react/)** has live examples with their code: your own controls, selection, themes, layers, comments and opening files. Their source is in [`playbook/`](playbook/examples).

## Properties

All of these are optional.

| State | |
| --- | --- |
| `options`, `defaultOptions`, `onOptionsChange` | Which layers are shown (`DisplayOptions`) |
| `visibleSizes`, `onVisibleSizesChange` | Which sizes are shown, as a `Set`. All sizes are in `data.sizes`, the base size in `data.style.baseSize` |
| `measureMode`, `onMeasureModeChange` | Whether the measuring tool is on |
| `selection`, `defaultSelection`, `onSelectionChange` | Selected elements, as `ElementTarget`s |
| `camera`, `defaultCamera`, `onCameraChange` | Where the view is: the point in the middle, and the pixels per unit |

Pass the value to keep the state yourself, or leave it out and only listen to the changes.

| Interaction | |
| --- | --- |
| `selectionMode` | What a click selects: `none` (default), `piece` or `element` |
| `multiSelect` | Ctrl, Cmd or Shift and a click add to the selection |
| `highlighted` | Elements to emphasize, such as the one hovered in your list |
| `onHover`, `onElementClick`, `onElementContextMenu` | Called with an `ElementInfo`, or `null` beside the pattern |
| `captureScroll` | `focused` lets the page scroll until the viewer is clicked; `always` is the default |
| `keyboardShortcuts` | `false` turns the keys off |

| Look | |
| --- | --- |
| `theme` | `light` or `dark`; without it, the `color-scheme` of the page |
| `pieceStyle` | A function that returns `fill`, `stroke` and `opacity` for a piece |
| `showControls`, `showTooltip`, `showReadout` | `false` hides the part |
| `controls` | More sections for the panel; see `ControlsSection` |
| `renderTooltip` | What the tooltip says about an `ElementInfo` |
| `labels` | Your texts, for example to translate the viewer |
| `className`, `style` | For the outer element |

| Content | |
| --- | --- |
| `children` | SVG layers on top of the pattern |
| `overlay` | HTML on top of the drawing |
| `extent` | More area that "fit" shows, for layers that draw outside of the pattern |
| `fitPadding` | Space in pixels that "fit" leaves free, such as for a toolbar |
| `documentKey` | For editors: a new `data` with the same key keeps the view, the sizes and the selection |

With a `ref`, you can tell and ask the viewer more:

| Method | |
| --- | --- |
| `fit(what?, { margin }?)` | Zooms to the pieces of targets, to an area, or to everything |
| `zoomBy(factor)` | Zooms around the middle |
| `getCamera()` | The point in the middle and the scale |
| `getView()` | The area that is seen. `fit(area, { margin: 0 })` shows it again, in a viewer of any size |
| `elementAt(clientX, clientY)` | The element there, also below your own layers |
| `locate(target)` | The `position` and the `box` of an element, or `null` when it is not in the document |
| `toDocument()`, `toClient()` | Between the page and document coordinates |

### Naming elements

An `ElementTarget` says which elements you mean, and what you leave out matches everything:

```ts
{ type: 'piece', pieceId: 'front' } // the piece in all sizes
{ type: 'notch', pieceId: 'front', size: 'M', index: 0 }
{ type: 'seam', index: 3 } // both sides
```

The `index` is the place in the array of the document, so it can mean another notch after an edit. When you store a target, store the `position` too, and compare it with that of `locate()` later.

Pieces without an `id` are named by `pieceIndex`. The `ElementInfo` of an event can be used as a target for exactly that element in that size; `targetOf(info)` is what a click selects.

## Colors

Set these CSS variables on the viewer or anything around it. Their defaults follow the color scheme.

`--opf-background`, `--opf-grid`, `--opf-ink` (outlines), `--opf-piece` (areas), `--opf-accent` (hover and selection), `--opf-surface` (panel), `--opf-text`, `--opf-muted`, `--opf-border`, `--opf-measure`, `--opf-tooltip`, `--opf-tooltip-text`, `--opf-font`

The colors of sizes and of element types carry meaning and stay the same in all themes. `sizeColor(size, sizes)` gives you the color of a size for your own legend.

## Your own viewer

`PatternViewer` is a `PatternCanvas` with the usual parts. Combine them differently, or add your own:

```tsx
<PatternCanvas data={document} overlay={<MyToolbar />}>
  <PiecesLayer />
  <MyLayer />
  <MeasureLayer />
</PatternCanvas>
```

| Part | |
| --- | --- |
| `PatternCanvas` | Pan, zoom, selection and the state |
| `PiecesLayer`, `MeasureLayer` | The layers, as `children` |
| `ControlsPanel`, `Tooltip`, `Readout` | The controls, in `overlay` |
| `Pin` | HTML at a point of the pattern, in `overlay` |
| `PointerLabel` | HTML next to the pointer, for tooltips of your own layers |
| `useViewer()` | The state and what changes it. It does not change while the view moves |
| `useCamera()` | The position of the view, which changes with every move |

A layer can handle its own events. A click on it is a click beside the pattern. Call `stopPropagation()` when the viewer should not hear of it, or give the element the attribute `data-opf-through` when the click is for what is below.

`@open-patterns/opf-react/drawing` has the functions that turn a document into SVG paths. They do not need React.

### Coordinates

OPF documents have y pointing up, and SVG has it pointing down:

- **Layers draw SVG**, so y points down: `children`, areas such as `extent`, `getView()` and the `box` of `locate()`, and everything from `/drawing` and `useViewer().pattern` that does not say otherwise. Use `flip` to convert a point.
- **Everything else is as in the document**: `camera`, `Pin`, the `position` of `ElementInfo` and `locate()`, `toDocument`, `toClient` and `toViewer`.

## Versions

opf-react reads OPF 0.5.0 and 0.4.0 documents. Its major and minor version follow the OPF version it shows: 0.5.x shows OPF 0.5. The patch number belongs to the package. It works with React 18 and later, and renders on a server. Browsers have to support `light-dark()`: Chrome and Edge 123, Firefox 120, Safari 17.5 or later.

## Development

```bash
npm install
npm test                 # builds, then runs the tests
npm run typecheck
npm run playbook         # the examples, with the source of the viewer
npm run playbook:build   # the examples as a static page in playbook-dist/
```

`OPF_CORPUS=<folder> npm test` also draws every `.opf.json` file in a folder. Use it for real patterns, which must not be committed. The patterns in this repository are synthetic.

## License

[Apache 2.0](LICENSE). Copyright PixaScale GmbH.

opf-react is part of [Open Patterns](https://open-patterns.org/), with the [specification](https://github.com/open-patterns-org/open-pattern-format), [`@open-patterns/opf`](https://www.npmjs.com/package/@open-patterns/opf), [opf-cli](https://github.com/open-patterns-org/opf-cli), [dxf2opf](https://github.com/open-patterns-org/dxf2opf), [opf2dxf](https://github.com/open-patterns-org/opf2dxf) and [opf2svg](https://github.com/open-patterns-org/opf2svg).
