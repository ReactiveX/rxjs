/**
 * Global setup for the unit tests (loaded by vitest via `setupFiles`).
 */
import * as chai from 'chai';
import sinonChai from 'sinon-chai';

if (!(Symbol as any).observable) {
  (Symbol as any).observable = Symbol('Symbol.observable polyfill from RxJS Testing');
}

/** Node has no requestAnimationFrame; emulate a 60fps frame clock for animationFrameScheduler tests. */
if (!globalThis.requestAnimationFrame) {
  let lastTime = 0;
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) => {
    const currTime = Date.now();
    const timeToCall = Math.max(0, 16 - (currTime - lastTime));
    lastTime = currTime + timeToCall;
    return setTimeout(() => callback(currTime + timeToCall), timeToCall) as unknown as number;
  };
  globalThis.cancelAnimationFrame = (id: number) => clearTimeout(id);
}

chai.use(sinonChai);
