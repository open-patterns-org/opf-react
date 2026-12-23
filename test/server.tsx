/** Without a DOM, like on a server. */
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PatternViewer } from '../src/index.js';
import { tee } from './helpers.js';

it('renders on a server', () => {
  expect(typeof window).toBe('undefined');
  const html = renderToString(<PatternViewer data={tee()} />);
  expect(html).toContain('Crew-neck T-shirt');
  expect(html).not.toMatch(/NaN|undefined/);
});
