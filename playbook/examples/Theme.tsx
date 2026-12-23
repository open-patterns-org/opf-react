import { type CSSProperties } from 'react';
import { PatternViewer, type PieceStyleFunction } from '@open-patterns/opf-react';
import { tee } from '../patterns/tee';

const blueprint = {
  '--opf-background': '#0b2a4a',
  '--opf-grid': '#1d4470',
  '--opf-ink': '#e8f1fb',
  '--opf-accent': '#ffd166',
  '--opf-surface': '#0f3560',
} as CSSProperties;

const GROUPS: Record<string, string> = { body: '#1f5f8b', sleeve: '#2a7f79', band: '#8a5a83' };

const pieceStyle: PieceStyleFunction = ({ classification }) => ({
  fill: GROUPS[classification?.group ?? ''],
});

export default function Theme() {
  return (
    <PatternViewer
      data={tee}
      theme="dark"
      style={blueprint}
      pieceStyle={pieceStyle}
      defaultOptions={{ grading: false }}
      captureScroll="focused"
    />
  );
}
