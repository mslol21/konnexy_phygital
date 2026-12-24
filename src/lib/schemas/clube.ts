import { z } from 'zod';
import { normalizeWhatsapp } from '@/lib/clube/wheel';

export const checkinSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Informe seu nome (mínimo 2 caracteres).')
    .max(120, 'Nome muito longo.'),
  whatsapp: z
    .string()
    .trim()
    .transform((val) => normalizeWhatsapp(val))
    .refine((val) => /^[0-9]{12,15}$/.test(val), {
      message: 'Informe um WhatsApp válido com DDD (ex: 11 99999-9999).'
    }),
  source: z.enum(['nfc', 'qr', 'direct']).optional().default('direct'),
  pin: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((val) => val === '' || /^[0-9]{4}$/.test(val), {
      message: 'O código do caixa deve ter exatamente 4 dígitos numéricos.'
    })
});

export const stampWithPinSchema = z.object({
  pin: z
    .string()
    .trim()
    .regex(/^[0-9]{4}$/, 'Digite os 4 dígitos do código do caixa.'),
  source: z.enum(['nfc', 'qr', 'direct']).optional().default('direct')
});

export const panelLoginSchema = z.object({
  password: z
    .string()
    .trim()
    .min(1, 'Informe a senha do painel.')
    .max(128, 'Senha inválida.')
});

export const adminSetPanelPasswordSchema = z.object({
  tenant_id: z.string().uuid('Loja inválida.'),
  password: z
    .string()
    .trim()
    .min(6, 'A senha deve ter no mínimo 6 caracteres.')
    .max(100, 'Senha muito longa.'),
  activate_club: z.boolean().optional().default(true)
});

export const spinSchema = z.object({
  visit_id: z.string().uuid('Visita inválida para girar a roleta.')
});

export const redeemPrizeSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .refine((val) => /^KX-[A-Z0-9]{6}$/.test(val), {
      message: 'Código inválido. Use o formato KX-XXXXXX.'
    })
});

export const wheelSlotInputSchema = z.object({
  id: z.string().uuid().optional(),
  label: z
    .string()
    .trim()
    .min(1, 'Informe o texto do prêmio na roleta.')
    .max(80, 'Texto do prêmio muito longo.'),
  kind: z.enum(['discount_percent', 'gift', 'try_again']),
  value: z.number().int().min(0).max(100),
  weight: z.number().int().min(0).max(1000),
  is_active: z.boolean()
});

export const saveClubSettingsSchema = z
  .object({
    is_active: z.boolean(),
    stamp_goal: z.number().int().min(2, 'Mínimo 2 carimbos.').max(30, 'Máximo 30 carimbos.'),
    stamp_prize: z
      .string()
      .trim()
      .min(3, 'Descreva o prêmio ao completar o cartão.')
      .max(140, 'Descrição do prêmio muito longa.'),
    welcome_text: z
      .string()
      .trim()
      .max(240, 'Texto de boas-vindas muito longo.')
      .optional()
      .default('Acumule carimbos a cada visita e gire a roleta de prêmios!'),
    require_whatsapp_code: z.boolean().optional().default(false),
    pin_mode: z.enum(['daily', 'fixed', 'off']).optional().default('daily'),
    fixed_pin: z
      .string()
      .trim()
      .nullable()
      .optional()
      .transform((v) => (v ? v : null)),
    new_panel_password: z
      .string()
      .trim()
      .optional()
      .default('')
      .refine((v) => v === '' || (v.length >= 6 && v.length <= 100), {
        message: 'A nova senha do painel deve ter entre 6 e 100 caracteres.'
      }),
    slots: z
      .array(wheelSlotInputSchema)
      .min(2, 'Cadastre pelo menos 2 opções na roleta.')
      .max(12, 'Máximo de 12 opções na roleta.')
  })
  .superRefine((data, ctx) => {
    if (data.pin_mode === 'fixed' && (!data.fixed_pin || !/^[0-9]{4}$/.test(data.fixed_pin))) {
      ctx.addIssue({
        code: 'custom',
        path: ['fixed_pin'],
        message: 'Informe um PIN fixo com exatamente 4 dígitos numéricos (ex: 4821).'
      });
    }
    const activeSlots = data.slots.filter((s) => s.is_active);
    if (activeSlots.length < 2) {
      ctx.addIssue({
        code: 'custom',
        path: ['slots'],
        message: 'Mantenha pelo menos 2 fatias ativas na roleta.'
      });
    }
    const totalWeight = activeSlots.reduce((acc, s) => acc + s.weight, 0);
    if (totalWeight <= 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['slots'],
        message: 'A soma dos pesos das fatias ativas deve ser maior que zero.'
      });
    }
  });
