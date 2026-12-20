import fs from 'node:fs';
import path from 'node:path';
import { createApp } from './server/app.ts';
import { CaseStore } from './server/store.ts';

const browserProtocolBundle = fs.readFileSync(path.resolve('public/protocol.bundle.js'), 'utf8');

const app = createApp({
  store: new CaseStore('/tmp/veilseal-vercel-demo'),
  protocolBundleJs: browserProtocolBundle,
  readOnly: true,
});

export default app;
