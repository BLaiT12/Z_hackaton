import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import {
  connectLightClient,
  deriveAccountInfo,
  DEFAULT_LIGHTWALLETD_URL,
  DEFAULT_NETWORK,
} from '../chain/client.ts';

export interface LocalWalletFile {
  network: 'testnet' | 'mainnet';
  birthdayHeight: number;
  createdAt: string;
  mnemonic: string;
  relayAddress: string;
  relayUfvk: string;
}

export function getDataDir(): string {
  return path.resolve(process.env.VEILSEAL_DATA_DIR || '.data');
}

export function getWalletPath(): string {
  return path.join(getDataDir(), 'wallet.json');
}

export function loadLocalWallet(): LocalWalletFile | null {
  const p = getWalletPath();
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8')) as LocalWalletFile;
}

async function main() {
  const dataDir = getDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  const walletPath = getWalletPath();

  const existing = loadLocalWallet();
  if (existing) {
    console.log('Wallet already initialized at:', walletPath);
    console.log('Network:', existing.network);
    console.log('Birthday height:', existing.birthdayHeight);
    console.log('Relay address (account 0):', existing.relayAddress);
    return;
  }

  console.log('Connecting to lightwalletd:', DEFAULT_LIGHTWALLETD_URL);
  const light = await connectLightClient(DEFAULT_LIGHTWALLETD_URL, DEFAULT_NETWORK);
  const info = await light.getServerInfo();
  const tip = await light.getTip();
  console.log('Connected:', info.vendor, info.version, '| chain:', info.chainName ?? info.networkIdentity, '| tip height:', tip.height);

  const mnemonic = generateMnemonic(wordlist, 256);
  const acct0 = await deriveAccountInfo(light.network, mnemonic, 0);

  const data: LocalWalletFile = {
    network: DEFAULT_NETWORK,
    birthdayHeight: Math.max(1, tip.height - 20),
    createdAt: new Date().toISOString(),
    mnemonic,
    relayAddress: acct0.address,
    relayUfvk: acct0.ufvk,
  };

  fs.writeFileSync(walletPath, JSON.stringify(data, null, 2), { mode: 0o600 });
  console.log('Created a local testnet wallet. Its mnemonic is stored unencrypted in .data/wallet.json; protect or remove this file to protect the wallet.');
  console.log('Birthday height:', data.birthdayHeight);
  console.log('Relay receiving address (account 0):');
  console.log(data.relayAddress);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((err) => {
    console.error('Setup failed:', err);
    process.exit(1);
  });
}
