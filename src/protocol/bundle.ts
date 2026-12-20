import { z } from 'zod';
import {
  redactEvidenceLeaves,
  verifyEvidenceMerkle,
  type FieldLeaf,
  type MerkleVerificationResult,
  type TileLeaf,
} from './merkle.ts';
import { verifyPartySignature, publicKeyFingerprint, type PartySignature } from './signatures.ts';
import { decodeVeilSealMemo, type VeilSealMemo } from './memo.ts';

export const FieldLeafSchema = z.discriminatedUnion('redacted', [
  z.object({
    kind: z.literal('field'),
    index: z.number().int().nonnegative(),
    key: z.string().max(128),
    label: z.string().max(256),
    sensitiveDefault: z.boolean().optional(),
    redacted: z.literal(false),
    value: z.string().max(10_000),
    saltHex: z.string().regex(/^[0-9a-f]{64}$/i),
    leafHashHex: z.string().regex(/^[0-9a-f]{64}$/i),
  }),
  z.object({
    kind: z.literal('field'),
    index: z.number().int().nonnegative(),
    key: z.string().max(128),
    label: z.string().max(256),
    sensitiveDefault: z.boolean().optional(),
    redacted: z.literal(true),
    hiddenLength: z.number().int().nonnegative(),
    leafHashHex: z.string().regex(/^[0-9a-f]{64}$/i),
  }),
]);

export const TileLeafSchema = z.discriminatedUnion('redacted', [
  z.object({
    kind: z.literal('tile'),
    index: z.number().int().nonnegative(),
    imageId: z.string().max(128),
    row: z.number().int().nonnegative(),
    col: z.number().int().nonnegative(),
    rows: z.number().int().positive(),
    cols: z.number().int().positive(),
    x: z.number().int().nonnegative(),
    y: z.number().int().nonnegative(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    mimeType: z.string().max(128),
    redacted: z.literal(false),
    dataBase64: z.string().max(4 * 1024 * 1024),
    saltHex: z.string().regex(/^[0-9a-f]{64}$/i),
    leafHashHex: z.string().regex(/^[0-9a-f]{64}$/i),
  }),
  z.object({
    kind: z.literal('tile'),
    index: z.number().int().nonnegative(),
    imageId: z.string().max(128),
    row: z.number().int().nonnegative(),
    col: z.number().int().nonnegative(),
    rows: z.number().int().positive(),
    cols: z.number().int().positive(),
    x: z.number().int().nonnegative(),
    y: z.number().int().nonnegative(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    mimeType: z.string().max(128),
    redacted: z.literal(true),
    leafHashHex: z.string().regex(/^[0-9a-f]{64}$/i),
  }),
]);

export const PartySignatureSchema = z.object({
  role: z.enum(['party_a', 'party_b']),
  label: z.string().max(256),
  publicKeyHex: z.string().regex(/^[0-9a-f]{64}$/i),
  signatureHex: z.string().regex(/^[0-9a-f]{128}$/i),
  signedAt: z.string(),
});

export const ZcashAnchorSchema = z.object({
  mode: z.enum(['testnet', 'mainnet', 'simulated']),
  caseAddress: z.string(),
  caseViewingKey: z.string(),
  birthdayHeight: z.number().int().nonnegative(),
  expectedMemo: z.string(),
  expectedAmountZat: z.string().optional(),
  txid: z.string().nullable(),
  minedHeight: z.number().int().nullable(),
  blockTime: z.number().int().nullable(),
  confirmations: z.number().int().nullable(),
});

export const VeilProofBundleSchema = z.object({
  format: z.literal('veilseal/proof/v1'),
  caseId: z.string().min(1),
  category: z.enum(['rental', 'resale', 'witness', 'receipt']),
  title: z.string().min(1),
  createdAt: z.string(),
  merkleRootHex: z.string().regex(/^[0-9a-f]{64}$/i),
  imageWidth: z.number().int().positive(),
  imageHeight: z.number().int().positive(),
  fields: z.array(FieldLeafSchema).max(64),
  tiles: z.array(TileLeafSchema).max(36),
  signatures: z.array(PartySignatureSchema),
  zcash: ZcashAnchorSchema,
});

export type VeilProofBundle = z.infer<typeof VeilProofBundleSchema>;

export interface BundleVerificationReport {
  overallValid: boolean;
  merkle: MerkleVerificationResult;
  signatures: {
    partyAValid: boolean;
    partyBValid: boolean;
    counterSigned: boolean;
    details: { role: string; label: string; publicKeyHex: string; valid: boolean }[];
  };
  memoMatch: {
    parsed: VeilSealMemo | null;
    rootMatchesBundle: boolean;
    caseMatchesBundle: boolean;
    counterSignFlagConsistent: boolean;
  };
  chain: {
    mode: 'testnet' | 'mainnet' | 'simulated';
    status: 'simulated' | 'anchored' | 'pending' | 'unverified';
    note: string;
  };
}

export function exportRedactedBundle(args: {
  bundle: VeilProofBundle;
  redactFieldIndices?: ReadonlySet<number>;
  redactTileIndices?: ReadonlySet<number>;
}): VeilProofBundle {
  const { fields, tiles } = redactEvidenceLeaves({
    fields: args.bundle.fields as FieldLeaf[],
    tiles: args.bundle.tiles as TileLeaf[],
    redactFieldIndices: args.redactFieldIndices,
    redactTileIndices: args.redactTileIndices,
  });
  return {
    ...args.bundle,
    fields,
    tiles,
  };
}

export function verifyBundleOffline(bundle: VeilProofBundle): BundleVerificationReport {
  const merkle = verifyEvidenceMerkle({
    expectedRootHex: bundle.merkleRootHex,
    fields: bundle.fields as FieldLeaf[],
    tiles: bundle.tiles as TileLeaf[],
  });

  const sigDetails = bundle.signatures.map((sig) => ({
    role: sig.role,
    label: sig.label,
    publicKeyHex: sig.publicKeyHex,
    valid: verifyPartySignature({
      caseId: bundle.caseId,
      category: bundle.category,
      merkleRootHex: bundle.merkleRootHex,
      createdAt: bundle.createdAt,
      signature: sig as PartySignature,
    }),
  }));

  const partyAValid = sigDetails.some((s) => s.role === 'party_a' && s.valid);
  const partyBValid = sigDetails.some((s) => s.role === 'party_b' && s.valid);
  const allPresentedSigsValid = sigDetails.every((s) => s.valid);
  const counterSigned = partyAValid && partyBValid;

  const parsedMemo = decodeVeilSealMemo(bundle.zcash.expectedMemo);
  const rootMatchesBundle =
    parsedMemo !== null &&
    parsedMemo.merkleRootHex.toLowerCase() === bundle.merkleRootHex.toLowerCase();
  const caseMatchesBundle = parsedMemo !== null && parsedMemo.caseId === bundle.caseId;
  const sigA = bundle.signatures.find((s) => s.role === 'party_a');
  const sigB = bundle.signatures.find((s) => s.role === 'party_b');
  const partyAFpMatches =
    parsedMemo !== null &&
    sigA !== undefined &&
    parsedMemo.partyAFingerprint === publicKeyFingerprint(sigA.publicKeyHex);
  const partyBFpMatches =
    parsedMemo !== null &&
    (!parsedMemo.partyBFingerprint ||
      (sigB !== undefined && parsedMemo.partyBFingerprint === publicKeyFingerprint(sigB.publicKeyHex)));
  const counterSignFlagConsistent =
    parsedMemo !== null &&
    (!parsedMemo.counterSigned || counterSigned) &&
    partyAFpMatches &&
    partyBFpMatches;

  let chainStatus: 'simulated' | 'anchored' | 'pending' | 'unverified' = 'unverified';
  let chainNote = 'Not yet verified against live Zcash chain.';
  if (bundle.zcash.mode === 'simulated') {
    chainStatus = 'simulated';
    chainNote = 'SIMULATED sandbox commitment — not mined on Zcash.';
  } else if (bundle.zcash.txid && bundle.zcash.minedHeight !== null) {
    chainStatus = 'anchored';
    chainNote = `Recorded in Zcash ${bundle.zcash.mode} block #${bundle.zcash.minedHeight} (verify independently via UFVK/lightwalletd).`;
  } else if (bundle.zcash.txid) {
    chainStatus = 'pending';
    chainNote = 'Broadcast txid present; awaiting block confirmation.';
  }

  const overallValid =
    merkle.valid &&
    allPresentedSigsValid &&
    partyAValid &&
    rootMatchesBundle &&
    caseMatchesBundle &&
    counterSignFlagConsistent;

  return {
    overallValid,
    merkle,
    signatures: {
      partyAValid,
      partyBValid,
      counterSigned,
      details: sigDetails,
    },
    memoMatch: {
      parsed: parsedMemo,
      rootMatchesBundle,
      caseMatchesBundle,
      counterSignFlagConsistent,
    },
    chain: {
      mode: bundle.zcash.mode,
      status: chainStatus,
      note: chainNote,
    },
  };
}
