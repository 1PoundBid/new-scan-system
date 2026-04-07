const encoder = new TextEncoder();

export function signBody(rawBody: string, secret: string, timestamp: string): string {
  const message = `${timestamp}.${rawBody}`;
  const key = encoder.encode(secret);
  const data = encoder.encode(message);

  return crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  ).then(cryptoKey =>
    crypto.subtle.sign('HMAC', cryptoKey, data)
  ).then(signature => {
    const hexSignature = Array.from(new Uint8Array(signature))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    return `sha256=${hexSignature}`;
  });
}

export async function verifySignature(
  rawBody: string,
  timestamp: string,
  headerSig: string,
  secret: string,
  maxSkewMs = 5 * 60 * 1000
): Promise<void> {
  if (!timestamp || !headerSig) {
    throw new Error('Missing signature headers');
  }

  const now = Date.now();
  const requestTime = Number(timestamp);
  const skew = Math.abs(now - requestTime);

  if (skew > maxSkewMs) {
    throw new Error('Clock skew too large');
  }

  const expected = await signBody(rawBody, secret, timestamp);

  const expectedBuffer = encoder.encode(expected);
  const actualBuffer = encoder.encode(headerSig);

  if (expectedBuffer.length !== actualBuffer.length) {
    throw new Error('Bad signature');
  }

  let mismatch = 0;
  for (let i = 0; i < expectedBuffer.length; i++) {
    mismatch |= expectedBuffer[i] ^ actualBuffer[i];
  }

  if (mismatch !== 0) {
    throw new Error('Bad signature');
  }
}

const seenKeys = new Map<string, number>();
const IDEMPOTENCY_TTL = 10 * 60 * 1000;
const MAX_KEYS = 500;

export function assertIdempotent(key?: string): void {
  if (!key) {
    throw new Error('Missing X-Idempotency-Key');
  }

  const now = Date.now();

  for (const [k, timestamp] of Array.from(seenKeys.entries())) {
    if (now - timestamp > IDEMPOTENCY_TTL) {
      seenKeys.delete(k);
    }
  }

  if (seenKeys.has(key)) {
    throw new Error('Duplicate idempotency key');
  }

  seenKeys.set(key, now);

  if (seenKeys.size > MAX_KEYS) {
    const oldest = Array.from(seenKeys.entries())
      .sort((a, b) => a[1] - b[1])[0];
    if (oldest) {
      seenKeys.delete(oldest[0]);
    }
  }
}

export async function validateRequest(req: Request, secret: string): Promise<void> {
  const timestamp = req.headers.get('X-Timestamp');
  const signature = req.headers.get('X-Signature');
  const idempotencyKey = req.headers.get('X-Idempotency-Key');

  const rawBody = await req.text();

  await verifySignature(rawBody, timestamp || '', signature || '', secret);
  assertIdempotent(idempotencyKey || undefined);

  return;
}