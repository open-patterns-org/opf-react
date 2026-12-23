/** What the built package imports. Needs dist/. */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

function packagesOf(entry: string): string[] {
  const packages = new Set<string>();
  const seen = new Set<string>();
  const visit = (url: URL): void => {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    for (const [, from] of readFileSync(url, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      if (!from.startsWith('.')) packages.add(from);
      else visit(new URL(from, url));
    }
  };
  visit(new URL(`../dist/${entry}`, import.meta.url));
  return [...packages].sort();
}

it('the viewer needs only React and the taxonomy', () =>
  expect(packagesOf('index.js')).toEqual(['@open-patterns/opf/taxonomy', 'react', 'react/jsx-runtime']));
it('the drawing functions need nothing', () => expect(packagesOf('drawing.js')).toEqual([]));
