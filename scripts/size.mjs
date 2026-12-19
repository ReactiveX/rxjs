#!/usr/bin/env node
// Bundle size: RxJS 8 (this repo's ESM build) vs the 7.8.2 baseline.
//
//   pnpm build && pnpm size [--json out.json]
//
// Each scenario is bundled with esbuild (minified, ES2022, ESM) and measured raw and gzipped (level 9).
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import * as esbuild from 'esbuild';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('..', import.meta.url));

export const SCENARIOS = {
  'Observable only': ['Observable'],
  Subject: ['Subject'],
  'BehaviorSubject + map + filter': ['BehaviorSubject', 'map', 'filter'],
  'typical app (16 APIs)': [
    'BehaviorSubject',
    'Subject',
    'Observable',
    'of',
    'from',
    'combineLatest',
    'map',
    'filter',
    'switchMap',
    'takeUntil',
    'tap',
    'catchError',
    'debounceTime',
    'distinctUntilChanged',
    'shareReplay',
    'firstValueFrom',
  ],
  'everything in rxjs': '*',
};

const LIBRARIES = {
  '7.8.2': join(dirname(require.resolve('rxjs-7/package.json')), 'dist/esm/index.js'),
  '8.x': join(root, 'packages/rxjs/dist/esm/index.js'),
};

const { values } = parseArgs({ options: { json: { type: 'string' } } });

async function measure(entry, names) {
  const contents =
    names === '*'
      ? `import * as rx from 'rxjs'; console.log(rx);`
      : `import { ${names.join(', ')} } from 'rxjs'; console.log(${names.join(', ')});`;
  const result = await esbuild.build({
    stdin: { contents, resolveDir: root },
    bundle: true,
    minify: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    logLevel: 'silent',
    alias: { rxjs: entry },
    // RxJS 8's ESM build imports @rxjs/observable from the workspace.
    nodePaths: [join(root, 'packages/rxjs/node_modules')],
  });
  const code = result.outputFiles[0].contents;
  return { min: code.length, gzip: gzipSync(code, { level: 9 }).length };
}

const [base, next] = Object.keys(LIBRARIES);
const rows = [];
for (const [name, names] of Object.entries(SCENARIOS)) {
  const a = await measure(LIBRARIES[base], names);
  const b = await measure(LIBRARIES[next], names);
  rows.push({ name, [base]: a, [next]: b, change: b.gzip / a.gzip - 1 });
}

const n = (x) => x.toLocaleString('en-US');
const pct = (x) => `${x > 0 ? '+' : ''}${(x * 100).toFixed(0)}%`;
console.log(`| Import set | ${base} min / gzip (bytes) | ${next} min / gzip (bytes) | gzip change |`);
console.log('| --- | ---: | ---: | ---: |');
for (const r of rows) {
  console.log(`| ${r.name} | ${n(r[base].min)} / ${n(r[base].gzip)} | ${n(r[next].min)} / ${n(r[next].gzip)} | ${pct(r.change)} |`);
}
if (values.json) writeFileSync(values.json, JSON.stringify(rows, null, 2));
