/**
 * Adapts a mocha-style `done` callback test to a promise, which is what vitest expects.
 * `done()` resolves the test, `done(err)` fails it, and a synchronous throw fails it.
 *
 * ```ts
 * it('emits async', withDone((done) => {
 *   source$.subscribe({ complete: done });
 * }));
 * ```
 */
export function withDone(fn: (done: (err?: unknown) => void) => void): () => Promise<void> {
  return () =>
    new Promise<void>((resolve, reject) => {
      let called = false;
      const done = (err?: unknown) => {
        if (called) {
          reject(new Error('done() called more than once'));
          return;
        }
        called = true;
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      };
      try {
        fn(done);
      } catch (err) {
        reject(err);
      }
    });
}
