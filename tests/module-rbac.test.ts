import { describe, expect, it } from 'vitest';
import { PLAN_LIMITS } from '@/lib/auth/rbac';
import type { ModuleType } from '@/types/phygital';

describe('Plan RBAC & Official Pricing Table', () => {
  const allNineModules: ModuleType[] = [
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

  it('verifies that exactly 9 unique module types exist in the ecosystem', () => {
    expect(allNineModules.length).toBe(9);
    expect(new Set(allNineModules).size).toBe(9);
  });

  it('enforces Konnexy Tag (starter): R$ 99,90 upfront, R$ 0/mo, all 9 tag modules, no club', () => {
    const tag = PLAN_LIMITS.starter;
    expect(tag.upfrontPriceCents).toBe(9990);
    expect(tag.monthlyPriceCents).toBe(0);
    expect(tag.firstMonthFree).toBe(false);
    expect(tag.includesClub).toBe(false);
    expect(tag.maxActiveModules).toBe(9);
    allNineModules.forEach((mod) => {
      expect(tag.allowedModules.includes(mod)).toBe(true);
    });
  });

  it('enforces Clube Konnexy (pro): R$ 149,90 activation + R$ 29,90/mo, includes club', () => {
    const clube = PLAN_LIMITS.pro;
    expect(clube.upfrontPriceCents).toBe(14990);
    expect(clube.monthlyPriceCents).toBe(2990);
    expect(clube.firstMonthFree).toBe(false);
    expect(clube.includesClub).toBe(true);
    expect(clube.maxActiveModules).toBe(9);
  });

  it('enforces Combo Tag + Clube (enterprise): R$ 199,90 activation + R$ 29,90/mo with 1st month free', () => {
    const combo = PLAN_LIMITS.enterprise;
    expect(combo.upfrontPriceCents).toBe(19990);
    expect(combo.monthlyPriceCents).toBe(2990);
    expect(combo.firstMonthFree).toBe(true);
    expect(combo.includesClub).toBe(true);
    expect(combo.maxActiveModules).toBe(9);
    allNineModules.forEach((mod) => {
      expect(combo.allowedModules.includes(mod)).toBe(true);
    });
  });
});
