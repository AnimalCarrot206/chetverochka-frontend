import { existsSync } from 'node:fs';
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(projectRoot, '../chetverochka-backend/docs/openapi.json');
const target = resolve(projectRoot, 'contracts/openapi.json');

if (!existsSync(source)) {
  console.error(
    'OpenAPI snapshot not found at ../chetverochka-backend/docs/openapi.json. Run pnpm openapi:export in the backend repository first.',
  );
  process.exit(1);
}

await mkdir(dirname(target), { recursive: true });
await copyFile(source, target);
console.log(`OpenAPI snapshot copied to ${target}`);
