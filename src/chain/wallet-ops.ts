import { parseZec, formatZec } from '@zcashlabs/zcash.js';
import type { Payment } from '@zcashlabs/zcash.js';
import {
  connectLightClient,
  DEFAULT_LIGHTWALLETD_URL,
  DEFAULT_NETWORK,
  loadSpendAccount,
  openSpendWallet,
} from '../chain/client.ts';
import { loadLocalWallet } from '../cli/setup.ts';

export interface RelayStatus {
  address: string;
  birthdayHeight: number;
  tipHeight: number;
  totalZat: string;
  spendableZat: string;
  totalZec: string;
  spendableZec: string;
  unspentNotesCount: number;
}

export async function getRelayWalletStatus(
  lightwalletdUrl: string = DEFAULT_LIGHTWALLETD_URL,
): Promise<RelayStatus> {
  const local = loadLocalWallet();
  if (!local) throw new Error('Local wallet not initialized. Run `npm run setup`.');

  const light = await connectLightClient(lightwalletdUrl, DEFAULT_NETWORK);
  const wallet = await openSpendWallet(light);
  try {
    const { accountId } = await loadSpendAccount({
      light,
      wallet,
      mnemonicPhrase: local.mnemonic,
      accountIdx: 0,
      firstScanHeight: local.birthdayHeight,
    });
    const sync = await wallet.sync();
    if (!sync.targetReached) throw new Error('Sync did not reach tip');
    const bal = await wallet.getBalance({ accountId });
    const notes = await wallet.listNotes({ accountId, pool: 'ironwood', spendState: 'unspent' });
    const tip = await light.getTip();

    const total = bal.amounts?.ironwood.total ?? 0n;
    const spendable = bal.amounts?.ironwood.spendable ?? 0n;
    return {
      address: local.relayAddress,
      birthdayHeight: local.birthdayHeight,
      tipHeight: tip.height,
      totalZat: total.toString(),
      spendableZat: spendable.toString(),
      totalZec: formatZec(total),
      spendableZec: formatZec(spendable),
      unspentNotesCount: notes.items.length,
    };
  } finally {
    await wallet.close();
  }
}

export async function sendShieldedMemo(args: {
  toAddress: string;
  amountZec: string;
  memoText: string;
  lightwalletdUrl?: string;
}): Promise<{ txid: string; amountZat: string }> {
  const local = loadLocalWallet();
  if (!local) throw new Error('Local wallet not initialized. Run `npm run setup`.');

  const light = await connectLightClient(args.lightwalletdUrl ?? DEFAULT_LIGHTWALLETD_URL, DEFAULT_NETWORK);
  const wallet = await openSpendWallet(light);
  try {
    const { accountId, signer } = await loadSpendAccount({
      light,
      wallet,
      mnemonicPhrase: local.mnemonic,
      accountIdx: 0,
      firstScanHeight: local.birthdayHeight,
    });
    const sync = await wallet.sync();
    if (!sync.targetReached) throw new Error('Sync did not reach tip');

    const amount = parseZec(args.amountZec);
    const pending = await wallet.send({
      accountId,
      to: args.toAddress,
      amount,
      memo: { text: args.memoText },
      signer,
    });
    const snap = await pending.snapshot();
    const txid = snap.steps[0]?.txid;
    if (!txid) {
      throw new Error(`Broadcast did not yield txid (phase=${snap.phase})`);
    }
    return { txid, amountZat: amount.toString() };
  } finally {
    await wallet.close();
  }
}

export async function splitRelayNotes(args: {
  count: number;
  amountEachZec: string;
  lightwalletdUrl?: string;
}): Promise<{ txid: string }> {
  const local = loadLocalWallet();
  if (!local) throw new Error('Local wallet not initialized. Run `npm run setup`.');

  const light = await connectLightClient(args.lightwalletdUrl ?? DEFAULT_LIGHTWALLETD_URL, DEFAULT_NETWORK);
  const wallet = await openSpendWallet(light);
  try {
    const { accountId, signer } = await loadSpendAccount({
      light,
      wallet,
      mnemonicPhrase: local.mnemonic,
      accountIdx: 0,
      firstScanHeight: local.birthdayHeight,
    });
    await wallet.sync();
    const amount = parseZec(args.amountEachZec);
    const payments: Payment[] = [];
    for (let i = 0; i < args.count; i++) {
      payments.push({
        to: local.relayAddress,
        amount,
        memo: { text: `veilseal-split-${i + 1}` },
      });
    }
    const [first, ...rest] = payments;
    if (!first) throw new Error('Split count must be >= 1');
    const pending = await wallet.send({
      accountId,
      payments: [first, ...rest],
      signer,
    });
    const snap = await pending.snapshot();
    const txid = snap.steps[0]?.txid;
    if (!txid) throw new Error(`Split failed (phase=${snap.phase})`);
    return { txid };
  } finally {
    await wallet.close();
  }
}
