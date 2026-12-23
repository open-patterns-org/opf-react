import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { codeToHtml } from 'shiki';
import { defineConfig, type Plugin } from 'vite';

const path = (relative: string): string => fileURLToPath(new URL(relative, import.meta.url));

/** `import html from './File.tsx?code'`: so the code on the page is the code that runs. */
const highlightedCode: Plugin = {
  name: 'highlighted-code',
  enforce: 'pre',
  async load(id) {
    if (!id.endsWith('?code')) return;
    const file = id.slice(0, -'?code'.length);
    this.addWatchFile(file);
    const html = await codeToHtml((await readFile(file, 'utf8')).trim(), {
      lang: 'tsx',
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: 'light-dark()',
    });
    return `export default ${JSON.stringify(html)}`;
  },
};

export default defineConfig({
  // Works in any folder of a website.
  base: './',
  plugins: [highlightedCode, react()],
  // The source instead of dist/, so that changes show at once.
  resolve: {
    alias: {
      '@open-patterns/opf-react/drawing': path('../src/drawing.ts'),
      '@open-patterns/opf-react': path('../src/index.ts'),
    },
  },
  build: { outDir: path('../playbook-dist'), emptyOutDir: true },
});
