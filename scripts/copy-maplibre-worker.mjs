// MapLibre v6 loads its web worker from a URL next to its own module, which does not exist once
// Next.js bundles it. Serve the worker from public/ instead (see src/components/treks/trek-map-canvas.tsx).
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const pkgPath = require.resolve('maplibre-gl/package.json');
const { version } = JSON.parse(readFileSync(pkgPath, 'utf8'));
const target = resolve(import.meta.dirname, '..', 'public', 'vendor', 'maplibre');

mkdirSync(target, { recursive: true });
copyFileSync(resolve(dirname(pkgPath), 'dist', 'maplibre-gl-worker.mjs'), resolve(target, `maplibre-gl-worker-${version}.mjs`));
console.log(`Copied maplibre-gl ${version} worker to public/vendor/maplibre/`);
