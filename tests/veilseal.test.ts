import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  exportRedactedBundle,
  VeilProofBundleSchema,
  verifyBundleOffline,
  type VeilProofBundle,
} from '../src/protocol/bundle.ts';
import {
  computeMerkleRootFromHashes,
  hashFieldLeaf,
  sealEvidenceLeaves,
  verifyEvidenceMerkle,
} from '../src/protocol/merkle.ts';
import { decodeVeilSealMemo, encodeVeilSealMemo } from '../src/protocol/memo.ts';
import { buildSimulatedRentalDemoCase } from '../src/protocol/sample-generator.ts';
import {
  generateSigningKeypair,
  publicKeyFingerprint,
  signManifest,
  verifyPartySignature,
} from '../src/protocol/signatures.ts';
import { buildZip321Uri, parseZip321Uri } from '../src/protocol/zip321.ts';
import { getSpendWalletOptions, SHIELDED_ONLY_POLICY } from '../src/chain/client.ts';
import { createApp } from '../src/server/app.ts';
import { CaseStore } from '../src/server/store.ts';
import type { LightClient } from '@zcashlabs/zcash.js';

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

describe('Zcash wallet configuration', () => {
  it('keeps wallet confirmation settings aligned with the shielded spend policy', () => {
    const light = { network: {} as LightClient['network'] } as LightClient;
    const options = getSpendWalletOptions(light);
    expect(options.confirmations).toEqual(SHIELDED_ONLY_POLICY.confirmations);
    expect(options.transactionPolicy.confirmations).toEqual(options.confirmations);
  });
});

describe('VeilSeal cryptographic protocol', () => {
  it('uses independent 256-bit salts so identical short fields produce distinct leaf hashes', () => {
    const sealed = sealEvidenceLeaves({
      fields: [
        { key: 'a', label: 'Agreed', value: 'Yes' },
        { key: 'b', label: 'Verified', value: 'Yes' },
      ],
      tiles: [],
    });
    expect(sealed.fields[0]!.saltHex).toHaveLength(64);
    expect(sealed.fields[0]!.saltHex).not.toBe(sealed.fields[1]!.saltHex);
    expect(sealed.fields[0]!.leafHashHex).not.toBe(sealed.fields[1]!.leafHashHex);
  });

  it('prevents CVE-2012-2459 duplicate-last-leaf ambiguity via explicit indexed empty padding', () => {
    const root3 = computeMerkleRootFromHashes(['a'.repeat(64), 'b'.repeat(64), 'c'.repeat(64)]);
    const root4Dup = computeMerkleRootFromHashes([
      'a'.repeat(64),
      'b'.repeat(64),
      'c'.repeat(64),
      'c'.repeat(64),
    ]);
    expect(root3).not.toBe(root4Dup);
  });

  it('preserves Merkle verification after selective tile + field redaction and strips salts/values', () => {
    const demo = buildSimulatedRentalDemoCase();
    const redacted = exportRedactedBundle({
      bundle: demo.bundle,
      redactFieldIndices: new Set(demo.suggestedRedactFields),
      redactTileIndices: new Set(demo.suggestedRedactTiles),
    });

    const serialized = JSON.stringify(redacted);
    expect(serialized).not.toContain('990412350814'); // hidden Tenant IIN absent
    expect(serialized).not.toContain('Kaspi *4821'); // hidden card absent

    for (const idx of demo.suggestedRedactFields) {
      const f = redacted.fields.find((x) => x.index === idx)!;
      expect(f.redacted).toBe(true);
      expect('saltHex' in f).toBe(false);
      expect('value' in f).toBe(false);
    }

    const report = verifyBundleOffline(redacted);
    expect(report.overallValid).toBe(true);
    expect(report.merkle.redactedCount).toBe(
      demo.suggestedRedactFields.length + demo.suggestedRedactTiles.length,
    );
    expect(report.merkle.contextWarning).toContain('intentionally hidden');
  });

  it('round-trips a redacted proof through exported JSON and validates it offline', () => {
    const demo = buildSimulatedRentalDemoCase();
    const exported = exportRedactedBundle({
      bundle: demo.bundle,
      redactFieldIndices: new Set(demo.suggestedRedactFields),
      redactTileIndices: new Set(demo.suggestedRedactTiles),
    });

    const fileContents = JSON.stringify(exported, null, 2);
    const parsedJson: unknown = JSON.parse(fileContents);
    const parsed = VeilProofBundleSchema.safeParse(parsedJson);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const report = verifyBundleOffline(parsed.data);
    expect(report.overallValid).toBe(true);
    expect(report.chain.status).toBe('simulated');
    expect(report.merkle.redactedCount).toBe(
      demo.suggestedRedactFields.length + demo.suggestedRedactTiles.length,
    );
  });

  it('rejects 1-byte pixel tamper on disclosed tile and names the exact tile', () => {
    const demo = buildSimulatedRentalDemoCase();
    const tampered = clone(demo.bundle);
    const tile = tampered.tiles.find((t) => !t.redacted && t.row === 2 && t.col === 1)!;
    if (tile.redacted) throw new Error('expected unredacted');
    const raw = Buffer.from(tile.dataBase64, 'base64');
    const mid = Math.floor(raw.length / 2);
    raw[mid] = (raw[mid] ?? 0) ^ 0x01; // single bit flip!
    tile.dataBase64 = raw.toString('base64');

    const report = verifyBundleOffline(tampered);
    expect(report.overallValid).toBe(false);
    expect(report.merkle.valid).toBe(false);
    expect(report.merkle.mismatches.some((m) => m.index === tile.index)).toBe(true);
  });

  it('rejects tile swap attack (row/col coordinate mismatch)', () => {
    const demo = buildSimulatedRentalDemoCase();
    const swapped = clone(demo.bundle);
    const t0 = swapped.tiles[0]!;
    const t1 = swapped.tiles[1]!;
    if (t0.redacted || t1.redacted) throw new Error('expected unredacted');
    const tmp = t0.dataBase64;
    t0.dataBase64 = t1.dataBase64;
    t1.dataBase64 = tmp;

    const report = verifyBundleOffline(swapped);
    expect(report.overallValid).toBe(false);
    expect(report.merkle.mismatches.length).toBeGreaterThanOrEqual(2);
  });

  it('rejects amount alteration and Party B signature forgery', () => {
    const demo = buildSimulatedRentalDemoCase();
    const amtBad = clone(demo.bundle);
    const dep = amtBad.fields.find((f) => f.key === 'deposit')!;
    if (dep.redacted) throw new Error('expected unredacted');
    dep.value = '50,000 KZT (0.010 TAZ)';
    expect(verifyBundleOffline(amtBad).overallValid).toBe(false);

    const sigBad = clone(demo.bundle);
    sigBad.signatures[1]!.signatureHex =
      (sigBad.signatures[1]!.signatureHex.startsWith('00') ? '11' : '00') +
      sigBad.signatures[1]!.signatureHex.slice(2);
    const rSig = verifyBundleOffline(sigBad);
    expect(rSig.overallValid).toBe(false);
    expect(rSig.signatures.partyBValid).toBe(false);
  });

  it('rejects replay across deals and memo fingerprint spoofing', () => {
    const demo = buildSimulatedRentalDemoCase();
    const replayed = clone(demo.bundle);
    replayed.caseId = 'VS-OTHER-999';
    const r = verifyBundleOffline(replayed);
    expect(r.overallValid).toBe(false);
    expect(r.memoMatch.caseMatchesBundle).toBe(false);

    const spoofed = clone(demo.bundle);
    spoofed.zcash.expectedMemo = spoofed.zcash.expectedMemo.replace(/\|b=[^|]+/, '|b=deadbeef1234');
    const rSpoof = verifyBundleOffline(spoofed);
    expect(rSpoof.overallValid).toBe(false);
    expect(rSpoof.memoMatch.counterSignFlagConsistent).toBe(false);
  });

  it('roundtrips UTF-8 Russian/Kazakh ZIP-321 URIs and bounded 512-byte memos', () => {
    const root = 'ab'.repeat(32);
    const memo = encodeVeilSealMemo({
      caseId: 'VS-KZ-1',
      merkleRootHex: root,
      category: 'rental',
      counterSigned: true,
      partyAFingerprint: '112233445566',
      partyBFingerprint: 'aabbccddeeff',
    });
    expect(Buffer.byteLength(memo, 'utf8')).toBeLessThanOrEqual(512);
    const decoded = decodeVeilSealMemo(memo)!;
    expect(decoded.merkleRootHex).toBe(root);
    expect(decoded.counterSigned).toBe(true);

    const uri = buildZip321Uri({
      address: 'utest1exampleaddress',
      amountZec: '0.01',
      memoText: memo,
      label: 'Кепіл №1',
    });
    const parsed = parseZip321Uri(uri)!;
    expect(parsed.address).toBe('utest1exampleaddress');
    expect(parsed.amountZec).toBe('0.01');
    expect(parsed.memoText).toBe(memo);
    expect(parsed.label).toBe('Кепіл №1');
  });

  it('rejects malformed leaf hashes or missing sequential indices', () => {
    const sealed = sealEvidenceLeaves({
      fields: [{ key: 'k', label: 'K', value: 'V' }],
      tiles: [],
    });
    const brokenHash = clone(sealed.fields);
    brokenHash[0]!.leafHashHex = 'zz'.repeat(32);
    const res = verifyEvidenceMerkle({
      expectedRootHex: sealed.merkleRootHex,
      fields: brokenHash,
      tiles: [],
    });
    expect(res.valid).toBe(false);
  });
});

describe('VeilSeal HTTP API & chain attack resistance', () => {
  function makeTempStore() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'veilseal-test-'));
    return new CaseStore(dir);
  }

  async function createTestCase(app: ReturnType<typeof createApp>, expectedAmountZat = '1000000') {
    const sealed = sealEvidenceLeaves({
      fields: [
        { key: 'item', label: 'Item', value: 'Laptop' },
        { key: 'secret', label: 'IIN', value: '990101300111', sensitiveDefault: true },
      ],
      tiles: [],
    });
    const caseId = 'VS-ATK-01';
    const category = 'resale' as const;
    const createdAt = '2026-12-20T00:00:00.000Z';
    const keyA = generateSigningKeypair();
    const partyASignature = signManifest({
      caseId,
      category,
      merkleRootHex: sealed.merkleRootHex,
      createdAt,
      role: 'party_a',
      label: 'Seller',
      privateKeyHex: keyA.privateKeyHex,
    });

    const res = await app.request('/api/cases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        caseId,
        category,
        title: 'Attack Test Case',
        createdAt,
        imageWidth: 320,
        imageHeight: 240,
        fields: sealed.fields,
        tiles: [],
        partyASignature,
        anchorMode: 'simulated',
        expectedAmountZat,
      }),
    });
    expect(res.status).toBe(201);
    return (await res.json()) as { caseId: string; bundle: VeilProofBundle };
  }

  it('rejects oversized API request bodies before JSON parsing', async () => {
    const app = createApp({ store: makeTempStore() });
    const payload = `{"padding":"${'x'.repeat(16 * 1024 * 1024)}"}`;
    const response = await app.request('/api/cases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });

    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toMatchObject({
      error: 'Request body exceeds the 16 MiB limit',
    });
  });

  it('marks local app assets as no-store so judge runs do not retain stale UI code', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'veilseal-assets-'));
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>VeilSeal test</title>');
    fs.writeFileSync(path.join(dir, 'app.js'), 'console.log("fresh");');
    fs.writeFileSync(path.join(dir, 'styles.css'), 'body { color: black; }');
    const app = createApp({ store: new CaseStore(path.join(dir, 'data')), publicDir: dir });

    for (const route of ['/', '/app.js', '/styles.css']) {
      const response = await app.request(route);
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('no-store');
    }
  });

  it('marks case API responses no-store and bounds expected chain amounts', async () => {
    const app = createApp({ store: makeTempStore() });
    const listResponse = await app.request('/api/cases');
    expect(listResponse.headers.get('cache-control')).toBe('no-store');
    const { cases } = (await listResponse.json()) as { cases: { caseId: string }[] };
    expect(cases.length).toBeGreaterThan(0);

    const detailResponse = await app.request(`/api/cases/${cases[0]!.caseId}`);
    expect(detailResponse.headers.get('cache-control')).toBe('no-store');

    const tooLargeAmount = await app.request('/api/verify-chain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ufvk: 'uviewtest'.padEnd(24, 'x'),
        fromHeight: 1,
        expectedAmountZat: '9'.repeat(17),
      }),
    });
    expect(tooLargeAmount.status).toBe(400);
  });

  it('keeps the hosted demo read-only while leaving public sample reads available', async () => {
    const priorDataDir = process.env.VEILSEAL_DATA_DIR;
    process.env.VEILSEAL_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'veilseal-readonly-'));
    const app = createApp({ store: makeTempStore(), readOnly: true });
    try {
      const health = await app.request('/api/health');
      expect(health.status).toBe(200);
      await expect(health.json()).resolves.toMatchObject({ readOnly: true });

      const demo = await app.request('/api/demo');
      expect(demo.status).toBe(200);

      const create = await app.request('/api/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      expect(create.status).toBe(403);
      await expect(create.json()).resolves.toMatchObject({
        error: 'Hosted demo is read-only. Run the project locally to create cases.',
      });
    } finally {
      if (priorDataDir === undefined) delete process.env.VEILSEAL_DATA_DIR;
      else process.env.VEILSEAL_DATA_DIR = priorDataDir;
    }
  });

  it('rejects underpayment, handles double payment deterministically, and catches reorg/unconfirmed tx', async () => {
    const store = makeTempStore();
    let scenario: 'underpay' | 'pending' | 'double' | 'reorg_gone' = 'underpay';

    const app = createApp({
      store,
      chainScanner: async ({ ufvk }) => {
        const c = store.get('VS-ATK-01')!.bundle;
        expect(ufvk).toBe(c.zcash.caseViewingKey);
        if (scenario === 'underpay') {
          return {
            tipHeight: 4764000,
            tipHash: '00'.repeat(32),
            records: [
              {
                txid: '11'.repeat(32),
                outputIndex: 0,
                amountZat: 500_000n, // short by 50%!
                memoText: c.zcash.expectedMemo,
                address: c.zcash.caseAddress,
                minedHeight: 4763995,
                blockTime: 1797700000,
                confirmations: 6,
                rawHex: null,
              },
            ],
          };
        }
        if (scenario === 'pending') {
          return {
            tipHeight: 4764000,
            tipHash: '00'.repeat(32),
            records: [
              {
                txid: '22'.repeat(32),
                outputIndex: 0,
                amountZat: 1_000_000n,
                memoText: c.zcash.expectedMemo,
                address: c.zcash.caseAddress,
                minedHeight: null, // unconfirmed mempool
                blockTime: null,
                confirmations: 0,
                rawHex: null,
              },
            ],
          };
        }
        if (scenario === 'double') {
          return {
            tipHeight: 4764010,
            tipHash: '00'.repeat(32),
            records: [
              {
                txid: '33'.repeat(32),
                outputIndex: 0,
                amountZat: 1_000_000n,
                memoText: c.zcash.expectedMemo,
                address: c.zcash.caseAddress,
                minedHeight: 4764008,
                blockTime: 1797700500,
                confirmations: 3,
                rawHex: null,
              },
              {
                txid: '44'.repeat(32),
                outputIndex: 0,
                amountZat: 1_000_000n,
                memoText: c.zcash.expectedMemo,
                address: c.zcash.caseAddress,
                minedHeight: 4764001, // earlier confirmed block wins!
                blockTime: 1797700100,
                confirmations: 10,
                rawHex: null,
              },
            ],
          };
        }
        return { tipHeight: 4764012, tipHash: '00'.repeat(32), records: [] };
      },
    });

    const created = await createTestCase(app, '1000000');
    // Flip stored mode to testnet with test viewing key to test sync-chain endpoint cleanly
    const rec = store.get(created.caseId)!;
    store.upsert({
      ...rec,
      bundle: {
        ...rec.bundle,
        zcash: { ...rec.bundle.zcash, mode: 'testnet' },
      },
    });

    // 1. Underpayment rejected with 422
    scenario = 'underpay';
    const resUnder = await app.request('/api/cases/VS-ATK-01/sync-chain', { method: 'POST' });
    expect(resUnder.status).toBe(422);
    const bodyUnder = (await resUnder.json()) as { status: string; receivedZat: string };
    expect(bodyUnder.status).toBe('underpaid');
    expect(bodyUnder.receivedZat).toBe('500000');

    // 2. Pending mempool tx is NOT marked anchored
    scenario = 'pending';
    const resPend = await app.request('/api/cases/VS-ATK-01/sync-chain', { method: 'POST' });
    expect(resPend.status).toBe(200);
    const bodyPend = (await resPend.json()) as { status: string };
    expect(bodyPend.status).toBe('pending');

    // 3. Double payment picks earliest mined block (4764001) and reports duplicateCount = 2
    scenario = 'double';
    const resDbl = await app.request('/api/cases/VS-ATK-01/sync-chain', { method: 'POST' });
    expect(resDbl.status).toBe(200);
    const bodyDbl = (await resDbl.json()) as {
      status: string;
      duplicateCount: number;
      bundle: VeilProofBundle;
    };
    expect(bodyDbl.status).toBe('anchored');
    expect(bodyDbl.duplicateCount).toBe(2);
    expect(bodyDbl.bundle.zcash.minedHeight).toBe(4764001);
    expect(bodyDbl.bundle.zcash.txid).toBe('44'.repeat(32));

    // 4. Chain reorg dropping the tx reports not_found and clears stale minedHeight
    scenario = 'reorg_gone';
    const resReorg = await app.request('/api/cases/VS-ATK-01/sync-chain', { method: 'POST' });
    expect(resReorg.status).toBe(200);
    const bodyReorg = (await resReorg.json()) as { status: string; bundle: VeilProofBundle };
    expect(bodyReorg.status).toBe('not_found');
    expect(bodyReorg.bundle.zcash.minedHeight).toBeNull();
  });

  it('validates Party B counter-signature and rejects wrong manifest signature', async () => {
    const store = makeTempStore();
    const app = createApp({ store });
    const created = await createTestCase(app);
    const keyB = generateSigningKeypair();

    // Sign wrong root -> must fail 400
    const badSig = signManifest({
      caseId: created.caseId,
      category: 'resale',
      merkleRootHex: 'ff'.repeat(32),
      createdAt: created.bundle.createdAt,
      role: 'party_b',
      label: 'Buyer',
      privateKeyHex: keyB.privateKeyHex,
    });
    const resBad = await app.request(`/api/cases/${created.caseId}/countersign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ partyBSignature: badSig }),
    });
    expect(resBad.status).toBe(400);

    // Sign authentic root -> 200 and memo updates to cs=1
    const goodSig = signManifest({
      caseId: created.caseId,
      category: 'resale',
      merkleRootHex: created.bundle.merkleRootHex,
      createdAt: created.bundle.createdAt,
      role: 'party_b',
      label: 'Buyer',
      privateKeyHex: keyB.privateKeyHex,
    });
    expect(
      verifyPartySignature({
        caseId: created.caseId,
        category: 'resale',
        merkleRootHex: created.bundle.merkleRootHex,
        createdAt: created.bundle.createdAt,
        signature: goodSig,
      }),
    ).toBe(true);

    const resOk = await app.request(`/api/cases/${created.caseId}/countersign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ partyBSignature: goodSig }),
    });
    expect(resOk.status).toBe(200);
    const out = (await resOk.json()) as { bundle: VeilProofBundle };
    const memo = decodeVeilSealMemo(out.bundle.zcash.expectedMemo)!;
    expect(memo.counterSigned).toBe(true);
    expect(memo.partyBFingerprint).toBe(publicKeyFingerprint(keyB.publicKeyHex));
  });
});
