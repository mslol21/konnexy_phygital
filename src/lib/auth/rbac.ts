import type { PlanTier, ModuleType } from '@/types/phygital';

export const ALL_TAG_MODULES: ModuleType[] = [
  'google_reviews',
  'whatsapp_direct',
  'pix_facil',
  'wifi_facil',
  'cardapio_link',
  'catalogo_produtos',
  'social_links',
  'site_institucional',
  'custom_link'
];

/**
 * Matriz Oficial de Planos e Preços Konnexy:
 * - Konnexy Tag (starter): R$ 99,90 pagamento único, sem mensalidade (R$ 0,00/mês).
 *   Inclui a placa física NFC/QR e todos os 9 módulos do Cartão Digital.
 * - Clube Konnexy (pro): R$ 149,90 de ativação + R$ 29,90/mês.
 *   Inclui o Clube de Fidelidade + Roleta de Prêmios + Painel da Loja.
 * - Combo Tag + Clube (enterprise): R$ 199,90 de ativação + R$ 29,90/mês (1º mês grátis).
 *   Inclui a Placa Konnexy Tag completa + Clube Konnexy integrado.
 */
export const PLAN_LIMITS: Record<
  PlanTier,
  {
    name: string;
    description: string;
    upfrontPriceCents: number;
    monthlyPriceCents: number;
    firstMonthFree: boolean;
    includesClub: boolean;
    maxActiveModules: number;
    allowedModules: ModuleType[];
    badgeColor: string;
  }
> = {
  starter: {
    name: 'Konnexy Tag (Sem Mensalidade)',
    description:
      'R$ 99,90 pagamento único, sem mensalidade. Placa NFC/QR + Cartão Digital completo.',
    upfrontPriceCents: 9990, // R$ 99,90 pagamento único
    monthlyPriceCents: 0, // R$ 0,00/mês
    firstMonthFree: false,
    includesClub: false,
    maxActiveModules: 9,
    allowedModules: ALL_TAG_MODULES,
    badgeColor: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
  },
  pro: {
    name: 'Clube Konnexy (Fidelidade + Roleta)',
    description:
      'R$ 149,90 de ativação + R$ 29,90/mês. Fidelidade digital, roleta de prêmios e painel da loja.',
    upfrontPriceCents: 14990, // R$ 149,90 ativação
    monthlyPriceCents: 2990, // R$ 29,90/mês
    firstMonthFree: false,
    includesClub: true,
    maxActiveModules: 9,
    allowedModules: ALL_TAG_MODULES,
    badgeColor: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30'
  },
  enterprise: {
    name: 'Combo Tag + Clube (1º Mês Grátis)',
    description:
      'R$ 199,90 de ativação + R$ 29,90/mês com 1º mês grátis. Placa Tag completa + Clube Konnexy.',
    upfrontPriceCents: 19990, // R$ 199,90 ativação
    monthlyPriceCents: 2990, // R$ 29,90/mês (1º mês grátis)
    firstMonthFree: true,
    includesClub: true,
    maxActiveModules: 9,
    allowedModules: ALL_TAG_MODULES,
    badgeColor: 'bg-amber-500/15 text-amber-400 border-amber-500/30'
  }
};

export function formatCurrencyBRL(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(cents / 100);
}
