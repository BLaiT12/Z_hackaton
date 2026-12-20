import { loadLocalWallet } from './setup.ts';
import { getRelayWalletStatus, sendShieldedMemo, splitRelayNotes } from '../chain/wallet-ops.ts';
import { scanViewingKeyRecords } from '../chain/client.ts';

async function main() {
  const cmd = process.argv[2] || 'status';
  const local = loadLocalWallet();
  if (!local) {
    console.error('No wallet found. Run `npm run setup` first.');
    process.exit(1);
  }

  if (cmd === 'address') {
    console.log(local.relayAddress);
    return;
  }

  if (cmd === 'status') {
    const st = await getRelayWalletStatus();
    console.log(st);
    return;
  }

  if (cmd === 'scan') {
    const fromHeight = Number(process.argv[3] || local.birthdayHeight);
    if (!Number.isInteger(fromHeight) || fromHeight < 1) {
      console.error('Usage: npm run wallet -- scan [fromHeight]');
      process.exit(2);
    }
    const scan = await scanViewingKeyRecords({
      ufvk: local.relayUfvk,
      fromHeight,
      lightwalletdUrl: process.env.LIGHTWALLETD_URL,
      networkName: local.network,
    });
    console.log(`Chain tip: #${scan.tipHeight}`);
    console.log('Read-only wallet records:');
    for (const record of scan.records) {
      console.log({
        txid: record.txid,
        minedHeight: record.minedHeight,
        confirmations: record.confirmations,
        amountZat: record.amountZat.toString(),
        memoText: record.memoText,
      });
    }
    if (scan.records.length === 0) console.log('No records found for this viewing key.');
    return;
  }

  if (cmd === 'split') {
    const count = Number(process.argv[3] || '5');
    const amount = process.argv[4] || '0.02';
    const res = await splitRelayNotes({ count, amountEachZec: amount });
    console.log('Split broadcasted:', res);
    return;
  }

  if (cmd === 'send') {
    const toAddress = process.argv[3];
    const amountZec = process.argv[4];
    const memoText = process.argv[5] || '';
    if (!toAddress || !amountZec) {
      console.error('Usage: npm run wallet -- send <address> <amountZec> [memo]');
      process.exit(1);
    }
    const res = await sendShieldedMemo({ toAddress, amountZec, memoText });
    console.log('Sent:', res);
    return;
  }

  console.error('Unknown command:', cmd, '(use: address | status | scan | split | send)');
  process.exit(1);
}

main().catch((err) => {
  console.error('Wallet command failed:', err);
  process.exit(1);
});
