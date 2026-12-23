import { PatternViewer } from '@open-patterns/opf-react';
import { large } from '../patterns/large';

export default function Large() {
  return <PatternViewer data={large} selectionMode="element" captureScroll="focused" />;
}
