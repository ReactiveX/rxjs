// @ts-check
// Type tests: checks the `// $ExpectType` and `// $ExpectError` assertions in packages/rxjs/spec-dtslint
// against the built declaration files (run `pnpm build` first).
import expectType from 'eslint-plugin-expect-type/configs/recommended';
import tseslint from 'typescript-eslint';

export default tseslint.config({
  files: ['packages/rxjs/spec-dtslint/**/*.ts'],
  ignores: ['packages/rxjs/spec-dtslint/index.d.ts'],
  extends: [expectType],
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: {
      project: './packages/rxjs/spec-dtslint/tsconfig.json',
      tsconfigRootDir: import.meta.dirname,
    },
  },
});
