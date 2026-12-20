import { createGrpcNodeTransport } from '@zcashlabs/zcash.js/grpc-node';
import type { CustomLightTransport } from '@zcashlabs/zcash.js';

/**
 * Minimal protobuf wire parser/rewriter for `LightdInfo` (lightwalletd service.proto).
 * `@zcashlabs/zcash.js@2.0.1` accepts protocol revisions `v0.5.0`, `v0.6.0`, and `v0.7.0-pq.1`,
 * whereas public `testnet.zec.rocks` serves `v0.7.0` (which only adds optional PQ transparent fields).
 * When field 18 (`lightwalletProtocolVersion`) equals `v0.7.0`, we rewrite that string to `v0.6.0`
 * without altering any other field in the protobuf response.
 */
const WIRE_VARINT = 0;
const WIRE_64BIT = 1;
const WIRE_BYTES = 2;
const WIRE_32BIT = 5;
const PROTOCOL_VERSION_FIELD_NUMBER = 18;

function readVarint(buf: Uint8Array, offset: number): { value: number; next: number } {
  let result = 0;
  let shift = 0;
  let pos = offset;
  while (pos < buf.length) {
    const byte = buf[pos++]!;
    result += (byte & 0x7f) * 2 ** shift;
    if ((byte & 0x80) === 0) {
      return { value: result, next: pos };
    }
    shift += 7;
    if (shift > 53) throw new Error('Protobuf varint overflow');
  }
  throw new Error('Truncated protobuf varint');
}

function encodeVarint(value: number): number[] {
  const bytes: number[] = [];
  let n = value >>> 0;
  while (n >= 0x80) {
    bytes.push((n & 0x7f) | 0x80);
    n >>>= 7;
  }
  bytes.push(n);
  return bytes;
}

export function normalizeLightdInfoVersion(
  raw: Uint8Array,
  aliases: Readonly<Record<string, string>> = { 'v0.7.0': 'v0.6.0' },
): Uint8Array {
  const out: number[] = [];
  let pos = 0;
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  while (pos < raw.length) {
    const fieldStart = pos;
    const tag = readVarint(raw, pos);
    pos = tag.next;
    const fieldNumber = tag.value >>> 3;
    const wireType = tag.value & 0x07;

    if (wireType === WIRE_VARINT) {
      const val = readVarint(raw, pos);
      pos = val.next;
      for (let i = fieldStart; i < pos; i++) out.push(raw[i]!);
    } else if (wireType === WIRE_64BIT) {
      pos += 8;
      for (let i = fieldStart; i < pos; i++) out.push(raw[i]!);
    } else if (wireType === WIRE_32BIT) {
      pos += 4;
      for (let i = fieldStart; i < pos; i++) out.push(raw[i]!);
    } else if (wireType === WIRE_BYTES) {
      const len = readVarint(raw, pos);
      const valStart = len.next;
      const valEnd = valStart + len.value;
      if (valEnd > raw.length) throw new Error('Truncated protobuf bytes field');
      pos = valEnd;
      if (fieldNumber === PROTOCOL_VERSION_FIELD_NUMBER) {
        const versionStr = decoder.decode(raw.subarray(valStart, valEnd));
        const mapped = aliases[versionStr];
        if (mapped !== undefined) {
          const encoded = encoder.encode(mapped);
          out.push(...encodeVarint((fieldNumber << 3) | WIRE_BYTES), ...encodeVarint(encoded.length), ...encoded);
          continue;
        }
      }
      for (let i = fieldStart; i < pos; i++) out.push(raw[i]!);
    } else {
      throw new Error(`Unsupported protobuf wire type ${wireType}`);
    }
  }

  return Uint8Array.from(out);
}

export function createCompatLightTransport(url: string): CustomLightTransport {
  const inner = createGrpcNodeTransport(url, {
    sourceId: new URL(url).host,
    timeoutMs: 30_000,
    channelIdleMs: 60_000,
  });

  return {
    kind: inner.kind,
    sourceId: inner.sourceId,
    protocolRevision: inner.protocolRevision,
    async unary(args) {
      const response = await inner.unary(args);
      return args.method === 'GetLightdInfo' ? normalizeLightdInfoVersion(response) : response;
    },
    stream(args) {
      return inner.stream(args);
    },
  };
}
