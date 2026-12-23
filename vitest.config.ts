import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.{ts,tsx}'],
    exclude: ['test/helpers.ts', 'test/fixtures/**'],
  },
});
