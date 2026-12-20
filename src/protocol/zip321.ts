export interface Zip321Request {
  address: string;
  amountZec?: string;
  memoText?: string;
  label?: string;
  message?: string;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let b64: string;
  if (typeof Buffer !== 'undefined') {
    b64 = Buffer.from(bytes).toString('base64');
  } else {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
    b64 = btoa(bin);
  }
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64u: string): string {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(padded, 'base64').toString('utf8');
  }
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function buildZip321Uri(req: Zip321Request): string {
  const params: string[] = [];
  if (req.amountZec) params.push(`amount=${encodeURIComponent(req.amountZec)}`);
  if (req.memoText) {
    const bytes = new TextEncoder().encode(req.memoText);
    if (bytes.length > 512) throw new Error('ZIP-321 memo exceeds 512 bytes');
    params.push(`memo=${toBase64Url(req.memoText)}`);
  }
  if (req.label) params.push(`label=${encodeURIComponent(req.label)}`);
  if (req.message) params.push(`message=${encodeURIComponent(req.message)}`);
  return params.length > 0 ? `zcash:${req.address}?${params.join('&')}` : `zcash:${req.address}`;
}

export function parseZip321Uri(uri: string): Zip321Request | null {
  if (!uri.startsWith('zcash:')) return null;
  const body = uri.slice('zcash:'.length);
  const qIdx = body.indexOf('?');
  const address = (qIdx === -1 ? body : body.slice(0, qIdx)).trim();
  if (!address) return null;
  const out: Zip321Request = { address };
  if (qIdx === -1) return out;
  const qs = body.slice(qIdx + 1);
  for (const pair of qs.split('&')) {
    const eq = pair.indexOf('=');
    if (eq === -1) continue;
    const k = pair.slice(0, eq);
    const v = pair.slice(eq + 1);
    if (k === 'amount') out.amountZec = decodeURIComponent(v);
    else if (k === 'memo') out.memoText = fromBase64Url(v);
    else if (k === 'label') out.label = decodeURIComponent(v);
    else if (k === 'message') out.message = decodeURIComponent(v);
  }
  return out;
}
