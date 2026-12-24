const PRIZE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Normaliza telefone/WhatsApp para apenas dígitos com DDI 55 quando BR (10 ou 11 dígitos).
 */
export function normalizeWhatsapp(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}

/**
 * Formata WhatsApp numérico (ex: 5511999998888) para exibição amigável.
 */
export function formatWhatsappDisplay(digits: string): string {
  const clean = String(digits || '').replace(/\D/g, '');
  const local = clean.startsWith('55') && clean.length >= 12 ? clean.slice(2) : clean;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return clean;
}

/**
 * Gera código único no padrão KX-XXXXXX usando CSPRNG.
 */
export function generatePrizeCode(
  randomBytesFn?: (size: number) => Uint8Array
): string {
  const bytes = randomBytesFn
    ? randomBytesFn(6)
    : crypto.getRandomValues(new Uint8Array(6));

  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    const idx = bytes[i]! % PRIZE_ALPHABET.length;
    suffix += PRIZE_ALPHABET[idx];
  }
  return `KX-${suffix}`;
}

function defaultCryptoRandomFloat(): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0]! / 0x100000000;
}

/**
 * Sorteio ponderado executado exclusivamente no servidor.
 * Respeita o peso (weight) de cada fatia ativa com peso > 0.
 */
export function selectWeightedSlot<
  T extends { id: string; weight: number; is_active: boolean }
>(slots: T[], randomFloatFn: () => number = defaultCryptoRandomFloat): T {
  const eligible = slots.filter((s) => s.is_active && Number(s.weight) > 0);
  if (eligible.length === 0) {
    throw new Error('Nenhuma fatia ativa com peso positivo disponível na roleta.');
  }

  const totalWeight = eligible.reduce((sum, s) => sum + Number(s.weight), 0);
  const rawRoll = randomFloatFn();
  const boundedRoll = Math.min(0.999999999, Math.max(0, rawRoll));
  let cursor = boundedRoll * totalWeight;

  for (const slot of eligible) {
    cursor -= Number(slot.weight);
    if (cursor < 0) {
      return slot;
    }
  }

  return eligible[eligible.length - 1]!;
}

/**
 * Escapa célula contra CSV Injection (=, +, -, @, \t, \r) e aspas duplas.
 */
function sanitizeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Gera CSV com BOM UTF-8 para abertura imediata no Excel/Google Sheets.
 */
export function buildMembersCsv(
  members: Array<{
    name: string;
    whatsapp: string;
    stamps: number;
    total_visits: number;
    cycles_completed?: number;
    last_visit_at: string | null;
    created_at: string;
  }>,
  stampGoal: number
): string {
  const header = [
    'Nome',
    'WhatsApp',
    'Carimbos Atuais',
    'Meta Carimbos',
    'Visitas Totais',
    'Cartoes Completos',
    'Ultima Visita',
    'Cadastro'
  ];

  const rows = members.map((m) => [
    sanitizeCsvCell(m.name),
    sanitizeCsvCell(m.whatsapp),
    sanitizeCsvCell(m.stamps),
    sanitizeCsvCell(stampGoal),
    sanitizeCsvCell(m.total_visits),
    sanitizeCsvCell(m.cycles_completed ?? 0),
    sanitizeCsvCell(m.last_visit_at || ''),
    sanitizeCsvCell(m.created_at)
  ]);

  return '\uFEFF' + [header.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}
