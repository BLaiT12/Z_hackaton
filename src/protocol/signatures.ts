import { ed25519 } from '@noble/curves/ed25519';
import { bytesToHex, canonicalize, hexToBytes, sha256Hex, utf8Bytes } from './canonical.ts';

export interface Ed25519Keypair {
  publicKeyHex: string;
  privateKeyHex: string;
}

export interface PartySignature {
  role: 'party_a' | 'party_b';
  label: string;
  publicKeyHex: string;
  signatureHex: string;
  signedAt: string;
}

export function generateSigningKeypair(): Ed25519Keypair {
  const priv = ed25519.utils.randomPrivateKey();
  const pub = ed25519.getPublicKey(priv);
  return {
    privateKeyHex: bytesToHex(priv),
    publicKeyHex: bytesToHex(pub),
  };
}

export function publicKeyFingerprint(publicKeyHex: string): string {
  return sha256Hex(hexToBytes(publicKeyHex)).slice(0, 12);
}

export function buildManifestPayloadBytes(args: {
  caseId: string;
  category: string;
  merkleRootHex: string;
  createdAt: string;
}): Uint8Array {
  return utf8Bytes(
    'VS1/MANIFEST\0' +
      canonicalize({
        caseId: args.caseId,
        category: args.category,
        merkleRootHex: args.merkleRootHex.toLowerCase(),
        createdAt: args.createdAt,
      }),
  );
}

export function signManifest(args: {
  caseId: string;
  category: string;
  merkleRootHex: string;
  createdAt: string;
  role: 'party_a' | 'party_b';
  label: string;
  privateKeyHex: string;
}): PartySignature {
  const priv = hexToBytes(args.privateKeyHex);
  const pub = bytesToHex(ed25519.getPublicKey(priv));
  const msg = buildManifestPayloadBytes(args);
  const sig = ed25519.sign(msg, priv);
  return {
    role: args.role,
    label: args.label,
    publicKeyHex: pub,
    signatureHex: bytesToHex(sig),
    signedAt: new Date().toISOString(),
  };
}

export function verifyPartySignature(args: {
  caseId: string;
  category: string;
  merkleRootHex: string;
  createdAt: string;
  signature: PartySignature;
}): boolean {
  try {
    const msg = buildManifestPayloadBytes(args);
    return ed25519.verify(
      hexToBytes(args.signature.signatureHex),
      msg,
      hexToBytes(args.signature.publicKeyHex),
    );
  } catch {
    return false;
  }
}
