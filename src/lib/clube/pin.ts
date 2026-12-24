import 'server-only';

function getPinSecret(): string {
  return (
    process.env.NEON_AUTH_COOKIE_SECRET ||
    'konnexy-dev-cookie-secret-min-32-chars-key!'
  );
}

/**
 * Retorna a data atual no fuso horário de Brasília (America/Sao_Paulo) em formato YYYY-MM-DD.
 */
export function getBrazilDateString(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);
}

/**
 * Gera de forma determinística o PIN diário de 4 dígitos (1000..9999) via HMAC-SHA256.
 * Muda automaticamente à meia-noite (BRT) ou imediatamente ao rotacionar `pin_salt`.
 */
export async function computeDailyPin(
  tenantId: string,
  pinSalt: string,
  now: Date = new Date()
): Promise<string> {
  const dateBrt = getBrazilDateString(now);
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(getPinSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const payload = `konnexy-daily-pin:${tenantId}:${pinSalt}:${dateBrt}`;
  const sig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(payload))
  );

  const num =
    ((sig[0]! << 24) >>> 0) +
    (sig[1]! << 16) +
    (sig[2]! << 8) +
    sig[3]!;

  return String((num % 9000) + 1000);
}

/**
 * Comparação em tempo constante para códigos de 4 dígitos.
 */
export function timingSafePinEqual(provided: string, expected: string): boolean {
  const a = String(provided || '').trim();
  const b = String(expected || '').trim();
  if (a.length !== 4 || b.length !== 4) return false;

  let diff = 0;
  for (let i = 0; i < 4; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
