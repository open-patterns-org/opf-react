import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/space-grotesk';
import './style.css';
import { lazy, StrictMode, Suspense, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import basicCode from './examples/Basic.tsx?code';
import commentsCode from './examples/Comments.tsx?code';
import customLayerCode from './examples/CustomLayer.tsx?code';
import largeCode from './examples/Large.tsx?code';
import openFileCode from './examples/OpenFile.tsx?code';
import ownControlsCode from './examples/OwnControls.tsx?code';
import ownViewerCode from './examples/OwnViewer.tsx?code';
import selectionCode from './examples/Selection.tsx?code';
import themeCode from './examples/Theme.tsx?code';

interface Example {
  id: string;
  title: string;
  text: ReactNode;
  code: string;
  Component: ComponentType;
}

const EXAMPLES: Example[] = [
  {
    id: 'viewer',
    title: 'Show a pattern',
    text: (
      <>
        Give <code>PatternViewer</code> an OPF document and a parent element with a size. Click the pattern, then scroll
        to zoom. Drag to pan, press <kbd>F</kbd> to fit and <kbd>M</kbd> to measure.
      </>
    ),
    code: basicCode,
    Component: lazy(() => import('./examples/Basic')),
  },
  {
    id: 'controls',
    title: 'Use your own controls',
    text: (
      <>
        Layers, sizes, measuring, selection and camera can all live in your state. Pass the value and its change
        handler; leave them out and the viewer keeps the state itself.
      </>
    ),
    code: ownControlsCode,
    Component: lazy(() => import('./examples/OwnControls')),
  },
  {
    id: 'selection',
    title: 'Select and find pieces',
    text: (
      <>
        A click selects a piece; hold <kbd>Ctrl</kbd>, <kbd>Cmd</kbd> or <kbd>Shift</kbd> for several. The list
        highlights a piece while you point at it, and a click zooms to it.
      </>
    ),
    code: selectionCode,
    Component: lazy(() => import('./examples/Selection')),
  },
  {
    id: 'theme',
    title: 'Match your design',
    text: (
      <>
        The viewer follows the color scheme of the page, unless you set <code>theme</code>. Its colors are CSS
        variables, and <code>pieceStyle</code> colors single pieces, here by their classification.
      </>
    ),
    code: themeCode,
    Component: lazy(() => import('./examples/Theme')),
  },
  {
    id: 'layer',
    title: 'Draw your own layer',
    text: (
      <>
        Children of the viewer are SVG in the coordinates of the pattern, with y pointing down. <code>uiScale</code>{' '}
        keeps lines and text at the same size on the screen.
      </>
    ),
    code: customLayerCode,
    Component: lazy(() => import('./examples/CustomLayer')),
  },
  {
    id: 'comments',
    title: 'Pin comments to the pattern',
    text: (
      <>
        A <code>Pin</code> places HTML at a point of the pattern and stays there when the view moves. Click a piece to
        add a note.
      </>
    ),
    code: commentsCode,
    Component: lazy(() => import('./examples/Comments')),
  },
  {
    id: 'parts',
    title: 'Build your own viewer',
    text: (
      <>
        <code>PatternViewer</code> is a <code>PatternCanvas</code> with the usual parts. Combine the canvas with only
        the layers you need, and write the rest with <code>useViewer</code> and <code>useCamera</code>.
      </>
    ),
    code: ownViewerCode,
    Component: lazy(() => import('./examples/OwnViewer')),
  },
  {
    id: 'open',
    title: 'Open a file',
    text: (
      <>
        View your own OPF or ASTM/AAMA DXF file. It is read in your browser and not uploaded. The DXF file is converted
        with dxf2opf.
      </>
    ),
    code: openFileCode,
    Component: lazy(() => import('./examples/OpenFile')),
  },
  {
    id: 'large',
    title: 'Large patterns',
    text: <>18 generated pieces in 15 sizes, all shown at once, about as much as a graded jacket.</>,
    code: largeCode,
    Component: lazy(() => import('./examples/Large')),
  },
];

const REPOSITORY = 'https://github.com/open-patterns-org/opf-react';

/** Loads and mounts an example when it comes close to the screen. Its place has a fixed height. */
function Stage({ Component }: { Component: ComponentType }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: '400px' },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="stage">
      <Suspense>{near && <Component />}</Suspense>
    </div>
  );
}

/** The section that is being read. */
function useCurrentSection(): string {
  const [current, setCurrent] = useState(EXAMPLES[0].id);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const entered = entries.find((entry) => entry.isIntersecting);
        if (entered) setCurrent(entered.target.id);
        else if (scrollY < innerHeight / 2) setCurrent(EXAMPLES[0].id);
      },
      { rootMargin: '-30% 0px -65% 0px' },
    );
    document.querySelectorAll('main section').forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);
  return current;
}

function Playbook() {
  const current = useCurrentSection();
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <a className="brand" href="https://open-patterns.org/">
          <img src="./favicon.svg" alt="" width="22" height="22" />
          OPF
        </a>
        <span>Pattern viewer</span>
        <a className="gh" href={REPOSITORY}>
          GitHub
        </a>
      </header>
      <div className="page">
        <nav aria-label="Examples">
          <ol>
            {EXAMPLES.map(({ id, title }) => (
              <li key={id}>
                <a href={`#${id}`} aria-current={current === id ? 'true' : undefined}>
                  {title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <main id="main">
          <h1>Pattern viewer playbook</h1>
          <p className="lead">
            opf-react shows garment patterns in the Open Pattern Format, and gives you the parts to build your own
            viewer. Every example here runs the code below it.
          </p>
          <pre className="install">
            <code>npm install @open-patterns/opf-react react</code>
          </pre>
          {EXAMPLES.map(({ id, title, text, code, Component }) => (
            <section key={id} id={id} tabIndex={-1} aria-labelledby={`${id}-title`}>
              <h2 id={`${id}-title`}>{title}</h2>
              <p>{text}</p>
              <Stage Component={Component} />
              <div className="code" dangerouslySetInnerHTML={{ __html: code }} />
            </section>
          ))}
          <p>
            All properties are described in the <a href={`${REPOSITORY}#readme`}>README</a>.
          </p>
        </main>
      </div>
      <footer className="site-footer">
        <a href="https://open-patterns.org/">Open Patterns</a>
        <a href="https://open-patterns.org/legal-notice/">Legal notice</a>
        <a href="https://open-patterns.org/privacy/">Privacy</a>
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Playbook />
  </StrictMode>,
);
