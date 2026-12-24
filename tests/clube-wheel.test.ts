import { describe, expect, it } from 'vitest';
import {
  buildMembersCsv,
  formatWhatsappDisplay,
  generatePrizeCode,
  normalizeWhatsapp,
  selectWeightedSlot
} from '@/lib/clube/wheel';

describe('Clube Konnexy — Wheel & Payload Helpers', () => {
  it('normalizes Brazilian WhatsApp numbers and formats display', () => {
    expect(normalizeWhatsapp('(11) 98765-4321')).toBe('5511987654321');
    expect(normalizeWhatsapp('+55 (11) 98765-4321')).toBe('5511987654321');
    expect(normalizeWhatsapp('1133334444')).toBe('551133334444');
    expect(formatWhatsappDisplay('5511987654321')).toBe('(11) 98765-4321');
  });

  it('generates prize codes strictly matching KX-XXXXXX', () => {
    for (let i = 0; i < 20; i += 1) {
      const code = generatePrizeCode();
      expect(code).toMatch(/^KX-[A-Z0-9]{6}$/);
    }
  });

  it('selects weighted slots proportionally and ignores inactive or zero-weight slots', () => {
    const slots = [
      { id: 'inactive', weight: 1000, is_active: false },
      { id: 'zero', weight: 0, is_active: true },
      { id: 'slot-a', weight: 20, is_active: true },
      { id: 'slot-b', weight: 80, is_active: true }
    ];

    expect(selectWeightedSlot(slots, () => 0.0).id).toBe('slot-a');
    expect(selectWeightedSlot(slots, () => 0.19).id).toBe('slot-a');
    expect(selectWeightedSlot(slots, () => 0.21).id).toBe('slot-b');
    expect(selectWeightedSlot(slots, () => 0.99).id).toBe('slot-b');
  });

  it('throws when no active slot has positive weight', () => {
    expect(() =>
      selectWeightedSlot([{ id: 'x', weight: 0, is_active: true }])
    ).toThrow();
  });

  it('builds UTF-8 BOM CSV and neutralizes formula injection', () => {
    const csv = buildMembersCsv(
      [
        {
          name: '=CMD|calc',
          whatsapp: '5511999998888',
          stamps: 4,
          total_visits: 4,
          cycles_completed: 0,
          last_visit_at: '2026-12-24T10:00:00Z',
          created_at: '2026-12-24T10:00:00Z'
        }
      ],
      10
    );

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"\'=CMD|calc"');
    expect(csv).toContain('"5511999998888"');
  });
});
