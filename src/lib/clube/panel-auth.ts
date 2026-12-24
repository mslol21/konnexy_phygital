import 'server-only';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'konnexy_club_panel';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 dias
const MAX_PANELS_IN_COOKIE = 10;
const PBKDF2_ITERATIONS = 100_000;

interface PanelCookiePayload {
  panels: Record<string, string>; // tenantId -> pwdTag
  exp: number;
}

function getSecret(): string {
  return (
    process.env.NEON_AUTH_COOKIE_SECRET ||
    'konnexy-dev-cookie-secret-min-32-chars-key!'
  );
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function fromBase64(str: string): Uint8Array {
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return fromBase64(padded);
}

/**
 * Gera hash PBKDF2-SHA256 com salt aleatório de 16 bytes.
 */
export async function hashClubPanelPassword(password: string): Promise<string> {
  const clean = String(password || '').trim();
  if (clean.length < 6) {
    throw new Error('A senha do painel deve ter no mínimo 6 caracteres.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(clean),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const saltBuf = new ArrayBuffer(salt.byteLength);
  new Uint8Array(saltBuf).set(salt);

  const derived = new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBuf,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256'
      },
      keyMaterial,
      256
    )
  );

  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(derived)}`;
}

/**
 * Verifica senha contra hash PBKDF2-SHA256 em tempo constante.
 */
export async function verifyClubPanelPassword(
  password: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  if (!storedHash || !password) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;

  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 10_000) return false;

  try {
    const salt = fromBase64(parts[2]!);
    const expected = fromBase64(parts[3]!);
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password.trim()),
      'PBKDF2',
      false,
      ['deriveBits']
    );

    const saltBuf = new ArrayBuffer(salt.byteLength);
    new Uint8Array(saltBuf).set(salt);

    const derived = new Uint8Array(
      await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBuf,
          iterations,
          hash: 'SHA-256'
        },
        keyMaterial,
        expected.length * 8
      )
    );

    if (derived.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < derived.length; i += 1) {
      diff |= derived[i]! ^ expected[i]!;
    }
    return diff === 0;
  } catch {
    return false;
  }
}

/**
 * Gera uma tag curta do hash para invalidar sessões antigas quando a senha é alterada.
 */
export async function computePasswordTag(storedHash: string): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(storedHash))
  );
  return Array.from(digest.slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function importHmacKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function signPayload(payload: PanelCookiePayload): Promise<string> {
  const encoder = new TextEncoder();
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey();
  const sig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(body))
  );
  return `${body}.${toBase64Url(sig)}`;
}

async function verifyToken(token: string | undefined): Promise<PanelCookiePayload | null> {
  if (!token || !token.includes('.')) return null;
  const [body, sigB64] = token.split('.');
  if (!body || !sigB64) return null;

  try {
    const encoder = new TextEncoder();
    const key = await importHmacKey();
    const sigBytes = fromBase64Url(sigB64);
    const sigBuf = new ArrayBuffer(sigBytes.byteLength);
    new Uint8Array(sigBuf).set(sigBytes);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBuf,
      encoder.encode(body)
    );
    if (!valid) return null;

    const decoded = JSON.parse(
      new TextDecoder().decode(fromBase64Url(body))
    ) as PanelCookiePayload;

    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    if (!decoded.panels || typeof decoded.panels !== 'object') {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export async function getClubPanelSessionTag(tenantId: string): Promise<string | null> {
  try {
    const store = await cookies();
    const payload = await verifyToken(store.get(COOKIE_NAME)?.value);
    const tag = payload?.panels?.[tenantId];
    return typeof tag === 'string' && /^[0-9a-f]{16}$/.test(tag) ? tag : null;
  } catch {
    return null;
  }
}

export async function setClubPanelSession(tenantId: string, pwdTag: string): Promise<void> {
  const store = await cookies();
  const existing = await verifyToken(store.get(COOKIE_NAME)?.value);
  const nextPanels: Record<string, string> = { ...(existing?.panels || {}) };
  delete nextPanels[tenantId];
  nextPanels[tenantId] = pwdTag;

  const keys = Object.keys(nextPanels);
  if (keys.length > MAX_PANELS_IN_COOKIE) {
    for (const oldKey of keys.slice(0, keys.length - MAX_PANELS_IN_COOKIE)) {
      delete nextPanels[oldKey];
    }
  }

  const token = await signPayload({
    panels: nextPanels,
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

export async function clearClubPanelSession(tenantId: string): Promise<void> {
  const store = await cookies();
  const existing = await verifyToken(store.get(COOKIE_NAME)?.value);
  if (!existing?.panels?.[tenantId]) return;

  const nextPanels = { ...existing.panels };
  delete nextPanels[tenantId];

  if (Object.keys(nextPanels).length === 0) {
    store.delete(COOKIE_NAME);
    return;
  }

  const token = await signPayload({
    panels: nextPanels,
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
