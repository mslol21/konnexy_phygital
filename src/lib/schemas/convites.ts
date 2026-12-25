import { z } from 'zod';

const inviteImageUrl = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (value) =>
      !value ||
      /^\/(logos|covers)\/[a-zA-Z0-9_.-]+$/.test(value) ||
      /^\/api\/tenant-assets\/[0-9a-fA-F-]{36}$/.test(value) ||
      /^https:\/\//.test(value),
    'Foto inválida. Envie pelo botão de upload.'
  )
  .nullable()
  .optional();

export const inviteThemeSchema = z.enum([
  'inauguracao',
  'aniversario',
  'natal',
  'clube'
]);

export const saveInviteSchema = z.object({
  theme: inviteThemeSchema,
  sender_name: z
    .string()
    .trim()
    .max(80, 'Nome de assinatura muito longo.')
    .optional()
    .default(''),
  title: z
    .string()
    .trim()
    .min(2, 'Informe o título do convite.')
    .max(100, 'Título muito longo (máximo 100 caracteres).'),
  message: z
    .string()
    .trim()
    .min(4, 'Informe a mensagem do convite.')
    .max(360, 'Mensagem muito longa (máximo 360 caracteres).'),
  event_date: z
    .string()
    .trim()
    .max(80, 'Texto de data muito longo.')
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  photo_url: inviteImageUrl.transform((v) => (v ? v : null)),
  is_published: z.boolean()
});

export const adminToggleInviteSchema = z.object({
  tenant_id: z.string().uuid('Loja inválida.'),
  module_enabled: z.boolean()
});

export const trackInviteEventSchema = z.object({
  event_type: z.enum(['invite_open', 'invite_share']),
  client_token: z.string().trim().max(80).optional().default('')
});
