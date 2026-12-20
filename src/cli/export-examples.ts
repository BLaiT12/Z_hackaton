import fs from 'node:fs';
import path from 'node:path';
import { buildSimulatedRentalDemoCase } from '../protocol/sample-generator.ts';
import { exportRedactedBundle } from '../protocol/bundle.ts';

const outDir = path.resolve('examples');
fs.mkdirSync(outDir, { recursive: true });

const demo = buildSimulatedRentalDemoCase();
fs.writeFileSync(
  path.join(outDir, 'sandbox-rental-full.veilproof.json'),
  JSON.stringify(demo.bundle, null, 2),
);

const redacted = exportRedactedBundle({
  bundle: demo.bundle,
  redactFieldIndices: new Set(demo.suggestedRedactFields),
  redactTileIndices: new Set(demo.suggestedRedactTiles),
});
fs.writeFileSync(
  path.join(outDir, 'sandbox-rental-redacted.veilproof.json'),
  JSON.stringify(redacted, null, 2),
);

console.log('Exported example bundles to examples/');
