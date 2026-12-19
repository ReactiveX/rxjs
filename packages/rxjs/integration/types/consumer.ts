// Compiles the published declaration files with `skipLibCheck: false` under each supported TypeScript version.
import { BehaviorSubject, Observable, Subject, combineLatest, firstValueFrom, from, map, of, shareReplay, switchMap } from 'rxjs';
import { ajax } from 'rxjs/ajax';
import { fromFetch } from 'rxjs/fetch';
import { TestScheduler } from 'rxjs/testing';
import { webSocket } from 'rxjs/webSocket';

const state$ = new BehaviorSubject({ count: 0 });
const clicks$ = new Subject<number>();
const doubled$: Observable<number> = state$.pipe(
  map((s) => s.count * 2),
  shareReplay({ bufferSize: 1, refCount: true })
);
const combined$: Observable<[number, number]> = combineLatest([doubled$, clicks$]);
const switched$: Observable<string> = clicks$.pipe(switchMap((n) => of(String(n))));
const first: Promise<number> = firstValueFrom(from([1, 2, 3]));

export { ajax, combined$, first, fromFetch, switched$, TestScheduler, webSocket };
