import 'server-only';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'konnexy_club_member';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 dias
const MAX_TENANTS_IN_COOKIE = 10;

interface MemberCookiePayload {
  members: Record<string, string>; // tenantId -> memberId
  exp: number;
}

function getSecret(): string {
  return (
    process.env.NEON_AUTH_COOKIE_SECRET ||
    'konnexy-dev-cookie-secret-min-32-chars-key!'
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function signPayload(payload: MemberCookiePayload): Promise<string> {
  const encoder = new TextEncoder();
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey();
  const sig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(body))
  );
  return `${body}.${toBase64Url(sig)}`;
}

async function verifyToken(token: string | undefined): Promise<MemberCookiePayload | null> {
  if (!token || !token.includes('.')) return null;
  const [body, sigB64] = token.split('.');
  if (!body || !sigB64) return null;

  try {
    const encoder = new TextEncoder();
    const key = await importHmacKey();
    const sigBytes = fromBase64Url(sigB64);
    const sigBuffer = new ArrayBuffer(sigBytes.byteLength);
    new Uint8Array(sigBuffer).set(sigBytes);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBuffer,
      encoder.encode(body)
    );
    if (!valid) return null;

    const decoded = JSON.parse(
      new TextDecoder().decode(fromBase64Url(body))
    ) as MemberCookiePayload;

    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    if (!decoded.members || typeof decoded.members !== 'object') {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export async function getClubMemberIdFromSession(tenantId: string): Promise<string | null> {
  try {
    const store = await cookies();
    const token = store.get(COOKIE_NAME)?.value;
    const payload = await verifyToken(token);
    const memberId = payload?.members?.[tenantId];
    return typeof memberId === 'string' && /^[0-9a-f-]{36}$/i.test(memberId)
      ? memberId
      : null;
  } catch {
    return null;
  }
}

export async function setClubMemberSession(tenantId: string, memberId: string): Promise<void> {
  const store = await cookies();
  const existing = await verifyToken(store.get(COOKIE_NAME)?.value);
  const nextMembers: Record<string, string> = { ...(existing?.members || {}) };
  delete nextMembers[tenantId];
  nextMembers[tenantId] = memberId;

  const keys = Object.keys(nextMembers);
  if (keys.length > MAX_TENANTS_IN_COOKIE) {
    for (const oldKey of keys.slice(0, keys.length - MAX_TENANTS_IN_COOKIE)) {
      delete nextMembers[oldKey];
    }
  }

  const token = await signPayload({
    members: nextMembers,
    exp: Date.now() + MAX_AGE_SECONDS * 1000
  });

  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE_SECONDS
  });
}

export async function clearClubMemberSession(tenantId: string): Promise<void> {
  const store = await cookies();
  const existing = await verifyToken(store.get(COOKIE_NAME)?.value);
  if (!existing?.members?.[tenantId]) return;

  const nextMembers = { ...existing.members };
  delete nextMembers[tenantId];

  if (Object.keys(nextMembers).length === 0) {
    store.delete(COOKIE_NAME);
    return;
  }

  const token = await signPayload({
    members: nextMembers,
    exp: Date.now() + MAX_AGE_SECONDS * 1000
  });

  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE_SECONDS
  });
}
