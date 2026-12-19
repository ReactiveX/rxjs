import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@rxjs\/observable$/, replacement: fileURLToPath(new URL('../observable/src/index.ts', import.meta.url)) },
      { find: /^rxjs\/internal\/(.*)$/, replacement: src('internal/$1') },
      { find: /^rxjs\/(ajax|fetch|operators|testing|webSocket)$/, replacement: src('$1/index.ts') },
      { find: /^rxjs$/, replacement: src('index.ts') },
    ],
  },
  test: {
    include: ['spec/**/*-spec.ts'],
    globals: true,
    setupFiles: ['spec/helpers/setup.ts'],
    pool: 'forks',
    execArgv: ['--expose-gc'],
    testTimeout: 5000,
  },
});
