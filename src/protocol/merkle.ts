import {
  bytesToHex,
  concatBytes,
  hexToBytes,
  randomSaltHex,
  sha256Bytes,
  uint32BE,
  utf8Bytes,
} from './canonical.ts';

export type LeafKind = 'field' | 'tile';

export interface SealedFieldLeaf {
  kind: 'field';
  index: number;
  key: string;
  label: string;
  sensitiveDefault?: boolean;
  redacted: false;
  value: string;
  saltHex: string;
  leafHashHex: string;
}

export interface RedactedFieldLeaf {
  kind: 'field';
  index: number;
  key: string;
  label: string;
  sensitiveDefault?: boolean;
  redacted: true;
  /** Length hint only (number of characters hidden), never plaintext or salt. */
  hiddenLength: number;
  leafHashHex: string;
}

export type FieldLeaf = SealedFieldLeaf | RedactedFieldLeaf;

export interface SealedTileLeaf {
  kind: 'tile';
  index: number;
  imageId: string;
  row: number;
  col: number;
  rows: number;
  cols: number;
  x: number;
  y: number;
  width: number;
  height: number;
  mimeType: string;
  redacted: false;
  dataBase64: string;
  saltHex: string;
  leafHashHex: string;
}

export interface RedactedTileLeaf {
  kind: 'tile';
  index: number;
  imageId: string;
  row: number;
  col: number;
  rows: number;
  cols: number;
  x: number;
  y: number;
  width: number;
  height: number;
  mimeType: string;
  redacted: true;
  leafHashHex: string;
}

export type TileLeaf = SealedTileLeaf | RedactedTileLeaf;
export type EvidenceLeaf = FieldLeaf | TileLeaf;

export interface FieldInput {
  key: string;
  label: string;
  value: string;
  sensitiveDefault?: boolean;
}

export interface TileInput {
  imageId: string;
  row: number;
  col: number;
  rows: number;
  cols: number;
  x: number;
  y: number;
  width: number;
  height: number;
  mimeType: string;
  bytes: Uint8Array;
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
  return btoa(bin);
}

export function hashFieldLeaf(args: {
  index: number;
  key: string;
  value: string;
  saltHex: string;
}): string {
  const salt = hexToBytes(args.saltHex);
  if (salt.length !== 32) {
    throw new Error(`Field leaf ${args.index} must have a 32-byte (256-bit) salt`);
  }
  const payload = concatBytes(
    utf8Bytes('VS1/LEAF/FIELD\0'),
    uint32BE(args.index),
    utf8Bytes(args.key),
    utf8Bytes('\0'),
    salt,
    utf8Bytes(args.value),
  );
  return bytesToHex(sha256Bytes(concatBytes(new Uint8Array([0x00]), payload)));
}

export function hashTileLeaf(args: {
  index: number;
  imageId: string;
  row: number;
  col: number;
  rows: number;
  cols: number;
  x: number;
  y: number;
  width: number;
  height: number;
  mimeType: string;
  bytes: Uint8Array;
  saltHex: string;
}): string {
  const salt = hexToBytes(args.saltHex);
  if (salt.length !== 32) {
    throw new Error(`Tile leaf ${args.index} must have a 32-byte (256-bit) salt`);
  }
  const payload = concatBytes(
    utf8Bytes('VS1/LEAF/TILE\0'),
    uint32BE(args.index),
    utf8Bytes(args.imageId),
    utf8Bytes('\0'),
    uint32BE(args.row),
    uint32BE(args.col),
    uint32BE(args.rows),
    uint32BE(args.cols),
    uint32BE(args.x),
    uint32BE(args.y),
    uint32BE(args.width),
    uint32BE(args.height),
    utf8Bytes(args.mimeType),
    utf8Bytes('\0'),
    salt,
    args.bytes,
  );
  return bytesToHex(sha256Bytes(concatBytes(new Uint8Array([0x00]), payload)));
}

function hashEmptyLeaf(index: number): Uint8Array {
  return sha256Bytes(
    concatBytes(new Uint8Array([0x00]), utf8Bytes('VS1/LEAF/EMPTY\0'), uint32BE(index)),
  );
}

function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

export function computeMerkleRootFromHashes(leafHashesHex: readonly string[]): string {
  if (leafHashesHex.length === 0) {
    throw new Error('Cannot compute Merkle root of zero leaves');
  }
  const size = nextPowerOfTwo(leafHashesHex.length);
  let level: Uint8Array[] = [];
  for (let i = 0; i < size; i++) {
    if (i < leafHashesHex.length) {
      const h = hexToBytes(leafHashesHex[i]!);
      if (h.length !== 32) throw new Error(`Invalid 32-byte leaf hash at index ${i}`);
      level.push(h);
    } else {
      level.push(hashEmptyLeaf(i));
    }
  }
  while (level.length > 1) {
    const next: Uint8Array[] = [];
    for (let i = 0; i < level.length; i += 2) {
      next.push(sha256Bytes(concatBytes(new Uint8Array([0x01]), level[i]!, level[i + 1]!)));
    }
    level = next;
  }
  return bytesToHex(level[0]!);
}

export function sealEvidenceLeaves(args: {
  fields: readonly FieldInput[];
  tiles: readonly TileInput[];
}): {
  fields: SealedFieldLeaf[];
  tiles: SealedTileLeaf[];
  merkleRootHex: string;
} {
  let idx = 0;
  const fields: SealedFieldLeaf[] = args.fields.map((f) => {
    const index = idx++;
    const saltHex = randomSaltHex(32);
    const leafHashHex = hashFieldLeaf({ index, key: f.key, value: f.value, saltHex });
    return {
      kind: 'field',
      index,
      key: f.key,
      label: f.label,
      sensitiveDefault: f.sensitiveDefault,
      redacted: false,
      value: f.value,
      saltHex,
      leafHashHex,
    };
  });

  const tiles: SealedTileLeaf[] = args.tiles.map((t) => {
    const index = idx++;
    const saltHex = randomSaltHex(32);
    const leafHashHex = hashTileLeaf({ ...t, index, saltHex });
    return {
      kind: 'tile',
      index,
      imageId: t.imageId,
      row: t.row,
      col: t.col,
      rows: t.rows,
      cols: t.cols,
      x: t.x,
      y: t.y,
      width: t.width,
      height: t.height,
      mimeType: t.mimeType,
      redacted: false,
      dataBase64: bytesToBase64(t.bytes),
      saltHex,
      leafHashHex,
    };
  });

  const allHashes = [...fields.map((f) => f.leafHashHex), ...tiles.map((t) => t.leafHashHex)];
  const merkleRootHex = computeMerkleRootFromHashes(allHashes);
  return { fields, tiles, merkleRootHex };
}

export function redactEvidenceLeaves(args: {
  fields: readonly FieldLeaf[];
  tiles: readonly TileLeaf[];
  redactFieldIndices?: ReadonlySet<number>;
  redactTileIndices?: ReadonlySet<number>;
}): { fields: FieldLeaf[]; tiles: TileLeaf[] } {
  const fSet = args.redactFieldIndices ?? new Set<number>();
  const tSet = args.redactTileIndices ?? new Set<number>();

  const fields: FieldLeaf[] = args.fields.map((f) => {
    if (f.redacted || !fSet.has(f.index)) return f;
    return {
      kind: 'field',
      index: f.index,
      key: f.key,
      label: f.label,
      sensitiveDefault: f.sensitiveDefault,
      redacted: true,
      hiddenLength: f.value.length,
      leafHashHex: f.leafHashHex,
    };
  });

  const tiles: TileLeaf[] = args.tiles.map((t) => {
    if (t.redacted || !tSet.has(t.index)) return t;
    return {
      kind: 'tile',
      index: t.index,
      imageId: t.imageId,
      row: t.row,
      col: t.col,
      rows: t.rows,
      cols: t.cols,
      x: t.x,
      y: t.y,
      width: t.width,
      height: t.height,
      mimeType: t.mimeType,
      redacted: true,
      leafHashHex: t.leafHashHex,
    };
  });

  return { fields, tiles };
}

export interface LeafMismatch {
  kind: LeafKind;
  index: number;
  label: string;
  reason: string;
}

export interface MerkleVerificationResult {
  valid: boolean;
  expectedRootHex: string;
  computedRootHex: string | null;
  totalLeaves: number;
  disclosedCount: number;
  redactedCount: number;
  redactedFraction: number;
  mismatches: LeafMismatch[];
  contextWarning: string | null;
}

export function verifyEvidenceMerkle(args: {
  expectedRootHex: string;
  fields: readonly FieldLeaf[];
  tiles: readonly TileLeaf[];
}): MerkleVerificationResult {
  const combined: EvidenceLeaf[] = [...args.fields, ...args.tiles].sort((a, b) => a.index - b.index);
  const mismatches: LeafMismatch[] = [];
  const leafHashes: string[] = [];

  let disclosedCount = 0;
  let redactedCount = 0;

  for (let expectedIdx = 0; expectedIdx < combined.length; expectedIdx++) {
    const leaf = combined[expectedIdx]!;
    if (leaf.index !== expectedIdx) {
      mismatches.push({
        kind: leaf.kind,
        index: leaf.index,
        label: leaf.kind === 'field' ? leaf.label : `${leaf.imageId} [${leaf.row},${leaf.col}]`,
        reason: `Expected sequential leaf index ${expectedIdx}, found ${leaf.index}`,
      });
    }
    if (leaf.redacted) {
      redactedCount++;
      if (!/^[0-9a-f]{64}$/i.test(leaf.leafHashHex)) {
        mismatches.push({
          kind: leaf.kind,
          index: leaf.index,
          label: leaf.kind === 'field' ? leaf.label : `${leaf.imageId} [${leaf.row},${leaf.col}]`,
          reason: 'Malformed redacted leaf hash',
        });
      }
      leafHashes.push(leaf.leafHashHex.toLowerCase());
      continue;
    }

    disclosedCount++;
    try {
      const recomputed =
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
              bytes: base64ToBytes(leaf.dataBase64),
              saltHex: leaf.saltHex,
            });
      if (recomputed !== leaf.leafHashHex.toLowerCase()) {
        mismatches.push({
          kind: leaf.kind,
          index: leaf.index,
          label: leaf.kind === 'field' ? leaf.label : `${leaf.imageId} [${leaf.row},${leaf.col}]`,
          reason: 'Content or salt was modified after sealing (leaf hash mismatch)',
        });
      }
      leafHashes.push(recomputed);
    } catch (err) {
      mismatches.push({
        kind: leaf.kind,
        index: leaf.index,
        label: leaf.kind === 'field' ? leaf.label : `${leaf.imageId} [${leaf.row},${leaf.col}]`,
        reason: err instanceof Error ? err.message : 'Leaf verification failed',
      });
      leafHashes.push('0'.repeat(64));
    }
  }

  let computedRootHex: string | null = null;
  if (leafHashes.length > 0) {
    try {
      computedRootHex = computeMerkleRootFromHashes(leafHashes);
    } catch {
      computedRootHex = null;
    }
  }

  const rootMatches =
    computedRootHex !== null &&
    computedRootHex.toLowerCase() === args.expectedRootHex.toLowerCase();

  if (!rootMatches && mismatches.length === 0) {
    mismatches.push({
      kind: 'field',
      index: -1,
      label: 'Merkle Root',
      reason: 'Recomputed Merkle root does not match the Zcash-anchored commitment',
    });
  }

  const totalLeaves = combined.length;
  const redactedFraction = totalLeaves > 0 ? redactedCount / totalLeaves : 0;
  const contextWarning =
    redactedCount > 0
      ? `${redactedCount} of ${totalLeaves} fragments (${Math.round(redactedFraction * 100)}%) are intentionally hidden by the prover. Hidden clauses or regions could contain exceptions or context.`
      : null;

  return {
    valid: rootMatches && mismatches.length === 0,
    expectedRootHex: args.expectedRootHex.toLowerCase(),
    computedRootHex,
    totalLeaves,
    disclosedCount,
    redactedCount,
    redactedFraction,
    mismatches,
    contextWarning,
  };
}
