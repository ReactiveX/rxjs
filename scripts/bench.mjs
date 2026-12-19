#!/usr/bin/env node
// Runtime benchmarks: RxJS 8 (this repo's build) vs the 7.8.2 baseline.
//
//   pnpm build && pnpm bench [--rounds 5] [--filter mergeMap] [--json out.json]
//
// Each round runs every library in a fresh child process, interleaved, and each case reports the
// lower quartile of 60 timed runs after 30 warmup runs. The table shows the median across rounds.
// Expect about 10% noise on shared CI machines; treat smaller differences as a tie.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';

const require = createRequire(import.meta.url);
const self = fileURLToPath(import.meta.url);

export const LIBRARIES = {
  '7.8.2': () => require.resolve('rxjs-7'),
  '8.x': () => fileURLToPath(new URL('../packages/rxjs/dist/cjs/index.js', import.meta.url)),
};

if (process.argv[2] === '--worker') {
  await worker(process.argv[3], process.argv[4]);
} else {
  main();
}

function main() {
  const { values } = parseArgs({
    options: { rounds: { type: 'string', default: '5' }, filter: { type: 'string' }, json: { type: 'string' } },
  });
  const rounds = Number(values.rounds);
  const results = Object.fromEntries(Object.keys(LIBRARIES).map((name) => [name, []]));
  for (let round = 0; round < rounds; round++) {
    for (const [name, resolve] of Object.entries(LIBRARIES)) {
      const child = spawnSync(process.execPath, ['--expose-gc', self, '--worker', resolve(), values.filter ?? ''], {
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
      });
      if (child.status !== 0) {
        process.stderr.write(child.stderr);
        throw new Error(`benchmark worker for ${name} failed`);
      }
      results[name].push(JSON.parse(child.stdout.trim().split('\n').pop()));
    }
    process.stderr.write(`round ${round + 1}/${rounds} done\n`);
  }
  const median = (xs) => {
    const s = [...xs].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  };
  const [base, next] = Object.keys(LIBRARIES);
  const rows = Object.keys(results[base][0]).map((name) => {
    const a = median(results[base].map((r) => r[name]));
    const b = median(results[next].map((r) => r[name]));
    return { name, [base]: a, [next]: b, change: b / a - 1 };
  });
  const pct = (x) => `${x > 0 ? '+' : ''}${(x * 100).toFixed(0)}%`;
  console.log(`| Benchmark | ${base} (ms) | ${next} (ms) | Change |`);
  console.log('| --- | ---: | ---: | ---: |');
  for (const r of rows) {
    const flag = r.change > 0.15 ? ' :warning:' : '';
    console.log(`| ${r.name} | ${r[base].toFixed(2)} | ${r[next].toFixed(2)} | ${pct(r.change)}${flag} |`);
  }
  if (values.json) writeFileSync(values.json, JSON.stringify({ rounds, node: process.version, rows }, null, 2));
}

async function worker(entry, only) {
  const rx = await import(pathToFileURL(entry).href);
  const {
    Subject,
    BehaviorSubject,
    ReplaySubject,
    Observable,
    Subscription,
    of,
    from,
    combineLatest,
    map,
    filter,
    take,
    mergeMap,
    switchMap,
    withLatestFrom,
    scan,
    share,
    concatMap,
    distinctUntilChanged,
    bufferCount,
    takeLast,
    zip,
  } = rx.default ?? rx;
  const N = 100000;
  const arr = Array.from({ length: N }, (_, i) => i);
  let sink = 0;
  const add = (x) => {
    sink += typeof x === 'number' ? x : 1;
  };

  const cases = {
    'Subject.next x1 subscriber': () => {
      const s = new Subject();
      s.subscribe(add);
      return () => {
        for (let i = 0; i < N; i++) s.next(i);
      };
    },
    'Subject.next x5 subscribers': () => {
      const s = new Subject();
      for (let i = 0; i < 5; i++) s.subscribe(add);
      return () => {
        for (let i = 0; i < N; i++) s.next(i);
      };
    },
    'BehaviorSubject.next x1': () => {
      const s = new BehaviorSubject(0);
      s.subscribe(add);
      return () => {
        for (let i = 0; i < N; i++) s.next(i);
      };
    },
    'ReplaySubject(1).next x1': () => {
      const s = new ReplaySubject(1);
      s.subscribe(add);
      return () => {
        for (let i = 0; i < N; i++) s.next(i);
      };
    },
    'Subject -> map -> filter (push)': () => {
      const s = new Subject();
      s.pipe(
        map((x) => x + 1),
        filter((x) => x % 2 === 0)
      ).subscribe(add);
      return () => {
        for (let i = 0; i < N; i++) s.next(i);
      };
    },
    'from(array) -> map -> filter': () => {
      const o = from(arr).pipe(
        map((x) => x + 1),
        filter((x) => x % 2 === 0)
      );
      return () => {
        o.subscribe(add);
      };
    },
    'from(array) -> scan -> distinctUntilChanged': () => {
      const o = from(arr).pipe(
        scan((a, x) => a + x, 0),
        distinctUntilChanged()
      );
      return () => {
        o.subscribe(add);
      };
    },
    'subscribe+teardown: of(1).pipe(map,filter,take(1)) x N/10': () => {
      const o = of(1).pipe(
        map((x) => x + 1),
        filter(Boolean),
        take(1)
      );
      return () => {
        for (let i = 0; i < N / 10; i++) o.subscribe(add);
      };
    },
    'subscribe+unsubscribe: subject.pipe(map,filter) x N/10': () => {
      const s = new Subject();
      const o = s.pipe(
        map((x) => x + 1),
        filter(Boolean)
      );
      return () => {
        for (let i = 0; i < N / 10; i++) o.subscribe(add).unsubscribe();
      };
    },
    'new Observable + subscribe x N/10': () => {
      return () => {
        for (let i = 0; i < N / 10; i++)
          new Observable((s) => {
            s.next(i);
            s.complete();
          }).subscribe(add);
      };
    },
    'mergeMap(x => of(x))': () => {
      const o = from(arr).pipe(mergeMap((x) => of(x)));
      return () => {
        o.subscribe(add);
      };
    },
    'concatMap(x => of(x))': () => {
      const o = from(arr).pipe(concatMap((x) => of(x)));
      return () => {
        o.subscribe(add);
      };
    },
    'switchMap(x => of(x))': () => {
      const o = from(arr).pipe(switchMap((x) => of(x)));
      return () => {
        o.subscribe(add);
      };
    },
    'mergeMap 2000 concurrent inner subjects then complete': () => {
      return () => {
        const inners = Array.from({ length: 2000 }, () => new Subject());
        from(inners)
          .pipe(mergeMap((x) => x))
          .subscribe(add);
        for (let i = 0; i < inners.length; i++) {
          inners[i].next(1);
          inners[i].complete();
        }
      };
    },
    'withLatestFrom(a, b)': () => {
      const a = new BehaviorSubject(1),
        b = new BehaviorSubject(2);
      const o = from(arr).pipe(withLatestFrom(a, b));
      return () => {
        o.subscribe(add);
      };
    },
    'combineLatest([a, b]) emissions': () => {
      const a = new Subject(),
        b = new BehaviorSubject(2);
      combineLatest([a, b]).subscribe(add);
      return () => {
        for (let i = 0; i < N; i++) a.next(i);
      };
    },
    'zip(from, from) 10k': () => {
      const small = arr.slice(0, 10000);
      const o = zip(from(small), from(small));
      return () => {
        o.subscribe(add);
      };
    },
    'bufferCount(10)': () => {
      const o = from(arr).pipe(bufferCount(10));
      return () => {
        o.subscribe(add);
      };
    },
    'bufferCount(10, 3)': () => {
      const o = from(arr).pipe(bufferCount(10, 3));
      return () => {
        o.subscribe(add);
      };
    },
    'takeLast(1000)': () => {
      const o = from(arr).pipe(takeLast(1000));
      return () => {
        o.subscribe(add);
      };
    },
    'from(Set iterable)': () => {
      const set = new Set(arr);
      const o = from(set);
      return () => {
        o.subscribe(add);
      };
    },
    'share: subject.pipe(share()) x3 subs push': () => {
      const s = new Subject();
      const o = s.pipe(share());
      o.subscribe(add);
      o.subscribe(add);
      o.subscribe(add);
      return () => {
        for (let i = 0; i < N; i++) s.next(i);
      };
    },
    'Subject 1000 subscribers subscribe/unsubscribe': () => {
      return () => {
        const s = new Subject();
        const subs = [];
        for (let i = 0; i < 1000; i++) subs.push(s.subscribe(add));
        s.next(1);
        for (let i = 0; i < 1000; i++) subs[i].unsubscribe();
      };
    },
    'Subscription add 1000 children + unsubscribe': () => {
      return () => {
        for (let k = 0; k < 20; k++) {
          const p = new Subscription();
          for (let i = 0; i < 1000; i++)
            p.add(
              new Subscription(() => {
                sink++;
              })
            );
          p.unsubscribe();
        }
      };
    },
  };

  const time = (fn) => {
    const t = process.hrtime.bigint();
    fn();
    return Number(process.hrtime.bigint() - t) / 1e6;
  };
  const out = {};
  for (const [name, setup] of Object.entries(cases)) {
    if (only && !name.includes(only)) continue;
    const run = setup();
    for (let i = 0; i < 30; i++) run();
    const samples = [];
    for (let i = 0; i < 60; i++) samples.push(time(run));
    samples.sort((a, b) => a - b);
    out[name] = samples[Math.floor(samples.length * 0.25)];
  }
  if (sink === 0.5) console.error('unreachable');
  console.log(JSON.stringify(out));
}
