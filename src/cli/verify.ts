import fs from 'node:fs';
import { VeilProofBundleSchema, verifyBundleOffline } from '../protocol/bundle.ts';
import { scanViewingKeyRecords, DEFAULT_LIGHTWALLETD_URL } from '../chain/client.ts';
import { decodeVeilSealMemo } from '../protocol/memo.ts';

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help')) {
    console.log('VeilSeal Independent Verifier (no VeilSeal backend required)');
    console.log('Usage:');
    console.log('  npm run verify -- <path-to-bundle.veilproof.json> [--live] [--lwd <url>]');
    console.log('  npm run verify -- --ufvk <uviewtest1...> --from-height <height> [--root <hex>] [--lwd <url>]');
    process.exit(0);
  }

  const lwdIdx = args.indexOf('--lwd');
  const lwdUrl = lwdIdx !== -1 ? args[lwdIdx + 1] : DEFAULT_LIGHTWALLETD_URL;

  const ufvkFlag = args.indexOf('--ufvk');
  if (ufvkFlag !== -1) {
    const ufvk = args[ufvkFlag + 1];
    const fhIdx = args.indexOf('--from-height');
    const fromHeight = fhIdx !== -1 ? Number(args[fhIdx + 1]) : 4760000;
    const rootIdx = args.indexOf('--root');
    const expectedRoot = rootIdx !== -1 ? args[rootIdx + 1]?.toLowerCase() : null;
    if (!ufvk) {
      console.error('Missing --ufvk value');
      process.exit(2);
    }
    console.log(`Scanning Zcash directly at ${lwdUrl} from block ${fromHeight}...`);
    const scan = await scanViewingKeyRecords({ ufvk, fromHeight, lightwalletdUrl: lwdUrl });
    console.log(`Chain tip: #${scan.tipHeight} (${scan.tipHash})`);
    console.log(`Found ${scan.records.length} shielded output(s) for this viewing key:`);
    let matchedRoot = false;
    for (const r of scan.records) {
      const parsed = r.memoText ? decodeVeilSealMemo(r.memoText) : null;
      console.log({
        txid: r.txid,
        minedHeight: r.minedHeight,
        confirmations: r.confirmations,
        blockTimeIso: r.blockTime ? new Date(r.blockTime * 1000).toISOString() : null,
        amountZat: r.amountZat.toString(),
        memoText: r.memoText,
        veilSealMemo: parsed,
      });
      if (expectedRoot && parsed?.merkleRootHex === expectedRoot) {
        matchedRoot = true;
      }
    }
    if (expectedRoot) {
      if (matchedRoot) {
        console.log(`CHAIN VERIFIED: Merkle root ${expectedRoot} confirmed on Zcash!`);
      } else {
        console.error(`CHAIN MISMATCH: Expected Merkle root ${expectedRoot} not found for this viewing key.`);
        process.exit(1);
      }
    }
    return;
  }

  const filePath = args[0]!;
  const live = args.includes('--live');
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const parsed = VeilProofBundleSchema.safeParse(raw);
  if (!parsed.success) {
    console.error('INVALID BUNDLE FORMAT:', parsed.error.issues);
    process.exit(2);
  }
  const bundle = parsed.data;
  const report = verifyBundleOffline(bundle);

  console.log('=== VeilSeal Bundle Verification ===');
  console.log('Case:', bundle.caseId, '| Title:', bundle.title);
  console.log('Merkle Root:', bundle.merkleRootHex);
  console.log(
    `Fragments: ${report.merkle.disclosedCount}/${report.merkle.totalLeaves} disclosed, ${report.merkle.redactedCount} redacted`,
  );
  if (report.merkle.contextWarning) {
    console.log('WARNING:', report.merkle.contextWarning);
  }
  console.log('Signatures:', {
    partyAValid: report.signatures.partyAValid,
    partyBValid: report.signatures.partyBValid,
    counterSigned: report.signatures.counterSigned,
  });
  console.log('Offline Cryptographic Verdict:', report.overallValid ? 'VERIFIED' : 'REJECTED');
  if (report.merkle.mismatches.length > 0) {
    console.log('Mismatches:', report.merkle.mismatches);
  }

  if (bundle.zcash.mode === 'simulated') {
    console.log('Chain Status: SIMULATED (sandbox mode — not anchored on Zcash blockchain)');
    process.exit(report.overallValid ? 0 : 1);
  }

  if (!live) {
    console.log('Chain Status: Offline check only. Pass --live to verify directly against Zcash lightwalletd.');
    process.exit(report.overallValid ? 0 : 1);
  }

  console.log(`Connecting directly to ${lwdUrl} to verify Zcash anchor...`);
  const scan = await scanViewingKeyRecords({
    ufvk: bundle.zcash.caseViewingKey,
    fromHeight: Math.max(1, bundle.zcash.birthdayHeight),
    lightwalletdUrl: lwdUrl,
    networkName: bundle.zcash.mode,
  });
  const expectedMinZat = bundle.zcash.expectedAmountZat ? BigInt(bundle.zcash.expectedAmountZat) : 0n;
  const matchingMemo = scan.records.filter(
    (r) =>
      r.memoText?.trim() === bundle.zcash.expectedMemo.trim() &&
      (!bundle.zcash.txid || r.txid === bundle.zcash.txid),
  );
  if (matchingMemo.length === 0) {
    console.error('CHAIN STATUS: NOT FOUND OR UNCONFIRMED on Zcash', bundle.zcash.mode);
    process.exit(1);
  }
  const hit = matchingMemo.find((r) => r.minedHeight !== null && r.amountZat >= expectedMinZat);
  if (!hit) {
    const first = matchingMemo[0]!;
    if (first.minedHeight === null) {
      console.error('CHAIN STATUS: PENDING IN MEMPOOL (0 confirmations, not yet mined)');
    } else {
      console.error(
        `CHAIN STATUS: UNDERPAID (received ${first.amountZat} zat, expected >= ${expectedMinZat} zat)`,
      );
    }
    process.exit(1);
  }
  console.log('CHAIN STATUS: VERIFIED ON ZCASH', bundle.zcash.mode.toUpperCase());
  console.log({
    txid: hit.txid,
    minedHeight: hit.minedHeight,
    confirmations: hit.confirmations,
    blockTimeIso: hit.blockTime ? new Date(hit.blockTime * 1000).toISOString() : null,
    amountZat: hit.amountZat.toString(),
  });
  process.exit(report.overallValid ? 0 : 1);
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(2);
});
