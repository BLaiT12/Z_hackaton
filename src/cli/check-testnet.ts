import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { connectLightClient, DEFAULT_LIGHTWALLETD_URL, DEFAULT_NETWORK } from '../chain/client.ts';

async function main() {
  if (DEFAULT_NETWORK !== 'testnet') {
    throw new Error('Refusing to check a non-Testnet network. Set ZCASH_NETWORK=testnet.');
  }

  console.log(`Checking public Testnet endpoint ${DEFAULT_LIGHTWALLETD_URL}...`);
  const light = await connectLightClient(DEFAULT_LIGHTWALLETD_URL, 'testnet');
  const [info, tip] = await Promise.all([light.getServerInfo(), light.getTip()]);

  console.log('Testnet connection verified.');
  console.log({
    network: 'testnet',
    endpoint: DEFAULT_LIGHTWALLETD_URL,
    vendor: info.vendor,
    version: info.version,
    chainName: info.chainName ?? info.networkIdentity ?? null,
    tipHeight: tip.height,
    tipHash: tip.hash,
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((err) => {
    console.error('Testnet check failed:', err instanceof Error ? err.message : 'Unknown error');
    process.exit(1);
  });
}
