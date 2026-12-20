import {
  accountFromViewingKey,
  accountIndex,
  addresses,
  createLightClient,
  createWalletClient,
  defineNetwork,
  diversifierIndex,
  resolveBirthday,
  txId as asTxId,
  viewing,
} from '@zcashlabs/zcash.js';
import type {
  AccountId,
  LightClient,
  MemorySigner,
  Network,
  TransactionOutput,
  TransactionPolicy,
  WalletClient,
} from '@zcashlabs/zcash.js';
import { createCompatLightTransport } from './lightwalletd-compat.ts';

export const DEFAULT_LIGHTWALLETD_URL = process.env.LIGHTWALLETD_URL || 'https://testnet.zec.rocks:443';
export const DEFAULT_NETWORK = (process.env.ZCASH_NETWORK === 'mainnet' ? 'mainnet' : 'testnet') as 'testnet' | 'mainnet';

const CONFIRMATIONS = {
  trusted: 1,
  untrusted: 1,
  allowZeroConfirmationShielding: false,
} as const;

const OBSERVATION = {
  pollIntervalMs: 5_000,
  maxBufferedUpdates: 16,
} as const;

export const SHIELDED_ONLY_POLICY: TransactionPolicy = {
  spendPools: ['ironwood'],
  transparent: 'disallow',
  changePool: 'ironwood',
  feeRule: 'zip317-standard',
  confirmations: { trusted: 3, untrusted: 3, allowZeroConfirmationShielding: false },
  expiry: { kind: 'offset', blocks: 120 },
  lockExpiryBlocks: 20,
  shieldingThreshold: 10_000n,
  freshness: { mode: 'require-synced', maxLagBlocks: 2 },
};

export const IRONWOOD_ADDRESS_REQUEST = {
  format: 'unified',
  transparent: 'omit',
  sapling: 'omit',
  ironwood: 'require',
} as const;

export async function connectLightClient(
  url: string = DEFAULT_LIGHTWALLETD_URL,
  networkName: 'testnet' | 'mainnet' = DEFAULT_NETWORK,
): Promise<LightClient> {
  const network = await defineNetwork(networkName);
  return createLightClient({
    network,
    transport: createCompatLightTransport(url),
  });
}

export async function openWatchWallet(light: LightClient): Promise<WalletClient> {
  return createWalletClient({
    network: light.network,
    light,
    storage: { kind: 'memory' },
    confirmations: CONFIRMATIONS,
    observation: OBSERVATION,
    recovery: { mode: 'offline' },
  });
}

export function getSpendWalletOptions(light: LightClient) {
  return {
    network: light.network,
    light,
    broadcaster: light,
    storage: { kind: 'memory' },
    // Keep the wallet-level setting aligned with the stricter transaction policy.
    // zcash.js rejects conflicting confirmation values during client creation.
    confirmations: SHIELDED_ONLY_POLICY.confirmations,
    transactionPolicy: SHIELDED_ONLY_POLICY,
    observation: OBSERVATION,
    recovery: { mode: 'offline' },
  } as const;
}

export async function openSpendWallet(light: LightClient): Promise<WalletClient> {
  return createWalletClient(getSpendWalletOptions(light));
}

export interface DerivedAccountInfo {
  accountIndex: number;
  address: string;
  ufvk: string;
}

export async function deriveAccountInfo(
  network: Network,
  mnemonicPhrase: string,
  indexNum: number,
): Promise<DerivedAccountInfo> {
  const wallet = await createWalletClient({
    network,
    storage: { kind: 'memory' },
    confirmations: CONFIRMATIONS,
    observation: OBSERVATION,
    recovery: { mode: 'offline' },
  });
  const mnemonic = new TextEncoder().encode(mnemonicPhrase);
  try {
    const { signer } = await wallet.accounts.import({
      mnemonic,
      accountIndex: accountIndex(indexNum),
      birthday: 'fullScan',
    });
    try {
      const account = await signer.getAccount({
        network,
        selector: { kind: 'derived', accountIndex: accountIndex(indexNum) },
      });
      try {
        const [{ address }, ufvk] = await Promise.all([
          addresses.derive({
            account,
            index: diversifierIndex(0n),
            request: IRONWOOD_ADDRESS_REQUEST,
          }),
          viewing.export({
            account,
            format: 'ufvk',
            acknowledge: 'discloses-viewing-authority',
          }),
        ]);
        return { accountIndex: indexNum, address, ufvk };
      } finally {
        await account.viewing.dispose();
      }
    } finally {
      await signer.dispose();
    }
  } finally {
    mnemonic.fill(0);
    await wallet.close();
  }
}

export async function addressFromUfvk(network: Network, ufvk: string, divIndex = 0n): Promise<string> {
  const account = await accountFromViewingKey({
    network,
    format: 'ufvk',
    encoded: ufvk,
    enabledPools: ['ironwood'],
  });
  try {
    const { address } = await addresses.derive({
      account,
      index: diversifierIndex(divIndex),
      request: IRONWOOD_ADDRESS_REQUEST,
    });
    return address;
  } finally {
    await account.viewing.dispose();
  }
}

export interface DecryptedChainRecord {
  txid: string;
  outputIndex: number;
  amountZat: bigint;
  memoText: string | null;
  address: string | null;
  minedHeight: number | null;
  blockTime: number | null;
  confirmations: number | null;
  rawHex: string | null;
}

function extractMemoText(output: TransactionOutput): string | null {
  if (output.memo.kind === 'text') return output.memo.text;
  if (output.memo.kind === 'binary') {
    return new TextDecoder().decode(output.memo.bytes).replace(/\0+$/, '');
  }
  return null;
}

/**
 * Extracts `time` (protobuf field 4, uint32 varint) from a lightwalletd CompactBlock payload.
 */
function parseCompactBlockTime(encoded: Uint8Array): number | null {
  let pos = 0;
  const readV = (): number => {
    let val = 0;
    let shift = 0;
    while (pos < encoded.length) {
      const b = encoded[pos++]!;
      val += (b & 0x7f) * 2 ** shift;
      if ((b & 0x80) === 0) return val;
      shift += 7;
    }
    throw new Error('Truncated varint in CompactBlock');
  };
  try {
    while (pos < encoded.length) {
      const tag = readV();
      const field = tag >>> 3;
      const wire = tag & 7;
      if (wire === 0) {
        const val = readV();
        if (field === 5) return val;
      } else if (wire === 2) {
        const len = readV();
        pos += len;
      } else if (wire === 1) {
        pos += 8;
      } else if (wire === 5) {
        pos += 4;
      } else {
        break;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export async function getBlockTime(light: LightClient, height: number): Promise<number | null> {
  for await (const block of light.streamCompactBlocks({ fromHeight: height, toHeight: height })) {
    return parseCompactBlockTime(block.encoded);
  }
  return null;
}

/**
 * Independently scans a dedicated case viewing key (UFVK) from `fromHeight` directly against lightwalletd,
 * returning all decrypted shielded outputs without contacting any VeilSeal backend server.
 */
export async function scanViewingKeyRecords(args: {
  ufvk: string;
  fromHeight: number;
  lightwalletdUrl?: string;
  networkName?: 'testnet' | 'mainnet';
}): Promise<{ tipHeight: number; tipHash: string; records: DecryptedChainRecord[] }> {
  const light = await connectLightClient(args.lightwalletdUrl, args.networkName);
  const wallet = await openWatchWallet(light);
  try {
    const birthday = await resolveBirthday({ light, firstScanHeight: args.fromHeight });
    const account = await wallet.accounts.import({
      viewingKey: args.ufvk,
      birthday,
      viewOnly: true,
      name: 'veilseal-verify',
      enabledPools: ['ironwood'],
    });
    const status = await wallet.sync();
    if (!status.targetReached) {
      throw new Error('Light client sync did not reach chain tip');
    }
    const tip = await light.getTip();
    const records: DecryptedChainRecord[] = [];
    let cursor: string | undefined;
    do {
      const page = await wallet.getHistory({
        accountId: account.id,
        limit: 100,
        ...(cursor ? { cursor } : {}),
      });
      for (const item of page.items) {
        const tx = await wallet.getTransaction({ txid: item.txid });
        const pubTx = await light.getTransaction({ txid: item.txid });
        const blockTime =
          item.blockTime ?? (item.minedHeight !== null ? await getBlockTime(light, item.minedHeight) : null);
        const confirmations =
          item.minedHeight !== null ? Math.max(0, tip.height - item.minedHeight + 1) : 0;
        for (const out of tx?.outputs ?? []) {
          if (!out.receivingAccountIds.includes(account.id)) continue;
          if (out.isChange === true) continue;
          records.push({
            txid: item.txid,
            outputIndex: out.outputIndex,
            amountZat: out.value ?? 0n,
            memoText: extractMemoText(out),
            address: out.address,
            minedHeight: item.minedHeight,
            blockTime,
            confirmations,
            rawHex: pubTx ? Buffer.from(pubTx.raw).toString('hex') : null,
          });
        }
      }
      cursor = page.nextCursor ?? undefined;
    } while (cursor);

    return {
      tipHeight: tip.height,
      tipHash: tip.hash,
      records,
    };
  } finally {
    await wallet.close();
  }
}

export async function lookupPublicTransaction(args: {
  txid: string;
  lightwalletdUrl?: string;
  networkName?: 'testnet' | 'mainnet';
}): Promise<{
  txid: string;
  state: string;
  height: number | null;
  confirmations: number | null;
  blockTime: number | null;
  rawByteLength: number;
} | null> {
  const light = await connectLightClient(args.lightwalletdUrl, args.networkName);
  const tx = await light.getTransaction({ txid: asTxId(args.txid) });
  if (!tx) return null;
  const height = tx.observation.inclusion?.height ?? null;
  const blockTime = height !== null ? await getBlockTime(light, height) : null;
  return {
    txid: tx.txid,
    state: tx.observation.state,
    height,
    confirmations: tx.observation.inclusion?.confirmations ?? null,
    blockTime,
    rawByteLength: tx.raw.byteLength,
  };
}

export async function loadSpendAccount(args: {
  light: LightClient;
  wallet: WalletClient;
  mnemonicPhrase: string;
  accountIdx: number;
  firstScanHeight: number;
}): Promise<{ accountId: AccountId; signer: MemorySigner }> {
  const birthday = await resolveBirthday({ light: args.light, firstScanHeight: args.firstScanHeight });
  const mnemonic = new TextEncoder().encode(args.mnemonicPhrase);
  try {
    const created = await args.wallet.accounts.import({
      mnemonic,
      accountIndex: accountIndex(args.accountIdx),
      birthday,
      name: `veilseal-acct-${args.accountIdx}`,
    });
    await args.wallet.accounts.attachSigner({
      accountId: created.account.id,
      signer: created.signer,
    });
    return { accountId: created.account.id, signer: created.signer };
  } finally {
    mnemonic.fill(0);
  }
}
