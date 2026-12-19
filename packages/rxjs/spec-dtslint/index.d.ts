// The type tests are never executed; they only need `describe` and `it` to exist for type checking.
declare function describe(name: string, fn: () => void): void;
declare function it(name: string, fn: () => void): void;
