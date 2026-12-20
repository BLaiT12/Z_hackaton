import fs from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import QRCode from 'qrcode';
import { generateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { defineNetwork, formatZec } from '@zcashlabs/zcash.js';
import { z } from 'zod';
import {
  FieldLeafSchema,
  PartySignatureSchema,
  TileLeafSchema,
  VeilProofBundleSchema,
  exportRedactedBundle,
  verifyBundleOffline,
  type VeilProofBundle,
} from '../protocol/bundle.ts';
import { computeMerkleRootFromHashes, hashFieldLeaf, hashTileLeaf } from '../protocol/merkle.ts';
import { encodeVeilSealMemo } from '../protocol/memo.ts';
import { publicKeyFingerprint, verifyPartySignature } from '../protocol/signatures.ts';
import { buildZip321Uri } from '../protocol/zip321.ts';
import { buildSimulatedRentalDemoCase } from '../protocol/sample-generator.ts';
import {
  connectLightClient,
  DEFAULT_LIGHTWALLETD_URL,
  DEFAULT_NETWORK,
  deriveAccountInfo,
  scanViewingKeyRecords,
} from '../chain/client.ts';
import { sendShieldedMemo, getRelayWalletStatus } from '../chain/wallet-ops.ts';
import { loadLocalWallet } from '../cli/setup.ts';
import { CaseStore } from './store.ts';

export interface AppDependencies {
  store: CaseStore;
  protocolBundleJs?: string;
  publicDir?: string;
  chainScanner?: typeof scanViewingKeyRecords;
  relaySender?: typeof sendShieldedMemo;
  readOnly?: boolean;
}

const CreateCaseRequestSchema = z.object({
  caseId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{3,32}$/)
    .optional(),
  category: z.enum(['rental', 'resale', 'witness', 'receipt']),
  title: z.string().trim().min(2).max(140),
  createdAt: z.string().min(10).max(64),
  imageWidth: z.number().int().positive().max(4096),
  imageHeight: z.number().int().positive().max(4096),
  fields: z.array(FieldLeafSchema).max(64),
  tiles: z.array(TileLeafSchema).max(36),
  partyASignature: PartySignatureSchema,
  anchorMode: z.enum(['testnet', 'simulated']).default('simulated'),
  expectedAmountZat: z.string().max(16).regex(/^\d+$/).default('100000'),
  afterPngBase64: z.string().max(10_000_000).nullable().optional(),
});

const CounterSignRequestSchema = z.object({
  partyBSignature: PartySignatureSchema,
});

const RedactRequestSchema = z.object({
  redactFieldIndices: z.array(z.number().int().nonnegative()).default([]),
  redactTileIndices: z.array(z.number().int().nonnegative()).default([]),
});

const VerifyChainRequestSchema = z.object({
  ufvk: z.string().min(20).max(4096),
  fromHeight: z.number().int().positive(),
  expectedMemo: z.string().max(512).optional(),
  expectedAmountZat: z.string().max(16).regex(/^\d+$/).optional(),
  txid: z.string().max(128).optional(),
  network: z.enum(['testnet', 'mainnet']).default('testnet'),
});

function validateSealedLeavesAndRoot(
  fields: z.infer<typeof FieldLeafSchema>[],
  tiles: z.infer<typeof TileLeafSchema>[],
): string {
  const combined = [...fields, ...tiles].sort((a, b) => a.index - b.index);
  if (combined.length === 0) throw new Error('At least one field or image tile is required');
  const hashes: string[] = [];
  for (let i = 0; i < combined.length; i++) {
    const leaf = combined[i]!;
    if (leaf.index !== i) throw new Error(`Non-sequential leaf index ${leaf.index} (expected ${i})`);
    if (leaf.redacted) {
      throw new Error('New sealed cases must contain complete unredacted leaves with 256-bit salts');
    }
    const expected =
      leaf.kind === 'field'
        ? hashFieldLeaf({
            index: leaf.index,
            key: leaf.key,
            value: leaf.value,
            saltHex: leaf.saltHex,
          })
        : hashTileLeaf({
            index: leaf.index,
            imageId: leaf.imageId,
            row: leaf.row,
            col: leaf.col,
            rows: leaf.rows,
            cols: leaf.cols,
            x: leaf.x,
            y: leaf.y,
            width: leaf.width,
            height: leaf.height,
            mimeType: leaf.mimeType,
            bytes: Buffer.from(leaf.dataBase64, 'base64'),
            saltHex: leaf.saltHex,
          });
    if (expected !== leaf.leafHashHex.toLowerCase()) {
      throw new Error(`Leaf ${i} hash mismatch`);
    }
    hashes.push(expected);
  }
  return computeMerkleRootFromHashes(hashes);
}

export function createApp(deps: AppDependencies) {
  const app = new Hono();
  app.use('/api/*', async (c, next) => {
    c.header('Cache-Control', 'no-store');
    await next();
  });
  app.use('/api/*', async (c, next) => {
    if (deps.readOnly && c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      return c.json({ error: 'Hosted demo is read-only. Run the project locally to create cases.' }, 403);
    }
    await next();
  });
  app.use(
    '/api/*',
    bodyLimit({
      maxSize: 16 * 1024 * 1024,
      onError: (c) => c.json({ error: 'Request body exceeds the 16 MiB limit' }, 413),
    }),
  );
  const scanChain = deps.chainScanner ?? scanViewingKeyRecords;
  const sendRelay = deps.relaySender ?? sendShieldedMemo;
  const demo = buildSimulatedRentalDemoCase();

  // Seed instant demo case if not present
  if (!deps.store.get(demo.bundle.caseId)) {
    deps.store.upsert({
      caseId: demo.bundle.caseId,
      accountIndex: null,
      bundle: demo.bundle,
      afterPngBase64: demo.afterPngBase64,
      zip321Uri: buildZip321Uri({
        address: demo.bundle.zcash.caseAddress,
        amountZec: '0.01',
        memoText: demo.bundle.zcash.expectedMemo,
        label: 'VeilSeal Sandbox Demo',
      }),
      updatedAt: demo.bundle.createdAt,
    });
  }

  app.get('/api/health', async (c) => {
    const wallet = loadLocalWallet();
    return c.json({
      ok: true,
      network: DEFAULT_NETWORK,
      lightwalletdUrl: DEFAULT_LIGHTWALLETD_URL,
      readOnly: Boolean(deps.readOnly),
      hasRelayWallet: Boolean(wallet),
      relayAddress: wallet?.relayAddress ?? null,
    });
  });

  app.get('/api/wallet/status', async (c) => {
    try {
      const st = await getRelayWalletStatus();
      return c.json({ ok: true, status: st });
    } catch (err) {
      return c.json(
        { ok: false, error: err instanceof Error ? err.message : 'Wallet status unavailable' },
        400,
      );
    }
  });

  app.get('/api/demo', (c) => {
    const report = verifyBundleOffline(demo.bundle);
    return c.json({
      bundle: demo.bundle,
      beforePngBase64: demo.beforePngBase64,
      afterPngBase64: demo.afterPngBase64,
      suggestedRedactFields: demo.suggestedRedactFields,
      suggestedRedactTiles: demo.suggestedRedactTiles,
      report,
    });
  });

  app.get('/api/cases', (c) => {
    const items = deps.store.list().map((rec) => {
      const report = verifyBundleOffline(rec.bundle);
      return {
        caseId: rec.caseId,
        title: rec.bundle.title,
        category: rec.bundle.category,
        createdAt: rec.bundle.createdAt,
        merkleRootHex: rec.bundle.merkleRootHex,
        counterSigned: report.signatures.counterSigned,
        chainStatus: report.chain.status,
        mode: rec.bundle.zcash.mode,
        txid: rec.bundle.zcash.txid,
        minedHeight: rec.bundle.zcash.minedHeight,
      };
    });
    return c.json({ cases: items });
  });

  app.get('/api/cases/:id', async (c) => {
    const rec = deps.store.get(c.req.param('id'));
    if (!rec) return c.json({ error: 'Case not found' }, 404);
    const qrDataUrl = rec.zip321Uri ? await QRCode.toDataURL(rec.zip321Uri, { width: 220, margin: 1 }) : null;
    return c.json({
      caseId: rec.caseId,
      bundle: rec.bundle,
      afterPngBase64: rec.afterPngBase64,
      zip321Uri: rec.zip321Uri,
      qrDataUrl,
      report: verifyBundleOffline(rec.bundle),
    });
  });

  app.post('/api/cases', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = CreateCaseRequestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid payload', issues: parsed.error.issues }, 400);
    }
    const data = parsed.data;
    if (data.partyASignature.role !== 'party_a') {
      return c.json({ error: 'Initial signature must have role party_a' }, 400);
    }

    const caseId = data.caseId || `VS-${Date.now().toString(36).toUpperCase()}`;
    if (deps.store.get(caseId)) {
      return c.json({ error: `Case ${caseId} already exists` }, 409);
    }

    let merkleRootHex: string;
    try {
      merkleRootHex = validateSealedLeavesAndRoot(data.fields, data.tiles);
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : 'Invalid leaves' }, 400);
    }

    const sigOk = verifyPartySignature({
      caseId,
      category: data.category,
      merkleRootHex,
      createdAt: data.createdAt,
      signature: data.partyASignature,
    });
    if (!sigOk) {
      return c.json({ error: 'Invalid Party A Ed25519 signature over manifest' }, 400);
    }

    const expectedMemo = encodeVeilSealMemo({
      caseId,
      merkleRootHex,
      category: data.category,
      counterSigned: false,
      partyAFingerprint: publicKeyFingerprint(data.partyASignature.publicKeyHex),
      partyBFingerprint: null,
    });

    let accountIndex: number | null = null;
    let caseAddress = 'utest1simulatedcaseaddress0000000000000000000000000000000000000000';
    let caseViewingKey = 'uviewtest1simulatedviewingkey000000000000000000000000000000000000';
    let birthdayHeight = 4763900;

    if (data.anchorMode === 'testnet') {
      const localWallet = loadLocalWallet();
      const light = await connectLightClient(DEFAULT_LIGHTWALLETD_URL, 'testnet');
      const tip = await light.getTip();
      birthdayHeight = Math.max(1, tip.height - 10);

      if (localWallet) {
        accountIndex = deps.store.nextAccountIndex();
        const acct = await deriveAccountInfo(light.network, localWallet.mnemonic, accountIndex);
        caseAddress = acct.address;
        caseViewingKey = acct.ufvk;
      } else {
        // Watch-only ephemeral ZIP-32 sub-account for users without a local relay wallet; mnemonic is discarded immediately.
        const tempMnemonic = generateMnemonic(wordlist, 256);
        const acct = await deriveAccountInfo(light.network, tempMnemonic, 1);
        caseAddress = acct.address;
        caseViewingKey = acct.ufvk;
      }
    }

    const amountZec = formatZec(BigInt(data.expectedAmountZat));
    const zip321Uri = buildZip321Uri({
      address: caseAddress,
      amountZec,
      memoText: expectedMemo,
      label: `VeilSeal ${caseId}`,
    });

    const bundle: VeilProofBundle = {
      format: 'veilseal/proof/v1',
      caseId,
      category: data.category,
      title: data.title,
      createdAt: data.createdAt,
      merkleRootHex,
      imageWidth: data.imageWidth,
      imageHeight: data.imageHeight,
      fields: data.fields,
      tiles: data.tiles,
      signatures: [data.partyASignature],
      zcash: {
        mode: data.anchorMode,
        caseAddress,
        caseViewingKey,
        birthdayHeight,
        expectedMemo,
        expectedAmountZat: data.expectedAmountZat,
        txid: null,
        minedHeight: null,
        blockTime: null,
        confirmations: null,
      },
    };

    deps.store.upsert({
      caseId,
      accountIndex,
      bundle,
      afterPngBase64: data.afterPngBase64 ?? null,
      zip321Uri,
      updatedAt: new Date().toISOString(),
    });

    const qrDataUrl = await QRCode.toDataURL(zip321Uri, { width: 220, margin: 1 });
    return c.json(
      {
        caseId,
        bundle,
        zip321Uri,
        qrDataUrl,
        report: verifyBundleOffline(bundle),
      },
      201,
    );
  });

  app.post('/api/cases/:id/countersign', async (c) => {
    const rec = deps.store.get(c.req.param('id'));
    if (!rec) return c.json({ error: 'Case not found' }, 404);
    const body = await c.req.json().catch(() => null);
    const parsed = CounterSignRequestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid payload', issues: parsed.error.issues }, 400);
    }
    const sigB = parsed.data.partyBSignature;
    if (sigB.role !== 'party_b') {
      return c.json({ error: 'Counter-signature must have role party_b' }, 400);
    }
    const ok = verifyPartySignature({
      caseId: rec.bundle.caseId,
      category: rec.bundle.category,
      merkleRootHex: rec.bundle.merkleRootHex,
      createdAt: rec.bundle.createdAt,
      signature: sigB,
    });
    if (!ok) {
      return c.json({ error: 'Invalid Party B Ed25519 signature over manifest' }, 400);
    }
    const sigA = rec.bundle.signatures.find((s) => s.role === 'party_a');
    if (!sigA) return c.json({ error: 'Missing Party A signature' }, 400);

    const updatedSigs = [sigA, sigB];
    // Preserve original memo if already anchored on-chain so we don't break mined tx match!
    const expectedMemo = rec.bundle.zcash.txid
      ? rec.bundle.zcash.expectedMemo
      : encodeVeilSealMemo({
          caseId: rec.bundle.caseId,
          merkleRootHex: rec.bundle.merkleRootHex,
          category: rec.bundle.category,
          counterSigned: true,
          partyAFingerprint: publicKeyFingerprint(sigA.publicKeyHex),
          partyBFingerprint: publicKeyFingerprint(sigB.publicKeyHex),
        });

    const amountZec = rec.bundle.zcash.expectedAmountZat
      ? formatZec(BigInt(rec.bundle.zcash.expectedAmountZat))
      : '0.001';
    const zip321Uri = buildZip321Uri({
      address: rec.bundle.zcash.caseAddress,
      amountZec,
      memoText: expectedMemo,
      label: `VeilSeal ${rec.bundle.caseId}`,
    });

    const updatedBundle: VeilProofBundle = {
      ...rec.bundle,
      signatures: updatedSigs,
      zcash: {
        ...rec.bundle.zcash,
        expectedMemo,
      },
    };
    deps.store.upsert({
      ...rec,
      bundle: updatedBundle,
      zip321Uri,
      updatedAt: new Date().toISOString(),
    });
    const qrDataUrl = await QRCode.toDataURL(zip321Uri, { width: 220, margin: 1 });
    return c.json({
      bundle: updatedBundle,
      zip321Uri,
      qrDataUrl,
      report: verifyBundleOffline(updatedBundle),
    });
  });

  app.post('/api/cases/:id/redact', async (c) => {
    const rec = deps.store.get(c.req.param('id'));
    if (!rec) return c.json({ error: 'Case not found' }, 404);
    const body = await c.req.json().catch(() => null);
    const parsed = RedactRequestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid redaction selection', issues: parsed.error.issues }, 400);
    }
    const redacted = exportRedactedBundle({
      bundle: rec.bundle,
      redactFieldIndices: new Set(parsed.data.redactFieldIndices),
      redactTileIndices: new Set(parsed.data.redactTileIndices),
    });
    return c.json({
      bundle: redacted,
      report: verifyBundleOffline(redacted),
    });
  });

  app.post('/api/cases/:id/broadcast-relay', async (c) => {
    const rec = deps.store.get(c.req.param('id'));
    if (!rec) return c.json({ error: 'Case not found' }, 404);
    if (rec.bundle.zcash.mode !== 'testnet') {
      return c.json({ error: 'Simulated cases cannot broadcast to Zcash testnet' }, 400);
    }
    if (rec.bundle.zcash.txid) {
      return c.json({ error: 'Case already has a broadcast txid', txid: rec.bundle.zcash.txid }, 409);
    }
    try {
      const amountZec = formatZec(BigInt(rec.bundle.zcash.expectedAmountZat || '100000'));
      const sent = await sendRelay({
        toAddress: rec.bundle.zcash.caseAddress,
        amountZec,
        memoText: rec.bundle.zcash.expectedMemo,
      });
      const updated: VeilProofBundle = {
        ...rec.bundle,
        zcash: {
          ...rec.bundle.zcash,
          txid: sent.txid,
        },
      };
      deps.store.upsert({ ...rec, bundle: updated, updatedAt: new Date().toISOString() });
      return c.json({ txid: sent.txid, bundle: updated, report: verifyBundleOffline(updated) });
    } catch (err) {
      const wallet = loadLocalWallet();
      return c.json(
        {
          error: err instanceof Error ? err.message : 'Relay broadcast failed',
          relayAddress: wallet?.relayAddress ?? null,
          zip321Uri: rec.zip321Uri,
        },
        400,
      );
    }
  });

  app.post('/api/cases/:id/sync-chain', async (c) => {
    const rec = deps.store.get(c.req.param('id'));
    if (!rec) return c.json({ error: 'Case not found' }, 404);
    if (rec.bundle.zcash.mode === 'simulated') {
      return c.json({
        status: 'simulated',
        note: 'Simulated sandbox case — not on live Zcash chain.',
        bundle: rec.bundle,
        report: verifyBundleOffline(rec.bundle),
      });
    }

    const scan = await scanChain({
      ufvk: rec.bundle.zcash.caseViewingKey,
      fromHeight: Math.max(1, rec.bundle.zcash.birthdayHeight),
      networkName: rec.bundle.zcash.mode,
    });

    const expectedMin = BigInt(rec.bundle.zcash.expectedAmountZat || '0');
    const memoMatches = scan.records.filter(
      (r) => r.memoText?.trim() === rec.bundle.zcash.expectedMemo.trim(),
    );

    if (memoMatches.length === 0) {
      const resetBundle: VeilProofBundle =
        rec.bundle.zcash.minedHeight !== null
          ? {
              ...rec.bundle,
              zcash: {
                ...rec.bundle.zcash,
                minedHeight: null,
                blockTime: null,
                confirmations: 0,
              },
            }
          : rec.bundle;
      if (resetBundle !== rec.bundle) {
        deps.store.upsert({ ...rec, bundle: resetBundle, updatedAt: new Date().toISOString() });
      }
      return c.json({
        status: 'not_found',
        tipHeight: scan.tipHeight,
        scannedRecords: scan.records.length,
        bundle: resetBundle,
        report: verifyBundleOffline(resetBundle),
      });
    }

    const underpaid = memoMatches.find((r) => r.amountZat < expectedMin);
    const validHits = memoMatches
      .filter((r) => r.amountZat >= expectedMin)
      .sort((a, b) => (a.minedHeight ?? Number.MAX_SAFE_INTEGER) - (b.minedHeight ?? Number.MAX_SAFE_INTEGER));

    const hit = validHits[0];
    if (!hit) {
      return c.json(
        {
          status: 'underpaid',
          tipHeight: scan.tipHeight,
          receivedZat: underpaid?.amountZat.toString() ?? '0',
          expectedZat: expectedMin.toString(),
          bundle: rec.bundle,
          report: verifyBundleOffline(rec.bundle),
        },
        422,
      );
    }

    const updated: VeilProofBundle = {
      ...rec.bundle,
      zcash: {
        ...rec.bundle.zcash,
        txid: hit.txid,
        minedHeight: hit.minedHeight,
        blockTime: hit.blockTime,
        confirmations: hit.confirmations,
      },
    };
    deps.store.upsert({ ...rec, bundle: updated, updatedAt: new Date().toISOString() });

    return c.json({
      status: hit.minedHeight !== null ? 'anchored' : 'pending',
      tipHeight: scan.tipHeight,
      duplicateCount: validHits.length,
      bundle: updated,
      report: verifyBundleOffline(updated),
    });
  });

  app.post('/api/verify-bundle', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = VeilProofBundleSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid VeilSeal bundle', issues: parsed.error.issues }, 400);
    }
    return c.json({ report: verifyBundleOffline(parsed.data) });
  });

  app.post('/api/verify-chain', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = VerifyChainRequestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid parameters', issues: parsed.error.issues }, 400);
    }
    const { ufvk, fromHeight, expectedMemo, expectedAmountZat, txid, network } = parsed.data;
    try {
      const scan = await scanChain({ ufvk, fromHeight, networkName: network });
      const expectedMin = expectedAmountZat ? BigInt(expectedAmountZat) : 0n;
      const matches = scan.records.filter((r) => {
        if (expectedMemo && r.memoText?.trim() !== expectedMemo.trim()) return false;
        if (txid && r.txid !== txid) return false;
        return true;
      });
      const valid = matches.find((r) => r.minedHeight !== null && r.amountZat >= expectedMin);
      const underpaid = matches.find((r) => r.amountZat < expectedMin);
      return c.json({
        tipHeight: scan.tipHeight,
        tipHash: scan.tipHash,
        totalRecordsForViewingKey: scan.records.length,
        verified: Boolean(valid),
        underpaid: !valid && Boolean(underpaid),
        matchedRecord: valid
          ? {
              txid: valid.txid,
              minedHeight: valid.minedHeight,
              confirmations: valid.confirmations,
              blockTime: valid.blockTime,
              amountZat: valid.amountZat.toString(),
              memoText: valid.memoText,
            }
          : null,
        records: scan.records.map((r) => ({
          txid: r.txid,
          minedHeight: r.minedHeight,
          confirmations: r.confirmations,
          blockTime: r.blockTime,
          amountZat: r.amountZat.toString(),
          memoText: r.memoText,
        })),
      });
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : 'Chain verification failed' }, 502);
    }
  });

  // Browser-side standalone ESM protocol bundle (Merkle + Ed25519 + ZIP321 verifier)
  app.get('/assets/protocol.js', (c) => {
    if (!deps.protocolBundleJs) return c.text('// protocol bundle missing', 404);
    return c.body(deps.protocolBundleJs, 200, {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-store',
    });
  });

  // Static frontend assets
  const pubDir = deps.publicDir ?? path.resolve('public');
  app.get('/', (c) => {
    const htmlPath = path.join(pubDir, 'index.html');
    if (!fs.existsSync(htmlPath)) return c.text('UI not built yet', 404);
    return c.html(fs.readFileSync(htmlPath, 'utf8'), 200, { 'Cache-Control': 'no-store' });
  });
  app.get('/styles.css', (c) => {
    const p = path.join(pubDir, 'styles.css');
    if (!fs.existsSync(p)) return c.text('', 404);
    return c.body(fs.readFileSync(p, 'utf8'), 200, {
      'Content-Type': 'text/css; charset=utf-8',
      'Cache-Control': 'no-store',
    });
  });
  app.get('/app.js', (c) => {
    const p = path.join(pubDir, 'app.js');
    if (!fs.existsSync(p)) return c.text('', 404);
    return c.body(fs.readFileSync(p, 'utf8'), 200, {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-store',
    });
  });

  return app;
}
