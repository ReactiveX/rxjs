// Copies the repository-wide license and code of conduct into every package before publishing.
import { copyFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const packagesDir = join(root, 'packages');

for (const name of readdirSync(packagesDir)) {
  const dir = join(packagesDir, name);
  if (!statSync(dir).isDirectory()) continue;
  for (const file of ['LICENSE.txt', 'CODE_OF_CONDUCT.md']) {
    copyFileSync(join(root, file), join(dir, file));
  }
}
