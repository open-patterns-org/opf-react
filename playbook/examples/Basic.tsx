import { PatternViewer } from '@open-patterns/opf-react';
import { tee } from '../patterns/tee';

export default function Basic() {
  return <PatternViewer data={tee} captureScroll="focused" />;
}
