import path from 'node:path';
import { serve } from '@hono/node-server';
import { buildSync } from 'esbuild';
import { createApp } from './app.ts';
import { CaseStore } from './store.ts';

function compileBrowserProtocolBundle(): string {
  const result = buildSync({
    entryPoints: [path.resolve('src/protocol/browser-entry.ts')],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: ['es2022'],
    write: false,
    minify: false,
  });
  return result.outputFiles[0]?.text ?? '';
}

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || '8790');

const store = new CaseStore();
const protocolBundleJs = compileBrowserProtocolBundle();
const app = createApp({ store, protocolBundleJs });

serve({ fetch: app.fetch, hostname: host, port }, (info) => {
  console.log(`VeilSeal running at http://${host}:${info.port}`);
});
