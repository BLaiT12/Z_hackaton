/**
 * Bounded 512-byte Zcash shielded memo format for VeilSeal commitments.
 * Format (UTF-8 text, <= 512 bytes so any standard wallet & explorer/viewer can inspect):
 *   VS1|c=<caseId>|r=<merkleRootHex>|k=<category>|cs=<0|1>|a=<partyAFp>|b=<partyBFp|none>
 */
export interface VeilSealMemo {
  version: 'VS1';
  caseId: string;
  merkleRootHex: string;
  category: string;
  counterSigned: boolean;
  partyAFingerprint: string;
  partyBFingerprint: string | null;
}

const MAX_MEMO_BYTES = 512;

export function encodeVeilSealMemo(memo: Omit<VeilSealMemo, 'version'>): string {
  const clean = (s: string) => s.replace(/[|\r\n]/g, '_').slice(0, 32);
  if (!/^[0-9a-f]{64}$/i.test(memo.merkleRootHex)) {
    throw new Error('Merkle root must be 64 hex chars');
  }
  const encoded = [
    'VS1',
    `c=${clean(memo.caseId)}`,
    `r=${memo.merkleRootHex.toLowerCase()}`,
    `k=${clean(memo.category)}`,
    `cs=${memo.counterSigned ? '1' : '0'}`,
    `a=${clean(memo.partyAFingerprint)}`,
    `b=${memo.partyBFingerprint ? clean(memo.partyBFingerprint) : 'none'}`,
  ].join('|');

  const byteLen = new TextEncoder().encode(encoded).length;
  if (byteLen > MAX_MEMO_BYTES) {
    throw new Error(`Memo exceeds 512 bytes (${byteLen})`);
  }
  return encoded;
}

export function decodeVeilSealMemo(text: string): VeilSealMemo | null {
  const trimmed = text.replace(/\0+$/, '').trim();
  if (!trimmed.startsWith('VS1|')) return null;
  const parts = trimmed.split('|');
  const map = new Map<string, string>();
  for (const part of parts.slice(1)) {
    const eq = part.indexOf('=');
    if (eq === -1) return null;
    map.set(part.slice(0, eq), part.slice(eq + 1));
  }
  const caseId = map.get('c');
  const merkleRootHex = map.get('r');
  const category = map.get('k');
  const cs = map.get('cs');
  const a = map.get('a');
  const b = map.get('b');
  if (!caseId || !merkleRootHex || !/^[0-9a-f]{64}$/i.test(merkleRootHex) || !category || !cs || !a) {
    return null;
  }
  return {
    version: 'VS1',
    caseId,
    merkleRootHex: merkleRootHex.toLowerCase(),
    category,
    counterSigned: cs === '1',
    partyAFingerprint: a,
    partyBFingerprint: !b || b === 'none' ? null : b,
  };
}
