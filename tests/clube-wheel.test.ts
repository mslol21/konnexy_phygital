import { describe, expect, it } from 'vitest';
import {
  buildMembersCsv,
  formatWhatsappDisplay,
  generatePrizeCode,
  normalizeWhatsapp,
  selectWeightedSlot
} from '@/lib/clube/wheel';
import { computeDailyPin, timingSafePinEqual } from '@/lib/clube/pin';
import {
  computePasswordTag,
  hashClubPanelPassword,
  verifyClubPanelPassword
} from '@/lib/clube/panel-auth';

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

  it('computes deterministic 4-digit daily PINs per store, date, and salt', async () => {
    const day1 = new Date('2026-12-24T15:00:00-03:00');
    const day2 = new Date('2026-12-25T15:00:00-03:00');
    const pinA1 = await computeDailyPin('tenant-1', 'salt-1', day1);
    const pinA1Repeat = await computeDailyPin('tenant-1', 'salt-1', day1);
    const pinA2 = await computeDailyPin('tenant-1', 'salt-1', day2);
    const pinRotated = await computeDailyPin('tenant-1', 'salt-2', day1);

    expect(pinA1).toMatch(/^[1-9][0-9]{3}$/);
    expect(pinA1Repeat).toBe(pinA1);
    expect(pinA2).not.toBe(pinA1);
    expect(pinRotated).not.toBe(pinA1);
    expect(timingSafePinEqual(pinA1, pinA1Repeat)).toBe(true);
    expect(timingSafePinEqual(pinA1, '0000')).toBe(false);
  });

  it('hashes and verifies club panel passwords with unique salts and session tags', async () => {
    const h1 = await hashClubPanelPassword('Knx-987654');
    const h2 = await hashClubPanelPassword('Knx-987654');
    expect(h1).toMatch(/^pbkdf2_sha256\$100000\$/);
    expect(h1).not.toBe(h2);

    expect(await verifyClubPanelPassword('Knx-987654', h1)).toBe(true);
    expect(await verifyClubPanelPassword('wrong-pass', h1)).toBe(false);

    const tag1 = await computePasswordTag(h1);
    const tag2 = await computePasswordTag(h2);
    expect(tag1).toMatch(/^[0-9a-f]{16}$/);
    expect(tag1).not.toBe(tag2);
  });
});
