import path from 'node:path';
import { buildSync } from 'esbuild';
import { createApp } from './server/app.ts';
import { CaseStore } from './server/store.ts';

const browserProtocolBundle = buildSync({
  entryPoints: [path.resolve('src/protocol/browser-entry.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['es2022'],
  write: false,
  minify: false,
}).outputFiles[0]?.text ?? '';

const app = createApp({
  store: new CaseStore('/tmp/veilseal-vercel-demo'),
  protocolBundleJs: browserProtocolBundle,
  readOnly: true,
});

export default app;
