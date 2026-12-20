import { cropRgbaRegion, encodeRgbaToPng } from './png.ts';
import { sealEvidenceLeaves, type FieldInput, type TileInput } from './merkle.ts';
import { generateSigningKeypair, publicKeyFingerprint, signManifest } from './signatures.ts';
import { encodeVeilSealMemo } from './memo.ts';
import type { VeilProofBundle } from './bundle.ts';

function setPixel(rgba: Uint8Array, w: number, h: number, x: number, y: number, r: number, g: number, b: number, a = 255) {
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const i = (y * w + x) * 4;
  rgba[i] = r;
  rgba[i + 1] = g;
  rgba[i + 2] = b;
  rgba[i + 3] = a;
}

function fillRect(rgba: Uint8Array, w: number, h: number, x0: number, y0: number, rw: number, rh: number, r: number, g: number, b: number) {
  for (let y = y0; y < y0 + rh; y++) {
    for (let x = x0; x < x0 + rw; x++) {
      setPixel(rgba, w, h, x, y, r, g, b);
    }
  }
}

function drawLine(rgba: Uint8Array, w: number, h: number, x0: number, y0: number, x1: number, y1: number, thickness: number, r: number, g: number, b: number) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    for (let dy = -thickness; dy <= thickness; dy++) {
      for (let dx = -thickness; dx <= thickness; dx++) {
        if (dx * dx + dy * dy <= thickness * thickness) {
          setPixel(rgba, w, h, cx + dx, cy + dy, r, g, b);
        }
      }
    }
  }
}

/**
 * Generates a realistic synthetic apartment wall + oak countertop + window + ID card badge scene (320x240)
 * for the instant sandbox & tests, plus a matching "After" photo showing a fresh dark scuff on the wall/counter
 * in tile [row=2, col=1] and a small chip on tile [row=1, col=2].
 */
export function renderApartmentInspectionPair(): {
  width: number;
  height: number;
  beforeRgba: Uint8Array;
  afterRgba: Uint8Array;
  beforePng: Uint8Array;
  afterPng: Uint8Array;
} {
  const width = 320;
  const height = 240;
  const before = new Uint8Array(width * height * 4);

  // Subtle warm plaster wall gradient
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const shade = Math.round((y / height) * 18);
      setPixel(before, width, height, x, y, 236 - shade, 230 - shade, 218 - shade);
    }
  }

  // Left-top window frame + daylight glass (tiles [0,0], [0,1], [1,0])
  fillRect(before, width, height, 18, 16, 108, 118, 72, 82, 92);
  fillRect(before, width, height, 24, 22, 46, 106, 184, 214, 232);
  fillRect(before, width, height, 74, 22, 46, 106, 178, 208, 228);

  // Framed wall picture / mirror on top-right (tile [0,2], [0,3]) -> represents sensitive personal photo / ID area
  fillRect(before, width, height, 185, 18, 112, 74, 52, 45, 38);
  fillRect(before, width, height, 192, 25, 98, 60, 214, 198, 176);
  // Stylized person silhouette inside frame (redactable face/identity zone!)
  drawLine(before, width, height, 241, 46, 241, 46, 11, 88, 104, 128);
  fillRect(before, width, height, 223, 60, 36, 24, 88, 104, 128);

  // Kitchen / apartment countertop across lower half (rows 2 & 3)
  fillRect(before, width, height, 0, 154, width, 12, 164, 124, 84);
  fillRect(before, width, height, 0, 166, width, 74, 210, 206, 198);
  // Cabinet doors & handles
  fillRect(before, width, height, 16, 174, 92, 58, 194, 190, 182);
  fillRect(before, width, height, 116, 174, 92, 58, 194, 190, 182);
  fillRect(before, width, height, 216, 174, 92, 58, 194, 190, 182);
  fillRect(before, width, height, 96, 190, 4, 20, 90, 95, 102);
  fillRect(before, width, height, 196, 190, 4, 20, 90, 95, 102);
  fillRect(before, width, height, 296, 190, 4, 20, 90, 95, 102);

  // Small clean appliance / kettle on right countertop
  fillRect(before, width, height, 242, 108, 42, 46, 46, 52, 60);
  fillRect(before, width, height, 248, 114, 30, 10, 110, 180, 160);

  // Keycard / passport doc lying on bottom-right tile [3,3] (sensitive by default!)
  fillRect(before, width, height, 246, 186, 56, 36, 34, 62, 118);
  fillRect(before, width, height, 252, 194, 14, 16, 224, 210, 180);
  fillRect(before, width, height, 270, 195, 26, 4, 236, 238, 242);
  fillRect(before, width, height, 270, 203, 20, 4, 236, 238, 242);

  // Create AFTER image with a clear new scuff/scratch in tile [2,1] (x=95..148, y=132..165)
  const after = new Uint8Array(before);
  drawLine(after, width, height, 96, 134, 146, 162, 3, 52, 34, 28);
  drawLine(after, width, height, 104, 160, 138, 138, 2, 168, 42, 42);
  // Second minor mark on tile [1,2]
  drawLine(after, width, height, 178, 96, 206, 116, 2, 74, 48, 40);

  return {
    width,
    height,
    beforeRgba: before,
    afterRgba: after,
    beforePng: encodeRgbaToPng(width, height, before),
    afterPng: encodeRgbaToPng(width, height, after),
  };
}

export function sliceRgbaIntoPngTiles(args: {
  imageId: string;
  width: number;
  height: number;
  rgba: Uint8Array;
  rows: number;
  cols: number;
}): TileInput[] {
  const tiles: TileInput[] = [];
  const baseW = Math.floor(args.width / args.cols);
  const baseH = Math.floor(args.height / args.rows);

  for (let row = 0; row < args.rows; row++) {
    for (let col = 0; col < args.cols; col++) {
      const x = col * baseW;
      const y = row * baseH;
      const w = col === args.cols - 1 ? args.width - x : baseW;
      const h = row === args.rows - 1 ? args.height - y : baseH;
      const cropped = cropRgbaRegion(args.width, args.rgba, x, y, w, h);
      const png = encodeRgbaToPng(w, h, cropped);
      tiles.push({
        imageId: args.imageId,
        row,
        col,
        rows: args.rows,
        cols: args.cols,
        x,
        y,
        width: w,
        height: h,
        mimeType: 'image/png',
        bytes: png,
      });
    }
  }
  return tiles;
}

export function buildSimulatedRentalDemoCase(): {
  bundle: VeilProofBundle;
  afterPngBase64: string;
  beforePngBase64: string;
  suggestedRedactFields: number[];
  suggestedRedactTiles: number[];
} {
  const caseId = 'VS-ALMATY-402';
  const category = 'rental' as const;
  const createdAt = '2026-12-19T12:00:00.000Z';
  const scene = renderApartmentInspectionPair();
  const tiles = sliceRgbaIntoPngTiles({
    imageId: 'move-in-kitchen',
    width: scene.width,
    height: scene.height,
    rgba: scene.beforeRgba,
    rows: 4,
    cols: 4,
  });

  const fieldInputs: FieldInput[] = [
    { key: 'property', label: 'Property / Unit', value: 'Astana, Dostyk St 18, Apt 402' },
    { key: 'deposit', label: 'Security Deposit', value: '180,000 KZT (0.010 TAZ)' },
    { key: 'move_in_date', label: 'Handover Date', value: '2026-03-01 14:00 UTC+5' },
    { key: 'condition_note', label: 'Countertop & Wall Note', value: 'Oak countertop clean, zero scuffs near window' },
    { key: 'tenant_iin', label: 'Tenant IIN (Private ID)', value: '990412350814', sensitiveDefault: true },
    { key: 'tenant_card', label: 'Refund Card / Phone', value: '+7 701 555 0192 · Kaspi *4821', sensitiveDefault: true },
  ];

  const sealed = sealEvidenceLeaves({ fields: fieldInputs, tiles });
  const keyA = generateSigningKeypair();
  const keyB = generateSigningKeypair();

  const sigA = signManifest({
    caseId,
    category,
    merkleRootHex: sealed.merkleRootHex,
    createdAt,
    role: 'party_a',
    label: 'Landlord (A. Kassymov)',
    privateKeyHex: keyA.privateKeyHex,
  });

  const sigB = signManifest({
    caseId,
    category,
    merkleRootHex: sealed.merkleRootHex,
    createdAt,
    role: 'party_b',
    label: 'Tenant (D. Nurpeisov)',
    privateKeyHex: keyB.privateKeyHex,
  });

  const expectedMemo = encodeVeilSealMemo({
    caseId,
    merkleRootHex: sealed.merkleRootHex,
    category,
    counterSigned: true,
    partyAFingerprint: publicKeyFingerprint(keyA.publicKeyHex),
    partyBFingerprint: publicKeyFingerprint(keyB.publicKeyHex),
  });

  const bundle: VeilProofBundle = {
    format: 'veilseal/proof/v1',
    caseId,
    category,
    title: 'Apt 402 Move-In Handover & Deposit Seal',
    createdAt,
    merkleRootHex: sealed.merkleRootHex,
    imageWidth: scene.width,
    imageHeight: scene.height,
    fields: sealed.fields,
    tiles: sealed.tiles,
    signatures: [sigA, sigB],
    zcash: {
      mode: 'simulated',
      caseAddress: 'utest1simulatedcaseaddress0000000000000000000000000000000000000000',
      caseViewingKey: 'uviewtest1simulatedviewingkey000000000000000000000000000000000000',
      birthdayHeight: 4763900,
      expectedMemo,
      expectedAmountZat: '1000000',
      txid: null,
      minedHeight: null,
      blockTime: null,
      confirmations: null,
    },
  };

  return {
    bundle,
    beforePngBase64: Buffer.from(scene.beforePng).toString('base64'),
    afterPngBase64: Buffer.from(scene.afterPng).toString('base64'),
    // Redact Tenant IIN (index 4), Refund Card (index 5), personal wall portrait tiles [0,2],[0,3] (indices 6+2, 6+3) and ID card tile [3,3] (index 6+15)
    suggestedRedactFields: [4, 5],
    suggestedRedactTiles: [8, 9, 21],
  };
}
